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
 // The authored-step overlay is independently validated first. Figure
 // relations can then use exactly its current procedure membership. The
 // earlier source graph remains byte-identical in the underlying catalogue.
 function applyAuthoredExtension(extension,base,validated,digest,localHelper){
  const fail=()=>{throw Error('手冊原生完整步驟圖文來源證據不符');};
  const authored=base?.referenceAuthoredStepAdmission,prior=base?.referenceFigureOwnershipGroups;
  if(!authored||!prior||!validated||!localHelper||typeof digest!=='function')fail();
  const {catalogSHA,...authoredContent}=authored,{evidenceSHA,...body}=extension||{};
  if(extension?.schema!=='manual-post-authored-figure-extension-v1'||extension.sourceOnly!==true||extension.operationAuthority!==false||extension.automaticStore!==false||!hex(extension.qualifiedLedgerSHA)||!hex(evidenceSHA)||digest(JSON.stringify(body))!==evidenceSHA||extension.authoredAdmissionSHA!==digest(JSON.stringify(authoredContent))||extension.priorCrossRegistrySHA!==digest(JSON.stringify(prior.crossFigures))||!Array.isArray(extension.scopes)||!Array.isArray(extension.registry?.groups)||!Array.isArray(extension.registry?.actionOwners))fail();
  const affected=new Map(),authoredScopes=new Map(authored.scopes.map(x=>[x.edition+':'+x.page,x]));
  for(const s of extension.scopes){
   const k=s.edition+':'+s.page,d=base.documents.find(d=>d.id===s.sourceId&&d.sourceSHA===s.edition),p=d?.pages[s.page-1],a=authoredScopes.get(k);
   if(!p||p.nativeSourceSHA!==s.nativeSourceSHA||affected.has(k)||(!a&&!hex(s.newQualifiedProofSHA))||(a&&a.proofSHA!==s.authoredProofSHA))fail();
   affected.set(k,s);
  }
  if([...authoredScopes.keys()].some(k=>!affected.has(k)))fail();
  const projected=new Map(),crossByDoc=new Map(),explicitByPage=new Map(),localByPage=new Map(),allCross=new Set(),allExplicit=new Set();
  for(const d of base.documents){
   const current={...d,pages:d.pages.map(p=>validated.page(d,p.page))};projected.set(d.sourceSHA,current);
   const groups=resolve(extension.registry,current,digest),owners=resolveActionOwners(extension.registry,current,digest,groups);
   for(const g of groups)allCross.add(g.evidenceSHA);for(const g of owners){allExplicit.add(g.evidenceSHA);const k=d.sourceSHA+':'+g.page;if(!explicitByPage.has(k))explicitByPage.set(k,new Map());explicitByPage.get(k).set(g.ownerSourceSHA,g);}
   crossByDoc.set(d.sourceSHA,groups);
   // Keep prior same-page evidence only if selected member still belongs
   // to the reprojected owner; newly admitted former held groups are valid.
   for(const p of current.pages){const k=d.sourceSHA+':'+p.page;if(!affected.has(k))continue;
    const exact={...prior.figures,groups:prior.figures.groups.filter(g=>{if(g.edition!==d.sourceSHA||g.page!==p.page)return true;const o=p.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA);return !o||o.rows.includes(g.action.ordinal);})};
    localByPage.set(k,localHelper.project(exact,current,p,digest));
   }
  }
  if(allCross.size!==extension.registry.groups.length||allExplicit.size!==extension.registry.actionOwners.length)fail();
  // The old source figure identity is immutable. Additional actions can
  // be associated only using the exact current admitted source membership;
  // no unrelated changes to an untouched source action are permitted.
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),active=(g,a)=>{const p=projected.get(g.edition)?.pages[a.page-1],o=p?.procedures.find(x=>x.number===a.number&&x.ownerSourceSHA===a.ownerSourceSHA);return p?.nativeSourceSHA===a.nativeSourceSHA&&o?.rows.includes(a.action.ordinal)&&row(p,a.action);};
  for(const g of prior.crossFigures.groups){
   const q=extension.registry.groups.find(x=>x.edition===g.edition&&x.kind===g.kind&&x.number===g.number&&x.page===g.page),{actions:ga,evidenceSHA:ge,...source}=g;
   if(!q){if(g.kind!=='explicit-original-figure'||ga.some(a=>active(g,a)))fail();continue;}
   const {actions:qa,evidenceSHA:qe,...next}=q;if(!same(source,next)||ga.some(a=>active(g,a)&&!qa.some(b=>same(a,b)))||qa.some(a=>!ga.some(b=>same(a,b))&&!affected.has(g.edition+':'+a.page)))fail();
  }
  for(const g of prior.crossFigures.actionOwners||[]){if(!affected.has(g.edition+':'+g.page)&&!extension.registry.actionOwners.some(x=>same(x,g)))fail();}
  return {...validated,page:(doc,page)=>{
   const p=validated.page(doc,page);if(!p)return p;const k=doc.sourceSHA+':'+page,groups=crossByDoc.get(doc.sourceSHA)||[],explicit=explicitByPage.get(k),local=localByPage.get(k);
   const {crossFigureProjection,explicitFigureOwners,...rest}=p;
   return {...rest,...(local?{figureProjection:local}:{}),...(explicit?{explicitFigureOwners:explicit}:{}),...(groups.length?{crossFigureProjection:groups.map(g=>({...g,...(g.caption?{captionText:base.targets[g.caption.targetSHA]}:{}),...(g.labels?{labels:g.labels.map(l=>({...l,text:base.targets[l.member.targetSHA]}))}:{})}))}:{})};
  }};
 }
 const api={resolve,resolveActionOwners,applyAuthoredExtension};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopManualCrossPageFigureSourceRegistry=api;
})(typeof globalThis!=='undefined'?globalThis:this);
