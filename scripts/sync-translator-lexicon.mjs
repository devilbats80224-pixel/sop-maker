// Rebuild the public, read-only translator UI dictionary from its actual Git
// source edition. No manual PDF, browser data, local drafts, credentials,
// or provider access is needed. Run only against a verified public commit.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const [repo,commit]=process.argv.slice(2);
if(!repo||!/^([a-f0-9]{40})$/u.test(commit??''))throw Error('Specify existing public translator repo and exact 40-character formal commit.');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const tmp=mkdtempSync(join(root,'.translator-sync-'));
const names=['glossary.mjs','verified-corpus-terms.mjs','relation-browser.mjs','semiconductor-names.mjs','itri-baseline-terms.mjs','process-coverage.mjs','vendor-catalog-terms.mjs','core.mjs','app.mjs'];
const hash=x=>createHash('sha256').update(x).digest('hex');
try{
 const sourceFiles={};
 for(const name of names){const bytes=execFileSync('git',['-C',repo,'show',`${commit}:src/${name}`],{maxBuffer:5_000_000});sourceFiles['src/'+name]=hash(bytes);if(name==='core.mjs'){const parse=bytes.toString().match(/^export function parseGlossary\(s\) \{[\s\S]*?^\}/mu);if(!parse)throw Error('Exact glossary parser shape changed; review current source');writeFileSync(join(tmp,'parse.mjs'),parse[0]);}else if(name==='app.mjs'){const expected=["profileGlossaryRelationRows([['薄膜／電鍍／PM',parseGlossary(defaultTerms('fab'))],['黃光／量測／維修',parseGlossary(defaultTerms('litho'))]])",'...reviewedCorpusRelationRows()',"...semiconductorNames.map(row=>({source:row.english,target:row.chinese,kind:'equipment',context:'廠商名稱',url:row.url}))"];if(!expected.every(v=>bytes.toString().includes(v)))throw Error('Formal dictionary input changed; review its actual three data sources');}else writeFileSync(join(tmp,name),bytes);}
 const dep=name=>import(pathToFileURL(join(tmp,name)).href),{defaultTerms}=await dep('glossary.mjs'),{parseGlossary}=await dep('parse.mjs'),{reviewedCorpusRelationRows}=await dep('verified-corpus-terms.mjs'),{semiconductorNames}=await dep('semiconductor-names.mjs'),{groupRelationRows,profileGlossaryRelationRows,relationProcesses}=await dep('relation-browser.mjs');
 const processes=['通用','黃光','薄膜','蝕刻','清洗','CMP','量測','電鍍','未分類'];
 const rows=[...profileGlossaryRelationRows([['薄膜／電鍍／PM',parseGlossary(defaultTerms('fab'))],['黃光／量測／維修',parseGlossary(defaultTerms('litho'))]]),...reviewedCorpusRelationRows(),...semiconductorNames.map(row=>({source:row.english,target:row.chinese,kind:'equipment',context:'廠商名稱',url:row.url}))];
 const groups=groupRelationRows(rows).map(g=>({source:g.source,target:g.target,processes:g.processes,summary:g.summary,records:g.rows.map(row=>({kind:row.kind,context:row.context,processes:relationProcesses(row),...(row.url?{url:row.url}:{}),...(row.pages?{pages:row.pages}: {})}))}));
 const hosts=new Set(['www.cnfusers.cornell.edu','www.foamtecintlwcc.com','repository.upenn.edu','www.nanofab.utah.edu','wiki.nanofab.ucsb.edu','ncf.uic.edu','web.mit.edu','www.findcompany.com.tw']);
 for(const g of groups){if(!g.source||!g.target||!/[\p{Script=Han}]/u.test(g.target)||g.source.length>200||g.target.length>200)throw Error('Unexpected public lexical pair');for(const r of g.records){if(!['glossary','equipment'].includes(r.kind)||!r.context||r.processes.some(p=>!processes.includes(p))||r.pages&&r.pages.some(p=>!Number.isInteger(p)||p<1))throw Error('Unexpected context data');if(r.url){const u=new URL(r.url);if(u.protocol!=='https:'||!hosts.has(u.hostname)||u.username||u.password||u.searchParams.size)throw Error('Unreviewed source URL; check allowlist and scope first');}}}
 const packageData={schema:'public-translator-dictionary-v1',repo:'devilbats80224-pixel/offline-manual-translator',commit,sourceFiles,processes,rawRows:rows.length,displayScopeRows:groups.reduce((n,g)=>n+g.records.length,0),groupCount:groups.length,processCounts:Object.fromEntries(processes.map(p=>[p,groupRelationRows(rows,{process:p}).length])),groupsSHA256:hash(JSON.stringify(groups)),groups};
 const out='/* Generated from the public verified translation dictionary; see scripts/sync-translator-lexicon.mjs. */\n(function(g){const snapshot='+JSON.stringify(packageData)+';if(typeof module!=="undefined"&&module.exports)module.exports=snapshot;else g.SopTranslatorLexicon=snapshot;})(globalThis);\n';
 writeFileSync(join(root,'translator-lexicon.js'),out);console.log(JSON.stringify({commit,rawRows:packageData.rawRows,visibleScopeRows:packageData.displayScopeRows,uniquePairs:packageData.groupCount,groupsSHA256:packageData.groupsSHA256,processCounts:packageData.processCounts}));
}finally{rmSync(tmp,{recursive:true,force:true});}
