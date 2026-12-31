(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x),N=24,C=6,bounded=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>Number.isInteger(v)&&v>=0&&v<=255);
 // Area-averaged spatial luminance and chroma. No training/model. Different
 // resolution and encoding may retrieve the same source illustration, but
 // visual similarity never changes a photo into execution evidence.
 function describe(frame){
  if(!hex(frame?.sha)||!Number.isInteger(frame.w)||!Number.isInteger(frame.h)||frame.w<24||frame.h<24||frame.w>640||frame.h>640||frame.rgba?.length!==frame.w*frame.h*4)throw Error('invalid photo frame');
  const {w,h,rgba}=frame,gray=[],color=[];
  function area(n,fn){for(let y=0;y<n;y++)for(let x=0;x<n;x++){let r=0,g=0,b=0,count=0;for(let py=Math.floor(y*h/n);py<Math.floor((y+1)*h/n);py++)for(let px=Math.floor(x*w/n);px<Math.floor((x+1)*w/n);px++){const i=(py*w+px)*4;r+=rgba[i];g+=rgba[i+1];b+=rgba[i+2];count++;}fn(r/count,g/count,b/count);}}
  area(N,(r,g,b)=>gray.push(Math.round(.299*r+.587*g+.114*b)));area(C,(r,g,b)=>color.push(Math.round(r),Math.round(g),Math.round(b)));
  return {schema:'sop-equipment-photo-descriptor-v1',assetSHA:frame.sha,aspect:Math.round(w/h*1000),gray,color};
 }
 function valid(d){return d?.schema==='sop-equipment-photo-descriptor-v1'&&hex(d.assetSHA)&&Number.isInteger(d.aspect)&&d.aspect>0&&bounded(d.gray,N*N)&&bounded(d.color,C*C*3);}
 function correlation(a,b){const ma=a.reduce((s,v)=>s+v,0)/a.length,mb=b.reduce((s,v)=>s+v,0)/b.length;let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;ab+=x*y;aa+=x*x;bb+=y*y;}return aa>1e-9&&bb>1e-9?Math.max(0,ab/Math.sqrt(aa*bb)):0;}
 function gradient(x){const rows=[];for(let y=0;y<N-1;y++)for(let i=0;i<N-1;i++){let q=y*N+i;rows.push(x[q+1]-x[q],x[q+N]-x[q]);}return rows;}
 function score(a,b){if(!valid(a)||!valid(b))return 0;const aspect=Math.min(a.aspect,b.aspect)/Math.max(a.aspect,b.aspect);if(aspect<.97)return 0;const structure=correlation(a.gray,b.gray),edges=correlation(gradient(a.gray),gradient(b.gray));const chroma=1-a.color.reduce((n,v,i)=>n+Math.abs(v-b.color[i]),0)/(a.color.length*255);return .55*structure+.35*edges+.10*chroma;}
 const sourceKey=(r)=>'photo:'+ [r.sourceSHA,r.page,r.figures.join('-')].join(':');
 const threshold=.94,margin=.035;
 function create(raw,digest){
  if(raw?.schema!=='sop-equipment-photo-knowledge-v1'||raw.operationAuthority!==false||!Array.isArray(raw.assets)||!Array.isArray(raw.cases))throw Error('設備圖源資料格式錯誤');
  if(digest(JSON.stringify(raw))!==PIN)throw Error('內建設備圖源索引校驗不符');
  const assets=new Map(),aliases=new Map(),cases=[],observations=[],identities=new Set();for(const a of raw.assets){if(!valid(a.descriptor)||a.descriptor.assetSHA!==a.assetSHA||assets.has(a.assetSHA))throw Error('圖源特徵證據錯誤');assets.set(a.assetSHA,a.descriptor);}
  // Explicit, source-reviewed encoding variants share one original photo; never collapse merely similar photos.
  for(const a of raw.assets){if(a.aliases!==undefined&&!Array.isArray(a.aliases))throw Error('圖源版本關聯格式錯誤');for(const alias of a.aliases||[]){if(!hex(alias.assetSHA)||!hex(alias.evidenceSHA)||assets.has(alias.assetSHA)||aliases.has(alias.assetSHA))throw Error('重複或未核圖源版本關聯');aliases.set(alias.assetSHA,a.assetSHA);}}
  for(const r of raw.cases){if(!hex(r.sourceSHA)||!hex(r.evidenceSHA)||typeof r.sourceId!=='string'||!Number.isInteger(r.page)||!Array.isArray(r.figures)||r.figures.length!==2||!Array.isArray(r.assetSHAs)||r.assetSHAs.length!==2||r.assetSHAs.some(x=>!assets.has(x))||!Array.isArray(r.actions)||r.actions.some(a=>!hex(a.sourceSHA)||!hex(a.targetSHA))||r.operationAuthority!==false||!r.family||!r.part||!r.summary)throw Error('設備圖源操作關聯證據錯誤');const key=sourceKey(r);if(identities.has(key))throw Error('重複圖源關聯');identities.add(key);cases.push({...r,key});}
  if(raw.observations!==undefined&&!Array.isArray(raw.observations))throw Error('單張圖源比較資料錯誤');
  for(const r of raw.observations||[]){if(!hex(r.sourceSHA)||!hex(r.evidenceSHA)||typeof r.sourceId!=='string'||!Number.isInteger(r.page)||!Array.isArray(r.figures)||!r.figures.length||!assets.has(r.assetSHA)||!Array.isArray(r.actions)||r.actions.some(a=>!hex(a.sourceSHA)||!hex(a.targetSHA))||r.operationAuthority!==false||!['comparison-only','constraint-only','purpose-only'].includes(r.role)||r.sourceKind!==undefined&&r.sourceKind!=='public-lab-sop'||r.role!=='comparison-only'&&(typeof r.model!=='string'||!r.model.trim())||!r.family||!r.part||!r.summary)throw Error('單張圖源比較證據錯誤');const key=sourceKey(r);if(identities.has(key))throw Error('重複圖源關聯');identities.add(key);observations.push({...r,key});}
  function identify(frame){
   if(!frame)return null;if(assets.has(frame.sha)||aliases.has(frame.sha))return {assetSHA:aliases.get(frame.sha)||frame.sha,kind:'exact-source-image',score:1,margin:1};
   let d;try{d=describe(frame);}catch{return null;}const ranked=[...assets].map(([assetSHA,x])=>({assetSHA,score:score(d,x)})).sort((a,b)=>b.score-a.score);
   const a=ranked[0],b=ranked[1];if(a&&a.score>=threshold&&a.score-(b?.score||0)>=margin)return {...a,margin:a.score-(b?.score||0),kind:'visual-source-candidate'};return null;
  }
  function lookup(left,right,disabledKeys=[]){return lookupIdentified(identify(left),identify(right),disabledKeys);}
  function lookupIdentified(a,b,disabledKeys=[]){
   const disabled=new Set(disabledKeys),enabled=cases.filter(r=>!disabled.has(r.key));
   if(!a||!b||a.assetSHA===b.assetSHA)return {kind:'unknown',operationAuthority:false};
   const direct=enabled.filter(r=>r.assetSHAs[0]===a.assetSHA&&r.assetSHAs[1]===b.assetSHA),reverse=enabled.filter(r=>r.assetSHAs[0]===b.assetSHA&&r.assetSHAs[1]===a.assetSHA);
   const leftCases=enabled.filter(r=>r.assetSHAs.includes(a.assetSHA)),rightCases=enabled.filter(r=>r.assetSHAs.includes(b.assetSHA));
   if(!direct.length){const families=[...new Set(leftCases.map(r=>r.family))].filter(f=>rightCases.some(r=>r.family===f));return {kind:reverse.length?'reverse-source-only':families.length?'separate-source-concept-only':'separate-source-unrelated',families,operationAuthority:false};}
   const families=[...new Set(direct.map(r=>r.family))];if(families.length!==1)return {kind:'ambiguous-source',operationAuthority:false};
   const related=enabled.filter(r=>r.family===families[0]&&!direct.some(d=>d.sourceId===r.sourceId)).map(r=>({sourceId:r.sourceId,page:r.page,figures:r.figures,part:r.part,summary:r.summary}));return {kind:a.kind==='exact-source-image'&&b.kind==='exact-source-image'?'exact-source-reference':'visual-source-reference',matches:[a,b],sources:direct.map(r=>({key:r.key,sourceId:r.sourceId,page:r.page,figures:r.figures,part:r.part,summary:r.summary,role:r.role,evidenceSHA:r.evidenceSHA})),related,family:families[0],operationAuthority:false};
  }
  function observe(frame,disabledKeys=[]){return observeIdentified(identify(frame),disabledKeys);}
  function observeIdentified(match,disabledKeys=[]){if(!match)return {kind:'unknown',operationAuthority:false};const disabled=new Set(disabledKeys),found=observations.filter(r=>r.assetSHA===match.assetSHA&&!disabled.has(r.key));if(!found.length)return {kind:'unknown',operationAuthority:false};return {kind:found.every(r=>r.role==='comparison-only')?'single-source-comparison':'single-source-context',match,sources:found.map(({key,sourceId,page,figures,model,part,summary,role,evidenceSHA,sourceKind})=>({key,sourceId,page,figures,model,part,summary,role,evidenceSHA,sourceKind})),operationAuthority:false};}
  function mayObserve(w,h){const a=w/h*1000;return Number.isFinite(a)&&observations.some(r=>{const d=assets.get(r.assetSHA);return Math.min(a,d.aspect)/Math.max(a,d.aspect)>=.97;});}
  function mayMatch(w,h){const a=w/h*1000;return Number.isFinite(a)&&[...assets.values()].some(d=>Math.min(a,d.aspect)/Math.max(a,d.aspect)>=.97);}
  function browse({query='',sourceId=null,process=null,disabledKeys=[],offset=0,limit=30}={}){const q=String(query).toLowerCase().trim(),disabled=new Set(disabledKeys),rows=[...cases,...observations],all=rows.filter(r=>(!sourceId||r.sourceId===sourceId)&&(!process||process==='未分類')&&(!q||[r.sourceId,r.part,r.summary,r.family].join(' ').toLowerCase().includes(q)));return {total:rows.length,matched:all.length,disabledCount:rows.filter(r=>disabled.has(r.key)).length,items:all.slice(Math.max(0,offset),Math.max(0,offset)+Math.max(1,Math.min(100,limit))).map(r=>({key:r.key,sourceId:r.sourceId,manualLabel:r.part,page:r.page,sourceSHA:r.sourceSHA,evidenceSHA:r.evidenceSHA,evidenceKind:r.sourceKind==='public-lab-sop'?'public-lab-sop-photo-context':r.role==='comparison-only'?'manufacturer-single-photo-comparison':r.role==='constraint-only'?'manufacturer-source-constraint':r.role==='purpose-only'?'manufacturer-source-purpose':'manufacturer-photo-concept-only',labels:[{source:r.summary,target:r.summary,processes:['未分類']}],processes:['未分類'],roles:[{kind:r.role,label:r.sourceKind==='public-lab-sop'?'公開實驗室 SOP 圖像參考':r.role==='constraint-only'?'原廠操作限制':r.role==='purpose-only'?'原廠零件用途':'原廠圖文參考'}],operationAuthority:false,disabled:disabled.has(r.key)}))};}
  return {lookup,lookupIdentified,observe,observeIdentified,identify,mayObserve,mayMatch,browse,assetCount:assets.size,aliasCount:aliases.size,pairCount:cases.length,observationCount:observations.length,caseCount:cases.length+observations.length,version:digest(JSON.stringify(raw))};
 }
 const PIN='8d1868c26b6a59397a1de75a3386e4aa57c07b0c7ad59ebf1987f5ebfb327c6d';
 function note(result){const sources=result.sources||[];return '原廠方法參考（'+(result.kind==='visual-source-reference'?'外觀符合原廠來源，非現場動作證明':'原廠來源圖，非現場動作證明')+'）：'+sources.map(r=>r.part+'｜'+r.sourceId+' 第'+r.page+'頁 '+(String(r.figures[0]).startsWith('物件 ')?'':'圖')+r.figures.join('／')+'｜'+r.summary).join('；')+'。'+(result.related?.length?' 另有同類原廠方法（不同設備、用途及條件須依各來源核對）：'+[...new Map(result.related.map(r=>[r.sourceId+':'+r.page,r])).values()].slice(0,4).map(r=>r.part+' '+r.sourceId+' 第'+r.page+'頁').join('、')+'。':'')+' 不代表所拍現場已執行、已核准或已達成結果。';}
 const isObservation=result=>['single-source-comparison','single-source-context'].includes(result?.kind)&&Array.isArray(result.sources)&&result.sources.length>0&&result.operationAuthority===false;
 function observationNote(result){if(!isObservation(result))return '';const locate=r=>r.part+' '+r.sourceId+' 第'+r.page+'頁 '+(String(r.figures[0]).startsWith('物件 ')?'':'圖')+r.figures.join('／');if(result.kind==='single-source-comparison'){const groups=new Map();for(const s of result.sources)groups.set(s.summary,[...(groups.get(s.summary)||[]),s]);return '原廠單張照片比較參考（同圖含兩側，非兩張前後操作）｜'+[...groups].map(([summary,sources])=>summary+' 出處：'+sources.map(locate).join('、')).join('；')+'。不代表所拍現場已執行、已核准或已達成結果。';}return (result.sources.some(r=>r.sourceKind==='public-lab-sop')?'公開來源單張照片用途參考（含實驗室 SOP，非製造商手冊；僅限來源機型／部位，非通用操作指令）｜':'原廠單張照片用途與限制參考（僅限下列原廠機型／部位，非通用操作指令）｜')+result.sources.map(r=>locate(r)+'：'+r.summary).join('；')+'。不得跨機型套用，不代表所拍現場已執行、已核准或已達成結果。';}
 const api={describe,score,sourceKey,note,isObservation,observationNote,create};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopEquipmentPhotoReference=api;
})(globalThis);
