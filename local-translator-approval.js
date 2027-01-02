(function(root){
'use strict';
const origin='https://devilbats80224-pixel.github.io',dbName='paperflow-vetted-memory-v1',pref='paperflow.private-corrections.v1.enabled';
const digest=()=>typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:root.SopPhotoReference.digestText;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),key=s=>String(s??'').trim().toLowerCase(),norm=s=>String(s??'').trim().replace(/\s+/gu,' ');
function create(record,q,sha=digest()){
 if(record?.version!==1||record.cleared||!Number.isSafeInteger(record.revision)||q?.revision!==record.revision||q.schema!=='paperflow-local-sop-approved-index-v1'||q.sourceOnly!==true||q.operationAuthority!==false)return null;
 const {digest:stamp,...body}=q;if(!hex(stamp)||sha(JSON.stringify(body))!==stamp||!['terms','explicit','native','automatic'].every(k=>Array.isArray(q[k])))return null;
 try{
 const data=record.data||{};if(q.payloadSHA!==sha(JSON.stringify([data.corrections??'',data.automatic??'',data.glossary??''])))return null;const g=data.glossary?JSON.parse(data.glossary):null,c=data.corrections?JSON.parse(data.corrections):{items:[],reviewedSlots:[]},a=data.automatic?JSON.parse(data.automatic):{rows:[]};
 const targets=new Map(),terms=new Map();
 for(const r of [...(c.items||[]),...(c.reviewedSlots||[]),...(a.rows||[])])if(typeof r.translation==='string')targets.set(sha(r.translation),r.translation);
 if(g)for(const line of g.terms.split(/\r?\n/u)){const m=line.match(/^([^=]+)=(.+)$/u);if(!m)continue;const s=key(m[1]),t=m[2].trim();if(terms.has(s))return null;terms.set(s,t);targets.set(sha(t),t);}
 const pair=(r)=>r&&!r.blocked&&hex(r.targetSHA)&&targets.has(r.targetSHA)?{target:targets.get(r.targetSHA),targetSHA:r.targetSHA,confidence:'local-approved-semantic-reference-only',operationAuthority:false,sourceOnly:true}:null;
 const unique=rows=>rows.length===1?pair(rows[0]):null;
 // Scope is mandatory: a known local phrase is not a universal SOP action.
 function exact({source,scope,owner}={}){if(typeof source!=='string'||!source.trim())return null;
 if(owner){if(owner.sourceSHA!==sha(source))return null;const fields=['schema','edition','page','profile','role','ordinals','sourceSHA','ownerSHA','termsSHA'];if(Object.keys(owner).length!==fields.length||!fields.every(k=>Object.hasOwn(owner,k)))return null;return unique(q.native.filter(r=>fields.every(k=>JSON.stringify(r.owner[k])===JSON.stringify(owner[k]))));}
 if(typeof scope!=='string'||!scope.includes(':'))return null;
 const explicit=q.explicit.filter(r=>r.scope===scope&&[sha(source),sha(norm(source))].includes(r.sourceSHA));if(explicit.length)return unique(explicit);
 return unique(q.automatic.filter(r=>r.key===sha(JSON.stringify(['verified-automatic-phrase-v1',scope,norm(source)]))));
 }
 function term(source,{profile='auto'}={}){const t=terms.get(key(source));if(!t)return null;const rows=q.terms.filter(r=>r.preset===profile&&r.sourceSHA===sha(key(source))&&r.targetSHA===sha(t));const match=unique(rows);return match?{...match,source:key(source),scope:'本機翻譯器已保存術語',origin:'translator-local-shared'}:null;}
 return {version:stamp,revision:record.revision,term,exact,terms:[...terms.keys()].map(s=>term(s)).filter(Boolean)};
 }catch{return null;}
}
async function read(options={}){
 try{const location=options.location??root.location;if(location?.origin!==origin||!/^\/sop-maker\//u.test(location.pathname))return null;const factory=options.factory??root.indexedDB,storage=options.storage??root.localStorage;if(storage?.getItem(pref)==='off'||!factory)return null;
 // Missing database is never created. Older engines without databases()
 // abort the upgrade transaction rather than allocating a shared store.
 if(typeof factory.databases==='function'&&!(await factory.databases()).some(d=>d.name===dbName))return null;
 const db=await new Promise((resolve,reject)=>{const req=factory.open(dbName,1);req.onupgradeneeded=()=>{req.transaction.abort();reject(Error('No existing vetted record'));};req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Local record blocked'));req.onsuccess=()=>resolve(req.result);});
 try{if(!db.objectStoreNames.contains('memory'))return null;return await new Promise((resolve,reject)=>{const tx=db.transaction('memory','readonly'),os=tx.objectStore('memory'),req=os.get('vetted'),index=os.get('sop-approved');let result,projection;req.onsuccess=()=>{result=req.result;};index.onsuccess=()=>{projection=index.result;};tx.oncomplete=()=>resolve(create(result,projection));tx.onerror=tx.onabort=()=>reject(tx.error);});}finally{db.close();}
 }catch{return null;}
}
let current=null,epoch=0;function invalidate(){current=null;epoch++;}
async function refresh(options){const stamp=++epoch;current=null;const next=await read(options);if(stamp===epoch)current=next;return current;}
const api={create,read,refresh,invalidate,get current(){return current;}};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SopLocalTranslatorApproval=api;
})(globalThis);
