// Shared source-qualified formal guide concepts.
// Formal guide topics and instructions are reference evidence, not observation
// of the user's new image. No images, credentials, or raw guide HTML are embedded.
(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const normalize=x=>String(x??'').toLowerCase().normalize('NFKC').replace(/\s+/gu,'').trim();
 const allowed=new Set(['live-source-exact','live-guide-only-commit-unbound']);
 function create(index, digest){
  if(digest(JSON.stringify(index))!=='be25005051df1c4a8592c33544366367c686c432639e8774198aa1653bc1cdef')throw Error('內建指南來源索引校驗不符');
  if(index?.schema!=='sop-existing-guide-concept-candidate-v1'||index.operationAuthority!==false||!Array.isArray(index.documents))throw Error('正式指南來源格式不正確');
  const views=[],docs=new Map();
  for(const d of index.documents){
   if(!d.sourceId||!d.title||!d.appTitle||!/^https:\/\//.test(d.sourceURL)||!hex(d.guideSHA)||!allowed.has(d.verification)||d.operationAuthority!==false||!Array.isArray(d.rows)||d.verification==='live-source-exact'&&!/^[a-f0-9]{40}$/.test(d.commit)||d.verification==='live-guide-only-commit-unbound'&&d.commit!==null)throw Error('指南來源未能確認');
   docs.set(d.sourceId,d);
   const seen=new Set();for(const r of d.rows){if(!['workflow-topic','existing-guide-operation-reference'].includes(r.kind)||!Number.isInteger(r.ordinal)||typeof r.label!=='string'||!r.label.trim()||r.label.length>120||!hex(r.sourceTextSHA)||digest(r.label)!==r.sourceTextSHA)throw Error('指南概念證據不足');const key='guide:'+digest([d.sourceId,r.sourceTextSHA,r.device,r.topic||''].join(':'));if(seen.has(key))continue;seen.add(key);
    views.push({key,sourceId:d.sourceId,manualLabel:d.appTitle,sourceUrl:d.sourceURL,sourceCommit:d.commit,sourceSHA:d.guideSHA,evidenceSHA:r.sourceTextSHA,evidenceKind:d.verification==='live-source-exact'?'formal-guide-source-concept':'live-guide-concept-commit-unbound',labels:[{source:r.label,target:r.label,processes:['通用']}],roles:[{kind:'guide-reference',label:r.kind==='workflow-topic'?'操作主題':'既有操作說明'}],processes:['通用'],page:null,ordinal:r.ordinal,device:r.device,topic:r.topic||'',confidence:'existing-guide-concept-only',operationAuthority:false});
   }
  }
  function browse({query='',sourceId=null,process=null,disabledKeys=[],offset=0,limit=30}={}){
   const q=normalize(query),disabled=new Set(disabledKeys),matches=views.filter(r=>(!sourceId||r.sourceId===sourceId)&&(!process||r.processes.includes(process))&&(!q||normalize([r.manualLabel,r.sourceId,r.device,r.topic,r.labels[0].source].join(' ')).includes(q)));return {total:views.length,matched:matches.length,disabledCount:views.filter(r=>disabled.has(r.key)).length,items:matches.slice(Math.max(0,offset),Math.max(0,offset)+Math.max(1,Math.min(100,limit))).map(r=>({...r,disabled:disabled.has(r.key)}))};
  }
  function lookup({texts=[],sourceId=null,disabledKeys=[]}={}){
   const text=normalize(texts.map(x=>typeof x==='string'?x:x?.text??'').join(' ')),disabled=new Set(disabledKeys);if(!text)return [];
   // Same exact observed app title (or explicit source scope), plus an exact
   // published title or quoted visible control. App title alone is not enough.
   const out=[];for(const r of views){if(disabled.has(r.key)||sourceId&&sourceId!==r.sourceId)continue;const d=docs.get(r.sourceId);const scope=normalize(d.appTitle);if(!sourceId&&!text.includes(scope))continue;const observed=text.split(scope).join('');
    const quoted=[...r.labels[0].source.matchAll(/[「『]([^」』]{2,40})[」』]/gu)].map(m=>normalize(m[1])),label=normalize(r.labels[0].source.replace(/^\s*(?:步驟\s*)?\d+[.．｜：:]\s*/u,''));
    if(label.length>=4&&observed.includes(label)||quoted.some(q=>observed.includes(q))){out.push({...r,confidence:'existing-guide-context-candidate',operationAuthority:false});if(out.length===3)break;}
   }return out;
  }
  return {count:views.length,browse,lookup,version:digest(JSON.stringify(index))};
 }
 const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopGuideKnowledgeReference=api;
})(globalThis);
