/* Evidence-driven logical topics and readable continuation-page planning.
 * No OCR, model, network, or guessed actions. */
(function(root){
'use strict';
const projectionNumbers=new WeakMap();
const projectionNumber=m=>projectionNumbers.get(m);
const core=()=>root.SopCore||(typeof require==='function'?require('./core.js'):null);
const image=s=>s&&s.kind!=='text';
const unique=(v)=>[...new Set(v)];
const observationSegment=(s,n)=>n?.key===JSON.stringify(['photo-observation',s.id,s.sha])&&typeof n.segment==='string'&&n.segment.trim()&&s.note?.includes(n.segment);
const sig=r=>JSON.stringify([r.key,r.basis,r.status,r.source,r.action,r.result]);
const verified=r=>r.status==='memory-confirmed'||r.status==='guide-reference'||r.status==='evidence-draft'&&!!r.action&&!!r.result;
const titleFor=r=>r.topicTitle||r.action?.split(/[。；\n]/u)[0]||'操作畫面待核對';
function draftTopics(doc){
 const steps=doc.steps||[],by=new Map((doc.batchReview||[]).map(r=>[r.beforeId+'>'+r.afterId,r])),topics=[],old=new Map((doc.topicDrafts||[]).map(t=>[t.key,t]));
 for(let i=0;i<steps.length;i++){
  const a=steps[i],b=steps[i+1];if(!image(a)){topics.push({key:'text:'+a.id,title:a.title,imageIds:[],steps:[{number:1,action:a.note||'',result:'',imageIds:[]}],status:'manual'});continue;}
  const r=image(b)?by.get(a.id+'>'+b.id):null;if(!r){if(!topics.some(t=>t.imageIds.includes(a.id))){const observation=(a.batchSourceNotes||[]).find(n=>observationSegment(a,n));topics.push({key:'single:'+a.id,title:observation&&(!a.title||a.title==='操作畫面')?(observation.segment.includes('原廠單張照片用途與限制參考')?'原廠照片用途與限制':'原廠照片比較'):a.title||'操作畫面',imageIds:[a.id],steps:[],status:observation?'reference':'review'});}continue;}
  const status=verified(r)?'evidence':r.status==='photo-reference'?'reference':'review',source=r.source||'',prev=topics.at(-1);
  // Same explicitly identified source and compatible chronological evidence only.
  // A photo reference never implies witnessed execution; unknown separates topics.
  const join=status==='evidence'&&!!source&&prev?.status===status&&prev.source===source&&prev.imageIds.at(-1)===a.id;
  let t=join?prev:{key:'',title:titleFor(r),source,status,imageIds:[a.id],steps:[],signatures:[]};
  if(!join)topics.push(t);
  t.imageIds=unique([...t.imageIds,b.id]);t.signatures.push(sig(r));
  t.steps.push({number:t.steps.length+1,action:r.action||'',result:status==='reference'?((r.result||'原廠方法參考')+'；非現場動作證明'):r.result||'',imageIds:[a.id,b.id],evidence:r.key});
  t.key=t.signatures.join('|');
 }
 const assigned=new Set();return topics.map(t=>{const p=old.get(t.key),firstImageIds=t.imageIds.filter(id=>!assigned.has(id));firstImageIds.forEach(id=>assigned.add(id));const q={...t,firstImageIds};if(!p?.edited)return q;const by=new Map(t.steps.filter(x=>x.evidence).map(x=>[x.evidence,x])),oldRows=p.steps||[],ordered=by.size===t.steps.length&&oldRows.length===t.steps.length&&new Set(oldRows.map(x=>x.evidence)).size===by.size&&oldRows.every(x=>by.has(x.evidence))?oldRows.map(x=>by.get(x.evidence)):t.steps;return {...q,title:p.title,steps:ordered.map((s,i)=>{const prev=s.evidence?oldRows.find(x=>x.evidence===s.evidence):oldRows[i];return {...s,number:i+1,action:prev?.action??s.action,result:prev?.result??s.result};}),edited:true};});
}
function planPages(topic,images,{width,height,minimumScale=.52,measure,gap=18,heading=48}){
 if(!(width>0&&height>heading&&minimumScale>0&&minimumScale<=1&&typeof measure==='function'))throw new Error('Invalid page layout dimensions');
 const src=new Map(images.map(s=>[s.id,s])),pages=[];let page=null;
 const begin=()=>({topicKey:topic.key,title:topic.title,continuation:pages.length>0,steps:[],images:[],heightUsed:heading});
 const finish=()=>{if(page&&(page.images.length||page.steps.length))pages.push(page);page=begin();};
 page=begin();
 const rows=(topic.steps||[]).map((r,i)=>({...r,rowId:r.rowId||'row:'+i})),emitted=new Set();
 const rowText=s=>(s.number>0?String(s.number)+'. ':'')+s.action+(s.result?'；'+s.result:'');
 const need=s=>measure(rowText(s),width)+8;
 function appendRows(row){
  // Preserve the original text and numbering. If a single sentence needs
  // continuation, choose the largest measured fitting prefix, not a fixed
  // character count and never shorten a safety condition.
  if(need(row)<=height-heading){
   if(page.heightUsed+need(row)>height)finish();
   page.steps.push(row);page.heightUsed+=need(row);return;
  }
  const fields=[['action',row.action],['result',row.result]];let part=0;
  for(const [field,value] of fields){let chars=Array.from(value||'');while(chars.length){
   if(page.heightUsed+need({...row,action:'字',result:''})>height)finish();
   let lo=1,hi=chars.length,best=0;while(lo<=hi){const mid=Math.floor((lo+hi)/2),text=chars.slice(0,mid).join(''),q={...row,action:field==='action'?text:'',result:field==='result'?text:'',part:part+1};if(page.heightUsed+need(q)<=height){best=mid;lo=mid+1;}else hi=mid-1;}
   if(!best){finish();if(page.heightUsed+need({...row,action:chars[0],result:''})>height)throw Error('單字也無法依指定版面清楚顯示');continue;}
   const text=chars.splice(0,best).join(''),q={...row,action:field==='action'?text:'',result:field==='result'?text:'',part:++part};page.steps.push(q);page.heightUsed+=need(q);if(chars.length)finish();
  }}
 }
 for(const id of topic.imageIds||[]){
  const s=src.get(id);if(!s)continue;
  const related=rows.filter(x=>x.imageIds?.includes(id)&&!emitted.has(x.rowId));
  const fit=Math.min(width/s.w,1),minimumHeight=s.h*Math.min(fit,minimumScale);
  if(page.images.length&&page.heightUsed+related.reduce((n,x)=>n+need(x),0)+minimumHeight+gap>height)finish();
  for(const row of related){appendRows(row);emitted.add(row.rowId);}
  const available=height-page.heightUsed-gap;
  if(available<minimumHeight&&page.steps.length)finish();
  // Preserve full picture; on an undersized page report required overflow
  // rather than silently shrink beyond the readable floor. Caller can choose
  // a larger page/orientation or a separate full-image continuation.
  const scale=Math.min(fit,Math.max(Math.min(fit,minimumScale),(height-page.heightUsed-gap)/s.h));
  page.images.push({id,scale,width:s.w*scale,height:s.h*scale,numbers:rows.filter(x=>x.imageIds?.includes(id)).map(x=>x.number)});
  page.heightUsed+=s.h*scale+gap;
 }
 for(const row of rows)if(!emitted.has(row.rowId)){appendRows(row);emitted.add(row.rowId);}
 if(page.images.length||page.steps.length)pages.push(page);
 return pages.map((p,i)=>({...p,page:i+1,continuation:i>0,overflow:p.heightUsed>height}));
}
function annotationRole(m){
 const kind=m.observed?.topicRole||m.observed?.role;
 if(kind==='status'||kind==='result'||kind==='visible-result')return 'result';
 if(kind==='control'||kind==='function'||kind==='visible-control')return 'function';
 if(kind==='input'||kind==='action'||kind==='button')return 'action';
 return 'explanation';
}
function topicMedia(topic,doc){
 const C=core(),pairKeys=new Set((topic.steps||[]).map(s=>s.evidence).filter(Boolean)),firstImages=new Set(topic.firstImageIds??topic.imageIds??[]);
 const media=(topic.imageIds||[]).map(id=>doc.steps.find(s=>s.id===id)).filter(Boolean).map(s=>({...s,topicOwnsManual:firstImages.has(s.id),marks:s.marks.filter(m=>pairKeys.has(m.observed?.batchPairKey)||firstImages.has(s.id)&&(!m.observed?.batchPairKey||m.observed?.contextStale===true)).map(m=>({...m,topicMarkId:s.id+":"+m.id,topicRole:annotationRole(m)}))}));
 const all=media.flatMap(s=>s.marks),numbers=C.markNumbers(all);let at=0;
 return media.map(s=>({...s,marks:s.marks.map(m=>{const copy={...m,topicNumber:numbers[at++]};projectionNumbers.set(copy,copy.topicNumber);return copy;})}));
}
function originalSourceMark(m){return m.observed?.source==='source-scoped-ui-state'&&!m.observed.contextStale&&m.observed.batchOriginal===JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});}
// The source may already put a short result fact beside the red box. Do
// not repeat that identical fact in the same event's own explanation.
// Distinct facts and repeated observations in other events stay separate.
function resultBeyondMark(result,text){const fact=String(text||'').trim();return String(result||'').split('；').map(x=>x.trim()).filter(x=>x!==fact).join('；');}
function exportPlan(topic,doc,{width=1120,height=800,measure,separateEvidence=false}={}){
 const C=core(),media=topicMedia(topic,doc),pairMap=new Map((topic.steps||[]).map((x,i)=>[x.evidence,{...x,rowId:'source:'+x.evidence,number:-(i+1),role:'summary'}])),covered=new Set(),annotations=[],resultMarks=new Map();
 // Put the actual observed outcome on the associated after screenshot,
 // rather than repeating it on the operation image. Edited marks remain
 // user-owned and cannot be reassigned as a source explanation.
 if(!separateEvidence)for(const s of media)for(const m of s.marks.filter(C.annotationHasText)){const pair=pairMap.get(m.observed?.batchPairKey);if(pair?.result&&pair.imageIds?.[1]===s.id&&originalSourceMark(m)&&m.topicRole==='result'&&!resultMarks.has(pair.evidence))resultMarks.set(pair.evidence,m.topicMarkId);}
 for(const s of media)for(const m of s.marks.filter(C.annotationHasText)){const pair=pairMap.get(m.observed?.batchPairKey),first=pair&&!covered.has(pair.evidence);if(first)covered.add(pair.evidence);
  const sourceExplained=first&&!separateEvidence&&originalSourceMark(m)&&['action','function'].includes(m.topicRole),resultHere=pair&&resultMarks.get(pair.evidence)===m.topicMarkId,elsewhere=pair&&resultMarks.has(pair.evidence);
  annotations.push({rowId:m.topicMarkId,markId:m.topicMarkId,number:m.topicNumber,action:sourceExplained?pair.action:m.text,result:m.observed?.contextStale?'保留使用者編輯；原圖片順序已變更，請核對適用性。':resultHere?resultBeyondMark(pair.result,m.text):first&&!separateEvidence?(sourceExplained?(elsewhere?'':pair.result):[pair.action,elsewhere?'':pair.result].filter(Boolean).join('；')):'',imageIds:[s.id],role:m.topicRole});}
 const sourceRows=[...pairMap.values()].filter(x=>separateEvidence||!covered.has(x.evidence));for(const s of media){if(!s.topicOwnsManual)continue;let note=s.note||'';for(const n of s.batchSourceNotes||[])if(typeof n.segment==='string'&&note.includes(n.segment)){if(observationSegment(s,n))sourceRows.push({rowId:'observation:'+s.id,number:null,action:n.segment.trim(),result:'',role:'summary',imageIds:[s.id]});note=note.replace(n.segment,'');}if(note.trim())sourceRows.push({rowId:'manual-note:'+s.id,number:null,action:note.trim(),result:s.batchEditedStale?'保留使用者修改的說明；原圖片順序已變更，請核對適用性。':'',role:'summary',imageIds:[s.id]});}
 const normalized=media.map(s=>{const factor=Math.min(1,width/s.w,(height-100)/s.h);return {...s,w:s.w*factor,h:s.h*factor};});
 const rows=[...sourceRows,...annotations],plan=planPages({...topic,steps:rows},normalized,{width,height,measure,minimumScale:.72}),out=[];
 const rowText=r=>(r.number>0?r.number+'. ':'')+r.action+(r.result?'；'+r.result:'');
 const textHeight=rs=>rs.reduce((a,r)=>a+measure(rowText(r),width)+8,0);
 const captionFor=id=>rows.filter(r=>r.imageIds.includes(id));
 for(const p of plan){
  if(!p.images.length){out.push({...p,media:[]});continue;}
  const pageMedia=p.images.map(v=>({...v,step:media.find(s=>s.id===v.id)}));let steps=[...p.steps],existing=new Set(steps.map(x=>x.rowId));
  for(const im of pageMedia)for(const r of captionFor(im.id))if(!existing.has(r.rowId)){steps.push({...r,result:''});existing.add(r.rowId);}
  if(!steps.length)steps=[{number:0,action:'核對本頁原始畫面；未確認的操作不作指令。',result:'',role:'summary',imageIds:pageMedia.map(x=>x.id)}];
  const size=pageMedia.reduce((n,x)=>n+x.height+18,0);
  if(48+textHeight(steps)+size<=height){out.push({...p,steps,media:pageMedia});continue;}
  // When several dense images or too many instructions cannot fit, repeat
  // the immutable original only as separate placements with distinct marks.
  // Every picture page carries its own heading and matching numbered notes.
  for(const im of pageMedia){
   const local=steps.filter(s=>s.imageIds.includes(im.id)),marks=local.filter(s=>!!s.markId),summaries=local.filter(s=>!s.markId);
   const imageCap=Math.min(width/im.step.w,(height-100)/im.step.h,1),idealHeight=im.step.h*imageCap,minHeight=Math.min(idealHeight,height*.66);
   const maxText=height-48-minHeight-18;let chunk=[],chunks=[];
   for(const row of marks){
    const short={...row,result:''};
    if(row.result){out.push({...p,steps:[{...row,role:'summary'}],media:[]});}
    if(chunk.length&&textHeight([...chunk,short])>maxText){chunks.push(chunk);chunk=[];}
    chunk.push(short);
   }
   if(chunk.length)chunks.push(chunk);if(!chunks.length)chunks.push(summaries.length?summaries:[{number:0,action:'核對本頁原始畫面；未確認的操作不作指令。',result:'',role:'summary',imageIds:[im.id]}]);
   if(marks.length&&summaries.length)out.push({...p,steps:summaries,media:[]});
   for(const [ci,c] of chunks.entries()){const area=height-48-textHeight(c)-18,scale=Math.min(imageCap,Math.max(0,area)/im.step.h),selected=new Set(c.filter(x=>x.markId).map(x=>x.markId)),step={...im.step,marks:im.step.marks.filter(m=>selected.has(m.topicMarkId)||(!C.annotationHasText(m)&&ci===0))};
    out.push({...p,steps:c,media:[{...im,width:step.w*scale,height:step.h*scale,scale,step}],overflow:area<minHeight});
   }
  }
 }
 return out.map((p,i)=>({...p,page:i+1,continuation:i>0}));
}
function browserMeasure(text,width,px=19){
 if(typeof document==='undefined')throw Error('Actual browser text measurement required');
 const canvas=browserMeasure.canvas||(browserMeasure.canvas=document.createElement('canvas')),ctx=canvas.getContext('2d');ctx.font=px+'px system-ui, sans-serif';
 let lines=0;for(const line of String(text).split('\n')){let acc='';lines++;for(const c of Array.from(line)){if(acc&&ctx.measureText(acc+c).width>width-24){lines++;acc='';}acc+=c;}}
 return lines*px*1.45;
}
const api={draftTopics,planPages,topicMedia,annotationRole,exportPlan,browserMeasure,projectionNumber};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SopTopicLayout=api;
})(globalThis);
