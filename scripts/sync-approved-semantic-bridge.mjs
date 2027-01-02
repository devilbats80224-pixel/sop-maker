// Derive the Maker reading bridge from the same public positive native
// authority the translator itself uses. No source PDF, frames, private
// browser storage, model weights or unapproved historical target strings.
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve,dirname,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [repo0,first,second,third]=process.argv.slice(2),manifestOnly=second===undefined||second.startsWith('--'),manifest0=manifestOnly?first:second,mode=(manifestOnly?second:third)||'--apply';
if(!repo0||!manifest0||!['--apply','--check'].includes(mode))throw Error('Usage: node scripts/sync-approved-semantic-bridge.mjs <reviewed translator repo> <release manifest> [--apply|--check]');
const assetFile=manifestOnly?JSON.parse(readFileSync(resolve(manifest0))).assets?.['mozilla-native-index']?.file:null;
if(manifestOnly&&!/^[a-z0-9][a-z0-9.-]*$/u.test(assetFile??''))throw Error('No exact native index asset in release manifest');
const index0=manifestOnly?join(dirname(resolve(manifest0)),assetFile):first;
const repo=resolve(repo0),indexPath=resolve(index0),manifestPath=resolve(manifest0),root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),H=x=>createHash('sha256').update(x).digest('hex'),J=JSON.stringify,R=f=>JSON.parse(readFileSync(f)),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,e)=>{if(!x)throw Error('Shared approved source: '+e);};
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:20*1024*1024});
const commit=String(git('rev-parse','HEAD')).trim(),makerBranch=String(execFileSync('git',['-C',root,'branch','--show-current'])).trim();
check(mode==='--check'||makerBranch&&!['main','master'].includes(makerBranch),'sync writes require a dedicated Maker PR branch');
check(!String(git('status','--porcelain','--','src','scripts')).trim(),'approved translator source must be a clean exact current commit');
const sourceFiles=['scripts/public-derived-model-release.mjs','src/reviewed-accepted-page-associations.json','src/positive-approved-semantic-reference-index.json','src/trained-mozilla-public-release-assets.json','src/glossary.mjs','src/verified-corpus-terms.mjs','src/public-technical-phrase-pack.json','src/current-reviewed-technical-native-coverage.json','src/approved-native-group-source-extent.json'];
const sourceHashes=Object.fromEntries(sourceFiles.map(f=>{const raw=git('show',commit+':'+f);check(H(raw)===H(readFileSync(join(repo,f))),'current source mismatch '+f);return [f,H(raw)];}));
const indexRaw=readFileSync(indexPath),index=JSON.parse(indexRaw),manifestRaw=readFileSync(manifestPath),manifest=JSON.parse(manifestRaw),productPin=R(join(repo,'src/trained-mozilla-public-release-assets.json'));
check(manifest.schema==='trained-mozilla-public-release-v1'&&manifest.publicDistribution===true&&manifest.sourceManualOriginalsIncluded===false&&manifest.unapprovedDraftsIncluded===false,'public derived release manifest');
check(H(indexRaw)===manifest.assets['mozilla-native-index'].sha256&&indexRaw.length===manifest.assets['mozilla-native-index'].bytes&&J(manifest.assets['mozilla-native-index'])===J(productPin.assets['mozilla-native-index']),'exact current native index pin');
check(manifest.associationFileSHA===productPin.associationFileSHA&&manifest.positiveIndexSHA===productPin.positiveIndexSHA&&manifest.associationFileSHA===sourceHashes['src/reviewed-accepted-page-associations.json']&&manifest.positiveIndexSHA===sourceHashes['src/positive-approved-semantic-reference-index.json'],'exact current association and positive index');
// The user explicitly approved these source terms. Resolve their actual
// target from the current canonical translator glossary; never hand-copy
// a separate meaning and never admit an ambiguous current source.
const explicitApprovedSources=['Chamber'];
const sourceRevisionSHA=H(J([manifest.assets['mozilla-native-index'].sha256,manifest.associationFileSHA,manifest.positiveIndexSHA,sourceHashes,explicitApprovedSources]));
const outputPath=join(root,'builtin-approved-semantic-bridge.json');
if(existsSync(outputPath)){
 const old=R(outputPath),{bridgeSHA,...body}=old;
 if(old.sourceRevisionSHA===sourceRevisionSHA&&hex(bridgeSHA)&&H(J(body))===bridgeSHA){
  if(old.translatorCommit===commit&&old.releaseManifestSHA===H(manifestRaw)){console.log(J({status:'already-current',sourceRevisionSHA,bridgeSHA,receipt:old.receipt}));process.exit(0);}
  // Same exact semantic source, now a verified public commit (or manifest
  // byte identity). Refresh provenance only: never redraft or duplicate the
  // already validated source relationships or targets.
  check(J(old.sourceFiles)===J(sourceHashes)&&old.nativeIndexSHA===H(indexRaw)&&old.associationFileSHA===manifest.associationFileSHA&&old.positiveIndexSHA===manifest.positiveIndexSHA,'identical source provenance');
  const next={...body,translatorCommit:commit,releaseManifestSHA:H(manifestRaw)},nextSHA=H(J(next)),receipt={status:'approved-source-provenance-update-required',sourceRevisionSHA,bridgeSHA:nextSHA,receipt:old.receipt};
  if(mode==='--check'){console.log(J(receipt));process.exit(2);}
  const temporary=outputPath+'.new';writeFileSync(temporary,J({...next,bridgeSHA:nextSHA})+'\n');renameSync(temporary,outputPath);
  console.log(J({...receipt,status:'provenance-updated',commit}));process.exit(0);
 }
}
const imp=f=>import(pathToFileURL(join(repo,f)).href);const {readPublicDerivedAuthority}=await imp('scripts/public-derived-model-release.mjs'),{defaultTerms}=await imp('src/glossary.mjs'),{reviewedCorpusRelationRows}=await imp('src/verified-corpus-terms.mjs');
process.chdir(repo);
const authority=await readPublicDerivedAuthority(index,manifest),positive=authority.positive,pack=authority.pack,receipt=authority.receipt,targets={},pairs=[],excludedSourceHashes=new Set(),put=(s,t)=>{check(hex(s)&&typeof t==='string'&&H(t)===s,'target digest');if(targets[s]!==undefined)check(targets[s]===t,'target collision');targets[s]=t;};
for(const [ordinal,p] of pack.pairs.entries()){
 if(!p.translation){excludedSourceHashes.add(p.sourceSHA);continue;}
 put(p.targetSHA,p.translation);pairs.push({ordinal,sourceSHA:p.sourceSHA,targetSHA:p.targetSHA,origins:p.origins});
}
check(pairs.length===receipt.eligiblePairs&&pairs.reduce((n,p)=>n+p.origins.length,0)===receipt.activeSourceOrigins,'canonical positive count');
const active=new Map(pairs.map(p=>[p.ordinal,p]));check(Object.values(positive.canonicalRefs).every(i=>active.has(i)),'canonical references current only');
const a=index.effectiveCanonicalAuthority;for(const h of a.retiredOrPendingSourceHashes||[])excludedSourceHashes.add(h);
const recovered=(index.recoveredCanonicalPairActions||[]).map(e=>{const r=e.targetRef,p=active.get(r.pairOrdinal);check(p&&p.sourceSHA===r.originalSourceSHA&&p.targetSHA===r.targetSHA&&r.scopeRequired===true&&hex(r.sourceSHA),'positive recovered scope');const origins=e.recoveredScopes.map(o=>{check(p.origins.some(x=>x.edition===o.edition&&x.page===o.page&&x.kind===o.role&&x.evidenceSHA===o.evidenceSHA),'recovered current origin');return {edition:o.edition,page:o.page,kind:o.role,evidenceSHA:o.evidenceSHA};});return {ordinal:p.ordinal,sourceSHA:r.sourceSHA,originalSourceSHA:p.sourceSHA,targetSHA:r.targetSHA,origins};});
const termMap=new Map(),profileLines=new Map(['fab','litho'].map(k=>[k,defaultTerms(k).split('\n')]));
const termAdd=(source,target,scope)=>{const sourceSHA=H(source),targetSHA=H(target);put(targetSHA,target);const k=sourceSHA+':'+targetSHA;let t=termMap.get(k);if(!t){t={source,sourceSHA,targetSHA,scopes:[]};termMap.set(k,t);}if(!t.scopes.some(x=>J(x)===J(scope)))t.scopes.push(scope);};
for(const e of Object.values(index.directExactSourceMap||{})){
 const r=e.targetRef;if(r?.kind!=='glossary')continue;const l=profileLines.get(r.profile)?.[r.line],i=l?.indexOf(' = ');check(i>=0,'active glossary line');const source=l.slice(0,i).trim(),target=l.slice(i+3).trim();check(H(source)===r.sourceSHA&&H(target)===r.targetSHA,'active native glossary identity');const profiles=r.profiles?.length?r.profiles:[r.profile];for(const profile of profiles)check(profileLines.get(profile)?.some(x=>x===source+' = '+target),'active glossary profile');termAdd(source,target,{kind:'native-approved-term',profiles});
}
const missingContext=[];for(const e of index.v16ContextualPositiveActions||[]){const t=targets[e.approvedTarget];if(t!==undefined)termAdd(e.sourceSpelling,t,{kind:'native-contextual-term',profiles:e.requiredProfiles||[],requiresEscContext:e.requiresEscContext===true});else missingContext.push([e.sourceSpelling,e.approvedTarget]);}check(!missingContext.length,'unresolved active context '+J(missingContext));
for(const source of explicitApprovedSources){const rows=[...profileLines].map(([profile,lines])=>({profile,matches:lines.filter(l=>l.split(' = ')[0]===source).map(l=>l.slice(l.indexOf(' = ')+3).trim())}));check(rows.every(x=>x.matches.length===1)&&new Set(rows.flatMap(x=>x.matches)).size===1,'explicit approved current term is ambiguous or absent: '+source);termAdd(source,rows[0].matches[0],{kind:'explicit-approved-current-term',profiles:rows.map(x=>x.profile),sourceFileSHA:sourceHashes['src/glossary.mjs']});}
const reviewed=reviewedCorpusRelationRows();
for(const r of reviewed){check(typeof r.source==='string'&&typeof r.target==='string'&&typeof r.context==='string'&&Array.isArray(r.processes),'reviewed corpus term');if(r.url){const u=new URL(r.url);check(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash,'public source URL');}termAdd(r.source,r.target,{kind:'independent-reviewed-term',context:r.context,...(r.url?{url:r.url}:{}),pages:r.pages||[],processes:r.processes});}
const terms=[...termMap.values()].sort((a,b)=>a.sourceSHA.localeCompare(b.sourceSHA)||a.targetSHA.localeCompare(b.targetSHA));
const body={schema:'shared-translator-approved-semantic-bridge-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,translatorCommit:commit,sourceRevisionSHA,nativeRelease:manifest.releaseTag,nativeIndexSHA:H(indexRaw),releaseManifestSHA:H(manifestRaw),sourceFiles:sourceHashes,canonicalAuthoritySHA:receipt.derivedAuthoritySHA,sourceLedgerSHA:pack.ledgerSHA,associationFileSHA:manifest.associationFileSHA,positiveIndexSHA:manifest.positiveIndexSHA,receipt:{eligiblePairs:receipt.eligiblePairs,activeSourceOrigins:receipt.activeSourceOrigins,retiredTargetsOmitted:receipt.retiredTargetsOmitted,recoveredPairs:recovered.length,reviewedTerms:reviewed.length,termPairs:terms.length},targets,pairs,canonicalRefs:positive.canonicalRefs,scopeRequired:positive.scopeRequired,sourceScopeRequiredOrdinals:a.sourceScopeRequiredOrdinals,excludedSourceHashes:[...excludedSourceHashes],excludedCanonicalHashes:a.retiredOrPendingCanonicalHashes||[],recovered,terms};
check(!String(git('status','--porcelain','--','src','scripts')).trim()&&String(git('rev-parse','HEAD')).trim()===commit,'source changed during build');
const output={...body,bridgeSHA:H(J(body))};if(mode==='--check'){console.log(J({status:'approved-source-update-required',sourceRevisionSHA,bridgeSHA:output.bridgeSHA,receipt:output.receipt}));process.exitCode=2;}else{const temporary=outputPath+'.new';writeFileSync(temporary,J(output)+'\n');renameSync(temporary,outputPath);console.log(J({status:'updated',...output.receipt,commit,sourceRevisionSHA,nativeIndexSHA:output.nativeIndexSHA,bridgeSHA:output.bridgeSHA}));}
