(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./core.js'):root.SopCore,B=typeof module==='object'&&module.exports?require('./batch-evidence.js'):root.SopBatchEvidence;
 const matched=(s,f)=>s.sha===f.sha&&s.w===f.width&&s.h===f.height;
 const geometry=m=>JSON.stringify([m.kind||'box',m.rect,m.start||null,m.end||null]);
 function row(pair,record,previous={}){
  if(record.status!=='confirmed'||!matched(pair.before,record.before)||!matched(pair.after,record.after))throw Error('已確認案例與目前原圖不符');
  return {...previous,key:pair.key,basis:pair.basis,kind:pair.kind,beforeId:pair.before.id,afterId:pair.after.id,status:'memory-confirmed',action:record.action,result:record.result,source:record.source.kind==='user'?'':record.source.id,memoryKey:record.key,memoryRevision:record.revision};
 }
 function applyMarks(pair,record){
  row(pair,record);let added=0;
  for(const v of record.marks||[]){const s=pair[v.frame];if(!s)continue;
   const {frame,role,...shape}=v,m={...C.copy(shape),id:C.uid()};
   if(C.isArrow(m))m.rect=C.arrowRect(m.start,m.end,s.w,s.h);
   if(!C.validRect(m.rect)||m.label&&!C.validRect(m.label))throw Error('確認案例的標記與目前原圖位置不適用');
   // Never overwrite an existing edited shape, even if the original case
   // had another annotation at exactly this same position.
   if(s.marks.some(old=>geometry(old)===geometry(m)))continue;
   m.observed={source:'user-confirmed-case',memoryKey:record.key,memoryRevision:record.revision,topicRole:role||'explanation'};
   B.rememberMark(m,pair.key);s.marks.push(m);added++;
  }
  return added;
 }
 function revokeRows(doc,key){
  let touched=false;for(const r of doc.batchReview||[]){if(r.status!=='memory-confirmed'||r.memoryKey!==key)continue;r.status='held';r.memoryStale=true;touched=true;}
  return touched;
 }
 const api={row,applyMarks,revokeRows};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemoryApply=api;
})(globalThis);
