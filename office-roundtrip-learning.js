(function(root){
 'use strict';
 const M=typeof module==='object'&&module.exports?require('./operation-memory.js'):root.SopOperationMemory,B=typeof module==='object'&&module.exports?require('./batch-evidence.js'):root.SopBatchEvidence,MA=typeof module==='object'&&module.exports?require('./operation-memory-apply.js'):root.SopOperationMemoryApply,T=typeof module==='object'&&module.exports?require('./topic-layout.js'):root.SopTopicLayout;
 const copy=x=>JSON.parse(JSON.stringify(x));
 function plan({review,document,cases,memory,guides,photos,profiles=[]}){
  const sourcePlan=B.plan(document.steps,guides,photos),pairs=new Map(sourcePlan.pairs.map(p=>[p.key,p])),rows=new Map((document.batchReview||[]).map(r=>[r.key,r])),entries=[],held=[],seen=new Map(),verified=new Set(review.verifiedMedia||[]);
  for(const draft of cases){const pair=pairs.get(draft.key)||sourcePlan.pairs.find(p=>p.before.id===draft.before.id&&p.after.id===draft.after.id);
   if(!pair||pair.before.sha!==draft.before.sha||pair.after.sha!==draft.after.sha||!verified.has(pair.before.id)||!verified.has(pair.after.id)||!draft.action?.trim()||!draft.result?.trim()){held.push({key:draft.key,reason:'原圖順序、來源或實際結果不完整'});continue;}
   if(seen.has(pair.key)){const prior=seen.get(pair.key);if(prior.fields.action!==draft.action.trim()||prior.fields.result!==draft.result.trim()){held.push({key:pair.key,reason:'同一操作在修訂文件有不同內容'});prior.conflict=true;}continue;}
   const resolved=M.resolvePair(memory,pair,profiles,rows.get(pair.key));if(!resolved.observation){held.push({key:pair.key,reason:'同一原圖存在衝突的已確認案例，未覆寫'});continue;}
   const fields={action:draft.action.trim(),result:draft.result.trim(),marks:M.collectMarks(pair,document.steps.length===2),provenance:{kind:'office-revision',exportId:review.manifest.exportId,fileSHA:review.revisionSHA}};
   const existing=resolved.lookup,entry={key:pair.key,pair,observation:resolved.observation,fields,expectedRevision:existing.status==='confirmed'?existing.record.revision:existing.status==='revoked'?existing.revision:null};seen.set(pair.key,entry);
  }
  for(const entry of seen.values())if(!entry.conflict)entries.push(entry);
  return {entries,held};
 }
 function preserveTopics(doc){
  const prior=doc.topicDrafts||[],titles=new Map(),steps=new Map();
  const topicKey=t=>t.imageIds?.length?JSON.stringify(t.imageIds):'text:'+t.key;
  for(const t of prior){titles.set(topicKey(t),t.title);for(const s of t.steps||[])if(s.evidence)steps.set(s.evidence,{action:s.action,result:s.result});}
  const rebuilt=T.draftTopics({...doc,topicDrafts:[]});
  for(const t of rebuilt){const title=titles.get(topicKey(t));if(title!==undefined)t.title=title;const old=prior.find(x=>topicKey(x)===topicKey(t)),by=new Map(t.steps.map(x=>[x.evidence,x]));if(old?.steps.length===t.steps.length&&old.steps.every(x=>x.evidence&&by.has(x.evidence)))t.steps=old.steps.map((x,i)=>({...by.get(x.evidence),number:i+1}));for(const s of t.steps){const previous=steps.get(s.evidence);if(previous)Object.assign(s,previous);}t.edited=true;}
  doc.topicDrafts=rebuilt;return doc;
 }
 function applyCommitted(document,entries,records){
  const doc=copy(document),rows=new Map((doc.batchReview||[]).map(r=>[r.key,r])),byId=new Map(doc.steps.map(s=>[s.id,s]));
  if(entries.length!==records.length)throw Error('批次確認回執數量不符');
  for(const [i,entry] of entries.entries()){const p={...entry.pair,before:byId.get(entry.pair.before.id),after:byId.get(entry.pair.after.id)},r=records[i];if(!p.before||!p.after||!r||r.action!==entry.fields.action||r.result!==entry.fields.result)throw Error('批次確認回執與修訂內容不一致');rows.set(p.key,MA.row(p,r,rows.get(p.key)||{}));for(const t of doc.topicDrafts||[])for(const s of t.steps||[])if(s.evidence===p.key){s.action=r.action;s.result=r.result;}}
  doc.batchReview=[...rows.values()];return preserveTopics(doc);
 }
 const api={plan,preserveTopics,applyCommitted};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOfficeRoundtripLearning=api;
})(globalThis);
