(function(root){
 'use strict';
 const G=typeof module==='object'&&module.exports?require('./guide-action-reference.js'):root.SopGuideActionReference,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x),img=s=>s?.kind!=='text'&&hex(s?.sha)&&typeof s.id==='string',key=(a,b)=>JSON.stringify([a.id,a.sha,b.id,b.sha]);
 const adjacent=(a,b)=>img(a)&&img(b)&&!a.sourceManual&&!b.sourceManual&&!(a.sourceTopicId&&b.sourceTopicId&&a.sourceTopicId!==b.sourceTopicId);
 const observationKey=s=>JSON.stringify(['photo-observation',s.id,s.sha]);
 const pairKeys=steps=>new Set(steps.slice(1).flatMap((b,i)=>adjacent(steps[i],b)?[key(steps[i],b)]:[]));
 function plan(steps,guide,photo){
  const guideRecords=guide?.records||[],photoRecords=photo?.records||[],guideFrames=new Set(guideRecords.flatMap(r=>[r.before,r.after]).map(f=>[f.rawSHA,f.width,f.height].join(':'))),photoFrames=new Set(photoRecords.flatMap(r=>[r.before.assetSHA,r.after.assetSHA])),guidePairs=new Map(guideRecords.map(r=>[r.before.rawSHA+':'+r.after.rawSHA,r])),photoPairs=new Map();
  for(const r of photoRecords){const k=r.before.assetSHA+':'+r.after.assetSHA;photoPairs.set(k,[...(photoPairs.get(k)||[]),r]);}
  const known=new Set(steps.filter(s=>img(s)&&(guideFrames.has([s.sha,s.w,s.h].join(':'))||photoFrames.has(s.sha))).map(s=>s.sha));
  const pairs=[];for(let i=0;i<steps.length-1;i++){const a=steps[i],b=steps[i+1];if(!adjacent(a,b))continue;const k=a.sha+':'+b.sha,gr=guidePairs.get(k),g=gr?G.exact({records:[gr]},a,b):null,p=photoPairs.get(k)||[];
   const kind=g?'guide':p.length===1?'photo':'generic',basis=g?g.record.receiptSHA:p.length===1?JSON.stringify([p[0].sourceSHA,p[0].page,p[0].step,p[0].suggestedActionZh,p[0].translationVerification,...(p[0].sourceLineage?[p[0].sourceLineage]:[])]):'generic-v2:'+((adjacent(b,steps[i+2])&&steps[i+2].sha)||'end');
   pairs.push({key:key(a,b),before:a,after:b,kind,basis,guide:g,photo:p.length===1?p[0]:null});}
  return {known,pairs};
 }
 const content=m=>JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});
 function rememberMark(m,pairKey){m.observed={...m.observed,batchPairKey:pairKey,batchOriginal:content(m)};}
 function rememberNote(step,key,note){if(step.note.includes(note))return false;const segment=(step.note?'\n':'')+note;step.note+=segment;step.batchSourceNotes=[...(step.batchSourceNotes||[]),{key,segment}];return true;}
 function observationNeedsUpdate(step,note){const old=(Array.isArray(step.batchSourceNotes)?step.batchSourceNotes:[]).find(x=>x?.key===observationKey(step)&&typeof x.segment==='string');return old?!(step.batchEditedStale&&!step.note.includes(old.segment))&&old.segment.trimStart()!==note:!!note&&!step.note.includes(note);}
 function setObservationNote(step,note){if(!observationNeedsUpdate(step,note))return false;const k=observationKey(step),old=(Array.isArray(step.batchSourceNotes)?step.batchSourceNotes:[]).find(x=>x?.key===k&&typeof x.segment==='string');if(old){if(!step.note.includes(old.segment)){step.batchEditedStale=true;return true;}step.note=step.note.replace(old.segment,'');step.batchSourceNotes=step.batchSourceNotes.filter(x=>x.key!==k);}if(note)rememberNote(step,k,note);return true;}
 function prune(doc){const live=pairKeys(doc.steps),positions=new Map(doc.steps.map((s,i)=>[s.id,i]));
  if(Array.isArray(doc.batchReview)){for(const r of doc.batchReview){if(!live.has(r.key))continue;const i=positions.get(r.beforeId),witness=r.stateEvidence?.priorWitness;
   // A prior-linked action (e.g. Cancel restores the actual previous record)
   // is not owned by the before/after pair alone. Revoke immediately when
   // its preceding original changes, before generating a new draft or export.
   if(witness!==undefined){const prev=doc.steps[i-1];if(!img(prev)||prev.id!==witness?.id||prev.sha!==witness?.sha){live.delete(r.key);continue;}}
   if(r.kind!=='generic'||r.memoryKey)continue;const following=doc.steps[i+2],basis='generic-v2:'+((adjacent(doc.steps[i+1],following)&&following.sha)||'end');if(r.basis!==basis)live.delete(r.key);
  }doc.batchReview=doc.batchReview.filter(x=>live.has(x.key));}
  for(const s of doc.steps){if(!img(s))continue;if(s.sourceFunction&&s.sourceFunction.imageSHA!==s.sha){delete s.sourceFunction;s.marks=s.marks.filter(m=>{if(m.observed?.source!=='source-scoped-ui-function'||m.observed.functionImageSHA===s.sha)return true;if(m.observed.functionOriginal===m.text)return false;m.observed.contextStale=true;return true;});}const currentObservation=observationKey(s);const stale=(Array.isArray(s.batchSourceNotes)?s.batchSourceNotes:[]).filter(x=>x&&typeof x.segment==='string'&&!live.has(x.key)&&x.key!==currentObservation);for(const n of stale){if(s.note.includes(n.segment))s.note=s.note.replace(n.segment,'');else s.batchEditedStale=true;}if(Array.isArray(s.batchSourceNotes))s.batchSourceNotes=s.batchSourceNotes.filter(x=>live.has(x.key)||x.key===currentObservation);
   s.marks=s.marks.filter(m=>{const k=m.observed?.batchPairKey;if(!k||live.has(k))return true;if(m.observed.batchOriginal===content(m))return false;m.observed.contextStale=true;return true;});
  }return doc;
 }
 // A manual drag may cover unrelated pixels, but never source-owned controls
 // or results. Trust only live, current image identities and source-scoped
 // evidence, not a stale recognition or a coincidentally similar screen.
 function manualSourceProtection(doc,step,validRect){
  if(!img(step)||typeof validRect!=='function')return {regions:[],keys:[]};
  const at=doc.steps.findIndex(x=>x.id===step.id&&x.sha===step.sha),regions=[],keys=[],f=step.sourceFunction,context=f?.placementContext,typed=f?.imageSHA===step.sha&&context?.kind==='current-operation'&&/^[a-f0-9]{64}$/u.test(context.sourceReceiptSHA||'')&&Array.isArray(context.essentialRegions)&&context.essentialRegions.every(validRect)?context:null;
  if(at<0)return {regions,keys};
  for(const row of doc.batchReview||[]){
   if(row.beforeId!==step.id&&row.afterId!==step.id||row.status!=='evidence-draft'||!row.stateEvidence||typeof row.source!=='string'||!row.source||!/^[a-f0-9]{40,64}$/u.test(row.sourceCommit||''))continue;
   const i=doc.steps.findIndex(s=>s.id===row.beforeId),a=doc.steps[i],b=doc.steps[i+1];
   if(!adjacent(a,b)||b.id!==row.afterId||row.key!==key(a,b)||row.basis!=='generic-v2:'+((adjacent(b,doc.steps[i+2])&&doc.steps[i+2].sha)||'end'))continue;
   const witness=row.stateEvidence.priorWitness;if(witness&&(doc.steps[i-1]?.id!==witness.id||doc.steps[i-1]?.sha!==witness.sha))continue;
   const state=at===i?row.stateEvidence.before:at===i+1?row.stateEvidence.after:null;if(!state||!Array.isArray(state.protectedRegions)||!state.protectedRegions.length||state.protectedRegions.some(r=>!validRect(r)))continue;
   const protectedImage=state.darkCanvas?state.facts?.viewerBounds?.rect:null;
   const exactCurrentPair=typed&&row.stateEvidence.before?.method==='verified-source-frame'&&row.stateEvidence.after?.method==='verified-source-frame'&&(row.sourceCommit===f.sourceCommit||row.sourceCommit===f.placementPriorCommit)&&step.marks.some(m=>m.observed?.source==='source-scoped-ui-state'&&m.observed.batchPairKey===row.key&&m.observed.sourceId===row.source&&m.observed.sourceCommit===row.sourceCommit);regions.push(...(exactCurrentPair?typed.essentialRegions:state.protectedRegions),...(validRect(protectedImage)?[protectedImage]:[]));keys.push(row.key);
  }
  if(f?.imageSHA===step.sha&&/^[a-f0-9]{40,64}$/u.test(f.sourceCommit||'')&&Array.isArray(f.protectedRegions)&&f.protectedRegions.length&&f.protectedRegions.every(validRect)){const context=f.placementContext,selected=context?.kind==='current-operation'&&/^[a-f0-9]{64}$/u.test(context.sourceReceiptSHA||'')&&Array.isArray(context.essentialRegions)&&context.essentialRegions.every(validRect)?context.essentialRegions:f.protectedRegions;regions.push(...selected);keys.push('source-function:'+f.sourceCommit+':'+step.sha);}
  return {regions:[...new Map(regions.map(r=>[JSON.stringify(r),r])).values()],keys};
 }
 function width({cores=2,memory=undefined}={}){return Number.isFinite(memory)&&memory<=2?1:cores>=8&&(!Number.isFinite(memory)||memory>=4)?3:cores>=4?2:1;}
 async function pool(items,n,work){let next=0;const out=Array(items.length);await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{for(;;){const i=next++;if(i>=items.length)return;out[i]=await work(items[i],i);}}));return out;}
 function photoNote(r){return '已核對原圖的原廠方法參考（'+r.sourceId+' 第'+r.page+'頁步驟'+r.step+'，'+(r.translationVerification==='reviewed'?'已核對譯文':'建議中文，尚待核對')+'）：'+r.suggestedActionZh+'\n'+(r.publicSummary?'原廠圖說摘要：':'原廠圖說：')+r.before.sourceCaption+' → '+r.after.sourceCaption+'。'+(typeof module==='object'&&module.exports?require('./photo-reference.js'):root.SopPhotoReference).pairRoleExplanation(r.sourceLineage?.pairRole)+'不代表照片中已實際執行操作。';}
 // A verified pair and a verified standalone source can each own a frame.
 // The intervening unsupported adjacency is not another operation or image.
 function exactSourceOwnedFrames(pairs,rows,verified){const out=new Set();for(const p of pairs){
  const row=rows.get(p.key);if(!adjacent(p.before,p.after)||p.key!==key(p.before,p.after)||row?.key!==p.key||row.beforeId!==p.before.id||row.afterId!==p.after.id||!verified.has(p.before.sha)||!verified.has(p.after.sha))continue;
  if(row.status==='evidence-draft'&&row.source&&/^[a-f0-9]{40,64}$/u.test(row.sourceCommit||'')&&row.stateEvidence?.before?.method==='verified-source-frame'&&row.stateEvidence?.after?.method==='verified-source-frame'){for(const s of [p.before,p.after])if(s.marks.some(m=>m.observed?.source==='source-scoped-ui-state'&&m.observed.sourceId===row.source&&m.observed.sourceCommit===row.sourceCommit&&m.observed.batchPairKey===p.key))out.add(s.id);continue;}
  // A genuinely exact reviewed guide may independently establish one
  // original source frame just as a verified state pair can. The unrelated
  // next screenshot is not an additional action needing a fabricated hold.
  // Require the live exact guide receipt, source bytes and actual retained
  // original mark; the row status by itself grants no source authority.
  const r=p.kind==='guide'&&row.status==='guide-reference'&&p.guide?.record,g=r&&G.exact({records:[r]},p.before,p.after);if(!g||row.source!==r.sourceId||row.basis!==r.receiptSHA||p.basis!==r.receiptSHA||!hex(r.receiptSHA)||! /^[a-f0-9]{40,64}$/u.test(r.sourceCommit||''))continue;
  for(const s of [p.before,p.after])if(s.marks.some(m=>m.observed?.source==='exact-reviewed-guide'&&!m.observed.contextStale&&m.observed.sourceId===r.sourceId&&m.observed.sourceCommit===r.sourceCommit&&m.observed.sourceReceiptSHA===r.receiptSHA&&m.observed.batchPairKey===p.key&&m.observed.batchOriginal===content(m)&&g.candidates.some(c=>c.imageSHA===s.sha&&c.key===m.observed.autoDraftKey&&c.text===m.text&&['x','y','w','h'].every(k=>c.rect[k]===m.rect[k]))))out.add(s.id);
 }return out;}
 // Exact pair actions and independently verified visible fields may own
 // disjoint parts of one raw source. A paired frame is not a blanket
 // suppression of actual independent UI evidence. Never replace or duplicate
 // one existing owner; preserve user edits/dismissals and all related controls.
 function disjointExactSourceFunctions(step,q,ownedPairs,verified){
  const same=(a,b)=>a&&b&&['x','y','w','h'].every(k=>a[k]===b[k]),overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
  if(!img(step)||!verified.has(step.sha)||!q?.placementContext||q.placementContext.kind!=='current-operation'||!hex(q.placementContext.sourceReceiptSHA)||!Array.isArray(q.marks)||!ownedPairs.length)return null;
  const pairTargets=[],guideOwners=[];for(const {pair:p,row}of ownedPairs){
   if(!adjacent(p.before,p.after)||p.key!==key(p.before,p.after)||row?.key!==p.key||row.beforeId!==p.before.id||row.afterId!==p.after.id||![p.before,p.after].includes(step)||!verified.has(p.before.sha)||!verified.has(p.after.sha))return null;
   if(p.kind==='guide'&&row.status==='guide-reference'){
    const r=p.guide?.record,g=r&&G.exact({records:[r]},p.before,p.after);
    if(!g||r.sourceCommit!==q.sourceCommit||row.source!==r.sourceId||row.basis!==r.receiptSHA||p.basis!==r.receiptSHA)return null;
    for(const c of g.candidates.filter(v=>v.imageSHA===step.sha)){
     pairTargets.push({text:c.text,rect:c.rect});
     for(const m of step.marks.filter(m=>m.observed?.autoDraftKey===c.key&&m.observed.source==='exact-reviewed-guide'&&m.observed.sourceId===r.sourceId&&m.observed.sourceCommit===r.sourceCommit&&m.observed.sourceReceiptSHA===r.receiptSHA&&m.observed.batchPairKey===p.key&&m.observed.batchOriginal===content(m)&&m.text===c.text&&same(m.rect,c.rect)&&m.autoFontSize===true)){
      guideOwners.push({markId:m.id,imageSHA:step.sha,key:c.key,sourceId:r.sourceId,sourceCommit:r.sourceCommit,sourceReceiptSHA:r.receiptSHA,pairKey:p.key,text:c.text,rect:c.rect});
     }
    }
   }else if(row.status==='evidence-draft'&&row.sourceCommit===q.sourceCommit&&row.stateEvidence?.before?.method==='verified-source-frame'&&row.stateEvidence?.after?.method==='verified-source-frame'){
    for(const m of step.marks.filter(m=>m.observed?.source==='source-scoped-ui-state'&&m.observed.sourceId===row.source&&m.observed.sourceCommit===row.sourceCommit&&m.observed.batchPairKey===p.key&&m.observed.batchOriginal===content(m)))pairTargets.push({text:m.text,rect:m.rect});
   }else return null;
  }
  const blocked=[...pairTargets.map(t=>t.rect),...step.marks.filter(m=>m.shapeVisible!==false).map(m=>m.rect)],marks=q.marks.filter(m=>m.imageSHA===step.sha&&m.physicalControl===true&&q.placementTargets?.some(t=>t.text===m.text&&t.instruction===m.instruction&&same(t.rect,m.rect))&&q.placementContext.essentialRegions?.some(r=>same(r,m.rect))&&!step.dismissedAutoDraftKeys?.includes(m.key)&&!step.marks.some(x=>x.observed?.autoDraftKey===m.key)&&!blocked.some(r=>overlap(r,m.rect)));
  return {marks,pairTargets,guideOwners};
 }
 function independentExactSourceFrame(s,verified,pairOwned){return verified.has(s.sha)&&(pairOwned.has(s.id)||s.sourceFunction?.imageSHA===s.sha&&s.marks.some(m=>m.observed?.source==='source-scoped-ui-function'&&m.observed.functionImageSHA===s.sha&&m.observed.sourceId===s.sourceFunction.source&&m.observed.sourceCommit===s.sourceFunction.sourceCommit));}
 const api={plan,key,adjacent,pairKeys,observationKey,exactSourceOwnedFrames,disjointExactSourceFunctions,independentExactSourceFrame,observationNeedsUpdate,setObservationNote,rememberMark,rememberNote,prune,manualSourceProtection,width,pool,photoNote};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopBatchEvidence=api;
})(globalThis);
