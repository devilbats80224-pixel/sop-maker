(function(root){
 'use strict';
 const schema='sop-confirmed-operation-memory-v1', storageKey='sop-maker.confirmed-operation-memory.v1';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
 const clean=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[\u0000-\u001f]/u.test(x);
 const requireConfirm=o=>{if(o?.confirmed!==true)throw Error('須明確確認並記住');};
 function frame(f){if(!hex(f?.sha)||!Number.isSafeInteger(f.width)||!Number.isSafeInteger(f.height)||f.width<1||f.height<1)throw Error('本次畫面證據不完整');return {sha:f.sha,width:f.width,height:f.height};}
 function scope(s){if(!['guide','manual','user'].includes(s?.kind)||!clean(s.id,160)||!clean(s.version,160)||!Array.isArray(s.evidence)||!s.evidence.length||s.evidence.length>20||!s.evidence.every(hex))throw Error('來源與版本證據不完整');return {kind:s.kind,id:s.id,version:s.version,evidence:[...new Set(s.evidence)].sort()};}
 function observation(x){const source=scope(x?.source),before=frame(x?.before),after=frame(x?.after);if(before.sha===after.sha)throw Error('前後畫面不能相同');return {source,before,after};}
 const keyOf=x=>JSON.stringify([x.source.kind,x.source.id,x.source.version,x.before.sha,x.before.width,x.before.height,x.after.sha,x.after.width,x.after.height]);
 function point(p){if(!p||![p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('案例圖形座標無效');return {x:p.x,y:p.y};}
 function rect(r){if(!r||![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.x<0||r.y<0||r.w<=0||r.h<=0||r.x+r.w>1.00001||r.y+r.h>1.00001)throw Error('案例圖形座標無效');return {x:r.x,y:r.y,w:r.w,h:r.h};}
 function markEvidence(values){
  if(values===undefined)return [];
  if(!Array.isArray(values))throw Error('案例圖形格式無效');
  return values.map(m=>{
   if(!['before','after'].includes(m?.frame)||!['box','ellipse','arrow'].includes(m.kind)||typeof m.text!=='string')throw Error('案例圖形格式無效');
   const out={frame:m.frame,kind:m.kind,rect:rect(m.rect),text:m.text,label:m.label==null?null:{...rect(m.label),safe:m.label.safe!==false}};
   if(m.kind==='arrow'){out.start=point(m.start);out.end=point(m.end);if(out.start.x===out.end.x&&out.start.y===out.end.y)throw Error('案例箭頭長度無效');}
   for(const k of ['autoFontSize','annotationVisible','shapeVisible'])if(typeof m[k]==='boolean')out[k]=m[k];
   for(const [k,min,max] of [['lineWidth',.001,.010],['fontSize',.005,.080]])if(Number.isFinite(m[k])&&m[k]>=min&&m[k]<=max)out[k]=m[k];
   if(['auto','custom','none'].includes(m.numberMode))out.numberMode=m.numberMode;
   if(out.numberMode==='custom'){if(!Number.isSafeInteger(m.customNumber)||m.customNumber<1)throw Error('案例編號無效');out.customNumber=m.customNumber;}
   if(['action','result','function','explanation'].includes(m.role))out.role=m.role;
   if(out.shapeVisible===false&&(out.annotationVisible===false||!out.text.trim()))throw Error('案例圖形及文字均不可見');
   return out;
  });
 }
 function content(x){const valid=t=>typeof t==='string'&&t.trim().length>0&&t.length<=100000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(t);if(!valid(x?.action)||!valid(x?.result))throw Error('操作及實際結果內容不完整');const out={action:x.action.trim(),result:x.result.trim(),marks:markEvidence(x.marks)};if(x.provenance!==undefined){const p=x.provenance;if(p?.kind!=='office-revision'||!clean(p.exportId,32)||!hex(p.fileSHA))throw Error('修訂文件來源不正確');out.provenance={kind:p.kind,exportId:p.exportId,fileSHA:p.fileSHA};}return out;}
 function read(x){
  if(x?.schema!==schema||!Array.isArray(x.records))throw Error('案例備份格式錯誤');
  const keys=new Set(),records=x.records.map(row=>{
   const obs=observation(row),key=keyOf(obs);
   if(row.key!==key||keys.has(key)||!Array.isArray(row.history)||!row.history.length)throw Error('案例關聯衝突');keys.add(key);
   const history=row.history.map((h,i)=>{
    if(h?.revision!==i+1||!clean(h.at,40)||!Number.isFinite(Date.parse(h.at))||!['confirmed','revoked'].includes(h.status)||i===0&&h.status!=='confirmed')throw Error('案例版本不連續');
    return {revision:h.revision,at:h.at,status:h.status,...content(h)};
   });
   return {key,...obs,history};
  });const out={schema,records};if(x.disabledKeys!==undefined){if(!Array.isArray(x.disabledKeys)||!x.disabledKeys.every(k=>clean(k,1000)))throw Error('共用案例停用設定格式不正確');out.disabledKeys=[...new Set(x.disabledKeys)].sort();}return out;
 }
 const current=r=>{const h=r.history[r.history.length-1];return {key:r.key,source:r.source,before:r.before,after:r.after,...h};};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function open(storage,{now=()=>new Date().toISOString()}={}){
  if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function')throw Error('本機案例儲存不可用');
  let cachedRaw,cache=null,index=null;
  function setCache(raw,value){cachedRaw=raw;cache=value;index=new Map(value.records.map(r=>[r.key,r]));}
  function load(){const raw=storage.getItem(storageKey);if(cache&&raw===cachedRaw)return cache;const value=raw==null?{schema,records:[]}:read(JSON.parse(raw));setCache(raw,value);return value;}
  const copy=x=>JSON.parse(JSON.stringify(x));
  function writeCopy(){return copy(load());}
  function save(next){const verified=read(next),raw=JSON.stringify(verified);storage.setItem(storageKey,raw);setCache(raw,verified);return copy(verified);}
  function locate(data,key){return data.records.find(r=>r.key===key);}
  function get(key){load();const r=index.get(key);return r?copy(current(r)):null;}
  function lookup(query){
   const obs=observation(query);load();const record=index.get(keyOf(obs));
   if(!record||!same(record.source,obs.source))return {status:'unknown'};
   const latest=current(record);return latest.status==='revoked'?{status:'revoked',key:record.key,revision:latest.revision}:{status:'confirmed',record:copy(latest)};
  }
  function candidates(query){
   const obs=observation(query),tokens=x=>new Set(String(x||'').normalize('NFKC').toLowerCase().match(/[a-z0-9]+|[\p{Script=Han}]/gu)||[]);
   const q=tokens(query.text),hits=[];
   for(const row of load().records){if(!['kind','id','version'].every(k=>row.source[k]===obs.source[k]))continue;
    const r=current(row);if(r.status!=='confirmed'||same(row.before,obs.before)&&same(row.after,obs.after))continue;
    const anchor=Number(same(row.before,obs.before))+Number(same(row.after,obs.after)),t=tokens(r.action+' '+r.result),overlap=[...q].filter(x=>t.has(x)).length;
    if(!anchor&&!overlap)continue;
    hits.push({key:r.key,revision:r.revision,anchorMatches:anchor,sharedTerms:overlap,action:r.action,result:r.result,source:r.source,authority:'candidate-only'});
   }
   return copy(hits.sort((a,b)=>b.anchorMatches-a.anchorMatches||b.sharedTerms-a.sharedTerms||a.key.localeCompare(b.key)).slice(0,5));
  }
  function confirm(draft,opt){requireConfirm(opt);const obs=observation(draft),key=keyOf(obs),value=content(draft),data=writeCopy(),existing=locate(data,key);
   if(existing){const old=current(existing);if(old.status==='confirmed'&&same(existing.source,obs.source)&&same(content(old),value))return old;throw Error('已確認案例衝突，請明確修正或撤銷');}
   const row={key,...obs,history:[{revision:1,at:now(),status:'confirmed',...value}]};data.records.push(row);save(data);return current(row);
  }
  function change(key,revision,patch,opt,status){requireConfirm(opt);const data=writeCopy(),row=locate(data,key);if(!row||current(row).revision!==revision)throw Error('案例版本已變更，請重新確認');
   const previous=current(row);if(status==='revoked'&&previous.status==='revoked')return previous;
   const next=content({...content(previous),...patch,...(status==='confirmed'&&!Object.hasOwn(patch,'provenance')?{provenance:undefined}:{})});row.history.push({revision:revision+1,at:now(),status,...next});save(data);return current(row);
  }
  function changeMany(entries,opt,status){
   requireConfirm(opt);if(!Array.isArray(entries)||new Set(entries.map(x=>x.key)).size!==entries.length)throw Error('案例清單衝突');
   const data=writeCopy(),rows=entries.map(x=>{const r=locate(data,x.key);if(!r||current(r).revision!==x.revision)throw Error('案例版本已變更，請重新確認');return r;});
   for(const r of rows){const h=current(r);if(h.status===status)continue;r.history.push({revision:h.revision+1,at:now(),status,...content(h)});}save(data);return rows.map(current);
  }
  function purge(entries,opt){
   requireConfirm(opt);if(opt.permanent!==true)throw Error('須第二次確認永久刪除');
   if(!Array.isArray(entries)||new Set(entries.map(x=>x.key)).size!==entries.length)throw Error('案例清單衝突');
   const data=writeCopy(),keys=new Set();for(const e of entries){const r=locate(data,e.key);if(!r||current(r).revision!==e.revision||current(r).status!=='revoked')throw Error('只可永久刪除版本相符的已撤銷案例');keys.add(e.key);}data.records=data.records.filter(r=>!keys.has(r.key));save(data);return keys.size;
  }
  function restore(bundle,opt){requireConfirm(opt);const incoming=read(bundle),data=writeCopy();for(const r of incoming.records){const old=locate(data,r.key);if(old&&!same(old,r))throw Error('案例備份衝突，不覆寫現有確認或撤銷');if(!old)data.records.push(r);}return save(data);}
  return {get,lookup,candidates,confirm,revise:(key,revision,patch,opt)=>change(key,revision,patch,opt,'confirmed'),revoke:(key,revision,opt)=>change(key,revision,{},opt,'revoked'),revokeMany:(entries,opt)=>changeMany(entries,opt,'revoked'),recoverMany:(entries,opt)=>changeMany(entries,opt,'confirmed'),purge,backup:()=>copy(load()),restore};
 }
 function pairObservation(before,after,sourceRef){
  const a=frame({sha:before?.sha,width:before?.w??before?.width,height:before?.h??before?.height}),b=frame({sha:after?.sha,width:after?.w??after?.width,height:after?.h??after?.height});
  const source=sourceRef||{kind:'user',id:'local-observed-pair',version:'user-confirmed-observation-v1',evidence:[a.sha,b.sha]};
  return observation({source,before:a,after:b});
 }
 function pairSources(pair,profiles=[]){
  const generic=[null,...profiles.flatMap(p=>hex(p.sourceSHA)&&clean(p.sourceCommit,160)?[...new Set([...(p.forms||[]).map(f=>f.id),...(p.transitions||[]).map(t=>t.topic)].filter(id=>clean(id,160)))].map(id=>({kind:'guide',id:p.id+'/'+id,version:p.sourceCommit,evidence:[p.sourceSHA]})):[])];
  if(pair.guide?.record){const r=pair.guide.record;return [{kind:'guide',id:r.sourceId,version:r.sourceCommit,evidence:[r.guideSHA,r.receiptSHA]},...generic];}
  if(pair.photo){const r=pair.photo;return [{kind:'manual',id:r.sourceId,version:r.sourceSHA,evidence:[r.sourceSHA,r.before.assetSHA,r.after.assetSHA]},...generic];}
  return generic;
 }
 function resolvePair(memory,pair,profiles=[],row=null){
  const options=pairSources(pair,profiles).map(s=>pairObservation(pair.before,pair.after,s));
  const found=options.map(observation=>({observation,lookup:memory.lookup(observation)})).filter(x=>x.lookup.status!=='unknown');
  const confirmed=found.filter(x=>x.lookup.status==='confirmed');if(confirmed.length>1)return {observation:null,lookup:{status:'ambiguous'}};if(confirmed.length===1)return confirmed[0];
  if(found.length){const preferred=found.find(x=>x.observation.source.id===row?.source&&x.observation.source.version===row?.sourceCommit);return preferred||found[0];}
  const source=row?.source&&row?.sourceCommit?options.find(o=>o.source.id===row.source&&o.source.version===row.sourceCommit):null;
  return {observation:source||options[0],lookup:{status:'unknown'}};
 }
 function collectMarks(pair,allowUnlinked=false){
  return markEvidence(['before','after'].flatMap(frame=>(pair[frame]?.marks||[]).filter(m=>m.observed?.batchPairKey===pair.key||allowUnlinked&&!m.observed?.batchPairKey).map(m=>({frame,kind:m.kind||'box',rect:m.rect,text:m.text,label:m.label,start:m.start,end:m.end,autoFontSize:m.autoFontSize,annotationVisible:m.annotationVisible,shapeVisible:m.shapeVisible,lineWidth:m.lineWidth,fontSize:m.fontSize,numberMode:m.numberMode,customNumber:m.customNumber,role:m.observed?.topicRole}))));
 }
 const api={schema,storageKey,read,open,pairObservation,pairSources,resolvePair,collectMarks};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemory=api;
})(globalThis);
