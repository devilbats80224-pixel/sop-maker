// Incremental source-only rebind after current independently accepted authored
// owners have been projected. No PDF, image reads, OCR or rendering.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),A=require('node:assert/strict');
const H=x=>crypto.createHash('sha256').update(x).digest('hex'),read=x=>JSON.parse(fs.readFileSync(x)),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const {derive}=require('./derive-all-explicit-current-figure-references.cjs'),cross=require('../manual-cross-page-figure-source-registry.js');
function projectAuthoredDocuments(catalog,authored){
 const docs=structuredClone(catalog.documents),keys=new Set(),scopes=[];
 for(const s of authored.scopes){
  const d=docs.find(x=>x.id===s.sourceId&&x.sourceSHA===s.edition),p=d?.pages[s.page-1],k=s.edition+':'+s.page;A.ok(p&&p.nativeSourceSHA===s.nativeSourceSHA);
  const {proofSHA,...body}=s;A.equal(proofSHA,H(JSON.stringify(body)));
  for(const g of s.groups){
   const i=p.procedures.findIndex(x=>x.ownerSourceSHA===g.ownerSourceSHA),prior=i<0?null:p.procedures[i];A.deepEqual(prior,g.previousOwner);
   for(const r of p.rows)if(r.stepOwnerSHA===g.ownerSourceSHA){delete r.stepOwner;delete r.stepOwnerSHA;}
   for(const m of g.members){const r=p.rows.find(x=>x.ordinal===m.ordinal);A.ok(r&&r.sourceSHA===m.sourceSHA&&r.targetSHA===m.targetSHA&&r.evidenceSHA===m.evidenceSHA);r.stepOwner=g.number;r.stepOwnerSHA=g.ownerSourceSHA;}
   p.rows.find(r=>r.ordinal===g.marker.ordinal).rect=g.rect;
   const owner={number:g.number,sourceRole:g.sourceRole,ownerSourceSHA:g.ownerSourceSHA,rows:g.members.map(m=>m.ordinal),heldCount:0,rect:g.rect,photos:prior?.photos||[],sourceNativeOwnerProofSHA:s.proofSHA,authoredDetailOrdinal:g.detail.ordinal,authoredComplete:true};
   if(i<0)p.procedures.push(owner);else p.procedures[i]=owner;
   keys.add(k+':'+g.ownerSourceSHA);
  }
  scopes.push({sourceId:s.sourceId,edition:s.edition,page:s.page,nativeSourceSHA:s.nativeSourceSHA,authoredProofSHA:s.proofSHA});
 }
 return {docs,keys,scopes};
}
function extend({catalog,authored,localFigures,priorCross,sourceIndex,observations,packs,assetMaps,manifest,ledger,ledgerSHA,actualDir}){
 const {docs,keys,scopes}=projectAuthoredDocuments(catalog,authored),selected=[...manifest.selected],sourceReceipts=new Map();
 A.equal(ledger.cumulativeQualified,368);A.equal(ledger.priorLedgerSHA,manifest.qualifiedFrozenSHA);
 for(const [key,v] of Object.entries(ledger.actualDispositions)){
  if(v.status!=='independent-qualified')continue;
  const [id,n]=key.split(':'),d=docs.find(x=>x.id===id&&x.sourceSHA===v.sourceSHA),p=d?.pages[+n-1];A.ok(p&&hex(v.beforeSHA)&&hex(v.afterSHA)&&hex(v.receiptSHA)&&hex(v.reviewSHA)&&v.actualNormalSave&&v.actualReopen);
  A.equal(H(fs.readFileSync(v.receipt)),v.receiptSHA);A.equal(H(fs.readFileSync(v.reviewFile)),v.reviewSHA);
  selected.push({key,page:+n,sourceSHA:d.sourceSHA,nativeSourceSHA:p.nativeSourceSHA,actualQualifiedProof:{beforeSHA:v.beforeSHA,afterSHA:v.afterSHA}});
  sourceReceipts.set(key,{nativeSourceSHA:p.nativeSourceSHA,originalSHA:v.beforeSHA});
  for(const owner of p.procedures)keys.add(d.sourceSHA+':'+p.page+':'+owner.ownerSourceSHA);
  scopes.push({sourceId:id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,newQualifiedProofSHA:v.reviewSHA});
 }
 A.equal(selected.length,368);
 const row=(p,m)=>p?.rows.some(x=>x.ordinal===m.ordinal&&x.sourceSHA===m.sourceSHA&&x.targetSHA===m.targetSHA&&x.evidenceSHA===m.evidenceSHA);
 const active=(g,a)=>{const d=docs.find(d=>d.sourceSHA===g.edition),p=d?.pages[a.page-1],o=p?.procedures.find(x=>x.ownerSourceSHA===a.ownerSourceSHA&&x.number===a.number);return p?.nativeSourceSHA===a.nativeSourceSHA&&o?.rows.includes(a.action.ordinal)&&row(p,a.action);};
 const sanitized=structuredClone(priorCross),withdraw=[];
 for(const g of sanitized.groups)if(g.kind==='explicit-original-figure'){
  const invalid=g.actions.filter(a=>!active(g,a));for(const a of invalid){A.ok(keys.has(g.edition+':'+a.page+':'+a.ownerSourceSHA),'unexpected untouched owner changed');withdraw.push({edition:g.edition,figure:g.number,page:a.page,ownerSourceSHA:a.ownerSourceSHA,action:a.action});}
  g.actions=g.actions.filter(a=>active(g,a));
 }
 // Old local proof remains eligible only if its exact action belongs to the
 // projected owner. The base proof is untouched, this overlay can rebind it.
 const local=structuredClone(localFigures);local.groups=local.groups.filter(g=>{const d=docs.find(x=>x.sourceSHA===g.edition),p=d?.pages[g.page-1],o=p?.procedures.find(x=>x.ownerSourceSHA===g.ownerSourceSHA&&x.number===g.number);return !!o&&o.rows.includes(g.action.ordinal)&&row(p,g.action);});
 const result=derive({catalog:{...catalog,documents:docs},index:sourceIndex,observations,packs,assetMaps,selected,actualDir,priorLocal:local,priorCross:sanitized,scopeOwnerKeys:keys,sourceReceipts});
 const valid=docs.flatMap(d=>cross.resolve(result.registry,d,H));A.equal(valid.length,result.registry.groups.length);
 const owners=docs.flatMap(d=>cross.resolveActionOwners(result.registry,d,H,cross.resolve(result.registry,d,H)));A.equal(owners.length,result.registry.actionOwners.length);
 const proof={schema:'manual-post-authored-figure-extension-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,authoredAdmissionSHA:H(JSON.stringify((( {catalogSHA,...content})=>content)(authored))),priorCrossRegistrySHA:H(JSON.stringify(priorCross)),qualifiedLedgerSHA:ledgerSHA,scopes,registry:result.registry};
 return {extension:{...proof,evidenceSHA:H(JSON.stringify(proof))},stats:{...result.stats,scopes:scopes.length,ownerDependencies:keys.size,withdrawn:withdraw,originalGroups:priorCross.groups.length,finalGroups:result.registry.groups.length,finalActionOwners:result.registry.actionOwners.length}};
}
module.exports={projectAuthoredDocuments,extend};
if(require.main===module){
 const [catalogPath,authoredPath,packPath,evidence,manifestPath,ledgerPath,actualDir,out,receipt]=process.argv.slice(2),root=path.join(__dirname,'..');
 const catalog=read(catalogPath),authored=read(authoredPath),files=fs.readdirSync(evidence,{recursive:true}),ledgerBytes=fs.readFileSync(ledgerPath);
 const maps=files.filter(f=>f.endsWith('asset-map.json')).flatMap(f=>{const p=read(path.join(evidence,f));return Array.isArray(p)?p:[];});
 const result=extend({catalog,authored,localFigures:catalog.referenceFigureOwnershipGroups.figures,priorCross:catalog.referenceFigureOwnershipGroups.crossFigures,sourceIndex:read(path.join(root,'builtin-manual-source-index.json')),observations:read(path.join(root,'builtin-equipment-photo-knowledge-index.json')).observations,packs:read(packPath),assetMaps:maps,manifest:read(manifestPath),ledger:JSON.parse(ledgerBytes),ledgerSHA:H(ledgerBytes),actualDir});
 fs.writeFileSync(out,JSON.stringify(result.extension,null,2)+'\n');fs.writeFileSync(receipt,JSON.stringify(result.stats,null,2)+'\n');console.log(JSON.stringify({...result.stats,held:undefined,withdrawn:result.stats.withdrawn.length}));
}
