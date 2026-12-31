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
 // Source metadata is local reference data only: no raw document or current
 // operation authority. The same independently mapped figure can occur in
 // more than one edition/page. Keep those scopes distinct.
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 function digestText(text){
  // FIPS 180-4 SHA-256 over UTF-8, synchronous for backup validation as well
  // as fresh import. Source/caption strings are already bounded by schema.
  const data=new TextEncoder().encode(text),n=Math.ceil((data.length+9)/64)*64,b=new Uint8Array(n);b.set(data);b[data.length]=128;
  const view=new DataView(b.buffer);view.setUint32(n-4,data.length*8);
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2],H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],r=(x,n)=>(x>>>n)|(x<<(32-n)),w=new Uint32Array(64);
  for(let o=0;o<n;o+=64){for(let i=0;i<16;i++)w[i]=view.getUint32(o+i*4);for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(r(x,7)^r(x,18)^(x>>>3))+w[i-7]+(r(y,17)^r(y,19)^(y>>>10)))>>>0;}
   let [a,c,d,e,f,g,h,j]=H;for(let i=0;i<64;i++){const t=(j+(r(f,6)^r(f,11)^r(f,25))+((f&g)^(~f&h))+K[i]+w[i])>>>0,u=((r(a,2)^r(a,13)^r(a,22))+((a&c)^(a&d)^(c&d)))>>>0;j=h;h=g;g=f;f=(e+t)>>>0;e=d;d=c;c=a;a=(t+u)>>>0;}[a,c,d,e,f,g,h,j].forEach((v,i)=>H[i]=(H[i]+v)>>>0);
  }return H.map(x=>x.toString(16).padStart(8,'0')).join('');
 }
 // Roles describe what the source figures actually show, not whether the
 // user's photographed procedure has been performed or is safe to perform.
 const pairRoles=Object.freeze({'state-to-documented-action':Object.freeze(['pre-action-state','documented-action']),'before-after-states':Object.freeze(['before-state','after-state']),'ordered-documented-actions':Object.freeze(['first-documented-action','next-documented-action']),'documented-action-to-result-state':Object.freeze(['documented-action','after-state'])});
 const knownRole=r=>typeof r==='string'&&Object.hasOwn(pairRoles,r);
 const roleFields=['beforeFigure','afterFigure','beforeCaptionOrdinal','afterCaptionOrdinal'];
 const roleData=a=>a.pairRole===undefined?{}:{pairRole:a.pairRole,...Object.fromEntries(roleFields.map(k=>[k,a[k]])),...(a.stateLabelMembers?{stateLabelMembers:a.stateLabelMembers.map(m=>({ordinal:m.ordinal,sourceSHA:m.sourceSHA,targetSHA:m.targetSHA}))}:{})};
 function validRoleData(a,n){
  if(a.pairRole===undefined)return roleFields.every(k=>a[k]===undefined)&&a.stateLabelMembers===undefined;
  if(!knownRole(a.pairRole)||!integer(a.beforeFigure,1,10000)||!integer(a.afterFigure,a.beforeFigure,10000)||!integer(a.beforeCaptionOrdinal,0,n-1)||!integer(a.afterCaptionOrdinal,0,n-1))return false;
  if(a.beforeFigure<a.afterFigure)return a.stateLabelMembers===undefined;
  return a.pairRole==='before-after-states'&&a.beforeCaptionOrdinal===a.afterCaptionOrdinal&&Array.isArray(a.stateLabelMembers)&&a.stateLabelMembers.length===2&&a.stateLabelMembers.every(m=>integer(m.ordinal,0,n-1)&&hex(m.sourceSHA)&&hex(m.targetSHA)&&m.ordinal!==a.beforeCaptionOrdinal)&&a.stateLabelMembers[0].ordinal<a.stateLabelMembers[1].ordinal&&a.stateLabelMembers[0].sourceSHA!==a.stateLabelMembers[1].sourceSHA;
 }
 function pairRoleExplanation(role){
  if(role==='state-to-documented-action')return '原圖顯示待處理狀態與原廠示範動作，並非清潔完成結果。';
  if(role==='before-after-states')return '原廠圖僅示意處理前後的狀態；未拍到中間操作，不證明實際處理結果。';
  if(role==='ordered-documented-actions')return '兩圖為原廠先後示範的操作；並非處理前後的結果圖。';
  if(role==='documented-action-to-result-state')return '原廠圖為示範動作與後續狀態；不是現場驗收結果，亦不證明照片中確曾執行該操作。';
  return '';
 }
 const box=b=>Array.isArray(b)&&b.length===4&&b.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000000)&&b[2]>b[0]&&b[3]>b[1];
 function readSourceIndex(v){
  if(v?.schema!=='sop-manual-source-metadata-v1'||v.sourceOnly!==true||v.semanticAuthority!==false||v.paintAuthority!==false||!Array.isArray(v.docs)||!v.docs.length||v.docs.length>250)throw Error('手冊來源索引不正確');
  const docs=[],seen=new Set();let count=0,totalAssets=0;
  for(const d of v.docs){if(!text(d.sourceId,100)||!hex(d.sourceSHA)||seen.has(d.sourceSHA)||!hex(d.sourceCaptureSHA)||!integer(d.sourceBytes,1,2**31)||!integer(d.pageCount,1,5000)||d.pages?.length!==d.pageCount||count+d.pageCount>5000)throw Error('手冊版本或頁數不符');seen.add(d.sourceSHA);count+=d.pageCount;
   const pages=d.pages.map((p,i)=>{const n=p.nativeMemberCount,validMember=r=>integer(r.ordinal,0,n-1)&&hex(r.sourceSHA);if(p.page!==i+1||!integer(n,0,10000)||!hex(p.nativeSourceSHA)||!Array.isArray(p.steps)||!Array.isArray(p.captions)||!Array.isArray(p.assets)||p.steps.length>n||p.captions.length>n||!p.steps.every(r=>validMember(r)&&integer(r.number,1,10000))||!p.captions.every(r=>validMember(r)&&text(r.printedFigures,100)&&/^\d+[a-z]?(?:\s*(?:&|,|and)\s*\d+[a-z]?)*$/iu.test(r.printedFigures))||!['source-inventory-only','not-in-retained-inventory'].includes(p.assetStatus)||p.assetStatus==='not-in-retained-inventory'&&p.assets.length||p.assetStatus==='source-inventory-only'&&!hex(p.sourceInventorySHA)||p.assets.length>10000||(totalAssets+=p.assets.length)>60000)throw Error('原稿頁或圖像索引不符');
    const assets=p.assets.map(a=>{if(!integer(a.operatorIndex,0,10000000)||!(a.ref===null||text(a.ref,80))||!integer(a.width,1,100000)||!integer(a.height,1,100000)||!(a.box===null||box(a.box))||!hex(a.decodedRGBASHA))throw Error('原圖索引不符');return {operatorIndex:a.operatorIndex,ref:a.ref,width:a.width,height:a.height,box:a.box===null?null:a.box.slice(),decodedRGBASHA:a.decodedRGBASHA};});
    const actions=p.reviewedActions??[];if(!Array.isArray(actions)||actions.length>n||!actions.every(a=>validMember(a)&&integer(a.step,1,10000)&&[a.targetSHA,a.actualPageAuditSHA,a.sourcePhotoReviewSHA,a.sourceBeforeSHA,a.sourceAfterSHA,a.beforeAssetSHA,a.afterAssetSHA].every(hex)&&a.beforeAssetSHA!==a.afterAssetSHA&&validRoleData(a,n)&&p.steps.filter(k=>k.ordinal<=a.ordinal).sort((x,y)=>y.ordinal-x.ordinal)[0]?.number===a.step))throw Error('未核對手冊步驟');
    return {page:p.page,nativeMemberCount:n,nativeSourceSHA:p.nativeSourceSHA,steps:p.steps.map(r=>({ordinal:r.ordinal,number:r.number,sourceSHA:r.sourceSHA})),captions:p.captions.map(r=>({ordinal:r.ordinal,printedFigures:r.printedFigures,sourceSHA:r.sourceSHA})),assetStatus:p.assetStatus,assets,...(p.sourceInventorySHA?{sourceInventorySHA:p.sourceInventorySHA}:{}),...(actions.length?{reviewedActions:actions.map(a=>({ordinal:a.ordinal,sourceSHA:a.sourceSHA,targetSHA:a.targetSHA,step:a.step,actualPageAuditSHA:a.actualPageAuditSHA,sourcePhotoReviewSHA:a.sourcePhotoReviewSHA,sourceBeforeSHA:a.sourceBeforeSHA,sourceAfterSHA:a.sourceAfterSHA,beforeAssetSHA:a.beforeAssetSHA,afterAssetSHA:a.afterAssetSHA,...roleData(a)}))}:{})};
   });docs.push({sourceId:d.sourceId,sourceSHA:d.sourceSHA,sourceBytes:d.sourceBytes,pageCount:d.pageCount,sourceCaptureSHA:d.sourceCaptureSHA,pages});
  }return {schema:v.schema,sourceOnly:true,semanticAuthority:false,paintAuthority:false,docs};
 }
 function exactLineage(r,index,summary=false){
  const l=r.sourceLineage,d=index?.docs.find(x=>x.sourceId===r.sourceId&&x.sourceSHA===r.sourceSHA),p=d?.pages[r.page-1],a=p?.reviewedActions?.find(x=>x.ordinal===l?.actionOrdinal&&x.step===r.step&&x.beforeAssetSHA===l.beforeAssetSHA&&x.afterAssetSHA===l.afterAssetSHA);
  if(!l||l.schema!=='sop-exact-manual-pair-lineage-v1'||!a||l.sourceOnly!==true||l.operationAuthority!==false||!knownRole(l.pairRole)||l.pairRole!==(a.pairRole??'state-to-documented-action')||!same(l.stateLabelMembers,a.stateLabelMembers)||a.pairRole!==undefined&&(r.before.figure!==a.beforeFigure||r.after.figure!==a.afterFigure)||r.translationVerification!=='reviewed'||l.sourceCaptureSHA!==d.sourceCaptureSHA||l.actionSHA!==a.sourceSHA||l.actionTargetSHA!==a.targetSHA||l.beforeAssetSHA!==r.before.assetSHA||l.afterAssetSHA!==r.after.assetSHA||!summary&&(digestText(r.sourceAction)!==a.sourceSHA||digestText(r.suggestedActionZh)!==a.targetSHA)||['actualPageAuditSHA','sourcePhotoReviewSHA','sourceBeforeSHA','sourceAfterSHA'].some(k=>l[k]!==a[k]))throw Error('原廠步驟與核對來源不符');
  const cleanAsset=(q,side)=>{const z=q.sourceLineage,cs=p.captions.filter(x=>x.ordinal===z?.captionOrdinal),fs=p.assets.filter(x=>x.operatorIndex===z?.operatorIndex&&x.decodedRGBASHA===z?.decodedRGBASHA),c=cs.length===1?cs[0]:null,f=fs.length===1?fs[0]:null;
   const at=side==='before'?0:1,role=pairRoles[l.pairRole][at],state=a.stateLabelMembers?.[at];
   if(!z||z.role!==role||a.pairRole!==undefined&&z.captionOrdinal!==a[side+'CaptionOrdinal']||state&&(z.stateLabelOrdinal!==state.ordinal||z.stateLabelSHA!==state.sourceSHA||z.stateLabelTargetSHA!==state.targetSHA)||!state&&[z.stateLabelOrdinal,z.stateLabelSHA,z.stateLabelTargetSHA].some(v=>v!==undefined)||!integer(z.xref,1,10000000)||f?.ref!==z.xref+'R'||!f||!box(f.box)||f.width<8||f.height<8||!same(f.box,z.sourceBox)||f.width!==z.width||f.height!==z.height||!hex(z.decodedRGBSHA)||!c||!c.printedFigures.match(/\d+/gu)?.includes(String(q.figure))||z.captionSHA!==c.sourceSHA||!summary&&digestText(q.sourceCaption)!==c.sourceSHA||!hex(z.captionTargetSHA))throw Error('圖說或原圖來源不符');
   return {xref:z.xref,operatorIndex:z.operatorIndex,decodedRGBASHA:z.decodedRGBASHA,decodedRGBSHA:z.decodedRGBSHA,width:z.width,height:z.height,sourceBox:z.sourceBox.slice(),captionOrdinal:z.captionOrdinal,captionSHA:z.captionSHA,captionTargetSHA:z.captionTargetSHA,role,...(state?{stateLabelOrdinal:state.ordinal,stateLabelSHA:state.sourceSHA,stateLabelTargetSHA:state.targetSHA}:{})};};
  return {sourceLineage:{schema:l.schema,sourceCaptureSHA:l.sourceCaptureSHA,actualPageAuditSHA:l.actualPageAuditSHA,sourcePhotoReviewSHA:l.sourcePhotoReviewSHA,sourceBeforeSHA:l.sourceBeforeSHA,sourceAfterSHA:l.sourceAfterSHA,actionOrdinal:l.actionOrdinal,actionSHA:l.actionSHA,actionTargetSHA:l.actionTargetSHA,beforeAssetSHA:l.beforeAssetSHA,afterAssetSHA:l.afterAssetSHA,pairRole:l.pairRole,sourceOnly:true,operationAuthority:false,...(a.stateLabelMembers?{stateLabelMembers:roleData(a).stateLabelMembers}:{})},before:cleanAsset(r.before,'before'),after:cleanAsset(r.after,'after')};
 }
 function mergeSourceIndex(a,b){
  if(!a)return b;if(!b)return a;const docs=[...a.docs],positions=new Map(docs.map((d,i)=>[d.sourceSHA,i]));
  for(const d of b.docs){const pos=positions.get(d.sourceSHA);if(pos===undefined){positions.set(d.sourceSHA,docs.length);docs.push(d);continue;}const old=docs[pos],base=x=>({...x,pages:undefined});
   if(!same(base(old),base(d)))throw Error('同一手冊來源索引不同，舊資料未覆寫');
   const pages=old.pages.map((p,i)=>{const q=d.pages[i],native=x=>({page:x.page,nativeMemberCount:x.nativeMemberCount,nativeSourceSHA:x.nativeSourceSHA,steps:x.steps,captions:x.captions});
    if(!same(native(p),native(q)))throw Error('同一手冊原文索引不同，舊資料未覆寫');
    const a0=p.assetStatus==='source-inventory-only',b0=q.assetStatus==='source-inventory-only';
    if(a0&&b0&&(!same(p.assets,q.assets)||p.sourceInventorySHA!==q.sourceInventorySHA))throw Error('同一原圖索引不同，舊資料未覆寫');
    const page=a0?p:b0?q:p,actions=[...(p.reviewedActions??[])];for(const r of q.reviewedActions??[]){const old=actions.find(x=>x.ordinal===r.ordinal&&x.step===r.step&&x.beforeAssetSHA===r.beforeAssetSHA&&x.afterAssetSHA===r.afterAssetSHA);if(old&&!same(old,r))throw Error('同一來源步驟不同，舊資料未覆寫');if(!old)actions.push(r);}
    return {...page,...(actions.length?{reviewedActions:actions}:{})};
   });docs[pos]={...old,pages};
  }return readSourceIndex({...a,docs});
 }
 function readBundleCore(value,builtIn=false){
  if(value?.schema!=='sop-photo-reference-v1'||!Array.isArray(value.records)||(!value.records.length&&value.sourceIndex===undefined)||value.records.length>2500)throw Error('圖片關聯格式不正確');
  const seen=new Set(),records=[],sourceIndex=value.sourceIndex===undefined?null:readSourceIndex(value.sourceIndex);
  for(const r of value.records){
   if(!r||r.publicSummary!==undefined&&(!builtIn||r.publicSummary!==true)||builtIn&&r.publicSummary!==true||!text(r.sourceId,100)||!hex(r.sourceSHA)||!Number.isInteger(r.page)||r.page<1||!Number.isInteger(r.step)||r.step<1||r.verification!=='manufacturer-source-reviewed'||!text(r.sourceAction,1000)||!text(r.suggestedActionZh,600)||!['suggested','reviewed'].includes(r.translationVerification))throw Error('未核對來源不可使用');
   const S=typeof module==='object'&&module.exports?require('./semantic-photo.js'):root.SopSemanticPhoto;
   const asset=q=>{if(!q||!hex(q.assetSHA)||!Number.isInteger(q.figure)||q.figure<1||!text(q.sourceCaption,400)||!validFeature(q.feature)||q.feature.assetSHA!==q.assetSHA)throw Error('圖片與來源不符');return {assetSHA:q.assetSHA,figure:q.figure,sourceCaption:q.sourceCaption,feature:JSON.parse(JSON.stringify(q.feature)),...(q.semantic?{semantic:S.descriptor(q.semantic,q.assetSHA)}:{})};};
   const before=asset(r.before),after=asset(r.after),lineage=r.sourceLineage===undefined?null:exactLineage(r,sourceIndex,builtIn);if(builtIn&&!lineage)throw Error('缺少內建原廠來源證據');if(!lineage&&(r.before.sourceLineage!==undefined||r.after.sourceLineage!==undefined))throw Error('原圖缺少已核對步驟');if(lineage){before.sourceLineage=lineage.before;after.sourceLineage=lineage.after;}if(before.assetSHA===after.assetSHA||before.figure>after.figure||before.figure===after.figure&&!(lineage?.sourceLineage.pairRole==='before-after-states'&&lineage.sourceLineage.stateLabelMembers?.length===2))throw Error('前後圖順序不符');
   const k=[r.sourceSHA,r.page,r.step,before.assetSHA,after.assetSHA].join(':');if(seen.has(k))throw Error('重複來源關聯');seen.add(k);
   records.push({sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,verification:r.verification,sourceAction:r.sourceAction,suggestedActionZh:r.suggestedActionZh,translationVerification:r.translationVerification,before,after,...(lineage?{sourceLineage:lineage.sourceLineage}:{}),...(builtIn?{publicSummary:true}:{})});
  }
  return {schema:'sop-photo-reference-v1',records,...(sourceIndex?{sourceIndex}:{})};
 }
 // Only the exact public release asset may use abbreviated source
 // descriptions in place of full original sentences. A caller's imported
 // JSON or restored backup cannot opt in to this trusted summary route.
 const builtInPin='8aa970c64b80a613e8dc97186148e49b08a6200bf0eb32cf8df9b705ad894374';
 const privateBuiltIns=new WeakSet(),freezeTree=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freezeTree(v);Object.freeze(x);}return x;};
 function readBundle(value){return readBundleCore(value,false);}
 function readBuiltIn(value){if(digestText(JSON.stringify(value))!==builtInPin)throw Error('內建手冊索引校驗不符');const b=freezeTree(readBundleCore(value,true));privateBuiltIns.add(b);return b;}
 function effectiveReferences(built,custom){
  const b=privateBuiltIns.has(built)?built:null,c=custom??null,records=[...(b?.records??[])];
  // Preserve user-defined references independently. An exact same audited
  // lineage may use the user's complete imported reading; conflicting
  // records remain separate and are ambiguous instead of auto-applied.
  for(const r of c?.records??[]){const i=records.findIndex(x=>x.sourceSHA===r.sourceSHA&&x.page===r.page&&x.step===r.step&&x.before.assetSHA===r.before.assetSHA&&x.after.assetSHA===r.after.assetSHA);
   if(i>=0&&r.sourceLineage&&same(records[i].sourceLineage,r.sourceLineage)&&same(records[i].before.sourceLineage,r.before.sourceLineage)&&same(records[i].after.sourceLineage,r.after.sourceLineage))records[i]=r;else records.push(r);}
  return {schema:'sop-photo-reference-v1',records};
 }
 function mergeBundles(base,incoming){
  const oldBundle=base?readBundle(base):null,newBundle=readBundle(incoming),prior=oldBundle?.records||[],next=newBundle.records,sourceIndex=mergeSourceIndex(oldBundle?.sourceIndex,newBundle.sourceIndex),records=[...prior],key=r=>[r.sourceSHA,r.page,r.step,r.before.assetSHA,r.after.assetSHA].join(':');
  const found=new Map(prior.map(r=>[key(r),r]));for(const r of next){const old=found.get(key(r));if(old){const clean=(x)=>({...x,sourceLineage:undefined,before:{...x.before,sourceLineage:undefined,semantic:undefined},after:{...x.after,sourceLineage:undefined,semantic:undefined}});
    if(JSON.stringify(clean(old))!==JSON.stringify(clean(r))||old.sourceLineage&&r.sourceLineage&&(!same(old.sourceLineage,r.sourceLineage)||['before','after'].some(k=>!same(old[k].sourceLineage,r[k].sourceLineage)))||['before','after'].some(k=>old[k].semantic&&r[k].semantic&&JSON.stringify(old[k].semantic)!==JSON.stringify(r[k].semantic)))throw Error('同一來源有不同關聯，請先核對版本；舊資料未覆寫');
    for(const k of ['before','after'])if(!old[k].semantic&&r[k].semantic)old[k].semantic=r[k].semantic;if(!old.sourceLineage&&r.sourceLineage){old.sourceLineage=r.sourceLineage;for(const k of ['before','after'])old[k].sourceLineage=r[k].sourceLineage;}continue;}found.set(key(r),r);records.push(r);}
  return readBundle({schema:'sop-photo-reference-v1',records,...(sourceIndex?{sourceIndex}:{})});
 }
 function referencePair(bundle,left,right){
  const a=feature(left),b=feature(right),appearance={method:'visual-statistics-only',beforeDarkPercent:a.dark/100,afterDarkPercent:b.dark/100,beforeMeanLuminance:a.mean,afterMeanLuminance:b.mean,notice:'僅為取景與明暗的整體影像統計，不代表零件狀態、沉積量或動作。'};
  const records=bundle?.records||[],exact=records.filter(r=>r.before.assetSHA===a.assetSHA&&r.after.assetSHA===b.assetSHA);
  if(exact.length===1){const r=exact[0];return {kind:'exact-source',source:r,appearance,geometryAuthority:false,note:'原廠方法參考（'+r.sourceId+'，第'+r.page+'頁步驟'+r.step+'，圖'+r.before.figure+'／'+r.after.figure+'；'+(r.translationVerification==='reviewed'?'已核對譯文':'建議中文，尚待核對')+'）：'+r.suggestedActionZh+'\n'+(r.publicSummary?'原廠圖說摘要：':'原廠圖說：')+r.before.sourceCaption+' → '+r.after.sourceCaption+'。'+pairRoleExplanation(r.sourceLineage?.pairRole)+'照片未證明中間操作已實際執行，請核對原廠方法。'};}
  // Similarity is visual retrieval only. Even one exact member or reversed
  // pair cannot authorize an operation. No source method is copied to notes.
  const candidates=records.map(r=>{const direct=[similarity(a,r.before.feature),similarity(b,r.after.feature)],reverse=[similarity(a,r.after.feature),similarity(b,r.before.feature)],scores=Math.min(...direct)>=Math.min(...reverse)?direct:reverse;return {sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,beforeFigure:r.before.figure,afterFigure:r.after.figure,score:Math.min(...scores),beforeScore:scores[0],afterScore:scores[1],candidateOnly:true};}).filter(x=>x.score>=.86).sort((a,b)=>b.score-a.score).slice(0,3);
  return {kind:candidates.length?'similar-reference':'unknown',candidates,appearance,geometryAuthority:false};
 }
 function sourceContext(bundle,selection,beforeSHA,afterSHA){
  if(!selection||!hex(beforeSHA)||!hex(afterSHA)||beforeSHA===afterSHA)return null;
  const records=bundle?.records?.filter(r=>r.sourceSHA===selection.sourceSHA&&r.page===selection.page&&r.step===selection.step&&r.before.figure===selection.beforeFigure&&r.after.figure===selection.afterFigure)||[];
  if(records.length!==1)return null;const r=records[0];
  return {sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,sourceAction:r.sourceAction,beforeCaption:r.before.sourceCaption,afterCaption:r.after.sourceCaption,beforeSHA,afterSHA,relation:r.before.assetSHA===beforeSHA&&r.after.assetSHA===afterSHA?'exact-source':'user-selected-reference-only'};
 }
 const api={feature,similarity,readBundle,mergeBundles,referencePair,sourceContext,readSourceIndex,digestText,readBuiltIn,effectiveReferences,pairRoleExplanation};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopPhotoReference=api;
})(globalThis);
