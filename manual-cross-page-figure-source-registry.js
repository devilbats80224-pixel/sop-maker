(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
 const valid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=1&&r[1]+r[3]<=1;
 const within=(r,s)=>valid(r)&&r[0]>=s[0]&&r[1]>=s[1]&&r[0]+r[2]<=s[0]+s[2]&&r[1]+r[3]<=s[1]+s[3];
 const row=(p,pin)=>{const r=p?.rows?.find(x=>x.ordinal===pin?.ordinal);return !!r&&r.sourceSHA===pin.sourceSHA&&r.targetSHA===pin.targetSHA&&r.evidenceSHA===pin.evidenceSHA;};
 function resolve(registry,doc,digest){
  if(registry?.schema!=='manual-current-cross-page-figure-reference-v1'||registry.sourceOnly!==true||registry.operationAuthority!==false||registry.automaticStore!==false||!Array.isArray(registry.groups)||!doc||typeof digest!=='function')return [];
  const found=[];
  for(const g of registry.groups.filter(x=>x.sourceId===doc.id&&x.edition===doc.sourceSHA)){
   const {evidenceSHA,...body}=g,p=doc.pages?.[g.page-1];if(!hex(evidenceSHA)||digest(JSON.stringify(body))!==evidenceSHA||!p||g.nativeSourceSHA!==p.nativeSourceSHA||!hex(g.originalPageSHA)||!hex(g.sourceInventorySHA)||!hex(g.visualReviewSHA)||g.sourceOnly!==true||g.operationAuthority!==false||g.automaticStore!==false||!valid(g.figureRect)||!Array.isArray(g.actions))continue;
   const asset=a=>!!a&&Number.isSafeInteger(a.operatorIndex)&&a.operatorIndex>=0&&hex(a.assetSHA)&&hex(a.decodedRGBASHA)&&hex(a.reviewEvidenceSHA)&&within(a.sourceRect,g.figureRect);
   if(g.kind==='explicit-original-figure'){
    if(!row(p,g.caption)||!Array.isArray(g.assets)||!g.assets.length||!g.assets.every(asset)||!g.actions.length||typeof g.number!=='string'||found.some(x=>x.kind===g.kind&&x.number===g.number))continue;
    if(!g.actions.every(a=>{const q=doc.pages?.[a.page-1],owner=q?.procedures?.find(x=>x.number===a.number&&x.ownerSourceSHA===a.ownerSourceSHA);return q?.nativeSourceSHA===a.nativeSourceSHA&&!!owner&&row(q,a.action)&&owner.rows.includes(a.action.ordinal);} ))continue;
   }else if(g.kind==='manufacturer-label-comparison'){
    if(g.actions.length||!Array.isArray(g.labels)||g.labels.length!==2||g.labels[0].role!=='before'||g.labels[1].role!=='after'||!g.labels.every(l=>row(p,l.member)&&within(l.rect,g.figureRect)&&asset(l.asset)&&l.rect[0]>=l.asset.sourceRect[0]&&l.rect[0]+l.rect[2]<=l.asset.sourceRect[0]+l.asset.sourceRect[2])||g.labels[0].asset.sourceRect[0]+g.labels[0].asset.sourceRect[2]>=g.labels[1].asset.sourceRect[0])continue;
   }else continue;
   found.push(g);
  }
  return found;
 }
 function resolveActionOwners(registry,doc,digest,groups=resolve(registry,doc,digest)){
  if(!Array.isArray(registry?.actionOwners)||!doc||typeof digest!=='function')return [];
  const found=[];
  for(const g of registry.actionOwners.filter(x=>x.sourceId===doc.id&&x.edition===doc.sourceSHA)){
   const {evidenceSHA,...body}=g,p=doc.pages?.[g.page-1],owner=p?.procedures?.find(x=>x.ownerSourceSHA===g.ownerSourceSHA&&x.number===g.number);
   if(!hex(evidenceSHA)||digest(JSON.stringify(body))!==evidenceSHA||!owner||p.nativeSourceSHA!==g.nativeSourceSHA||g.sourceOnly!==true||g.operationAuthority!==false||!['bound','held','prior-bound'].includes(g.state)||!valid(g.actionRect)||g.marker?.sourceSHA!==owner.ownerSourceSHA||!row(p,g.marker)||!owner.rows.includes(g.marker.ordinal)||!Array.isArray(g.actions)||!g.actions.length||!g.actions.every(a=>row(p,a)&&owner.rows.includes(a.ordinal))||!Array.isArray(g.figures)||!g.figures.length||new Set(g.figures).size!==g.figures.length||!g.figures.every(x=>typeof x==='string'&&/^\d+[a-z]?$/.test(x))||found.some(x=>x.page===g.page&&x.ownerSourceSHA===g.ownerSourceSHA))continue;
   const linked=groups.filter(q=>q.kind==='explicit-original-figure'&&q.actions.some(a=>a.page===g.page&&a.ownerSourceSHA===g.ownerSourceSHA&&g.actions.some(r=>r.ordinal===a.action.ordinal&&r.sourceSHA===a.action.sourceSHA&&r.targetSHA===a.action.targetSHA)));
   if(g.state==='bound'&&!g.figures.every(f=>linked.some(q=>q.number===f)))continue;
   if(g.state==='held'&&linked.length)continue;
   if(g.state==='prior-bound'&&!g.figures.every(f=>owner.photos?.some(x=>String(x.figure).toLowerCase()===f&&hex(x.assetSHA)&&hex(x.evidenceSHA))))continue;
   found.push(g);
  }
  return found;
 }
 const api={resolve,resolveActionOwners};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopManualCrossPageFigureSourceRegistry=api;
})(typeof globalThis!=='undefined'?globalThis:this);
