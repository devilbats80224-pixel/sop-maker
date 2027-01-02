// Exact native source owner/figure relationship; no inferred image position
// or claim of operation. Use the original whole source-section band only.
(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const inside=(r,s)=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=s[0]&&r[1]>=s[1]&&r[2]>0&&r[3]>0&&r[0]+r[2]<=s[0]+s[2]&&r[1]+r[3]<=s[1]+s[3];
 function read(registry,doc,page,digest){
  if(!registry||registry.schema!=='manual-current-native-figure-reference-registry-v1'||registry.sourceOnly!==true||registry.operationAuthority!==false||registry.automaticStore!==false||!Array.isArray(registry.groups)||typeof digest!=='function'||!doc||!page||doc.pages?.[page.page-1]!==page)return [];
  const matches=registry.groups.filter(x=>x.edition===doc.sourceSHA&&x.sourceId===doc.id&&x.page===page.page),selected=[],held=[],usedCaptions=new Set(),usedFigures=new Set(),usedOwners=new Set();
  const row=(pin)=>{const p=page.rows.find(r=>r.ordinal===pin?.ordinal);return !!p&&p.sourceSHA===pin.sourceSHA&&p.targetSHA===pin.targetSHA&&p.evidenceSHA===pin.evidenceSHA;};
  for(const g of matches){
   const {evidenceSHA,...data}=g;
   if(!hex(evidenceSHA)||digest(JSON.stringify(data))!==evidenceSHA||g.nativeSourceSHA!==page.nativeSourceSHA||g.sourceOnly!==true||g.operationAuthority!==false||g.automaticStore!==false||!hex(g.originalPageSHA)||!hex(g.visualReviewSHA)||!inside(g.rect,[0,0,1,1])||!inside(g.actionRect,[0,0,1,1])||!hex(g.ownerSourceSHA)||!row(g.marker)||!row(g.action)||g.marker.sourceSHA!==g.ownerSourceSHA||usedOwners.has(g.ownerSourceSHA)||!Array.isArray(g.figures)||!g.figures.length)return [];
   const owner=page.procedures.find(p=>p.ownerSourceSHA===g.ownerSourceSHA&&p.number===g.number&&p.rows.includes(g.marker.ordinal)&&p.rows.includes(g.action.ordinal));
   if(page.rows.find(r=>r.ordinal===g.marker.ordinal)?.step!==g.number)return [];
   const actualOwner=page.procedures.find(p=>p.ownerSourceSHA===g.ownerSourceSHA);if(actualOwner&&!owner)return [];
   for(const f of g.figures){
    if(typeof f.figure!=='string'||!f.figure||usedFigures.has(f.figure)||!inside(f.sourceRect,g.rect)||!hex(f.decodedRGBASHA)||!Number.isSafeInteger(f.operatorIndex)||f.operatorIndex<0||(!hex(f.reviewEvidenceSHA)||!hex(f.assetSHA))&&!hex(f.sourceInventorySHA)||!Array.isArray(f.captionMembers)||!f.captionMembers.length)return [];
    usedFigures.add(f.figure);
    for(const pin of f.captionMembers){if(!row(pin)||usedCaptions.has(pin.ordinal))return [];usedCaptions.add(pin.ordinal);}
   }
   usedOwners.add(g.ownerSourceSHA);(owner?selected:held).push(g);
  }
  return {selected,held};
 }
 function resolve(registry,doc,page,digest){return read(registry,doc,page,digest).selected??[];}
 // Figure captions must not be appended to whichever native row happened
 // to come last in extraction order. They remain in the source appendix
 // but the explicit physical source action is the sole visible owner.
 function project(registry,doc,page,digest){
  const proof=read(registry,doc,page,digest),accepted=proof.selected??[],held=proof.held??[],captionOrdinals=new Set([...accepted,...held].flatMap(g=>g.figures.flatMap(f=>f.captionMembers.map(m=>m.ordinal))));
  const byOwner=new Map(accepted.map(g=>[g.ownerSourceSHA,g]));
  return Object.freeze({captionOrdinals,figureFor:owner=>byOwner.get(owner)??null,groups:Object.freeze(accepted.slice()),held:Object.freeze(held.slice())});
 }
 // No duplicate source generation and no de novo pixel acceptance: a crop
 // of the current imported same source page may be produced normally, but
 // the archived exact page raster hash is independent prior evidence, not a
 // cross-device pixel equality rule.
 const api={resolve,project};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopManualFigureSourceRegistry=api;
})(typeof globalThis!=='undefined'?globalThis:this);
