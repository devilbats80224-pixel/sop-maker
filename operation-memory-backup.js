(function(root){
 'use strict';
 const schema='sop-maker-complete-local-backup-v1';
 const legacyNames=['builtin-manual-source-index.json','builtin-manual-knowledge-index.json','guide-action-index.json','ui-form-reference-index.json','translator-lexicon.js'];
 const previousNames=[...legacyNames,'builtin-formal-guide-knowledge-index.json'];
 const names=[...previousNames,'builtin-equipment-photo-knowledge-index.json'];
 const allowed=new Set(names);
 const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/u.test(x);
 const counts=(doc,extras=[],memory)=>({documents:1+extras.length,images:[doc,...extras.map(x=>x.document)].reduce((n,d)=>n+[...d.steps,...d.trash].filter(s=>s.kind!=='text').length,0),trash:[doc,...extras.map(x=>x.document)].reduce((n,d)=>n+d.trash.length,0),terms:[doc,...extras.map(x=>x.document)].reduce((n,d)=>n+(d.lexicon||[]).length,0),cases:memory?.records.length||0,revisions:memory?.records.reduce((n,r)=>n+r.history.length,0)||0,disabled:memory?.disabledKeys?.length||0});
 async function digest(text){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');}
 function savedRows(values){if(!Array.isArray(values))throw Error('備份的其他手冊格式不符');const seen=new Set();return values.map(x=>{if(typeof x?.key!=='string'||!x.key.length||x.key==='current'||seen.has(x.key)||!x.document)throw Error('備份的其他手冊識別重複或不正確');seen.add(x.key);return {key:x.key,document:x.document};});}
 async function snapshots(fetcher=fetch){
  const results=await Promise.all(names.map(async name=>{try{const r=await fetcher(name,{cache:'force-cache'});if(!r.ok)throw Error('missing');const content=await r.text();return {name,sha:await digest(content),content};}catch{return {name,missing:true};}}));
  let release=null,releaseMismatch=[];try{const r=await fetcher('release.json',{cache:'force-cache'});if(r.ok){const data=await r.json();if(typeof data.commit==='string'&&/^[0-9a-f]{40}$/u.test(data.commit)){releaseMismatch=results.filter(x=>!x.missing&&data.assets?.[x.name]!==x.sha).map(x=>x.name);if(!releaseMismatch.length&&!results.some(x=>x.missing))release=data.commit;}}}catch{}
  return {release,releaseMismatch,assets:results.filter(x=>!x.missing),missing:results.filter(x=>x.missing).map(x=>x.name)};
 }
 function compose(doc,extras,memory,publicSnapshot,view={},localComplete=true){
  const rows=savedRows(extras||[]);return {...doc,operationMemory:memory||undefined,savedDocuments:rows,backupMeta:{schema,localComplete,createdAt:new Date().toISOString(),counts:counts(doc,rows,memory),publicSnapshot,view:{activeId:typeof view.activeId==='string'?view.activeId:null}}};
 }
 async function inspect(raw){
  if(raw.backupMeta===undefined)return {document:raw,extras:[],memory:raw.operationMemory||null,view:{}};
  const b=raw.backupMeta,extras=savedRows(raw.savedDocuments||[]);if(b?.schema!==schema||!Array.isArray(b.publicSnapshot?.assets)||!Array.isArray(b.publicSnapshot?.missing))throw Error('完整備份格式不符');
  const seen=new Set();for(const a of b.publicSnapshot.assets){if(!allowed.has(a?.name)||seen.has(a.name)||typeof a.content!=='string'||!hex(a.sha)||await digest(a.content)!==a.sha)throw Error('共用知識快照校驗不一致；原資料未變更');seen.add(a.name);}
  for(const name of b.publicSnapshot.missing){if(!allowed.has(name)||seen.has(name))throw Error('共用知識快照清單不正確');seen.add(name);}if(seen.size!==allowed.size&&![legacyNames,previousNames].some(list=>seen.size===list.length&&list.every(n=>seen.has(n))))throw Error('共用知識快照清單不完整');
  const document={...raw};delete document.backupMeta;delete document.savedDocuments;delete document.operationMemory;
  const actual=counts(document,extras,raw.operationMemory);for(const k of Object.keys(actual))if(actual[k]!==b.counts?.[k])throw Error('備份內容筆數不符；原資料未變更');
  // Snapshots are inert archival references only. Never install imported
  // public JSON/JS or change the runtime's trusted source index.
  return {document,extras,memory:raw.operationMemory||null,view:b.view||{},localComplete:b.localComplete!==false,archive:{release:b.publicSnapshot.release,assets:b.publicSnapshot.assets.map(a=>({name:a.name,sha:a.sha})),missing:b.publicSnapshot.missing}};
 }
 const api={schema,names,counts,compose,inspect,snapshots};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemoryBackup=api;
})(globalThis);
