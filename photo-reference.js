// Lightweight local retrieval. Concept: ImageHash dHash (horizontal/vertical
// luminance comparisons) + independently implemented coarse color distribution
// and layout; these are similarity hints, never semantic recognition.
// https://github.com/JohannesBuchner/imagehash/blob/master/imagehash/__init__.py
(function(root){
 'use strict';
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s),text=(s,n=360)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!/[\u0000-\u0008\u000b-\u001f]/u.test(s);
 const bounded=(a,n,min,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=min&&x<=max);
 const validFeature=f=>f?.recipe==='sop-photo-feature-v1'&&hex(f.assetSHA)&&typeof f.dhash==='string'&&/^[a-f0-9]{32}$/u.test(f.dhash)&&bounded(f.hist,64,0,10000)&&Math.abs(f.hist.reduce((a,b)=>a+b,0)-10000)<=64&&bounded(f.grid,48,0,255)&&Number.isInteger(f.aspect)&&f.aspect>=1&&f.aspect<=100000&&Number.isInteger(f.dark)&&f.dark>=0&&f.dark<=10000&&Number.isInteger(f.mean)&&f.mean>=0&&f.mean<=255;
 function feature(frame){
  const {sha,w,h,rgba}=frame||{};if(!hex(sha)||!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||w>640||h>640||rgba?.length!==w*h*4)throw Error('invalid photo frame');
  const lum=(r,g,b)=>Math.round(.299*r+.587*g+.114*b),sample=(x,y)=>{const ix=Math.min(w-1,Math.max(0,Math.floor(x*w))),iy=Math.min(h-1,Math.max(0,Math.floor(y*h))),i=(iy*w+ix)*4;return [rgba[i],rgba[i+1],rgba[i+2]];};
  const mat=[];for(let y=0;y<9;y++)for(let x=0;x<9;x++)mat.push(lum(...sample((x+.5)/9,(y+.5)/9)));
  let bits='';for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits+=mat[y*9+x+1]>mat[y*9+x]?'1':'0';for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits+=mat[(y+1)*9+x]>mat[y*9+x]?'1':'0';
  let dhash='';for(let i=0;i<bits.length;i+=4)dhash+=parseInt(bits.slice(i,i+4),2).toString(16);
  const hist=Array(64).fill(0),grid=Array(48).fill(0),counts=Array(16).fill(0);let dark=0,mean=0;
  // bounded 32x32 area sampling plus grid; no image tensor / model required.
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){const [r,g,b]=sample((x+.5)/32,(y+.5)/32),l=lum(r,g,b),cell=Math.floor(y/8)*4+Math.floor(x/8);hist[(r>>6)*16+(g>>6)*4+(b>>6)]++;grid[cell*3]+=r;grid[cell*3+1]+=g;grid[cell*3+2]+=b;counts[cell]++;dark+=l<75?1:0;mean+=l;}
  return Object.freeze({recipe:'sop-photo-feature-v1',assetSHA:sha,dhash,hist:hist.map(x=>Math.round(x/1024*10000)),grid:grid.map((x,i)=>Math.round(x/counts[Math.floor(i/3)])),aspect:Math.round(w/h*1000),dark:Math.round(dark/1024*10000),mean:Math.round(mean/1024)});
 }
 function similarity(a,b){
  if(!validFeature(a)||!validFeature(b))return 0;const p=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];let bits=0,l1=0,spatial=0;for(let k=0;k<32;k++)bits+=p[parseInt(a.dhash[k],16)^parseInt(b.dhash[k],16)];for(let k=0;k<64;k++)l1+=Math.abs(a.hist[k]-b.hist[k]);for(let k=0;k<48;k++)spatial+=Math.abs(a.grid[k]-b.grid[k]);const aspect=Math.min(a.aspect,b.aspect)/Math.max(a.aspect,b.aspect);if(aspect<.7)return 0;return Math.max(0,Math.min(1,.50*(1-bits/128)+.25*(1-l1/20000)+.20*(1-spatial/(48*255))+.05*aspect));
 }
 function readBundle(value){
  if(value?.schema!=='sop-photo-reference-v1'||!Array.isArray(value.records)||value.records.length<1||value.records.length>2500)throw Error('圖片關聯格式不正確');
  const seen=new Set(),records=[];
  for(const r of value.records){
   if(!r||!text(r.sourceId,100)||!hex(r.sourceSHA)||!Number.isInteger(r.page)||r.page<1||!Number.isInteger(r.step)||r.step<1||r.verification!=='manufacturer-source-reviewed'||!text(r.sourceAction,1000)||!text(r.suggestedActionZh,600)||!['suggested','reviewed'].includes(r.translationVerification))throw Error('未核對來源不可使用');
   const S=typeof module==='object'&&module.exports?require('./semantic-photo.js'):root.SopSemanticPhoto;
   const asset=q=>{if(!q||!hex(q.assetSHA)||!Number.isInteger(q.figure)||q.figure<1||!text(q.sourceCaption,400)||!validFeature(q.feature)||q.feature.assetSHA!==q.assetSHA)throw Error('圖片與來源不符');return {assetSHA:q.assetSHA,figure:q.figure,sourceCaption:q.sourceCaption,feature:JSON.parse(JSON.stringify(q.feature)),...(q.semantic?{semantic:S.descriptor(q.semantic,q.assetSHA)}:{})};};
   const before=asset(r.before),after=asset(r.after);if(before.assetSHA===after.assetSHA||before.figure>=after.figure)throw Error('前後圖順序不符');
   const k=[r.sourceSHA,r.page,r.step,before.assetSHA,after.assetSHA].join(':');if(seen.has(k))throw Error('重複來源關聯');seen.add(k);
   records.push({sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,verification:r.verification,sourceAction:r.sourceAction,suggestedActionZh:r.suggestedActionZh,translationVerification:r.translationVerification,before,after});
  }
  return {schema:'sop-photo-reference-v1',records};
 }
 function mergeBundles(base,incoming){
  const prior=base?readBundle(base).records:[],next=readBundle(incoming).records,records=[...prior],key=r=>[r.sourceSHA,r.page,r.step,r.before.assetSHA,r.after.assetSHA].join(':');
  const found=new Map(prior.map(r=>[key(r),r]));for(const r of next){const old=found.get(key(r));if(old){const clean=(x)=>({...x,before:{...x.before,semantic:undefined},after:{...x.after,semantic:undefined}});
    if(JSON.stringify(clean(old))!==JSON.stringify(clean(r))||['before','after'].some(k=>old[k].semantic&&r[k].semantic&&JSON.stringify(old[k].semantic)!==JSON.stringify(r[k].semantic)))throw Error('同一來源有不同關聯，請先核對版本；舊資料未覆寫');
    for(const k of ['before','after'])if(!old[k].semantic&&r[k].semantic)old[k].semantic=r[k].semantic;continue;}found.set(key(r),r);records.push(r);}
  return readBundle({schema:'sop-photo-reference-v1',records});
 }
 function referencePair(bundle,left,right){
  const a=feature(left),b=feature(right),appearance={method:'visual-statistics-only',beforeDarkPercent:a.dark/100,afterDarkPercent:b.dark/100,beforeMeanLuminance:a.mean,afterMeanLuminance:b.mean,notice:'僅為取景與明暗的整體影像統計，不代表零件狀態、沉積量或動作。'};
  const records=bundle?.records||[],exact=records.filter(r=>r.before.assetSHA===a.assetSHA&&r.after.assetSHA===b.assetSHA);
  if(exact.length===1){const r=exact[0];return {kind:'exact-source',source:r,appearance,geometryAuthority:false,note:'原廠方法參考（'+r.sourceId+'，第'+r.page+'頁步驟'+r.step+'，圖'+r.before.figure+'／'+r.after.figure+'；'+(r.translationVerification==='reviewed'?'已核對譯文':'建議中文，尚待核對')+'）：'+r.suggestedActionZh+'\n原廠圖說：'+r.before.sourceCaption+' → '+r.after.sourceCaption+'。照片未證明中間操作已實際執行，請核對原廠方法。'};}
  // Similarity is visual retrieval only. Even one exact member or reversed
  // pair cannot authorize an operation. No source method is copied to notes.
  const candidates=records.map(r=>{const before=Math.max(similarity(a,r.before.feature),similarity(a,r.after.feature)),after=Math.max(similarity(b,r.before.feature),similarity(b,r.after.feature));return {sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,beforeFigure:r.before.figure,afterFigure:r.after.figure,score:Math.max(before,after),beforeScore:before,afterScore:after};}).filter(x=>x.score>=.86).sort((a,b)=>b.score-a.score).slice(0,3);
  return {kind:candidates.length?'similar-reference':'unknown',candidates,appearance,geometryAuthority:false};
 }
 function sourceContext(bundle,selection,beforeSHA,afterSHA){
  if(!selection||!hex(beforeSHA)||!hex(afterSHA)||beforeSHA===afterSHA)return null;
  const records=bundle?.records?.filter(r=>r.sourceSHA===selection.sourceSHA&&r.page===selection.page&&r.step===selection.step&&r.before.figure===selection.beforeFigure&&r.after.figure===selection.afterFigure)||[];
  if(records.length!==1)return null;const r=records[0];
  return {sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,sourceAction:r.sourceAction,beforeCaption:r.before.sourceCaption,afterCaption:r.after.sourceCaption,beforeSHA,afterSHA,relation:r.before.assetSHA===beforeSHA&&r.after.assetSHA===afterSHA?'exact-source':'user-selected-reference-only'};
 }
 const api={feature,similarity,readBundle,mergeBundles,referencePair,sourceContext};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopPhotoReference=api;
})(globalThis);
