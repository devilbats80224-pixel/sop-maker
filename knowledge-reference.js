(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
 const normalize=x=>String(x??'').toLowerCase().replace(/\s+/gu,' ').trim();
 const escape=x=>x.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
 const validRole=r=>r&&['operation','purpose','condition','result'].includes(r.kind)&&typeof r.label==='string'&&r.label.length>0&&r.label.length<30;
 function createLookup(index,lex){
  if(index?.schema!=='sop-manual-knowledge-index-v1'||index.operationAuthority!==false||!hex(index.ledgerSHA)||index.lexiconGroupSHA!==lex?.groupsSHA256||!Array.isArray(index.documents)||!Array.isArray(index.rows)||!Array.isArray(lex.groups))throw Error('來源概念索引版本不符');
  const docs=new Map(index.documents.map(d=>[d.id,d])), terms=new Map(), inverted=new Map(), rows=[];
  for(const r of index.rows){const d=docs.get(r.sourceId);if(!d||r.sourceSHA!==d.sourceSHA||!hex(r.evidenceSHA)||!['direct-page-audit','historical-custody-and-semantic'].includes(r.evidenceKind)||!hex(r.sourceSHA256)||!hex(r.translationSHA256)||!Number.isInteger(r.page)||r.page<1||r.page>d.pageCount||!Number.isInteger(r.ordinal)||!Array.isArray(r.termIds)||!Array.isArray(r.roles)||!r.roles.every(validRole)||r.confidence!=='verified-source-concept-only'||r.operationAuthority!==false)throw Error('來源概念索引證據不足');
   rows.push(r);for(const i of new Set(r.termIds)){const t=lex.groups[i];if(!Number.isInteger(i)||!t||typeof t.source!=='string'||typeof t.target!=='string')throw Error('來源詞庫版本不符');if(!terms.has(i)){const s=normalize(t.source),z=normalize(t.target);terms.set(i,{...t,matcher:new RegExp('(?<![a-z0-9])'+escape(s)+'(?![a-z0-9])','gu'),zh:z});}if(!inverted.has(i))inverted.set(i,[]);inverted.get(i).push(r);}
  }
  function lookup({texts=[],sourceId=null}={}){
   const text=normalize(texts.map(x=>typeof x==='string'?x:x?.text??'').join(' '));if(!text)return [];
   const hits=new Map();for(const [i,t] of terms){const spans=[...text.matchAll(t.matcher)].map(m=>[m.index,m.index+m[0].length]);if(t.zh.length>=3){let pos=text.indexOf(t.zh);while(pos>=0){spans.push([pos,pos+t.zh.length]);pos=text.indexOf(t.zh,pos+t.zh.length);}}if(spans.length)hits.set(i,spans);}const candidate=new Map();
   for(const i of hits.keys())for(const r of inverted.get(i)||[]){if(sourceId&&r.sourceId!==sourceId)continue;if(!candidate.has(r))candidate.set(r,[]);candidate.get(r).push(i);}
   const independent=ids=>{const spans=ids.flatMap(i=>hits.get(i)).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));const unique=[];for(const s of spans)if(!unique.some(u=>s[0]<u[1]&&u[0]<s[1]))unique.push(s);return unique.length;};
   const ranked=[...candidate].filter(([r,ids])=>independent(ids)>=2||sourceId===r.sourceId&&ids.length>=1).sort((a,b)=>independent(b[1])-independent(a[1])||Number(b[0].roles.length>0)-Number(a[0].roles.length>0)||a[0].sourceId.localeCompare(b[0].sourceId)||a[0].page-b[0].page);
   const options=[],seen=new Set();for(const [r,ids] of ranked){const key=r.sourceId+':'+r.page;if(seen.has(key))continue;seen.add(key);const doc=docs.get(r.sourceId),name=String(doc.sourceUrl||'').split('/').pop().replace(/\.pdf$/iu,'').replace(/-/g,' ');options.push({sourceId:r.sourceId,manualLabel:name.length>4?name:r.sourceId,page:r.page,ordinal:r.ordinal,step:r.step,sourceSHA:r.sourceSHA,evidenceSHA:r.evidenceSHA,evidenceKind:r.evidenceKind,labels:ids.map(i=>({source:terms.get(i).source,target:terms.get(i).target,processes:terms.get(i).processes})),roles:r.roles,confidence:'context-candidate-only',operationAuthority:false});if(options.length===3)break;}return options;
  }
  const digest=typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:root.SopPhotoReference.digestText;return {lookup,count:rows.length,version:digest(JSON.stringify(index))};
 }
 function describe(options){const roleNames={operation:'動作',purpose:'用途',condition:'條件',result:'結果'};return options.map(r=>(r.manualLabel||r.sourceId)+' 第'+r.page+'頁（'+[...new Set(r.labels.map(t=>t.target))].join('、')+(r.roles.length?'；原廠概念：'+r.roles.map(v=>roleNames[v.kind]+v.label).join('、'):'')+'；僅相關知識）').join('；');}
 const api={createLookup,describe};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopKnowledgeReference=api;
})(globalThis);
