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
  const r=image(b)?by.get(a.id+'>'+b.id):null;if(!r){if(!topics.some(t=>t.imageIds.includes(a.id))){
   // Genuine horizontal views of the same source table row form the
   // result's existing topic, not a second operation or unrelated slide.
   // Keep chronological evidence unchanged; present actual columns left to right.
   const fseg=a.sourceFunction,seg=fseg?.imageSHA===a.sha&&fseg.placementTargets?.find(q=>q.sourceResultProof?.kind==='source-result-row-visible-segment'&&q.sourceResultProof.sourceFrameSHA===a.sha),sp=seg?.sourceResultProof,base=sp&&steps.find(s=>s.sha===sp.originalResultFrameSHA),bp=base&&base.sourceFunction?.imageSHA===base.sha&&base.sourceFunction.placementTargets?.find(x=>x.sourceResultProof?.kind==='latest-source-result-row'&&x.sourceResultProof.sourceFrameSHA===base.sha)?.sourceResultProof,host=base&&topics.find(t=>t.imageIds.includes(base.id));
   if(sp&&bp&&host&&!old.get(host.key)?.edited&&!a.note?.trim()&&a.marks.every(m=>m.observed?.source==='source-scoped-ui-function'&&m.observed.functionGeometry===core().teachingSnapshot(m))&&sp.monthType===bp.monthType&&sp.mode===bp.mode&&sp.barcode===bp.barcode&&sp.sourceTableProof?.rowOrdinal===bp.sourceTableProof?.rowOrdinal){host.imageIds.splice(host.imageIds.indexOf(base.id),0,a.id);continue;}

   const observation=(a.batchSourceNotes||[]).find(n=>observationSegment(a,n)),f=a.sourceFunction,sourceFunction=f?.imageSHA===a.sha&&a.marks.some(m=>m.observed?.source==='source-scoped-ui-function'&&m.observed?.functionImageSHA===a.sha);
   const group=sourceFunction&&typeof f.topicGroup==='string'&&/^[a-z0-9-]{1,64}$/.test(f.topicGroup)&&a.title===f.title&&!a.note?.trim()&&a.marks.every(m=>m.observed?.source==='source-scoped-ui-function'&&m.observed.functionImageSHA===a.sha&&m.observed.sourceId===f.source&&m.observed.sourceCommit===f.sourceCommit&&m.observed.functionOriginal===m.text)?JSON.stringify([f.source.split('/')[0],f.sourceCommit,f.topicGroup]):null,prev=topics.at(-1),key='single:'+a.id;
   // Related source functions share a teaching topic only by an explicit,
   // source-scoped group and adjacent verified images. A shared title alone
   // never implies a relationship, and manually authored content stays apart.
   const join=group&&prev?.sourceFunctionGroup===group&&prev.title===a.title&&prev.imageIds.at(-1)===steps[i-1]?.id&&!old.get(prev.key)?.edited&&!old.get(key)?.edited;
   if(join){prev.imageIds.push(a.id);prev.key='functions:'+prev.imageIds.join('>');}
   else topics.push({key,title:observation&&(!a.title||a.title==='操作畫面')?(observation.segment.includes('原廠單張照片用途與限制參考')?'原廠照片用途與限制':'原廠照片比較'):a.title||'操作畫面',imageIds:[a.id],steps:[],status:observation?'reference':sourceFunction?'evidence':'review',...(group?{sourceFunctionGroup:group}:{})});
  }continue;}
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
 // Source-authenticated optional workflow may use the same actual frame in a separate
 // topic with only its relevant control, never as another mandatory step of the
 // original successful operation. Both source and actual next result must exist.
 for(const a of steps){if(!image(a)||a.note?.trim()||!a.sourceFunction)continue;const f=a.sourceFunction,scope=currentTeachingScope(a);if(!scope)continue;for(const m of a.marks){const q=sourceTeachingTarget(a,m);if(q?.branch!=='separate-operation'||!q.targetFrameSHA||q.targetReceiptSHA!==scope.sourceReceiptSHA)continue;const b=steps.find(s=>s.sha===q.targetFrameSHA),g=b?.sourceFunction;if(!b||g?.imageSHA!==b.sha||g.sourceCommit!==f.sourceCommit||g.topicGroup!==q.targetTopicGroup||g.placementContext?.sourceReceiptSHA!==q.targetReceiptSHA)continue;const t=topics.find(t=>t.imageIds[0]===b.id);if(!t||old.get(t.key)?.edited||t.sourceTeachingBranchImages?.[a.id])continue;t.imageIds.unshift(a.id);t.sourceTeachingBranchImages={...(t.sourceTeachingBranchImages||{}),[a.id]:{id:m.id,targetFrameSHA:b.sha,topicGroup:q.targetTopicGroup}};}}
 const assigned=new Set();return topics.map(t=>{const p=old.get(t.key),firstImageIds=t.imageIds.filter(id=>!assigned.has(id));firstImageIds.forEach(id=>assigned.add(id));const q={...t,firstImageIds};if(!p?.edited)return q;const by=new Map(t.steps.filter(x=>x.evidence).map(x=>[x.evidence,x])),oldRows=p.steps||[],ordered=by.size===t.steps.length&&oldRows.length===t.steps.length&&new Set(oldRows.map(x=>x.evidence)).size===by.size&&oldRows.every(x=>by.has(x.evidence))?oldRows.map(x=>by.get(x.evidence)):t.steps;return {...q,title:p.title,steps:ordered.map((s,i)=>{const prev=s.evidence?oldRows.find(x=>x.evidence===s.evidence):oldRows[i];return {...s,number:i+1,action:prev?.action??s.action,result:prev?.result??s.result};}),edited:true};});
}
function planTextPages(topic,{width,height,measure,heading=48}){
 if(!(width>0&&height>heading&&typeof measure==='function'))throw new Error('Invalid page layout dimensions');
 const pages=[];let page=null;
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
 for(const row of rows)if(!emitted.has(row.rowId)){appendRows(row);emitted.add(row.rowId);}
 if(page.images.length||page.steps.length)pages.push(page);
 return pages.map((p,i)=>({...p,page:i+1,continuation:i>0,overflow:p.heightUsed>height}));
}
function planPages(topic,images,{width,height,measure,gap=18,heading=48}){
 if(!(width>0&&height>heading&&typeof measure==='function'))throw Error('Invalid page layout dimensions');
 const src=new Map(images.map(s=>[s.id,s])),media=(topic.imageIds||[]).map(id=>src.get(id)).filter(Boolean).map(s=>({...s,marks:s.marks||[]}));
 return jointImagePages(topic,media,(topic.steps||[]).map((r,i)=>({...r,rowId:r.rowId||'row:'+i})),{width,height,measure,gap,heading}).map(({media,...p})=>p);
}

function annotationRole(m){
 const kind=m.observed?.topicRole||m.observed?.role;
 if(kind==='status'||kind==='result'||kind==='visible-result')return 'result';
 if(kind==='control'||kind==='function'||kind==='visible-control')return 'function';
 if(kind==='input'||kind==='action'||kind==='button')return 'action';
 return 'explanation';
}
// Source evidence is a full audit trail; teaching is a separate, read-only
// projection. Only explicitly classified, unchanged source rows can be compacted.
function compactSOPTopic(topic,doc){
 if(topic.edited||topic.status!=='evidence'||!topic.steps?.length)return topic;
 const raw=new Map((doc.batchReview||[]).map(r=>[r.key,r])),images=(topic.imageIds||[]).map(id=>doc.steps.find(s=>s.id===id)).filter(Boolean);
 const rows=topic.steps.map(s=>({s,r:raw.get(s.evidence)}));
 if(rows.some(({s,r})=>r?.status!=='evidence-draft'||r.source!==topic.source||r.action!==s.action||r.result!==s.result||r.presentation?.schema!=='source-presentation-v1'||!['preparation','execution','reset','support'].includes(r.presentation.kind)||!['before','after','both'].includes(r.presentation.keep)||typeof r.presentation.group!=='string'))return topic;
 // Never drop a hand-written note, a manually authored mark or any edited
 // annotation. The original document and all transition evidence stay intact.
 if(images.some(s=>s.note?.trim()||s.batchEditedStale||s.marks.some(m=>!originalSourceMark(m))))return topic;
 const projected=[],rules=new Map(),ids=new Set();
 for(let i=0;i<rows.length;i++){
  const {s,r}=rows[i],p=r.presentation;let selected=s.imageIds;
  if(p.kind==='preparation'){
   let j=i;while(j+1<rows.length&&rows[j+1].r.presentation.kind==='preparation'&&rows[j+1].r.presentation.group===p.group&&rows[j].r.afterId===rows[j+1].r.beforeId)j++;
   // A partially captured form is not described as complete or omitted.
   const next=rows[j+1]?.r;if(next?.presentation.kind!=='execution'||next.presentation.group!==p.group||rows[j].r.afterId!==next.beforeId)return topic;
   const last=rows[j];selected=[last.r.afterId];projected.push({...last.s,action:last.r.presentation.action??last.s.action,result:'',imageIds:selected});rules.set(last.s.evidence,{preparation:true,text:last.r.presentation.action??last.s.action});selected.forEach(id=>ids.add(id));i=j;continue;
  }
  if(p.keep==='before')selected=[r.beforeId];if(p.keep==='after')selected=[r.afterId];
  if(!selected.length)return topic;
  projected.push({...s,action:typeof p.action==='string'?p.action:s.action,result:typeof p.result==='string'?p.result:s.result,imageIds:selected});rules.set(s.evidence,{omitStatus:p.omitStatus===true});selected.forEach(id=>ids.add(id));
 }
 return {...topic,imageIds:topic.imageIds.filter(id=>ids.has(id)),firstImageIds:(topic.firstImageIds||topic.imageIds).filter(id=>ids.has(id)),steps:projected,presentationRules:rules};
}
const projectedSourceMarks=new WeakSet();
// Explicit source roles can order current input/result fields and distinguish
// optional branches from the current sequence. Only the original unchanged
// mark in its exact source frame may use that proof. User revisions stay intact.
function currentTeachingScope(step){const f=step.sourceFunction,t=f?.teachingScope,c=f?.placementContext;return t&&f.imageSHA===step.sha&&t.sourceFrameSHA===step.sha&&c&&t.sourceReceiptSHA===c.sourceReceiptSHA&&Array.isArray(t.marks)?t:null;}
function sourceTeachingTarget(step,m){const C=core(),f=step.sourceFunction,t=currentTeachingScope(step),same=(a,b)=>a&&b&&['x','y','w','h'].every(k=>a[k]===b[k]),o=m.observed;if(!t||C.markNumberMode(m)!=='auto'||o?.contextStale||o?.sourceCommit!==f.sourceCommit)return null;const owned=o.source==='source-scoped-ui-function'&&o.sourceId===f.source&&o.functionImageSHA===step.sha&&o.functionOriginal===m.text&&o.functionGeometry===C.teachingSnapshot(m)||o.source==='source-scoped-ui-state'&&o.batchOriginal===C.teachingSnapshot(m);if(!owned)return null;const a=t.marks.filter(q=>q.text===m.text&&same(q.rect,m.rect));return a.length===1?a[0]:null;}
function sourceTeachingMarks(step,marks,branch){
 const t=currentTeachingScope(step);if(!t)return marks;
 const rows=marks.map(m=>({m,q:sourceTeachingTarget(step,m)}));if(t.ordered&&rows.every(v=>v.q&&Number.isInteger(v.q.rank))&&new Set(rows.map(v=>v.q.rank)).size===rows.length)rows.sort((a,b)=>a.q.rank-b.q.rank);
 return rows.flatMap(({m,q})=>{if(branch)return q?.branch==='separate-operation'&&m.id===branch.id&&q.targetFrameSHA===branch.targetFrameSHA&&q.targetTopicGroup===branch.topicGroup?[m]:[];if(q?.branch==='not-current-operation'||q?.branch==='separate-operation')return [];if(q?.branch!=='optional')return [m];const copy={...m,numberMode:'none',topicRole:'explanation'};projectedSourceMarks.add(copy);return [copy];});
}
function topicMedia(topic,doc){
 const C=core(),pairKeys=new Set((topic.steps||[]).map(s=>s.evidence).filter(Boolean)),firstImages=new Set(topic.firstImageIds??topic.imageIds??[]),emittedPreparation=new Set();
 const media=(topic.imageIds||[]).map(id=>doc.steps.find(s=>s.id===id)).filter(Boolean).map(s=>({...s,topicOwnsManual:firstImages.has(s.id),marks:s.marks.filter(m=>topic.sourceTeachingBranchImages?.[s.id]?.id===m.id||pairKeys.has(m.observed?.batchPairKey)||firstImages.has(s.id)&&(!m.observed?.batchPairKey||m.observed?.contextStale===true)).flatMap(m=>{const rule=topic.presentationRules?.get(m.observed?.batchPairKey),row=topic.steps.find(r=>r.evidence===m.observed?.batchPairKey);if(rule&&!row?.imageIds.includes(s.id))return [];const role=annotationRole(m);if(rule?.omitStatus&&role==='result')return [];const q={...m,topicMarkId:s.id+":"+m.id,topicRole:rule?.preparation?'action':role};if(rule?.preparation){const key=s.id+':'+m.observed.batchPairKey+':'+JSON.stringify(m.rect)+':'+m.text;if(emittedPreparation.has(key))return [];emittedPreparation.add(key);const group=s.marks.filter(a=>a.observed?.batchPairKey===m.observed.batchPairKey),row=doc.batchReview?.find(a=>a.key===m.observed.batchPairKey),before=doc.steps.find(a=>a.id===row?.beforeId),input=before?.marks.filter(a=>a.observed?.batchPairKey===m.observed.batchPairKey&&a.observed?.topicRole==='input'&&JSON.stringify(a.rect)===JSON.stringify(m.rect));q.text=group.length>1?(input?.length===1?input[0].text:m.text):rule.text;if(q.label&&q.text.length>m.text.length){const size=C.labelSize(q.text,s.w,s.h,q,q.label.w);if(size.h>q.label.h)q.label=null;}if(originalSourceMark(m)&&m.autoFontSize===true)q.observed={...q.observed,batchOriginal:C.teachingSnapshot(q)};projectedSourceMarks.add(q);}return [q];})}));
 const ordered=media.map(s=>({...s,marks:sourceTeachingMarks(s,s.marks,topic.sourceTeachingBranchImages?.[s.id])})),all=ordered.flatMap(s=>s.marks),numbers=C.markNumbers(all);let at=0;
 return ordered.map(s=>({...s,marks:s.marks.map(m=>{const copy={...m,topicNumber:numbers[at++]};projectionNumbers.set(copy,copy.topicNumber);if(projectedSourceMarks.has(m))projectedSourceMarks.add(copy);return copy;})}));
}
function originalSourceMark(m){return projectedSourceMarks.has(m)||m.observed?.source==='source-scoped-ui-state'&&!m.observed.contextStale&&m.observed.batchOriginal===JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});}
// The source may already put a short result fact beside the red box. Do
// not repeat that identical fact in the same event's own explanation.
// Distinct facts and repeated observations in other events stay separate.
function resultBeyondMark(result,text){const fact=String(text||'').trim();return String(result||'').split('；').map(x=>x.trim()).filter(x=>x!==fact).join('；');}
// The picture and its associated notes form one placement. Plan them together
// before committing a page, using actual measured text and the uncropped
// source aspect. Extra pages are useful only when they improve legibility.
// Consecutive figures in one teaching topic can share horizontal space if
// their independently measured full-page image scale stays unchanged. Work
// from each image's actual width and measured local notes, not source aspect,
// device type or a fixed screenshot count. A repeated continuation or an
// existing vertical group is kept intact.
function parallelImagePages(pages,{width,height,measure,heading,gap}){
 const counts=new Map();for(const p of pages)for(const m of p.media)counts.set(m.id,(counts.get(m.id)||0)+1);
 const rowText=r=>(r.number>0?r.number+'. ':'')+r.action+(r.result?'；'+r.result:'');
 const notes=(p,w)=>p.steps.reduce((n,r)=>n+measure(rowText(r),w)+8,0);
 const minWidth=p=>{
  if(p.media.length!==1||counts.get(p.media[0].id)!==1)return null;
  const m=p.media[0],fit=w=>heading+notes(p,w)+m.height+gap<=height+1e-7;
  let lo=Math.max(1,m.width),hi=width;if(lo>hi||!fit(hi))return null;
  for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(fit(mid))hi=mid;else lo=mid;}
  return hi;
 };
 const result=[];
 for(let i=0;i<pages.length;){
  let end=i,minimum=[],total=0;
  for(let j=i;j<pages.length;j++){const m=minWidth(pages[j]);if(m===null||total+m+(minimum.length?gap:0)>width+1e-7)break;minimum.push(m);total+=m+(minimum.length>1?gap:0);end=j+1;}
  if(minimum.length<2){result.push(pages[i++]);continue;}
  const group=pages.slice(i,end),extra=Math.max(0,width-total)/minimum.length;let x=0;
  const columns=group.map((p,k)=>{const w=minimum[k]+extra,col={x,width:w,steps:p.steps,media:p.media};x+=w+gap;return col;});
  const heightUsed=heading+Math.max(...columns.map((c,k)=>notes(group[k],c.width)+c.media[0].height+gap));
  if(heightUsed>height+1e-7){result.push(pages[i++]);continue;}
  result.push({...group[0],steps:group.flatMap(p=>p.steps),images:group.flatMap(p=>p.images),media:group.flatMap(p=>p.media),columns,heightUsed});i=end;
 }
 return result;
}
function jointImagePages(topic,media,rows,{width,height,measure,heading=48,gap=18}){
 const rowText=r=>(r.number>0?r.number+'. ':'')+r.action+(r.result?'；'+r.result:'');
 const measured=txt=>{if(!measureCache.has(txt))measureCache.set(txt,measure(txt,width));return measureCache.get(txt);};
 const textHeight=rs=>rs.reduce((n,r)=>n+measured(rowText(r))+8,0);
 const maxBody=height-heading-gap,pages=[],measureCache=new Map();
 const page=()=>({topicKey:topic.key,title:topic.title,steps:[],images:[],media:[],heightUsed:heading});
 let active=page();
 const flush=()=>{if(active.steps.length||active.media.length){pages.push(active);active=page();}};
 const line=Math.max(1,measured('字'));
 // Split by actual measured line length, then rejoin on the same page. This
 // keeps a normal row editable intact, but allows an exceptional long row
 // to continue with the same original picture and stable object identity.
 function atomsFor(rs){
  const out=[];
  for(const r of rs){
   for(const field of ['action','result']){
    const chars=Array.from(r[field]||'');
    for(let start=0;start<chars.length;){
     let lo=start+1,hi=chars.length,best=lo;
     while(lo<=hi){const mid=(lo+hi)>>1,q={...r,action:field==='action'?chars.slice(start,mid).join(''):'',result:field==='result'?chars.slice(start,mid).join(''):''};if(measured(rowText(q))<=line){best=mid;lo=mid+1;}else hi=mid-1;}
     out.push({row:r,field,text:chars.slice(start,best).join('')});start=best;
    }
   }
   if(!r.action&&!r.result)out.push({row:r,field:'action',text:''});
  }
  return out;
 }
 function joined(atoms,originals,start,end){const out=[];for(let i=start;i<end;i++){const a=atoms[i],last=out.at(-1);if(last?.rowId===a.row.rowId)last[a.field]+=a.text;else out.push({...a.row,action:a.field==='action'?a.text:'',result:a.field==='result'?a.text:''});}
  return out.map(r=>{const a=originals.get(r.rowId);return a&&r.action===a.action&&r.result===a.result?a:r;});
 }
 const ids=new Set(media.map(s=>s.id)),owned=new Map(media.map(s=>[s.id,[]]));
 for(const r of rows){const id=(r.imageIds||[]).find(x=>ids.has(x))||media[0]?.id;if(id)owned.get(id).push(r);}
 // Intentionally text-only authored topics are the only pages without media.
 if(!media.length)return planTextPages(topic,{width,height,measure,heading}).map(p=>({...p,media:[]}));
 const rowPanelGroup=s=>s.sourceFunction?.essentialPanelSource&&s.sourceFunction?.placementTargets?.find(q=>q.sourceResultProof?.kind==='source-result-row-visible-segment')?.sourceResultProof.originalResultFrameSHA;
 // All genuine supplemental views of one record belong on a single
 // readable panel page when the measured source/text fits. Evaluate the
 // actual possible column arrangements and one common scale: no fixed
 // count, no per-strip stretch and no repeated source viewport background.
 function sourceRowPanelPage(group){
  const local=group.map(s=>owned.get(s.id)),n=group.length;if(n<2||local.some(r=>!r?.length))return null;let best=null;
  for(let k=1;k<=n;k++){const colWidth=(width-gap*(k-1))/k;if(!(colWidth>0))break;const groups=[];for(let i=0;i<k;i++){const start=Math.floor(i*n/k),end=Math.floor((i+1)*n/k),ss=group.slice(start,end),rr=local.slice(start,end).flat();const noteHeight=rr.reduce((v,r)=>v+measure(rowText(r),colWidth)+8,0),h=ss.reduce((v,s)=>v+s.h,0),available=height-heading-noteHeight-gap*ss.length;if(!(available>0)){groups.length=0;break;}groups.push({ss,rr,noteHeight,scale:Math.min(...ss.map(s=>colWidth/s.w),available/h)});}
   if(groups.length!==k)continue;const scale=Math.min(...groups.map(v=>v.scale));if(!(scale>0))continue;if(!best||scale>best.scale)best={groups,scale,colWidth};}
  if(!best)return null;
  const p=page(),columns=[];let x=0;
  for(const g of best.groups){const ms=g.ss.map(s=>({id:s.id,scale:best.scale,width:s.w*best.scale,height:s.h*best.scale,numbers:(owned.get(s.id)||[]).filter(r=>r.number>0).map(r=>r.number),step:s}));columns.push({x,width:best.colWidth,steps:g.rr,media:ms});p.steps.push(...g.rr);p.media.push(...ms);p.images.push(...ms.map(v=>({...v,step:undefined})));p.heightUsed=Math.max(p.heightUsed,heading+g.noteHeight+ms.reduce((v,m)=>v+m.height+gap,0));x+=best.colWidth+gap;}
  if(columns.length>1)p.columns=columns;return p;
 }
 for(let mi=0;mi<media.length;mi++){const s=media[mi],key=rowPanelGroup(s);if(key){let end=mi+1;while(end<media.length&&rowPanelGroup(media[end])===key)end++;const panelPage=sourceRowPanelPage(media.slice(mi,end));if(panelPage){flush();pages.push(panelPage);mi=end-1;continue;}}
  let local=owned.get(s.id);
  if(!local.length){const context=rows.find(r=>r.imageIds?.includes(s.id));local=[{rowId:'context:'+s.id,number:context?.number??null,action:context?.result||context?.action||'核對本頁原始畫面；未確認的操作不作指令。',result:'',role:'summary',imageIds:[s.id],displayOnly:true}];}
  const originals=new Map(local.map(r=>[r.rowId,r])),atoms=atomsFor(local),cap=Math.min(1,width/s.w,maxBody/s.h),preferred=cap*s.h,n=atoms.length,best=Array(n+1).fill(Infinity),next=Array(n).fill(-1);best[n]=0;
  // Cost is the inverse visible image area, not a fixed shrink threshold.
  // More pages are selected only when retaining a larger figure is worth the
  // extra page. Small images and short explanations naturally share pages.
  for(let i=n-1;i>=0;i--)for(let j=i+1;j<=n;j++){const chunk=joined(atoms,originals,i,j),th=textHeight(chunk),room=maxBody-th;if(room<=0)break;const rendered=Math.min(preferred,room);if(!(rendered>0))break;// Every visible control has to stay readable, not merely the largest
   // screenshot rectangle. Count actual distinct annotation objects in this
   // chunk and charge their measured linear loss of image scale. A further
   // page has cost one; split only when keeping the controls larger outweighs
   // that extra page. Unmarked prose retains the existing area-loss cost.
   const markCount=new Set(chunk.map(r=>r.markId).filter(Boolean)).size,ratio=preferred/rendered,cost=Math.max(ratio**2,1+markCount*(ratio-1))+best[j];if(cost<best[i]||cost===best[i]&&j>next[i]){best[i]=cost;next[i]=j;}}
  if(!Number.isFinite(best[0]))throw Error('目前版面連單行說明及原始圖都無法顯示，請改用較大頁面。');
  let at=0,part=0;while(at<n){const end=next[at];if(end<=at)throw Error('圖片與說明無法配置');const steps=joined(atoms,originals,at,end),th=textHeight(steps),selected=new Set(steps.filter(r=>r.markId).map(r=>r.markId));
   const step={...s,marks:s.marks.filter(m=>selected.has(m.topicMarkId)||(!core().annotationHasText(m)&&part===0)).map(m=>{const q={...m};projectionNumbers.set(q,projectionNumbers.get(m));if(projectedSourceMarks.has(m))projectedSourceMarks.add(q);return q;})};core().improveProjectedSourceLabels(step);
   const band=core().teachingCallouts(step)?.height||0,totalHeight=s.h*(1+band),scale=Math.min(cap,(maxBody-th)/totalHeight);
   const im={id:s.id,scale,width:s.w*scale,height:totalHeight*scale,numbers:steps.filter(r=>r.number>0).map(r=>r.number),step};
   const used=th+im.height+gap;if(active.media.length&&(active.heightUsed+used>height||part>0))flush();
   active.steps.push(...steps);active.images.push({...im,step:undefined});active.media.push(im);active.heightUsed+=used;
   // A continuation placement uses the unchanged source only with the
   // relevant portion of the description/markers, never a text-only page.
   if(end<n)flush();part++;at=end;
  }
 }
 flush();return parallelImagePages(pages,{width,height,measure,heading,gap}).map((p,i)=>({...p,page:i+1,continuation:i>0,overflow:p.heightUsed>height+1e-7}));
}
// A source image shared by the end of one topic and the beginning of another
// need not be printed twice when the latter owns no marks or unique notes on it.
function omitRepeatedTopicBoundary(topic,media){
 if(topic.edited||topic.status!=='evidence'||media.length<2||!topic.firstImageIds)return media;
 const first=media[0],native=new Set(topic.firstImageIds);
 if(native.has(first.id)||first.marks.length||first.note?.trim()||first.batchEditedStale||!media.slice(1).some(m=>native.has(m.id)&&m.marks.length))return media;
 const remaining=new Set(media.slice(1).map(m=>m.id));
 if((topic.steps||[]).some(r=>r.imageIds?.includes(first.id)&&!r.imageIds.some(id=>remaining.has(id))))return media;
 return media.slice(1);
}
function exportPlan(topic,doc,{width=1120,height=800,measure,separateEvidence=false}={}){
 if(!separateEvidence)topic=compactSOPTopic(topic,doc);
 const C=core(),rawMedia=topicMedia(topic,doc),media=separateEvidence?rawMedia:omitRepeatedTopicBoundary(topic,rawMedia).map(s=>{const p=s.sourceRowPanel;if(!p||p.sourceSHA!==s.sha||!p.data||p.panel.marks.length!==s.marks.length)return s;const marks=p.panel.marks.map(m=>{const old=s.marks.find(x=>x.id===m.id);if(!old)return null;const v={...old,...m,topicNumber:old.topicNumber,topicMarkId:old.topicMarkId,topicRole:old.topicRole};projectionNumbers.set(v,old.topicNumber);return v;});if(marks.some(m=>!m))return s;return {...s,...p.panel,data:p.data,marks,topicOwnsManual:s.topicOwnsManual,sourceRowPanel:undefined};}),pairMap=new Map((topic.steps||[]).map((x,i)=>[x.evidence,{...x,rowId:'source:'+x.evidence,number:-(i+1),role:'summary'}])),covered=new Set(),annotations=[],resultMarks=new Map();
 // Put the actual observed outcome on the associated after screenshot,
 // rather than repeating it on the operation image. Edited marks remain
 // user-owned and cannot be reassigned as a source explanation.
 if(!separateEvidence)for(const s of media)for(const m of s.marks.filter(C.annotationHasText)){const pair=pairMap.get(m.observed?.batchPairKey);if(pair?.result&&pair.imageIds?.[1]===s.id&&originalSourceMark(m)&&m.topicRole==='result'&&!resultMarks.has(pair.evidence))resultMarks.set(pair.evidence,m.topicMarkId);}
 for(const s of media)for(const m of s.marks.filter(C.annotationHasText)){const pair=pairMap.get(m.observed?.batchPairKey),first=pair&&!covered.has(pair.evidence);if(first)covered.add(pair.evidence);
  const branch=s.sourceFunction?.teachingScope?.sourceFrameSHA===s.sha&&m.numberMode==='none'&&s.sourceFunction.teachingScope.marks?.find(q=>q.branch==='optional'&&q.text===m.text&&['x','y','w','h'].every(k=>q.rect[k]===m.rect[k]));const currentResult=s.sourceFunction?.imageSHA===s.sha&&s.sourceFunction.placementTargets?.find(q=>q.text===m.text&&['latest-source-result-row','source-result-row-visible-segment'].includes((q.sourceResultProof||q.sourceOwnerRelocation?.proof)?.kind)&&(q.sourceResultProof||q.sourceOwnerRelocation?.proof).sourceFrameSHA===s.sha),sourceExplained=first&&!separateEvidence&&originalSourceMark(m)&&['action','function'].includes(m.topicRole),resultHere=pair&&resultMarks.get(pair.evidence)===m.topicMarkId,elsewhere=pair&&resultMarks.has(pair.evidence);
  annotations.push({rowId:m.topicMarkId,markId:m.topicMarkId,number:m.topicNumber,action:branch&&projectedSourceMarks.has(m)?(branch.instruction||m.text):s.sourceFunction?.imageSHA===s.sha&&s.sourceFunction.placementTargets?.some(q=>q.sourceInstructionOverride===true&&q.text===m.text&&q.instruction===m.observed?.sourceInstruction)&&originalSourceMark(m)&&m.observed?.source==='source-scoped-ui-state'&&m.observed.sourceInstructionOriginal===m.text&&typeof m.observed.sourceInstruction==='string'?m.observed.sourceInstruction:sourceExplained?pair.action:m.observed?.source==='source-scoped-ui-function'&&!m.observed.contextStale&&m.observed.functionImageSHA===s.sha&&m.observed.functionOriginal===m.text&&typeof m.observed.functionInstruction==='string'?(currentResult||m.observed.functionInstruction.includes(m.text)?m.observed.functionInstruction:m.text+'：'+m.observed.functionInstruction):originalSourceMark(m)&&m.observed?.sourceInstructionOriginal===m.text&&typeof m.observed.sourceInstruction==='string'?m.observed.sourceInstruction:m.text,result:m.observed?.contextStale?'保留使用者編輯；原圖片順序已變更，請核對適用性。':resultHere&&currentResult?'':resultHere?resultBeyondMark(pair.result,m.text):first&&!separateEvidence?(sourceExplained?(elsewhere?'':pair.result):[pair.action,elsewhere?'':pair.result].filter(Boolean).join('；')):'',imageIds:[s.id],role:m.topicRole});}
 const sourceRows=[...pairMap.values()].filter(x=>separateEvidence||!covered.has(x.evidence));for(const s of media){if(!s.topicOwnsManual)continue;let note=s.note||'';for(const n of s.batchSourceNotes||[])if(typeof n.segment==='string'&&note.includes(n.segment)){if(observationSegment(s,n))sourceRows.push({rowId:'observation:'+s.id,number:null,action:n.segment.trim(),result:'',role:'summary',imageIds:[s.id]});note=note.replace(n.segment,'');}if(note.trim())sourceRows.push({rowId:'manual-note:'+s.id,number:null,action:note.trim(),result:s.batchEditedStale?'保留使用者修改的說明；原圖片順序已變更，請核對適用性。':'',role:'summary',imageIds:[s.id]});}
 return jointImagePages(topic,media,[...sourceRows,...annotations],{width,height,measure});
}
// Mixed export keeps the real screenshot topic planner and the separate
// authored-PDF source groups. Manual reference insertion is not an operation
// transition and must not erase a previously edited screenshot topic.
function mixedExportBlocks(doc){
 const all=doc.steps||[],positions=new Map(all.map((s,i)=>[s.id,i])),ordinary={...doc,steps:all.filter(s=>!s.sourceManual)},blocks=[];
 for(const topic of draftTopics(ordinary)){
  const ids=topic.imageIds.length?topic.imageIds:topic.key.startsWith('text:')?[topic.key.slice(5)]:[];
  const position=Math.min(...ids.map(id=>positions.get(id)??Infinity));
  if(Number.isFinite(position))blocks.push({kind:'topic',topic,doc:ordinary,position});
 }
 for(const steps of core().stepGroups(all)){
  const manual=steps.filter(s=>s.sourceManual);if(manual.length)blocks.push({kind:'manual',steps:manual,position:positions.get(manual[0].id)});
 }
 return blocks.sort((a,b)=>a.position-b.position);
}
function browserMeasure(text,width,px=19){
 if(typeof document==='undefined')throw Error('Actual browser text measurement required');
 const canvas=browserMeasure.canvas||(browserMeasure.canvas=document.createElement('canvas')),ctx=canvas.getContext('2d');ctx.font=px+'px system-ui, sans-serif';
 let lines=0;for(const line of String(text).split('\n')){let acc='';lines++;for(const c of Array.from(line)){if(acc&&ctx.measureText(acc+c).width>width-24){lines++;acc='';}acc+=c;}}
 return lines*px*1.45;
}
const api={sourceTeachingMarks,mixedExportBlocks,draftTopics,compactSOPTopic,omitRepeatedTopicBoundary,planPages,topicMedia,annotationRole,exportPlan,browserMeasure,projectionNumber};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SopTopicLayout=api;
})(globalThis);
