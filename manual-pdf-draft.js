// Local PDF source reference import. Known originals use exact byte identity
// and independently accepted, current page relationships. A source manual
// is never evidence that a field operation actually occurred.
(function(root){
 'use strict';
 // The Pages build binds this once to the exact co-released source catalogue.
 const pin='__SOP_MANUAL_CATALOG_SHA256__';
 const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 // The approved operation itself can explicitly cite an original figure.
 // Detect a missing relation without inventing a photograph, and account for
 // authentic combined figure ranges without a fixed maximum number.
 function sourceFigureIntervals(raw){
  const out=[];for(const m of String(raw??'').matchAll(/(\d+)([a-z]?)(?:\s*[-–—至]\s*(\d+)([a-z]?))?/giu)){const a=Number(m[1]),b=m[3]===undefined?a:Number(m[3]);if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a>b)continue;if(m[2]||m[4]){out.push({label:m[1]+m[2].toLowerCase(),suffix:true});if(m[3])out.push({label:m[3]+m[4].toLowerCase(),suffix:true});}else out.push({a,b,label:a===b?String(a):a+'–'+b});}return out;
 }
 function missingExplicitSourceFigures(text,available){
  const stated=[];for(const m of String(text??'').matchAll(/(?:見|參閱|參照|參考|如)\s*圖\s*([0-9]+[a-z]?(?:\s*(?:[、,，&及與或]|[-–—至])\s*[0-9]+[a-z]?)*)/giu))stated.push(...sourceFigureIntervals(m[1]));
  const known=available.flatMap(sourceFigureIntervals),numeric=known.filter(q=>!q.suffix).sort((a,b)=>a.a-b.a),covers=t=>{if(t.suffix)return known.some(q=>q.suffix&&q.label===t.label);let n=t.a;for(const q of numeric){if(q.a>n)break;if(q.b>=n)n=q.b+1;if(n>t.b)return true;}return false;};
  return [...new Set(stated.filter(t=>!covers(t)).map(t=>t.label))];
 }
 const validNumber=n=>Number.isSafeInteger(n)&&n>=0||typeof n==='string'&&/^(?:\d+(?:\.\d+)+\.?|\d+[.)]|[A-Za-z][.)])$/u.test(n);
 const stepRole=r=>['indexed-source-step','printed-numbered-imperative','unnumbered-ui-imperative'].includes(r);
 const roleNumber=(n,r)=>r==='unnumbered-ui-imperative'?n===null:validNumber(n);
 const sourceLabel=(n,r)=>r==='unnumbered-ui-imperative'?'原文未編號操作':'原文步驟 '+n;
 const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=1.00000001&&r[1]+r[3]<=1.00000001;
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),enc=new TextEncoder();
 // Exact previously approved section/condition rows may inform an existing
 // procedure only when their current document, native page, member and owner
 // identities all agree. Context never creates new operation authority.
 function resolveProcedureContext(reg,docs,target,digest){
  const fail=()=>{throw Error('手冊原生章節／安全上下文來源證據不符');},byPage=new Map(),all=new Map(),documentConditions=new Map();
  if(!reg||reg.schema!=='manual-current-procedure-context-reference-pack-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||!hex(reg.catalogSHA)||!hex(reg.qualifiedLedgerSHA)||!Array.isArray(reg.groups)||!Array.isArray(reg.withdraw)||!Array.isArray(reg.standaloneConditions))fail();
  const slot=(d,p)=>{const key=d.sourceSHA+':'+p;if(!byPage.has(key))byPage.set(key,{groups:new Map(),withdraw:new Map(),standalone:[],sourceSummary:[]});return byPage.get(key);};
  function ref(d,x,kinds){
   const p=d.pages[x.page-1],r=p?.rows.find(q=>q.ordinal===x.ordinal);
   if(!p||!r||p.nativeSourceSHA!==x.nativeSourceSHA||r.sourceSHA!==x.sourceSHA||r.targetSHA!==x.targetSHA||r.evidenceSHA!==x.evidenceSHA||!kinds.includes(x.kind)||x.sourceOnly!==true||x.operationAuthority!==false||!target.has(r.targetSHA))fail();
   if(r.sourceGroup&&JSON.stringify(r.sourceGroup)!==JSON.stringify(x.sourceGroup)||x.sourceGroup&&!r.sourceGroup)fail();
   if(r.route==='accepted-linked-source-member'){
    const owner=p.rows.find(q=>q.ordinal===r.linkedOwnerOrdinal);if(!owner||owner.targetSHA!==r.targetSHA||!owner.sourceGroup?.memberOrdinals.includes(r.ordinal)||x.linkedOwnerOrdinal!==r.linkedOwnerOrdinal||x.linkedSourceGroupSHA!==r.linkedSourceGroupSHA)fail();
   }else if(x.linkedOwnerOrdinal!==undefined)fail();
   return {...x,text:target.get(r.targetSHA)};
  }
  for(const group of reg.groups){
   const {evidenceSHA,...raw}=group,d=docs.get(group.edition),p=d?.pages[group.ownerPage-1],row=p?.rows.find(r=>r.ordinal===group.ownerOrdinal),owner=p?.procedures.find(g=>g.ownerSourceSHA===group.ownerSourceSHA);
   if(!owner||!row||d.id!==group.sourceId||p.nativeSourceSHA!==group.ownerNativeSourceSHA||row.sourceSHA!==group.ownerSourceSHA||row.targetSHA!==group.ownerTargetSHA||row.evidenceSHA!==group.ownerEvidenceSHA||owner.number!==group.ownerStep||owner.sourceRole!==group.ownerSourceRole||owner.heldCount!==group.ownerExistingHeldCount||!owner.rows.includes(row.ordinal)||group.sourceOnly!==true||group.operationAuthority!==false||!hex(evidenceSHA)||digest(JSON.stringify(raw))!==evidenceSHA||![group.section,group.conditions,group.body,group.sourcePages].every(Array.isArray))fail();
   const pages=new Set();for(const x of group.sourcePages){const pp=d.pages[x.page-1];if(!pp||pp.nativeSourceSHA!==x.nativeSourceSHA||pages.has(x.page)||![x.sourceProofSHA,x.captureSHA,x.reviewSHA].every(hex)||!['historical','actual'].includes(x.sourceRosterRoute))fail();pages.add(x.page);}
   const allRefs=[...group.section,...group.conditions,...group.body];
   if(!allRefs.length||!pages.has(group.ownerPage)||allRefs.some(x=>!pages.has(x.page)||x.page!==group.ownerPage&&!['explicit-cross-page-condition','explicit-cross-page-section-heading'].includes(x.kind)))fail();
   const section=group.section.map(x=>ref(d,x,['section-heading','conditional-section-heading','explicit-cross-page-section-heading']));
   const conditions=group.conditions.map(x=>ref(d,x,['preceding-source-context','section-condition','same-step-context','explicit-cross-page-condition','source-page-condition','same-section-precondition','explicit-preceding-step-condition']));
   const body=group.body.map(x=>ref(d,x,['same-step-body']));
   const key=group.edition+':'+group.ownerPage+':'+group.ownerSourceSHA,local=slot(d,group.ownerPage);if(all.has(key)||local.groups.has(group.ownerSourceSHA))fail();
   const result={section,conditions,body,evidenceSHA};all.set(key,result);local.groups.set(group.ownerSourceSHA,result);
  }
  for(const x of reg.documentConditions||[]){
   const {evidenceSHA,...raw}=x,d=docs.get(x.edition);if(!d||d.id!==x.sourceId||x.sourceOnly!==true||x.operationAuthority!==false||!hex(evidenceSHA)||digest(JSON.stringify(raw))!==evidenceSHA||!Array.isArray(x.context)||!x.context.length||!Array.isArray(x.sourcePages)||documentConditions.has(x.edition))fail();
   const pages=new Set();for(const src of x.sourcePages){const pp=d.pages[src.page-1];if(!pp||pp.nativeSourceSHA!==src.nativeSourceSHA||pages.has(src.page)||![src.sourceProofSHA,src.captureSHA,src.reviewSHA].every(hex)||!['actual','historical'].includes(src.sourceRosterRoute))fail();pages.add(src.page);}
   const refs=x.context.map(r=>ref(d,r,['document-wide-safety']));if(refs.some(r=>!pages.has(r.page)))fail();documentConditions.set(x.edition,{refs,evidenceSHA});
  }
  for(const w of [...reg.withdraw,...(reg.crossPageWithdraw||[])]){
   const d=docs.get(w.edition),p=d?.pages[w.ownerPage-1],owner=p?.procedures.find(g=>g.ownerSourceSHA===w.ownerSourceSHA),marker=p?.rows.find(r=>r.ordinal===w.ownerOrdinal);
   const destinations=w.replacementOwners??w.replacementOwnerSHAs?.map(ownerSourceSHA=>({page:w.ownerPage,ownerSourceSHA}));
   if(!owner||!marker||d.id!==w.sourceId||p.nativeSourceSHA!==w.ownerNativeSourceSHA||marker.sourceSHA!==w.ownerSourceSHA||w.sourceOnly!==true||w.operationAuthority!==false||w.retainOriginalAppendix!==true||!Array.isArray(w.refs)||!w.refs.length||!Array.isArray(destinations)||(!destinations.length&&w.destination!=='source-summary')||(destinations.length&&w.destination!==undefined))fail();
   const refs=w.refs.map(x=>ref(d,x,['withdraw-next-conditional-section-from-old-owner-note','withdraw-next-section-from-old-owner-note']));if(refs.some(x=>x.page!==w.ownerPage||x.ordinal===w.ownerOrdinal||!owner.rows.includes(x.ordinal)))fail();
   for(const a of destinations){const replacement=all.get(w.edition+':'+a.page+':'+a.ownerSourceSHA);if(!replacement||refs.some(r=>![...replacement.section,...replacement.conditions].some(x=>x.page===r.page&&x.ordinal===r.ordinal&&x.sourceSHA===r.sourceSHA&&x.targetSHA===r.targetSHA)))fail();}
   const local=slot(d,w.ownerPage);if(local.withdraw.has(w.ownerSourceSHA))fail();local.withdraw.set(w.ownerSourceSHA,new Set(refs.map(x=>x.ordinal)));
   if(w.destination==='source-summary')local.sourceSummary.push({refs,ownerSourceSHA:w.ownerSourceSHA});
  }
  for(const x of reg.standaloneConditions){const d=docs.get(x.edition),p=d?.pages[x.page-1];if(!p||d.id!==x.sourceId||x.sourceOnly!==true||x.operationAuthority!==false||!Array.isArray(x.context)||!x.context.length)fail();const refs=x.context.map(r=>ref(d,r,['atomic-warning','explicit-source-condition-without-active-owner']));if(refs.some(r=>r.page!==x.page))fail();slot(d,x.page).standalone.push(...refs.map(r=>r.text));}
  byPage.documentConditions=documentConditions;return byPage;
 }
 // This overlay changes projected ownership only after the entire previous
 // native/figure/context catalogue has passed its original validation. No
 // source member or approved target is created, stored or learned here.
 function authoredStepProjection(reg,base,validated,digest,current=false){
  const fail=()=>{throw Error('手冊原生完整編號步驟來源證據不符');};
  if(reg?.schema!=='manual-exact-authored-step-admission-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||!hex(reg.qualifiedLedgerSHA)||reg.catalogSHA!==digest(JSON.stringify(base))||!Array.isArray(reg.scopes))fail();
  const scopes=new Map(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const contains=(a,b)=>b[0]>=a[0]-Number.EPSILON&&b[1]>=a[1]-Number.EPSILON&&b[0]+b[2]<=a[0]+a[2]+Number.EPSILON&&b[1]+b[3]<=a[1]+a[3]+Number.EPSILON;
  for(const scope of reg.scopes){
   const {proofSHA,...raw}=scope,key=scope.edition+':'+scope.page,d=base.documents.find(q=>q.sourceSHA===scope.edition),p=d?.pages[scope.page-1];
   if(!p||d.id!==scope.sourceId||p.nativeSourceSHA!==scope.nativeSourceSHA||(!p.sourceGeometryBound&&!scope.alternateRoster)||!hex(scope.nativeGeometrySHA)||!hex(scope.actualTargetProofSHA)||digest(JSON.stringify(raw))!==proofSHA||scope.sourceOnly!==true||scope.operationAuthority!==false||scopes.has(key)||!Array.isArray(scope.groups)||!scope.groups.length)fail();
   const owners=new Set(),assigned=new Set(),rows=new Map(p.rows.map(r=>[r.ordinal,r])),alternate=scope.alternateRoster;
   if(alternate){
    const v=alternate.originalViewport,diffs=alternate.differingOrdinals;
    if(alternate.schema!=='exact-current-heading-number-prefix-owner-geometry-v1'||alternate.sourceOnly!==true||alternate.operationAuthority!==false||alternate.sourceRosterSHA!==p.nativeSourceSHA||!hex(alternate.geometryRosterSHA)||alternate.geometryRosterSHA===p.nativeSourceSHA||!hex(alternate.originalSourceProofSHA)||!same(alternate.sourceView,p.view)||!v||!Array.isArray(v.viewBox)||v.viewBox.length!==4||!v.viewBox.every(Number.isFinite)||v.rotation!==p.view[2]||v.userUnit!==1||v.viewBox[2]-v.viewBox[0]!==p.view[0]||v.viewBox[3]-v.viewBox[1]!==p.view[1]||!Array.isArray(diffs)||!diffs.length||new Set(diffs.map(x=>x.ordinal)).size!==diffs.length||diffs.some(x=>x.role!=='printed-section-number-in-current-source'||!Number.isSafeInteger(x.ordinal)||x.ordinal<0||x.ordinal>=p.sourceCount||!hex(x.sourceSHA)||!hex(x.nativeGeometrySourceSHA)||x.sourceSHA===x.nativeGeometrySourceSHA||rows.get(x.ordinal)?.sourceSHA!==x.sourceSHA))fail();
   }
   const ref=m=>{const r=rows.get(m?.ordinal);if(!r||r.sourceSHA!==m.sourceSHA||r.targetSHA!==m.targetSHA||r.evidenceSHA!==m.evidenceSHA)fail();return r;};
   for(const g of scope.groups){
    const marker=ref(g.marker),detail=ref(g.detail),old=p.procedures.find(x=>x.ownerSourceSHA===g.ownerSourceSHA);
    const inline=g.sourceRole==='printed-numbered-imperative',indexed=g.sourceRole==='indexed-source-step',pin=p.sourceSteps.find(x=>x.sourceSHA===marker.sourceSHA),combinedIndexed=current&&indexed&&detail===marker&&!/^(?:步驟|Step)\s*\d+(?:[.-]\d+)*[a-z]?\s*[:：.]?$/iu.test(base.targets[marker.targetSHA].trim());
    if(g.sourceOnly!==true||g.operationAuthority!==false||!indexed&&!inline||!validNumber(g.number)||g.ownerSourceSHA!==marker.sourceSHA||indexed&&(marker.step!==g.number||marker.stepRole!==g.sourceRole||detail===marker&&!combinedIndexed)||inline&&(detail!==marker||pin&&(pin.number!==g.number||pin.role!==g.sourceRole)||marker.step!==undefined&&(marker.step!==g.number||marker.stepRole!==g.sourceRole))||detail.route==='accepted-linked-source-member'||detail.caption||detail.priorReviewedTarget?.role==='heading-reference'||detail.priorReviewedTarget?.role==='condition-reference'&&!(current==='verified-group'&&indexed&&detail.safetyReference===true&&detail.stepOwnerSHA===g.ownerSourceSHA&&g.members.length>=2)||!same(old??null,g.previousOwner)||old?.heldCount&&(!current||current!=='verified-group'&&p.heldCount!==0)||owners.has(g.ownerSourceSHA)||!validRect(g.rect)||!validRect(g.markerRect)||!validRect(g.bodyRect)||!contains(g.rect,g.markerRect)||!contains(g.rect,g.bodyRect)||indexed&&!combinedIndexed&&g.bodyRect[0]<g.markerRect[0]+g.markerRect[2]-Number.EPSILON||!Array.isArray(g.members)||g.members.length<(indexed&&!combinedIndexed?2:1)||g.members[0].ordinal!==marker.ordinal||indexed&&!combinedIndexed&&g.members[1].ordinal!==detail.ordinal)fail();
    const members=g.members.map(ref),ord=new Set(members.map(r=>r.ordinal));
    if(ord.size!==members.length||members.some(r=>assigned.has(r.ordinal)||r.ordinal!==marker.ordinal&&r.step!==undefined||r.route==='accepted-linked-source-member'&&!ord.has(r.linkedOwnerOrdinal)||r.sourceGroup&&!r.sourceGroup.memberOrdinals.every(i=>ord.has(i))||p.procedures.some(q=>q.ownerSourceSHA!==g.ownerSourceSHA&&q.rows.includes(r.ordinal)&&!(current==='verified-group'&&scope.groups.some(x=>x.ownerSourceSHA===q.ownerSourceSHA&&same(x.previousOwner,q)&&!x.members.some(m=>m.ordinal===r.ordinal))))))fail();
    if(alternate){
     if(g.sourceRole!=='printed-numbered-imperative'||!Array.isArray(g.sourceGeometryMembers)||g.sourceGeometryMembers.length!==members.length||g.sourceGeometryMembers.some((m,j)=>m.ordinal!==members[j].ordinal||m.sourceSHA!==members[j].sourceSHA||!validRect(m.rect)||!contains(g.rect,m.rect)||alternate.differingOrdinals.some(x=>x.ordinal===m.ordinal)))fail();
     const rs=g.sourceGeometryMembers.map(m=>m.rect),l=Math.min(...rs.map(r=>r[0])),t=Math.min(...rs.map(r=>r[1])),right=Math.max(...rs.map(r=>r[0]+r[2])),bottom=Math.max(...rs.map(r=>r[1]+r[3]));
     if(!same(g.rect,[l,t,right-l,bottom-t]))fail();
    }else if(g.sourceGeometryMembers!==undefined)fail();
    for(const r of members)assigned.add(r.ordinal);owners.add(g.ownerSourceSHA);
   }
   scopes.set(key,scope);
  }
  return {...validated,page:(doc,page)=>{
   const p=validated.page(doc,page),scope=scopes.get(doc?.sourceSHA+':'+page);if(!p||!scope)return p;
   const rows=p.rows.map(r=>({...r})),by=new Map(rows.map(r=>[r.ordinal,r])),procedures=[...p.procedures],sourceSteps=[...p.sourceSteps];
   for(const g of scope.groups){
    const i=procedures.findIndex(q=>q.ownerSourceSHA===g.ownerSourceSHA),prior=i<0?null:procedures[i];
    for(const r of rows)if(r.stepOwnerSHA===g.ownerSourceSHA){delete r.stepOwner;delete r.stepOwnerSHA;}
    for(const m of g.members){const r=by.get(m.ordinal);r.stepOwner=g.number;r.stepOwnerSHA=g.ownerSourceSHA;}
    const marker=by.get(g.marker.ordinal);marker.rect=g.rect;marker.step=g.number;marker.stepRole=g.sourceRole;if(!sourceSteps.some(s=>s.sourceSHA===g.ownerSourceSHA))sourceSteps.push({number:g.number,sourceSHA:g.ownerSourceSHA,role:g.sourceRole});
    const group={number:g.number,sourceRole:g.sourceRole,ownerSourceSHA:g.ownerSourceSHA,rows:g.members.map(m=>m.ordinal),heldCount:0,rect:g.rect,photos:prior?.photos||[],sourceNativeOwnerProofSHA:scope.proofSHA,authoredDetailOrdinal:g.detail.ordinal,authoredComplete:true,authoredBodyOrdinals:g.sourceRole==='printed-numbered-imperative'?g.members.map(m=>m.ordinal):current?g.members.slice(g.detail.ordinal===g.marker.ordinal?0:1).map(m=>m.ordinal):[g.detail.ordinal]};
    if(i<0)procedures.push(group);else procedures[i]=group;
   }
   // Use actual marker source order; preserve source section/step identities.
   const sourceOrder=new Map(rows.map(r=>[r.sourceSHA,r.ordinal]));sourceSteps.sort((a,b)=>sourceOrder.get(a.sourceSHA)-sourceOrder.get(b.sourceSHA));const order=new Map(sourceSteps.map((s,i)=>[s.sourceSHA,i]));
   procedures.sort((a,b)=>order.get(a.ownerSourceSHA)-order.get(b.ownerSourceSHA));
   return {...p,rows,procedures,sourceSteps,sourceStepNumbers:sourceSteps.map(s=>s.number),...(scope.alternateRoster?{authoredScopedGeometry:{ownerSHAs:scope.groups.map(g=>g.ownerSourceSHA),sourceView:scope.alternateRoster.sourceView,originalViewport:scope.alternateRoster.originalViewport,proofSHA:scope.proofSHA}}:{})};
  }};
 }
 // A later independently qualified local page may add exact source
 // reading references without granting operation, photo or painting authority.
 function resolveEarlyArchiveOverlay(raw,docs,target,digest){
  const e=raw.earlyArchiveQualifiedReferenceOverlay,graphics=new Map();if(e===undefined)return graphics;
  const fail=()=>{throw Error('手冊新核對原文／圖字來源證據不符');};
  if(e.schema!=='manual-early-archive-exact-source-applied-v1'||e.sourceOnly!==true||e.operationAuthority!==false||e.automaticStore!==false||![e.overlaySHA,e.previousCanonicalSHA,e.qualifiedLedgerSHA,e.sourceAssociationSHA].every(hex)||!/^([a-f0-9]{40})$/u.test(e.sourceCandidateSHA)||!Array.isArray(e.scopes)||!Array.isArray(e.graphicReferences)||!Array.isArray(e.addedTargetSHAs))fail();
  const old=structuredClone(raw);delete old.earlyArchiveQualifiedReferenceOverlay;const scopeMap=new Map(),refs=new Set(),usedTargets=new Set();
  for(const s of e.scopes){const d=docs.get(s.edition),p=d?.pages[s.page-1],q=old.documents.find(x=>x.sourceSHA===s.edition)?.pages[s.page-1],k=s.edition+':'+s.page;
   if(!q||!p||d.id!==s.sourceId||p.nativeSourceSHA!==s.nativeSourceSHA||p.sourceCount!==s.sourceCount||scopeMap.has(k)||s.sourceOnly!==true||s.operationAuthority!==false||!Array.isArray(s.addedRows)||!Array.isArray(s.addedOrdinals)||s.addedRows.length!==s.addedOrdinals.length||p.heldCount+s.addedOrdinals.length!==s.priorHeldCount||p.heldSafetyCount!==s.priorHeldSafetyCount||![s.reviewSHA,s.receiptSHA,s.actualBeforeSHA,s.actualAfterSHA,s.actualSavedPDFSHA,s.actualReopenedTextSHA,s.sourceProofSHA,s.sourceFrameShardSHA].every(hex))fail();
   for(const r of s.addedRows){if(!s.addedOrdinals.includes(r.ordinal)||r.step!==undefined||r.conceptRoles!==undefined||!p.rows.some(x=>JSON.stringify(x)===JSON.stringify(r)))fail();usedTargets.add(r.targetSHA);}
   q.rows=q.rows.filter(r=>!s.addedOrdinals.includes(r.ordinal));q.heldCount=s.priorHeldCount;q.heldSafetyCount=s.priorHeldSafetyCount;scopeMap.set(k,s);
  }
  for(const r of e.graphicReferences){const d=docs.get(r.edition),p=d?.pages[r.page-1],k=r.edition+':'+r.page,s=scopeMap.get(k),id=k+':'+r.ordinal,a=r.sourceInventoryOwner,mt=a?.assetKey?.match(/^rgba:(\d+)x(\d+):([a-f0-9]{64})$/u),b=r.sourceAssetBox,box=(x,pixels=false)=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite)&&(!pixels||x[0]>=0&&x[1]>=0)&&x[2]>x[0]&&x[3]>x[1];
   if(!mt||mt[3]!==r.sourceAssetSHA||!box(b,true)||b[2]>Number(mt[1])||b[3]>Number(mt[2])||!box(a.box)||!Number.isSafeInteger(a.operatorIndex)||a.operatorIndex<0||!p||!s||d.id!==r.sourceId||refs.has(id)||!Number.isSafeInteger(r.ordinal)||r.ordinal<0||r.sourceOnly!==true||r.operationAuthority!==false||r.automaticStore!==false||r.role!=='source-visible-graphic-reference-not-operation'||![r.sourceSHA,r.targetSHA,r.approvedOriginEvidenceSHA,r.graphicProofSHA,r.sourceAssetSHA,r.sourceAssetCropSHA,r.sourceInventoryPageSHA,r.currentSourceReviewSHA,r.actualSavedPDFSHA,r.actualReopenedTextSHA].every(hex)||!target.has(r.targetSHA)||r.currentSourceReviewSHA!==s.reviewSHA||r.actualSavedPDFSHA!==s.actualSavedPDFSHA||r.actualReopenedTextSHA!==s.actualReopenedTextSHA)fail();
   refs.add(id);usedTargets.add(r.targetSHA);if(!graphics.has(k))graphics.set(k,[]);graphics.get(k).push({...r,translation:target.get(r.targetSHA)});
  }
  for(const k of e.addedTargetSHAs){if(!target.has(k)||!usedTargets.has(k))fail();delete old.targets[k];}
  if(digest(JSON.stringify(old))!==e.previousCanonicalSHA)fail();return graphics;
 }
 function postAuthoredContextProjection(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊完整原文步驟上下文來源證據不符');},a=base.referenceAuthoredStepAdmission,prior=base.referenceFigureOwnershipGroups?.procedureContext,scopeMap=new Map(a?.scopes.map(s=>[s.edition+':'+s.page,s])||[]);
  if(!a||!prior||reg?.schema!=='manual-post-authored-procedure-context-reference-pack-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!=='919434f5e2f59148453bba310199005fcf337c99e28b1437669e3d9e71fb1040'||!Array.isArray(reg.groups))fail();
  const exact=new Map(),docs=new Map(base.documents.map(d=>[d.sourceSHA,{...d,pages:d.pages.map(p=>validated.page(d,p.page))}]));
  for(const g of reg.groups){const s=scopeMap.get(g.edition+':'+g.ownerPage),o=s?.groups.find(x=>x.ownerSourceSHA===g.ownerSourceSHA);if(!o||o.previousOwner!==null||s.proofSHA!==g.authoredScopeProofSHA||s.nativeGeometrySHA!==g.authoredGeometrySHA||digest(JSON.stringify(o.members))!==g.authoredMembersSHA||prior.groups.some(x=>x.edition===g.edition&&x.ownerPage===g.ownerPage&&x.ownerSourceSHA===g.ownerSourceSHA))fail();}
  const resolved=resolveProcedureContext({schema:'manual-current-procedure-context-reference-pack-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,catalogSHA:reg.catalogSHA,qualifiedLedgerSHA:reg.qualifiedLedgerSHA,groups:reg.groups,withdraw:[],standaloneConditions:[]},docs,new Map(Object.entries(base.targets)),digest);
  return {...validated,page:(doc,n)=>{const p=validated.page(doc,n),q=resolved.get(doc?.sourceSHA+':'+n);if(!p||!q)return p;const old=p.procedureContext||{groups:new Map(),withdraw:new Map(),standalone:[],sourceSummary:[]};return {...p,procedureContext:{...old,groups:new Map([...old.groups,...q.groups])}};}};
 }
 function currentNormalSaveProjection(input,digest,field='currentNormalSaveQualifiedSourceOverlay',pin='f735903f4cf092d436a73942a6ec69f832716211b66dbbb5f3eb4ad7d16cc406'){
  const fail=()=>{throw Error('手冊直接匯出完整來源證據不符');},reg=input[field];
  if(!reg||reg.schema!=='manual-current-normal-save-source-applied-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!==pin)fail();
  const base=structuredClone(input);delete base[field];const scopes=new Map(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const s of reg.scopes){const d=input.documents.find(x=>x.sourceSHA===s.edition),p=d?.pages[s.page-1],q=base.documents.find(x=>x.sourceSHA===s.edition)?.pages[s.page-1],k=s.edition+':'+s.page;if(!p||!q||d.id!==s.sourceId||p.nativeSourceSHA!==s.nativeSourceSHA||p.sourceCount!==s.sourceCount||scopes.has(k)||s.sourceOnly!==true||s.operationAuthority!==false||p.rows.length+p.heldCount!==p.sourceCount||p.heldSafetyCount!==s.priorHeldSafetyCount||p.heldCount+s.applied.filter(c=>!c.prior).length!==s.priorHeldCount)fail();
   for(const {prior,row} of s.applied){const i=q.rows.findIndex(r=>r.ordinal===row.ordinal);if(i<0||!same(q.rows[i],row)||!hex(row.targetSHA)||typeof input.targets[row.targetSHA]!=='string'||digest(input.targets[row.targetSHA])!==row.targetSHA||row.step!==undefined||row.conceptRoles!==undefined)fail();if(prior)q.rows[i]=prior;else q.rows.splice(i,1);}
   q.rows.sort((a,b)=>a.ordinal-b.ordinal);q.heldCount=s.priorHeldCount;q.heldSafetyCount=s.priorHeldSafetyCount;
   for(const g of s.groups){const rows=g.memberOrdinals.map(n=>p.rows.find(r=>r.ordinal===n));if(!rows.every(r=>r&&r.targetSHA===g.approvedTargetSHA))fail();if(rows.length>1&&(!same(rows[0].sourceGroup?.memberOrdinals,g.memberOrdinals)||rows.slice(1).some(r=>r.route!=='accepted-linked-source-member'||r.linkedOwnerOrdinal!==g.ownerOrdinal||r.linkedSourceGroupSHA!==g.sourceGroupSHA)))fail();}
   scopes.set(k,{p,q,s});
  }
  for(const h of reg.addedTargetSHAs)delete base.targets[h];if(digest(JSON.stringify(base))!==reg.previousCanonicalSHA)fail();const validated=readCatalog(base,digest);
  return {...validated,lookup:(sha,bytes,pages)=>validated.lookup(sha,bytes,pages)?input.documents.find(d=>d.sourceSHA===sha):null,page:(doc,n)=>{const oldDoc=base.documents.find(d=>d.sourceSHA===doc?.sourceSHA),v=validated.page(oldDoc,n),scope=scopes.get(doc?.sourceSHA+':'+n);if(!v||!scope)return v;const changed=new Map(scope.s.applied.map(c=>[c.row.ordinal,c.row])),rows=scope.p.rows.map(r=>changed.has(r.ordinal)?{...r,translation:input.targets[r.targetSHA]}:v.rows.find(x=>x.ordinal===r.ordinal));if(rows.some(r=>!r))fail();return {...v,rows,heldCount:scope.p.heldCount,heldSafetyCount:scope.p.heldSafetyCount};}};
 }
 function currentAuthoredProjection(reg,base,validated,digest,field='currentNormalSaveQualifiedSourceOverlay',pin='d9a49bb71dbbb7c3b83ebe41c0866bc80d11edffb664c2fe6b3a6e94f826a585'){
  const fail=()=>{throw Error('手冊直接匯出來源步驟與圖說證據不符');};
  if(reg?.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!==pin||(field?(!base[field]||reg.sourceOverlaySHA!==base[field].overlaySHA):reg.sourceCatalogSHA!==digest(JSON.stringify(base)+'\n')))fail();
  const v=authoredStepProjection({schema:'manual-exact-authored-step-admission-v1',catalogSHA:digest(JSON.stringify(base)),qualifiedLedgerSHA:reg.qualifiedLedgerSHA,sourceOnly:true,operationAuthority:false,automaticStore:false,scopes:reg.scopes},base,validated,digest,field?true:'verified-group'),context=new Map(),figures=new Map(),post=new Map();
  const source=(d,r,kind)=>{const p=v.page(d,r.page),q=p?.rows.find(x=>x.ordinal===r.ordinal);if(!q||p.nativeSourceSHA!==r.nativeSourceSHA||q.sourceSHA!==r.sourceSHA||q.targetSHA!==r.targetSHA||q.evidenceSHA!==r.evidenceSHA)fail();return {...r,kind,text:q.translation,linkedOwnerOrdinal:q.linkedOwnerOrdinal};};
  for(const x of reg.contextReferences){const d=base.documents.find(d=>d.id===x.sourceId),p=v.page(d,x.ownerPage);if(!p?.procedures.some(g=>g.ownerSourceSHA===x.ownerSourceSHA)||x.operationAuthority!==false||x.sourceOnly!==true)fail();const key=d.sourceSHA+':'+x.ownerPage;if(x.groupedConditionMembers&&!x.groupedConditionMembers.every(r=>source(d,r,'source-condition-member')))fail();if(!context.has(key))context.set(key,new Map());context.get(key).set(x.ownerSourceSHA,{section:x.section.map(r=>source(d,r,r.page===x.ownerPage?'section-heading':'explicit-cross-page-section-heading')),conditions:x.conditions.map(r=>source(d,r,r.page===x.ownerPage?'section-condition':'explicit-cross-page-condition')),body:(x.body||[]).map(r=>source(d,r,'same-step-body')),evidenceSHA:digest(JSON.stringify(x))});}
  for(const x of reg.figureReferences||[]){const d=base.documents.find(d=>d.id===x.sourceId&&d.sourceSHA===x.edition),p=v.page(d,x.page);if(!p||x.photoAuthority!==false||x.sourceOnly!==true||x.operationAuthority!==false||!x.captions.every(r=>source(d,r,'source-caption'))||(x.ownerAction&&!source(d,x.ownerAction,'source-action'))||(x.captionContinuations&&!x.captionContinuations.every(q=>x.captions.some(r=>r.ordinal===q.captionOrdinal)&&Array.isArray(q.members)&&q.members.length&&q.members.every(r=>source(d,r,'source-caption-continuation')))))fail();if(!x.ownerSourceSHA)continue;if(!p.procedures.some(g=>g.ownerSourceSHA===x.ownerSourceSHA))fail();const names=x.printedFigureIds||x.captions.map(r=>source(d,r,'source-caption').text.match(/^圖\s*([0-9]+[a-z]?)/iu)?.[1]?.toLowerCase());if(names.some(n=>typeof n!=='string'||!/^\d+[a-z]?$/iu.test(n)))fail();const k=d.sourceSHA+':'+x.page;if(!figures.has(k))figures.set(k,new Map());figures.get(k).set(x.ownerSourceSHA,{state:'held',figures:names});}
  for(const x of reg.postProcedureReferences||[]){const d=base.documents.find(d=>d.id===x.sourceId),p=v.page(d,x.page),k=d?.sourceSHA+':'+x.page;if(!p||x.placement!=='post-procedure-checklist-reference'||x.sourceOnly!==true||x.operationAuthority!==false||x.section.page!==x.page||x.rows.some(r=>r.page!==x.page||r.ordinal<=x.section.ordinal)||post.has(k))fail();post.set(k,{section:source(d,x.section,'section-heading'),rows:x.rows.map(r=>source(d,r,'source-checklist')),evidenceSHA:digest(JSON.stringify(x))});}
  return {...v,page:(doc,n)=>{const p=v.page(doc,n),k=doc?.sourceSHA+':'+n,c=context.get(k),f=figures.get(k),after=post.get(k);if(!p)return p;const old=p.procedureContext||{groups:new Map(),withdraw:new Map(),standalone:[],sourceSummary:[]},groups=new Map(old.groups);if(c)for(const [owner,q] of c){const previous=groups.get(owner);if(previous){const unique=(a,b)=>[...a,...b].filter((r,i,all)=>all.findIndex(x=>x.page===r.page&&x.ordinal===r.ordinal&&x.targetSHA===r.targetSHA)===i);groups.set(owner,{...q,section:unique(q.section,previous.section),conditions:unique(q.conditions,previous.conditions),body:unique(q.body,previous.body)});}else groups.set(owner,q);}const owners=new Map(p.explicitFigureOwners||[]);if(f)for(const [owner,q] of f)if(!owners.has(owner))owners.set(owner,q);return {...p,...(c?{procedureContext:{...old,groups}}:{}),...(f?{explicitFigureOwners:owners}:{}),...(after?{postProcedureReferences:[after]}:{})};}};
 }
 function exactContextContinuation(reg,base,validated,digest,pin='e391f9011c34194592b6e949290b3e784fd175ac2633f4e08166d37c97e2c32e'){
  const fail=()=>{throw Error('手冊完整跨頁警語來源證據不符');};if(reg?.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!==pin)fail();
  const docs=new Map(base.documents.map(d=>[d.sourceSHA,{...d,pages:d.pages.map(p=>validated.page(d,p.page))}]));for(const x of reg.replacements){const {evidenceSHA,...raw}=x.prior,old=docs.get(x.prior.edition)?.pages[x.prior.ownerPage-1]?.procedureContext?.groups.get(x.prior.ownerSourceSHA);if(!old||old.evidenceSHA!==x.priorEvidenceSHA||evidenceSHA!==x.priorEvidenceSHA||digest(JSON.stringify(raw))!==evidenceSHA||x.replacement.ownerSourceSHA!==x.prior.ownerSourceSHA||x.replacement.edition!==x.prior.edition)fail();}
  const resolved=resolveProcedureContext({schema:'manual-current-procedure-context-reference-pack-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,catalogSHA:digest(JSON.stringify(base)),qualifiedLedgerSHA:reg.qualifiedLedgerSHA,groups:reg.replacements.map(x=>x.replacement),withdraw:[],standaloneConditions:[]},docs,new Map(Object.entries(base.targets)),digest);
  return {...validated,page:(doc,n)=>{const p=validated.page(doc,n),q=resolved.get(doc?.sourceSHA+':'+n);if(!p||!q)return p;return {...p,procedureContext:{...p.procedureContext,groups:new Map([...p.procedureContext.groups,...q.groups])}};}};
 }
 function currentVerifiedTargetReplacement(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊現行來源譯文證據不符');},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(reg?.schema!=='manual-current-verified-target-replacement-overlay-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!=='1db94004e26e7b4427925a82314d54102e7594f1f5a466a9d35e6f70ecf4afa5'||digest(JSON.stringify(base)+'\n')!==reg.baseCatalogSHA)fail();
  const newBase=structuredClone(base),d=newBase.documents.find(x=>x.id===reg.sourceId&&x.sourceSHA===reg.edition),p=d?.pages[reg.page-1],changes=new Map();
  if(!p||p.nativeSourceSHA!==reg.nativeSourceSHA||p.sourceCount!==reg.sourceCount||!hex(reg.qualifiedLedgerSHA)||!hex(reg.reviewSHA)||!hex(reg.actualReopenedTextSHA)||!reg.actualPhotoInteriorProofs.every(q=>q.equal===true&&hex(q.beforeRGBSHA)&&q.beforeRGBSHA===q.afterRGBSHA))fail();
  for(const [h,t] of Object.entries(reg.targets)){if(!hex(h)||digest(t)!==h||newBase.targets[h]!==undefined&&newBase.targets[h]!==t)fail();newBase.targets[h]=t;}
  for(const c of reg.replacementRows){const i=p.rows.findIndex(r=>r.ordinal===c.ordinal),r=c.currentRow;if(i<0||changes.has(c.ordinal)||!same(p.rows[i],c.previousRow)||r.ordinal!==c.ordinal||r.sourceSHA!==c.sourceSHA||r.sourceSHA!==c.previousRow.sourceSHA||r.targetSHA!==c.currentObservedTargetSHA||r.evidenceSHA!==reg.reviewSHA||!reg.targets[r.targetSHA]||c.sourceOnly!==true||c.operationAuthority!==false)fail();const {targetSHA:oldTarget,evidenceSHA:oldEvidence,...oldRest}=c.previousRow,{targetSHA:newTarget,evidenceSHA:newEvidence,...newRest}=r;if(!same(oldRest,newRest))fail();p.rows[i]=r;changes.set(c.ordinal,r);}
  const patched={...validated,page:(doc,n)=>{const v=validated.page(doc,n);if(!v||doc.sourceSHA!==reg.edition||n!==reg.page)return v;return {...v,rows:v.rows.map(r=>{const c=changes.get(r.ordinal);return c?{...r,...c,translation:newBase.targets[c.targetSHA]}:r;})};}};
  const author={schema:'manual-exact-authored-step-admission-v1',catalogSHA:digest(JSON.stringify(newBase)),qualifiedLedgerSHA:reg.qualifiedLedgerSHA,sourceOnly:true,operationAuthority:false,automaticStore:false,scopes:[reg.authoredScope]};
  return authoredStepProjection(author,newBase,patched,digest,'verified-group');
 }
 function currentVerifiedFigureGraph(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊現行原廠圖像證據不符');},helper=root.SopManualCrossPageFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-cross-page-figure-source-registry.js'):null);
  if(!helper||reg?.schema!=='manual-current-verified-figure-graph-extension-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!=='6b8ca2456e505e45984a5d733c0c26e156ce6341fc37b93e50bb0c2f4ecc5726'||reg.baseCatalogSHA!==digest(JSON.stringify(base)+'\n'))fail();
  const groups=new Map(),owners=new Map(),seenGroups=new Set(),seenOwners=new Set(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const d of base.documents){const doc={...d,pages:d.pages.map(p=>validated.page(d,p.page))},g=helper.resolve(reg.registry,doc,digest),o=helper.resolveActionOwners(reg.registry,doc,digest,g);
   for(const x of g){if(seenGroups.has(x.evidenceSHA)||doc.pages[x.page-1].crossFigureProjection?.some(y=>x.page===y.page&&x.number===y.number&&x.kind===y.kind))fail();seenGroups.add(x.evidenceSHA);}if(g.length)groups.set(d.sourceSHA,g.map(x=>({...x,...(x.caption?{captionText:base.targets[x.caption.targetSHA]}:{}),...(x.labels?{labels:x.labels.map(l=>({...l,text:base.targets[l.member.targetSHA]}))}:{})})));
   for(const x of o){const p=doc.pages[x.page-1],prior=p?.explicitFigureOwners?.get(x.ownerSourceSHA);if(!p||seenOwners.has(x.evidenceSHA)||prior&&(!same(prior.figures,x.figures)||prior.state!=='held'))fail();seenOwners.add(x.evidenceSHA);const key=d.sourceSHA+':'+x.page;if(!owners.has(key))owners.set(key,new Map());owners.get(key).set(x.ownerSourceSHA,x);}
  }
  if(seenGroups.size!==reg.registry.groups.length||seenOwners.size!==reg.registry.actionOwners.length)fail();
  return {...validated,page:(doc,n)=>{const p=validated.page(doc,n),g=groups.get(doc?.sourceSHA),o=owners.get(doc?.sourceSHA+':'+n);if(!p||!g&&!o)return p;return {...p,...(g?{crossFigureProjection:[...(p.crossFigureProjection||[]),...g]}:{}),...(o?{explicitFigureOwners:new Map([...(p.explicitFigureOwners||[]),...o])}:{})};}};
 }
 function currentVerifiedUnity(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊現行 Unity 原文與清單證據不符');},o=reg.overlay,r=reg.counted,s=o?.scopes?.[0];
  if(digest(JSON.stringify(reg))!=='c395f86994e5d4f107d1559b5d53d826605fa93b9ad7c95667950c256f57583d'||o.baseCatalogSHA!==digest(JSON.stringify(base)+'\n')||o.sourceOnly!==true||o.operationAuthority!==false||o.automaticStore!==false||o.scopes.length!==1||r.operationAuthority!==false||r.sourceOnly!==true)fail();
  const d=base.documents.find(q=>q.id===s.sourceId&&q.sourceSHA===s.edition),p=validated.page(d,s.page),old=p?.rows.find(q=>q.ordinal===r.ordinal),{referenceSHA,...itemBody}=r;
  if(!p||p.nativeSourceSHA!==s.nativeSourceSHA||p.sourceCount!==s.sourceCount||p.heldCount!==s.priorHeldCount||p.heldSafetyCount!==s.priorHeldSafetyCount||r.edition!==s.edition||r.page!==s.page||r.nativeSourceSHA!==s.nativeSourceSHA||r.reviewSHA!==s.reviewSHA||digest(JSON.stringify(itemBody))!==referenceSHA||!old||old.sourceSHA!==r.sourceSHA||old.targetSHA!==r.targetSHA||old.evidenceSHA!==r.evidenceSHA||r.items.map(x=>x.target).join(' ')!==old.translation||r.items.some(x=>digest(x.source)!==x.sourceSHA||digest(x.target)!==x.targetSHA))fail();
  const added=s.changes.map(({prior,row})=>{const t=o.targets[row.targetSHA];if(prior!==null||p.rows.some(q=>q.ordinal===row.ordinal)||digest(t)!==row.targetSHA||row.route==='accepted-printed-literal'&&row.sourceSHA!==row.targetSHA||row.route!=='accepted-printed-literal'&&row.route!=='accepted-page-association')fail();return {...row,translation:t};});
  if(added.length!==p.heldCount||new Set(added.map(q=>q.ordinal)).size!==added.length)fail();
  return {...validated,page:(doc,n)=>{const q=validated.page(doc,n);return q&&doc.sourceSHA===s.edition&&n===s.page?{...q,heldCount:0,rows:[...q.rows,...added].sort((x,y)=>x.ordinal-y.ordinal),referenceCountedItems:new Map([[r.ordinal,r.items.map(x=>x.target)]])}:q;}};
 }
 function currentVerifiedSource378(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊現行378來源圖文證據不符');},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),exact=r=>({ordinal:r.ordinal,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA});
  if(reg?.schema!=='manual-current-378-verified-source-page-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!=='8bff6d7ffa6c7771f5ccda656e2410640761e98e480b7cc8db1b247514464c66'||reg.baseCatalogSHA!==digest(JSON.stringify(base)+'\n')||![reg.reviewSHA,reg.actualReceiptSHA,reg.actualReopenedTextSHA,reg.actualBeforeSHA,reg.actualAfterSHA,reg.actualSavedPDFSHA,reg.sourceNativeGeometrySHA,reg.sourceInventorySHA].every(hex))fail();
  const d=base.documents.find(x=>x.id===reg.sourceId&&x.sourceSHA===reg.edition),p=d&&validated.page(d,reg.page),find=n=>p.rows.find(r=>r.ordinal===n),check=r=>same(exact(find(r.ordinal)),r);
  if(!p||p.nativeSourceSHA!==reg.nativeSourceSHA||p.sourceCount!==reg.sourceCount||p.heldCount!==0||!p.sourceGeometryBound||!same(p.rows.map(exact),reg.previousRows)||!same(p.procedures.map(g=>({number:g.number,ownerSourceSHA:g.ownerSourceSHA,rows:g.rows,rect:g.rect})),reg.previousGroups))fail();
  const cg=reg.captionGroup,lab=reg.updatedLabel;if(cg.members.length!==2||!cg.members.every(check)||cg.members[1].ordinal!==cg.members[0].ordinal+1||!hex(cg.sourceSHA)||digest(cg.translation)!==cg.targetSHA||!check(lab.prior)||digest(lab.translation)!==lab.targetSHA)fail();
  const [w,h]=reg.sourceDimensions,owners=new Set(),seen=new Set(),photoSeen=new Set(),groups=[];
  for(const g of reg.groups){if(owners.has(g.ownerSourceSHA)||!g.members.length||!g.members.every(check)||g.members[0].sourceSHA!==g.ownerSourceSHA||find(g.members[0].ordinal).step!==g.number||!g.members.every(m=>find(m.ordinal).stepOwnerSHA===g.ownerSourceSHA)||!validRect(g.rect)||g.heldCount!==0||g.members.some(m=>seen.has(m.ordinal)))fail();owners.add(g.ownerSourceSHA);g.members.forEach(m=>seen.add(m.ordinal));const photos=[];
   for(const f of g.photos){if(photoSeen.has(f.figure)||f.owner!==g.number||f.sourceOnly!==true||f.operationAuthority!==false||!f.captionMembers.every(check)||!f.captionText||!validRect(f.rect)||!hex(f.beforeRGBSHA)||f.beforeRGBSHA!==f.afterRGBSHA||!same(f.rect,[f.box[0]/w,f.box[1]/h,(f.box[2]-f.box[0])/w,(f.box[3]-f.box[1])/h])||!hex(f.assetSHA))fail();photoSeen.add(f.figure);const a=f.nativeAsset;if(a&&(!hex(a.assetSHA)||a.assetSHA!==f.assetSHA||!hex(a.decodedRGBASHA)||!Number.isSafeInteger(a.operatorIndex)||!validRect(a.sourceRect))||!a&&f.assetSHA!==reg.actualBeforeSHA)fail();
    if(f.partLabels&&!f.partLabels.every(l=>typeof l.text==='string'&&l.text.split('／').every(t=>f.captionText.includes(t))&&Number.isFinite(l.edgeY)&&l.edgeY>0&&l.edgeY<1&&Array.isArray(l.sourcePixel)&&l.sourcePixel[0]===f.box[2]-1&&l.sourcePixel[2]===f.box[2]&&l.sourcePixel[1]>=f.box[1]&&l.sourcePixel[3]<=f.box[3]))fail();
    photos.push({figure:f.figure,rect:f.rect,assetSHA:f.assetSHA,evidenceSHA:reg.reviewSHA,sourceCaption:f.captionText,captionMemberOrdinals:f.captionMembers.map(r=>r.ordinal),teachingPhotoRects:[f.rect],...(a?{teachingAssets:[a]}:{}),...(f.partLabels?{teachingPartLabels:f.partLabels.map(({text,edgeY})=>({text,edgeY}))}:{}),...(f.teachingSupplement===true?{teachingSupplement:true}:{})});
   }groups.push({number:g.number,sourceRole:g.sourceRole,ownerSourceSHA:g.ownerSourceSHA,rows:g.members.map(r=>r.ordinal),heldCount:0,rect:g.rect,photos});}
  if(groups.length!==reg.groups.length||![...p.procedures].every(g=>owners.has(g.ownerSourceSHA)))fail();
  const captionOwners=new Map();for(const g of reg.groups)for(const f of g.photos)for(const m of f.captionMembers){if(captionOwners.has(m.ordinal)&&captionOwners.get(m.ordinal)!==g.number)fail();captionOwners.set(m.ordinal,g.number);}
  const rows=p.rows.map(r=>{if(!captionOwners.has(r.ordinal))return r;const g=groups.find(g=>g.number===captionOwners.get(r.ordinal)),{conceptRoles,...source}=r,baseRow={...source,stepOwner:g.number,stepOwnerSHA:g.ownerSourceSHA,caption:true};if(r.ordinal===cg.members[0].ordinal)return {...baseRow,targetSHA:cg.targetSHA,translation:cg.translation,evidenceSHA:reg.reviewSHA,sourceGroup:{sourceSHA:cg.sourceSHA,memberOrdinals:cg.members.map(x=>x.ordinal)},route:'accepted-page-association'};if(r.ordinal===cg.members[1].ordinal)return {...baseRow,targetSHA:cg.targetSHA,translation:cg.translation,evidenceSHA:reg.reviewSHA,route:'accepted-linked-source-member',linkedOwnerOrdinal:cg.members[0].ordinal,linkedSourceGroupSHA:cg.sourceSHA};if(r.ordinal===lab.prior.ordinal)return {...baseRow,targetSHA:lab.targetSHA,translation:lab.translation,evidenceSHA:reg.reviewSHA};return baseRow;});
  return {...validated,page:(doc,n)=>{const v=validated.page(doc,n);return v&&doc.sourceSHA===reg.edition&&n===reg.page?{...v,rows,procedures:groups,exactProcedureBodyScopeEdition:reg.edition}:v;}};
 }
 function currentR17SourceProjection(reg,base,validated,digest){
  const fail=()=>{throw Error('手冊現行R17來源圖文證據不符');},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pin=r=>r?{ordinal:r.ordinal,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA}:null,maps=new Map();
  if(reg?.schema!=='manual-current-r17-verified-source-group-projection-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||digest(JSON.stringify(reg))!=='801b82e0e0353424e8ed36a54e549adad00e1a0e1dd5d86ceff718ae5e190915'||reg.baseCatalogSHA!==digest(JSON.stringify(base)+'\n')||!hex(reg.reviewSHA)||!Array.isArray(reg.pages)||!reg.pages.length)fail();
  for(const scope of reg.pages){const d=base.documents.find(x=>x.id===scope.sourceId&&x.sourceSHA===scope.edition),p=d&&validated.page(d,scope.page),key=scope.edition+':'+scope.page;
   if(!p||maps.has(key)||p.nativeSourceSHA!==scope.nativeSourceSHA||p.sourceCount!==scope.sourceCount||p.heldCount!==scope.priorHeldCount||scope.bodySourceSHA!==p.nativeSourceSHA||![scope.bodyTargetSHA,scope.sourceFrameSHA,scope.targetFrameSHA,scope.captureSHA,scope.saveReceiptSHA,scope.savedPDFSHA,scope.semanticProofSHA].every(hex))fail();
   const rows=new Map(p.rows.map(r=>[r.ordinal,r])),seen=new Set();let added=0;
   for(const g of scope.changed){const ids=g.members.map(m=>m.ordinal);
    if(!['whole','literal'].includes(g.kind)||!hex(g.sourceSHA)||!hex(g.targetSHA)||digest(g.translation)!==g.targetSHA||!g.translation.trim()||g.kind==='whole'&&(ids.length<2||g.conceptRoles.some(t=>!['condition','purpose','result'].includes(t)))||g.kind==='literal'&&(ids.length!==1||g.sourceSHA!==g.targetSHA||g.conceptRoles.length)||ids.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>=p.sourceCount||seen.has(n)||i&&n!==ids[i-1]+1||p.procedures.some(x=>x.rows.includes(n))))fail();
    for(const [i,m] of g.members.entries()){const prev=rows.get(m.ordinal);if(!same(pin(prev),m.prior)||!hex(m.sourceSHA)||prev&&prev.sourceSHA!==m.sourceSHA||seen.has(m.ordinal))fail();seen.add(m.ordinal);if(!prev)added++;
     const row={ordinal:m.ordinal,sourceSHA:m.sourceSHA,targetSHA:g.targetSHA,evidenceSHA:scope.semanticProofSHA,route:g.kind==='literal'?'accepted-printed-literal':i===0?'accepted-page-association':'accepted-linked-source-member',translation:g.translation,
      ...(g.kind==='whole'?(i===0?{conceptRoles:g.conceptRoles,sourceGroup:{sourceSHA:g.sourceSHA,memberOrdinals:ids}}:{linkedOwnerOrdinal:ids[0],linkedSourceGroupSHA:g.sourceSHA}):{})};
     rows.set(m.ordinal,row);
    }
   }
   const held=p.heldCount-added;if(held<0||held!==0||rows.size+held!==p.sourceCount)fail();
   maps.set(key,{...p,heldCount:held,rows:[...rows.values()].sort((x,y)=>x.ordinal-y.ordinal)});
  }
  return {...validated,page:(d,n)=>maps.get(d?.sourceSHA+':'+n)||validated.page(d,n)};
 }
 function readCatalog(data,digest){
  if(data?.referenceCurrentR17VerifiedSourcePages!==undefined){const {referenceCurrentR17VerifiedSourcePages:r,...base}=data;return currentR17SourceProjection(r,base,readCatalog(base,digest),digest);}
  if(data?.referenceCurrent378VerifiedFo13!==undefined){const {referenceCurrent378VerifiedFo13:r,...base}=data;return currentVerifiedSource378(r,base,readCatalog(base,digest),digest);}
  if(data?.referenceCurrent375QualifiedUnity!==undefined){const {referenceCurrent375QualifiedUnity:r,...base}=data;return currentVerifiedUnity(r,base,readCatalog(base,digest),digest);}
  if(data?.referenceCurrent374VerifiedFigureGraph!==undefined){const {referenceCurrent374VerifiedFigureGraph:r,...base}=data;return currentVerifiedFigureGraph(r,base,readCatalog(base,digest),digest);}
  if(data?.referenceCurrent374CommonSourceExtension!==undefined){const {referenceCurrent374CommonSourceExtension:r,...base}=data;if(r.schema!=='manual-current-exact-source-procedure-repair-v1'||r.sourceOnly!==true||r.operationAuthority!==false||r.automaticStore!==false||digest(JSON.stringify(r))!=='70332a237094968f82385256f684382cb06080593f4891ca6c58ef1c916b130b'||r.sourceCatalogSHA!==digest(JSON.stringify(base)+'\n'))throw Error('手冊現行共同來源證據不符');const corrected=exactContextContinuation(r.contextReplacement,base,readCatalog(base,digest),digest,'e3ccc15f2a1bf613d7d2d8501b60211bcfd5a35ad948e8fc1ae08ad1fbe8c893');return currentAuthoredProjection(r.extension,base,corrected,digest,null,'54ad6a81cbaa1f426a16d4852e3573ddf4030d501ffcec52b3490b8dc513b884');}

  if(data?.referenceCurrent374TargetReplacement!==undefined){const {referenceCurrent374TargetReplacement:r,...base}=data;return currentVerifiedTargetReplacement(r,base,readCatalog(base,digest),digest);}
  if(data?.referenceRemainingAlternateAuthoredExtension!==undefined){const {referenceRemainingAlternateAuthoredExtension:r,...base}=data;if(digest(JSON.stringify(r))!=='c186d99b760069c0f4331d2fdf85448e07eaf68d41759d963332fadcada4e05d')throw Error("手冊原始操作來源不符");return authoredStepProjection(r,base,readCatalog(base,digest),digest,"verified-group");}
  if(data?.referenceRemainingAuthoredExtension!==undefined){const {referenceRemainingAuthoredExtension,...base}=data;return currentAuthoredProjection(referenceRemainingAuthoredExtension,base,readCatalog(base,digest),digest,null,'cbb638c15b143103cdbf5388e2cd2002ffc8b8f990aabbcf9219b86e7a590d9f');}
  if(data?.referencePrintedFigureExtension!==undefined){const {referencePrintedFigureExtension,...base}=data,helper=root.SopManualCrossPageFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-cross-page-figure-source-registry.js'):null);return helper.applyPrintedReferenceExtension(referencePrintedFigureExtension,base,readCatalog(base,digest),digest);}
  if(data?.referenceExactContextContinuation!==undefined){const {referenceExactContextContinuation,...base}=data;return exactContextContinuation(referenceExactContextContinuation,base,readCatalog(base,digest),digest);}

  if(data?.referenceCurrent373NormalAuthoredExtension!==undefined){const {referenceCurrent373NormalAuthoredExtension,...base}=data;return currentAuthoredProjection(referenceCurrent373NormalAuthoredExtension,base,readCatalog(base,digest),digest,'current373NormalSaveQualifiedSourceOverlay','c79c35b93ca4bae426301825b7058a1a240d021e59523724d10f8248ed14b051');}
  if(data?.current373NormalSaveQualifiedSourceOverlay!==undefined)return currentNormalSaveProjection(data,digest,'current373NormalSaveQualifiedSourceOverlay','11a2428e8023c4d4558892e5784b5387542a75a8c4a6d60ea10d568beb47270d');
  if(data?.referenceCurrentNormalAuthoredExtension!==undefined){const {referenceCurrentNormalAuthoredExtension,...base}=data,v=currentAuthoredProjection(referenceCurrentNormalAuthoredExtension,base,readCatalog(base,digest),digest);return {...v,page:(doc,n)=>{const p=v.page(doc,n);return p&&[...exactProcedureBodyScopes,...reviewedFigureScopes,...figureCropScopes,...uiSourceScopes,...framePhotoScopes].some(s=>s.edition===doc.sourceSHA&&s.page===n&&s.nativeSourceSHA===p.nativeSourceSHA)?{...p,exactProcedureBodyScopeEdition:doc.sourceSHA}:p;}};}

  if(data?.currentNormalSaveQualifiedSourceOverlay!==undefined)return currentNormalSaveProjection(data,digest);

  if(data?.referencePostAuthoredContext!==undefined){const {referencePostAuthoredContext,...base}=data;return postAuthoredContextProjection(referencePostAuthoredContext,base,readCatalog(base,digest),digest);}
  if(data?.referenceAlternateAuthoredStepAdmission!==undefined){const {referenceAlternateAuthoredStepAdmission,...base}=data;return authoredStepProjection(referenceAlternateAuthoredStepAdmission,base,readCatalog(base,digest),digest);}

  if(data?.referenceAuthoredFigureExtension!==undefined){
   const {referenceAuthoredFigureExtension,...base}=data,helper=root.SopManualCrossPageFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-cross-page-figure-source-registry.js'):null),local=root.SopManualFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-figure-source-registry.js'):null);
   return helper.applyAuthoredExtension(referenceAuthoredFigureExtension,base,readCatalog(base,digest),digest,local);
  }
  if(data?.referenceAuthoredStepAdmission!==undefined){const {referenceAuthoredStepAdmission,...base}=data;return authoredStepProjection(referenceAuthoredStepAdmission,base,readCatalog(base,digest),digest);}
  if(data?.schema!=='manual-pdf-source-draft-v1'||data.operationAuthority!==false||data.automaticStore!==false||!hex(data.ledgerSHA)||!Array.isArray(data.documents)||!data.targets||typeof digest!=='function')throw Error('手冊來源索引格式不符');
  const target=new Map(Object.entries(data.targets));for(const [key,value] of target){if(!hex(key)||typeof value!=='string'||digest(value)!==key)throw Error('手冊譯文指紋不符');}
  const docs=new Map(),tables=new Map();for(const d of data.documents){
   if(!hex(d.sourceSHA)||docs.has(d.sourceSHA)||!Number.isSafeInteger(d.bytes)||d.bytes<1||typeof d.id!=='string'||!Array.isArray(d.pages)||!d.pages.length)throw Error('手冊來源身分不符');
   for(const [i,p] of d.pages.entries()){
    if(p.page!==i+1||!hex(p.nativeSourceSHA)||!Number.isSafeInteger(p.heldCount)||p.heldCount<0||!Number.isSafeInteger(p.heldSafetyCount)||p.heldSafetyCount<0||p.heldSafetyCount>p.heldCount||!Array.isArray(p.rows)||p.sourceCount!==p.rows.length+p.heldCount||typeof p.sourceGeometryBound!=='boolean'||!Array.isArray(p.view)||p.view.length!==3||!p.view.every(Number.isFinite)||p.view[0]<=0||p.view[1]<=0||![0,90,180,270].includes(p.view[2]))throw Error('手冊來源頁不符');
    let prev=-1;for(const r of p.rows){
     if(!Number.isSafeInteger(r.ordinal)||r.ordinal<=prev||r.ordinal>=p.sourceCount||!hex(r.sourceSHA)||!target.has(r.targetSHA)||!hex(r.evidenceSHA)||!['accepted-page-association','accepted-printed-literal','accepted-page-source-target','accepted-linked-source-member'].includes(r.route)||r.route==='accepted-printed-literal'&&r.sourceSHA!==r.targetSHA||r.conceptRoles!==undefined&&(!Array.isArray(r.conceptRoles)||r.conceptRoles.some(k=>!['operation','purpose','condition','result'].includes(k)))||r.stepOwner!==undefined&&(!(r.stepOwner===null||validNumber(r.stepOwner))||!hex(r.stepOwnerSHA)))throw Error('手冊來源關聯不符');prev=r.ordinal;
     if(r.crossPageSourceGroup!==undefined){
      const g=r.crossPageSourceGroup;
      if(r.route!=='accepted-page-source-target'||r.step!==undefined||!hex(g.sourceSHA)||!hex(g.targetSHA)||g.approvedOriginEvidenceSHA!==r.evidenceSHA||g.sourceOnly!==true||g.operationAuthority!==false||!Array.isArray(g.members)||g.members.length<2)throw Error('跨頁來源關聯不符');
      let lastPage=0,lastOrdinal=-1;const values=[];
      for(const member of g.members){const sourcePage=d.pages[member.page-1],sourceRow=sourcePage?.rows.find(x=>x.ordinal===member.ordinal);
       if(!sourceRow||!Number.isSafeInteger(member.page)||member.page<lastPage||member.page===lastPage&&member.ordinal<=lastOrdinal||sourceRow.sourceSHA!==member.sourceSHA||sourceRow.targetSHA!==member.targetSHA||!hex(member.captureSHA)||!hex(member.reviewSHA)||!target.has(member.targetSHA))throw Error('跨頁成員來源不符');
       values.push(target.get(member.targetSHA));lastPage=member.page;lastOrdinal=member.ordinal;
      }
      if(g.members[0].page>=p.page||lastPage!==p.page||lastOrdinal!==r.ordinal||digest(values.join(''))!==g.targetSHA)throw Error('跨頁完整譯文指紋不符');
     }
     if(r.priorReviewedTarget!==undefined&&(!hex(r.priorReviewedTarget.currentTargetSHA)||r.priorReviewedTarget.currentTargetSHA===r.targetSHA||r.priorReviewedTarget.reviewSHA!==r.evidenceSHA||r.route!=='accepted-page-association'||r.priorReviewedTarget.role!==undefined&&!['numbered-imperative','ui-imperative','condition-reference','heading-reference'].includes(r.priorReviewedTarget.role)||r.priorReviewedTarget.role==='condition-reference'&&(!r.safetyReference||r.step!==undefined)||r.priorReviewedTarget.role==='heading-reference'&&r.step!==undefined))throw Error('舊核准來源證據不符');
     if(r.step!==undefined&&(!p.sourceGeometryBound||!roleNumber(r.step,r.stepRole)||!stepRole(r.stepRole)||!Array.isArray(r.rect)||r.rect.length!==4||!r.rect.every(Number.isFinite)||r.rect[0]<0||r.rect[1]<0||r.rect[2]<=0||r.rect[3]<=0||r.rect[0]+r.rect[2]>1||r.rect[1]+r.rect[3]>1))throw Error('手冊步驟原文位置不符');
    }
    // Independently verified whole paragraphs may occupy several consecutive
    // original native owners. One approved target belongs to the whole
    // source group; linked owners are coverage only and never duplicate text.
    const byOrdinal=new Map(p.rows.map(r=>[r.ordinal,r]));
    for(const r of p.rows){
     if(r.currentEquivalentTargetSHA!==undefined&&(!hex(r.currentEquivalentTargetSHA)||r.currentEquivalentTargetSHA===r.targetSHA))throw Error('來源等義核對不符');
     if(r.sourceGroup!==undefined){const g=r.sourceGroup;if(r.route==='accepted-linked-source-member'||!hex(g.sourceSHA)||!Array.isArray(g.memberOrdinals)||g.memberOrdinals.length<2||g.memberOrdinals[0]!==r.ordinal||g.memberOrdinals.some((n,i)=>n!==r.ordinal+i))throw Error('完整段落來源關聯不符');for(const n of g.memberOrdinals.slice(1)){const link=byOrdinal.get(n);if(!link||link.route!=='accepted-linked-source-member'||link.linkedOwnerOrdinal!==r.ordinal||link.linkedSourceGroupSHA!==g.sourceSHA||link.targetSHA!==r.targetSHA||link.evidenceSHA!==r.evidenceSHA)throw Error('原文續行關聯不符');}}
     if(r.route==='accepted-linked-source-member'){const owner=byOrdinal.get(r.linkedOwnerOrdinal);if(!owner?.sourceGroup||!owner.sourceGroup.memberOrdinals.slice(1).includes(r.ordinal)||r.linkedSourceGroupSHA!==owner.sourceGroup.sourceSHA||r.step!==undefined||r.conceptRoles!==undefined||r.safetyReference!==undefined)throw Error('原文續行關聯不符');}
    }
    if(!Array.isArray(p.sourceStepNumbers)||p.sourceStepNumbers.some(n=>n!==null&&!validNumber(n))||!Array.isArray(p.sourceSteps)||p.sourceSteps.length!==p.sourceStepNumbers.length||p.sourceSteps.some((r,i)=>r.number!==p.sourceStepNumbers[i]||!roleNumber(r.number,r.role)||!hex(r.sourceSHA)||!stepRole(r.role))||!Array.isArray(p.procedures))throw Error('手冊步驟範圍不符');
    for(const g of p.procedures){if(!roleNumber(g.number,g.sourceRole)||!stepRole(g.sourceRole)||!hex(g.ownerSourceSHA)||!p.sourceGeometryBound||!validRect(g.rect)||!Number.isSafeInteger(g.heldCount)||g.heldCount<0||!Array.isArray(g.rows)||!g.rows.length||new Set(g.rows).size!==g.rows.length||!g.rows.every(o=>p.rows.some(r=>r.ordinal===o&&r.stepOwner===g.number&&r.stepOwnerSHA===g.ownerSourceSHA))||!p.rows.some(r=>r.step===g.number&&r.sourceSHA===g.ownerSourceSHA&&r.stepRole===g.sourceRole)||!Array.isArray(g.photos)||g.photos.some(f=>!validRect(f.rect)||!hex(f.assetSHA)||!hex(f.evidenceSHA)||typeof f.figure!=='string'))throw Error('手冊步驟來源關聯不符');}
   }
   docs.set(d.sourceSHA,d);
  }
  // Exact source-native material rows are separate from action ownership.
  // The package pin protects the entire table registry and source catalogue.
  if(data.referenceTableGroups!==undefined){
   const reg=data.referenceTableGroups;if(reg.schema!=='manual-current-native-product-table-reference-pack-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||!hex(reg.sourceTableProofSHA)||!hex(reg.qualifiedLedgerSHA)||!Array.isArray(reg.tables))throw Error('手冊原生用品表來源不符');
   for(const t of reg.tables){
    const d=docs.get(t.edition),p=d?.pages[t.page-1],key=t.edition+':'+t.page,roles=t.columns;
    if(t.schema!=='manual-native-product-table-v1'||t.sourceOnly!==true||t.operationAuthority!==false||!hex(t.sourceEvidenceSHA)||!p||d.id!==t.sourceId||t.nativeSourceSHA!==p.nativeSourceSHA||JSON.stringify(t.sourceView)!==JSON.stringify(p.view)||tables.has(key)||!Array.isArray(roles)||!([['quantity','sku','name'],['item']].some(r=>JSON.stringify(r)===JSON.stringify(roles)))||!Array.isArray(t.rows)||!t.rows.length||!Array.isArray(t.context)||!Array.isArray(t.footer))throw Error('手冊原生用品表來源不符');
    const members=[t.heading,...t.context,...t.footer],known=new Map(p.rows.map(r=>[r.ordinal,r]));
    for(const r of t.rows){if(!['product','context'].includes(r.role)||!Array.isArray(r.cells)||JSON.stringify(r.cells.map(c=>c.role))!==JSON.stringify(roles)||r.cells.some(c=>!Array.isArray(c.members)||!c.members.length))throw Error('原生用品列來源不符');for(const c of r.cells)members.push(...c.members);}
    const seen=new Set();for(const m of members){if(!m||!Number.isSafeInteger(m.ordinal)||m.ordinal<0||m.ordinal>=p.sourceCount||seen.has(m.ordinal)||!hex(m.sourceSHA)||!validRect(m.rect)||known.has(m.ordinal)&&known.get(m.ordinal).sourceSHA!==m.sourceSHA)throw Error('原生用品表成員來源不符');seen.add(m.ordinal);}
    // A linked approved whole source may occupy many raw native rows, but
    // cannot be split across unrelated quantity / SKU / description cells.
    for(const r of t.rows)for(const c of r.cells){const ids=new Set(c.members.map(m=>m.ordinal));for(const m of c.members){const x=known.get(m.ordinal);if(x?.sourceGroup&&x.sourceGroup.memberOrdinals.some(n=>!ids.has(n))||x?.route==='accepted-linked-source-member'&&!ids.has(x.linkedOwnerOrdinal))throw Error('原生用品表完整語意跨欄來源不符');}}
    tables.set(key,t);
   }
  }
  // A technical comparison is not an equipment-operation or a product list.
  // Column and row membership are exact source geometry; visible-only
  // original numeric literals never become searchable source associations.
  if(data.referenceComparisonGroups!==undefined){
   const reg=data.referenceComparisonGroups;
   if(reg.schema!=='manual-current-native-comparison-table-reference-pack-v1'||reg.sourceOnly!==true||reg.operationAuthority!==false||reg.automaticStore!==false||!Array.isArray(reg.tables))throw Error('手冊原生規格表來源不符');
   const ordered=a=>Array.isArray(a)&&a.length>=2&&a.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=1&&(!i||x>a[i-1]));
   for(const t of reg.tables){
    const d=docs.get(t.edition),p=d?.pages[t.page-1],key=t.edition+':'+t.page;
    if(t.schema!=='manual-native-comparison-table-v1'||t.sourceOnly!==true||t.operationAuthority!==false||t.automaticStore!==false||![t.sourceEvidenceSHA,t.originalFrameSHA,t.currentFrameSHA].every(hex)||!p||d.id!==t.sourceId||t.nativeSourceSHA!==p.nativeSourceSHA||JSON.stringify(t.sourceView)!==JSON.stringify(p.view)||tables.has(key)||!Array.isArray(t.sourceFrameSize)||t.sourceFrameSize.length!==2||t.sourceFrameSize.some(x=>!Number.isSafeInteger(x)||x<1)||!ordered(t.columnsX)||!ordered(t.rowsY)||!Array.isArray(t.matrix)||t.matrix.length!==t.rowsY.length-1||t.matrix.some(r=>!Array.isArray(r)||r.length!==t.columnsX.length-1)||!Array.isArray(t.footer))throw Error('手冊原生規格表來源不符');
    const known=new Map(p.rows.map(r=>[r.ordinal,r])),spans=new Map();
    const inside=(m,slot)=>{const [x,y,w,h]=m.rect, cx=x+w/2,cy=y+h/2;return !slot||cx>=slot[0]&&cx<=slot[2]&&cy>=slot[1]&&cy<=slot[3];};
    const exactSlot=(m,slot)=>slot&&m.rect.every((v,i)=>Math.abs(v-[slot[0],slot[1],slot[2]-slot[0],slot[3]-slot[1]][i])<Number.EPSILON*8);
    function part(m,slot=null){
     if(!m||!validRect(m.rect)||!inside(m,slot))throw Error('原生規格表口格來源不符');
     if(m.kind==='empty-visible-source-slot'){if(!exactSlot(m,slot)||m.text!==undefined||m.ordinal!==undefined)throw Error('原生規格表空格來源不符');return;}
     if(m.kind==='visible-preserved-original-literal'){
      if(!exactSlot(m,slot)||m.searchableAuthority!==false||m.automaticStore!==false||m.ordinal!==undefined||typeof m.text!=='string'||!/^\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?$/u.test(m.text)||digest(m.text)!==m.textSHA||!hex(m.originalCropRGBSHA)||m.originalCropRGBSHA!==m.currentCropRGBSHA)throw Error('原生規格表原圖數值來源不符');return;
     }
     const r=known.get(m.ordinal),v=r&&target.get(r.targetSHA);
     if(m.kind!=='approved-native-source-span'||!r||r.step!==undefined||r.sourceGroup||r.route==='accepted-linked-source-member'||r.sourceSHA!==m.sourceSHA||r.targetSHA!==m.targetSHA||!Number.isSafeInteger(m.start)||!Number.isSafeInteger(m.end)||m.start<0||m.end<=m.start||m.end>v.length||digest(v.slice(m.start,m.end))!==m.textSHA)throw Error('原生規格表核准成員來源不符');
     if(!spans.has(m.ordinal))spans.set(m.ordinal,[]);spans.get(m.ordinal).push([m.start,m.end]);
    }
    for(const [i,row] of t.matrix.entries())for(const [k,m] of row.entries())part(m,[t.columnsX[k],t.rowsY[i],t.columnsX[k+1],t.rowsY[i+1]]);
    for(const m of t.footer)part(m);
    for(const [ordinal,parts] of spans){const v=target.get(known.get(ordinal).targetSHA);let end=0;for(const [a,b] of parts){if(a<end||v.slice(end,a).trim())throw Error('原生規格表完整來源語意不符');end=b;}if(v.slice(end).trim())throw Error('原生規格表完整來源語意不符');}
    tables.set(key,t);
   }
  }
  if(data.currentQualifiedReferenceDelta!==undefined){
   const v=data.currentQualifiedReferenceDelta,d=docs.get(v.edition),p=d?.pages[v.page-1];
   if(v.schema!=='current-independent-source-reference-delta-v1'||v.sourceOnly!==true||v.operationAuthority!==false||v.automaticStore!==false||![v.previousCanonicalSHA,v.currentQualifiedLedgerSHA,v.sourceAssociationSHA,v.comparisonRegistrySHA,v.sourceEvidenceSHA,v.sourceRosterSHA].every(hex)||!p||d.id!==v.sourceId||p.nativeSourceSHA!==v.nativeSourceSHA||!Array.isArray(v.addedRows)||JSON.stringify(v.addedRows.map(r=>r.ordinal))!==JSON.stringify(v.addedOrdinals)||v.addedRows.some(r=>r.step!==undefined||r.conceptRoles!==undefined||r.route!=='accepted-page-association'||!p.rows.some(x=>JSON.stringify(x)===JSON.stringify(r)))||!Array.isArray(v.addedTargetSHAs)||v.addedTargetSHAs.some(h=>!v.addedRows.some(r=>r.targetSHA===h))||digest(JSON.stringify(data.referenceComparisonGroups))!==v.comparisonRegistrySHA)throw Error('現行核對來源頁關聯不符');
  }
  const nativeOverlay=data.referenceNativeStepOwnerGroups,figureOverlay=data.referenceFigureOwnershipGroups;let rawBeforePresentation=null;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(nativeOverlay!==undefined){
   if(nativeOverlay.schema!=='manual-native-source-owner-overlay-v1'||!hex(nativeOverlay.previousCanonicalSHA)||!hex(nativeOverlay.registrySHA)||!nativeOverlay.sourceOnly||nativeOverlay.operationAuthority!==false||nativeOverlay.automaticStore!==false||!Array.isArray(nativeOverlay.scopes))throw Error('手冊原生步驟來源證據不符');
   const seen=new Set(),original=structuredClone(data);delete original.referenceFigureOwnershipGroups;delete original.referenceNativeStepOwnerGroups;
   for(const scope of nativeOverlay.scopes){
    const d=docs.get(scope.edition),p=d?.pages[scope.page-1],key=scope.edition+':'+scope.page;
    if(!p||d.id!==scope.sourceId||p.nativeSourceSHA!==scope.nativeSourceSHA||seen.has(key)||!hex(scope.nativeGeometrySHA)||!hex(scope.sourceNativeOwnerProofSHA)||p.sourceCount!==scope.priorSourceCount||p.heldCount!==scope.priorHeldCount||p.heldSafetyCount!==scope.priorHeldSafetyCount||!Array.isArray(scope.priorRows)||!Array.isArray(scope.priorProcedures)||!Array.isArray(scope.groups))throw Error('手冊原生步驟來源證據不符');
    const content=rows=>rows.map(({stepOwner,stepOwnerSHA,...r})=>r);
    if(!same(content(p.rows),content(scope.priorRows))||!same(p.procedures.map(({number,ownerSourceSHA,rows,rect,heldCount})=>({number,ownerSourceSHA,rows,rect,heldCount})),scope.groups)||p.procedures.some(g=>g.sourceNativeOwnerProofSHA!==scope.sourceNativeOwnerProofSHA))throw Error('手冊原生步驟來源證據不符');
    seen.add(key);const before=original.documents.find(d=>d.sourceSHA===scope.edition).pages[scope.page-1];before.rows=scope.priorRows;before.procedures=scope.priorProcedures;
   }
   if(digest(JSON.stringify(original))!==nativeOverlay.previousCanonicalSHA)throw Error('手冊原生步驟來源證據不符');rawBeforePresentation=original;
  }else if(data.documents.some(d=>d.pages.some(p=>p.procedures.some(g=>g.sourceNativeOwnerProofSHA!==undefined))))throw Error('手冊原生步驟來源證據不符');
  const raw=rawBeforePresentation??Object.fromEntries(Object.entries(data).filter(([k])=>k!=='referenceFigureOwnershipGroups'));const earlyGraphics=resolveEarlyArchiveOverlay(raw,docs,target,digest);
  const figureMaps=new Map(),crossMaps=new Map(),explicitFigureOwners=new Map();let procedureContextMaps=new Map();
  if(figureOverlay!==undefined){
   const f=figureOverlay,base={...data};delete base.referenceFigureOwnershipGroups;
   const helper=root.SopManualFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-figure-source-registry.js'):null),crossHelper=root.SopManualCrossPageFigureSourceRegistry||(typeof module==='object'&&module.exports?require('./manual-cross-page-figure-source-registry.js'):null);
   if(!helper||!crossHelper||f.schema!=='manual-source-figure-overlay-v1'||f.sourceOnly!==true||f.operationAuthority!==false||f.automaticStore!==false||digest(JSON.stringify(base))!==f.previousCanonicalSHA||digest(JSON.stringify(f.figures))!==f.figureRegistrySHA||digest(JSON.stringify(f.crossFigures))!==f.crossRegistrySHA)throw Error('手冊原生圖文來源證據不符');
   const seen=new Set(),seenCross=new Set(),seenExplicit=new Set();for(const d of docs.values()){
    for(const p of d.pages){const proof=helper.project(f.figures,d,p,digest);for(const g of [...proof.groups,...proof.held])seen.add(g.evidenceSHA);if(proof.groups.length||proof.held.length)figureMaps.set(d.sourceSHA+':'+p.page,proof);}
    const groups=crossHelper.resolve(f.crossFigures,d,digest);for(const g of groups)seenCross.add(g.evidenceSHA);if(groups.length)crossMaps.set(d.sourceSHA,groups);
    if(f.crossFigures.actionOwners){for(const a of crossHelper.resolveActionOwners(f.crossFigures,d,digest,groups)){seenExplicit.add(a.evidenceSHA);const key=d.sourceSHA+':'+a.page;if(!explicitFigureOwners.has(key))explicitFigureOwners.set(key,new Map());explicitFigureOwners.get(key).set(a.ownerSourceSHA,a);}}
   }
   if(seen.size!==f.figures.groups.length||seenCross.size!==f.crossFigures.groups.length||seenExplicit.size!==(f.crossFigures.actionOwners?.length||0))throw Error('手冊原生圖文來源證據不符');
   if(f.procedureContext!==undefined){if(digest(JSON.stringify(f.procedureContext))!==f.procedureContextSHA)throw Error('手冊原生章節／安全上下文來源證據不符');procedureContextMaps=resolveProcedureContext(f.procedureContext,docs,target,digest);}
  }
  return {lookup:(sourceSHA,bytes,pageCount)=>{const d=docs.get(sourceSHA);return d&&d.bytes===bytes&&d.pages.length===pageCount?d:null;},sourceForPresentation:(sourceSHA,sourceId,pageCount)=>{const d=docs.get(sourceSHA);return d&&d.id===sourceId&&d.pages.length===pageCount?d:null;},page:(doc,p)=>{const raw=doc?.pages[p-1];if(!raw)return null;const key=doc.sourceSHA+':'+p,rows=raw.rows.map(r=>({...r,translation:target.get(r.targetSHA)})),proof=figureMaps.get(key),cross=crossMaps.get(doc.sourceSHA)||[],procedureContext=procedureContextMaps.get(key),explicitOwners=explicitFigureOwners.get(key),documentConditions=procedureContextMaps.documentConditions?.get(doc.sourceSHA),approvedGraphicReferences=earlyGraphics.get(key);return {...raw,rows,...(approvedGraphicReferences?{approvedGraphicReferences}:{}),...(documentConditions?{documentConditions}:{}),...(explicitOwners?{explicitFigureOwners:explicitOwners}:{}),...(procedureContext?{procedureContext}:{}),...(tables.has(key)?{referenceTable:tables.get(key)}:{}),...(proof?{figureProjection:proof}:{}),...(cross.length?{crossFigureProjection:cross.map(g=>({...g,...(g.caption?{captionText:target.get(g.caption.targetSHA)}:{}),...(g.labels?{labels:g.labels.map(l=>({...l,text:target.get(l.member.targetSHA)}))}:{})}))}: {})};}};

 }
 // The imported original page is kept unmodified. Notes from exact approved
 // source pairs follow original member order. Every missing member is visible.
 function tableReferenceNote(t){
  const heading=[t.heading,...t.context].filter(Boolean);
  return [...t.before,...heading,...(t.columns.length>1?[t.columns.join(' ｜ ')]:[]),...t.rows.map(r=>r.cells.join(' ｜ ')),...t.after].filter(Boolean).join('\n');
 }
 function projectProductTable(known){
  const t=known.referenceTable;if(!t)return null;
  if(t.schema==='manual-native-comparison-table-v1'){
   const by=new Map(known.rows.map(r=>[r.ordinal,r])),used=new Set([...t.matrix.flat(),...t.footer].filter(m=>m.kind==='approved-native-source-span').map(m=>m.ordinal));
   const text=m=>m.kind==='empty-visible-source-slot'?'':m.kind==='visible-preserved-original-literal'?m.text:by.get(m.ordinal).translation.slice(m.start,m.end);
   const before=[],after=[],first=Math.min(...used);for(let n=0;n<known.sourceCount;n++)if(!used.has(n)){const r=by.get(n);if(r?.route==='accepted-linked-source-member')continue;const v=r?.translation||'［原文項目待核對］';(n<first?before:after).push(v);}
   return {schema:'source-reference-product-table-presentation-v1',tableKind:'comparison',sourcePage:t.page,sourceColumnFractions:t.columnsX.slice(1).map((x,i)=>(x-t.columnsX[i])/(t.columnsX.at(-1)-t.columnsX[0])),sourceEvidenceSHA:t.sourceEvidenceSHA,before:['原始手冊內容參考（非現場操作／完成證明）',...before],heading:'原文規格比較表（來源參考）',context:['數值孔徑列之數值為原圖可見且原樣保留，非可搜尋來源關聯；請對照保留的原始表格。'],columns:t.matrix[0].map(text),rows:t.matrix.slice(1).map(r=>({role:'context',cells:r.map(text)})),after:[...after,...t.footer.map(text)],sourceOnly:true,operationAuthority:false};
  }
const by=new Map(known.rows.map(r=>[r.ordinal,r])),pins=[t.heading,...t.context,...t.rows.flatMap(r=>r.cells.flatMap(c=>c.members)),...t.footer],used=new Set(pins.map(m=>m.ordinal));
  // Reject cross-role ownership rather than duplicating a whole target or
  // emitting a false split; the complete original reference remains visible.
  for(const m of pins){const r=by.get(m.ordinal);if(r?.sourceGroup&&r.sourceGroup.memberOrdinals.some(x=>!used.has(x))||r?.route==='accepted-linked-source-member'&&!used.has(r.linkedOwnerOrdinal))return null;}
  const rowText=n=>{const r=by.get(n);if(!r)return '［原文項目待核對］';if(r.route==='accepted-linked-source-member')return '';return (r.step!==undefined?'【'+sourceLabel(r.step,r.stepRole)+'】\n':'')+r.translation;};
  const text=members=>members.map(m=>rowText(m.ordinal)).filter(Boolean).join('\n');
  const before=[],after=[];for(let n=0;n<known.sourceCount;n++)if(!used.has(n)){const v=rowText(n);if(v)(n<t.heading.ordinal?before:after).push(v);}
  const columns=t.columns.map(k=>({quantity:'數量',sku:'料號',name:'品名',item:'原文用品項目'}[k]));
  const result={schema:'source-reference-product-table-presentation-v1',sourceEvidenceSHA:t.sourceEvidenceSHA,before:['原始手冊內容參考（非現場操作／完成證明）',...before],heading:rowText(t.heading.ordinal),context:t.context.map(m=>rowText(m.ordinal)).filter(Boolean),columns,rows:t.rows.map(r=>({role:r.role,cells:r.cells.map(c=>text(c.members))})),after:[...after,...t.footer.map(m=>rowText(m.ordinal)).filter(Boolean)],sourceOnly:true,operationAuthority:false};
  return result;
 }
 // Exact current source-native body scopes independently derived from the
 // retained original native row geometry. Extraction-order caption/heading
 // adjacency is not action ownership. This projection only narrows the
 // selected existing action crop/note; original appendix, unresolved
 // source and separately verified figure ownership remain untouched.
 const bodyScopePin='__SOP_MANUAL_BODY_SCOPE_SHA256__';
 const localBodyRegistry=typeof module==='object'&&module.exports?require('./builtin-manual-procedure-body-scope-registry.json'):null;
 let exactProcedureBodyScopes=localBodyRegistry?.scopes||[],reviewedFigureScopes=localBodyRegistry?.reviewedFigureScopes||[],figureCropScopes=localBodyRegistry?.figureCropScopes||[],uiSourceScopes=localBodyRegistry?.uiSourceScopes||[],framePhotoScopes=localBodyRegistry?.framePhotoScopes||[];
 // A verified source frame may contain an original individual photograph
 // even where the old PDF asset inventory never recorded an embedded object.
 // Preserve only its exact source photograph rectangle and approved caption;
 // a source frame is not itself a photo and never becomes an operation grant.
 function frameSourcePhotos(known,group,selected){
  const scopes=framePhotoScopes.filter(s=>s.edition===known.exactProcedureBodyScopeEdition&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA&&s.ownerSourceSHA===group.ownerSourceSHA&&s.number===group.number);
  if(!scopes.length||!known.sourceGeometryBound||group.heldCount||!group.authoredComplete)return [];
  const digest=root.SopPhotoReference?.digestText||(typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:null),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),find=pin=>known.rows.find(r=>r.ordinal===pin.ordinal&&r.sourceSHA===pin.sourceSHA&&r.targetSHA===pin.targetSHA&&r.evidenceSHA===pin.evidenceSHA),photos=[];
  if(!digest)return [];
  for(const f of scopes){const {evidenceSHA,...proof}=f;
   if(f.schema!=='exact-current-original-frame-photo-scope-v1'||f.sourceOnly!==true||f.operationAuthority!==false||f.automaticStore!==false||!hex(evidenceSHA)||digest(JSON.stringify(proof))!==evidenceSHA||![f.sourceReceiptSHA,f.sourceFrameAssetSHA,f.originalSHA,f.translatedSHA,f.beforeRGBSHA].every(hex)||f.beforeRGBSHA!==f.afterRGBSHA||!same(f.priorRows,group.rows)||f.sourceNativeOwnerProofSHA!==group.sourceNativeOwnerProofSHA||!hex(f.sourceNativeOwnerProofSHA)||!validRect(f.rect)||!Array.isArray(f.sourceDimensions)||f.sourceDimensions.length!==2||!f.sourceDimensions.every(n=>Number.isSafeInteger(n)&&n>0)||!Array.isArray(f.box)||f.box.length!==4||!f.box.every(Number.isSafeInteger))continue;
   const [w,h]=f.sourceDimensions,[l,t,r,b]=f.box;
   if(l<0||t<0||r>w||b>h||l>=r||t>=b||!same(f.rect,[l/w,t/h,(r-l)/w,(b-t)/h]))continue;
   const marker=find(f.marker),action=find(f.action),caption=find(f.caption);
   if(!marker||marker.sourceSHA!==group.ownerSourceSHA||marker.step!==group.number||!action||action.stepOwnerSHA!==group.ownerSourceSHA||!selected.includes(action)||!caption||caption.route!=='accepted-page-association'||caption.stepOwnerSHA&&caption.stepOwnerSHA!==group.ownerSourceSHA||known.procedures.some(g=>g!==group&&g.rows.includes(caption.ordinal))||!/^圖\s*\d/u.test(caption.translation)||!same(sourceFigureIntervals(caption.translation.split(/[:：]/u)[0]).map(x=>x.label),[f.figure]))continue;
   const attached=f.partLabels;if(!Array.isArray(attached)||!attached.every(a=>typeof a.text==='string'&&a.text.trim()&&caption.translation.includes(a.text)&&Number.isFinite(a.edgeY)&&a.edgeY>0&&a.edgeY<1&&Array.isArray(a.sourcePixel)&&a.sourcePixel.length===4&&a.sourcePixel.every(Number.isSafeInteger)&&a.sourcePixel[0]===r-1&&a.sourcePixel[2]===r&&a.sourcePixel[1]>=t&&a.sourcePixel[3]<=b&&a.sourcePixel[1]<a.sourcePixel[3]&&a.edgeY===((a.sourcePixel[1]+a.sourcePixel[3])/2-t)/(b-t)))continue;
   photos.push({figure:f.figure,rect:f.rect,assetSHA:f.originalSHA,evidenceSHA,sourceCaption:caption.translation,captionMemberOrdinals:[caption.ordinal],teachingPhotoRects:[f.rect],teachingPartLabels:attached.map(({text,edgeY})=>({text,edgeY}))});
  }
  return photos.filter((f,_,all)=>all.filter(q=>q.figure===f.figure).length===1);
 }
 function reviewedNativeFigureScope(known,group){
  const matches=reviewedFigureScopes.filter(s=>s.edition===known.exactProcedureBodyScopeEdition&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA&&s.ownerSourceSHA===group.ownerSourceSHA&&s.number===group.number);
  if(matches.length!==1)return null;
  const scope=matches[0],{evidenceSHA,...scopeBody}=scope,digest=root.SopPhotoReference?.digestText||(typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:null),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),find=r=>known.rows.find(x=>x.ordinal===r.ordinal&&x.sourceSHA===r.sourceSHA&&x.targetSHA===r.targetSHA&&x.evidenceSHA===r.evidenceSHA);
  const exact=r=>validRect(r.rect)&&!!find(r),within=(r,s)=>validRect(r)&&validRect(s)&&r[0]>=s[0]&&r[1]>=s[1]&&r[0]+r[2]<=s[0]+s[2]&&r[1]+r[3]<=s[1]+s[3];
  const exactPrior=same(group.rows,scope.previousRows)&&same(group.rect,scope.previousRect),exactAuthored=group.authoredComplete===true&&hex(group.sourceNativeOwnerProofSHA)&&same(group.rows,scope.actionMembers.map(r=>r.ordinal))&&same(group.rect,scope.actionRect);
  if(!digest||!hex(evidenceSHA)||digest(JSON.stringify(scopeBody))!==evidenceSHA||!known.sourceGeometryBound||scope.sourceOnly!==true||scope.operationAuthority!==false||!hex(scope.originalPageSHA)||!hex(scope.visualEvidence?.pngSHA)||!hex(scope.visualEvidence?.nativeXMLSHA)||(!exactPrior&&!exactAuthored)||!validRect(scope.actionRect)||scope.actionMembers[0]?.sourceSHA!==group.ownerSourceSHA||!scope.actionMembers.every(r=>exact(r)&&within(r.rect,scope.actionRect))||!scope.foreign.every(r=>exact(r)&&(exactPrior?group.rows.includes(r.ordinal):!group.rows.includes(r.ordinal)))||!scope.ownCaptionRows.every(exact))return null;
  const selected=scope.actionMembers.map(find);
  if(selected[0].step!==group.number||selected.slice(1).some(r=>r.step!==undefined||r.caption||(!group.rows.includes(r.ordinal)?!scope.allowUnassigned.includes(r.ordinal)||r.stepOwnerSHA!==undefined:r.stepOwnerSHA!==group.ownerSourceSHA)))return null;
  const photos=[];for(const f of scope.photos){
   if(!exact(f.caption)||!scope.ownCaptionRows.some(r=>same(r,f.caption))||!validRect(f.rect)||!hex(f.assetSHA)||!Array.isArray(f.assets)||!f.assets.length||!f.assets.every(a=>Number.isSafeInteger(a.operatorIndex)&&hex(a.assetSHA)&&hex(a.decodedRGBASHA)&&hex(a.sourceCaptureSHA)&&hex(a.sourceObjectProofSHA)&&hex(a.observationSHA)&&within(a.sourceRect,f.rect)))return null;
   const caption=find(f.caption);photos.push({figure:f.figure,rect:f.rect,assetSHA:f.assetSHA,evidenceSHA:scope.evidenceSHA,sourceCaption:(scope.comparison?'原廠來源比較（非操作步驟）：':'')+caption.translation});
  }
  const hidden=new Set([...scope.foreign,...scope.photos.map(f=>f.caption)].map(r=>r.ordinal));
  const body=selected.slice(1).filter(r=>r.route!=='accepted-linked-source-member');
  if(!body.length)return null;
  return {rect:scope.actionRect,body,photos,hidden,missing:scope.missing,conditionHeld:scope.conditionHeld,foreign:new Set(scope.foreign.map(r=>r.ordinal)),closedAction:true,fullActionMark:true,narrowCrop:true};
 }
 function currentExactProcedureBodyScope(known,group){
  try{
   const matches=exactProcedureBodyScopes.filter(s=>s.edition===known.exactProcedureBodyScopeEdition&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA&&s.ownerSourceSHA===group.ownerSourceSHA&&s.number===group.number);
   if(matches.length!==1)return null;const scope=matches[0],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),members=scope.actionMembers,foreign=scope.foreign;
   if(!known.sourceGeometryBound||scope.sourceOnly!==true||scope.operationAuthority!==false||!same(group.rows,scope.previousRows)||!same(group.rect,scope.previousRect)||!validRect(scope.actionRect)||members.length<1||members[0].sourceSHA!==group.ownerSourceSHA)return null;
   const exact=r=>group.rows.includes(r.ordinal)&&validRect(r.rect)&&known.rows.filter(x=>x.ordinal===r.ordinal&&x.sourceSHA===r.sourceSHA&&x.targetSHA===r.targetSHA&&x.evidenceSHA===r.evidenceSHA).length===1;
   if(!members.every(exact)||!foreign.every(exact)||new Set([...members,...foreign].map(m=>m.ordinal)).size!==members.length+foreign.length)return null;
   const selected=members.map(r=>known.rows.find(x=>x.ordinal===r.ordinal));if(selected[0].step!==group.number||!same(selected[0].rect,members[0].rect)||selected.slice(1).some(r=>r.stepOwnerSHA!==group.ownerSourceSHA||r.step!==undefined||r.caption||r.route==='accepted-linked-source-member'&&!selected.some(q=>q.ordinal===r.linkedOwnerOrdinal&&q.sourceGroup?.memberOrdinals.includes(r.ordinal)&&q.sourceGroup.sourceSHA===r.linkedSourceGroupSHA&&q.targetSHA===r.targetSHA)))return null;
   const rect=scope.actionRect,contains=r=>r[0]>=rect[0]&&r[1]>=rect[1]&&r[0]+r[2]<=rect[0]+rect[2]&&r[1]+r[3]<=rect[1]+rect[3];
   if(!members.every(r=>contains(r.rect))||foreign.some(r=>r.role.startsWith('preceding-caption')?r.rect[1]+r.rect[3]>=rect[1]:!['following-section-heading','following-reference-footer'].includes(r.role)||r.rect[1]<=rect[1]+rect[3]))return null;
   const body=(/^(?:步驟|Step)\s*\d+(?:[.-]\d+)*[a-z]?\s*[:：.]?$/iu.test(selected[0].translation.trim())?selected.slice(1):selected).filter(r=>r.route!=='accepted-linked-source-member');
   if(!body.length)return null;
   return {rect,body,closedAction:scope.closedAction!==false,narrowCrop:scope.narrowCrop!==false,fullActionMark:scope.fullActionMark===true,foreign:new Set(foreign.map(r=>r.ordinal))};
  }catch{return null;}
 }
 // A source photograph can have original annotation arrows extending
 // beyond its image object. Reuse the exact retained original-pixel scope
 // only when its current native caption/member and original identity agree.
 // A failed/foreign scope leaves the original verified relationship intact.
 function physicalFigurePresentation(known,kind,key,baseRect,edition,originalSHA){
  const scopes=figureCropScopes.filter(s=>s.kind===kind&&s.key===key&&s.edition===edition&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);if(scopes.length!==1)return null;
  const s=scopes[0],{evidenceSHA,...body}=s,digest=root.SopPhotoReference?.digestText||(typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:null);
  if(!digest||!hex(evidenceSHA)||digest(JSON.stringify(body))!==evidenceSHA||s.sourceOnly!==true||s.operationAuthority!==false||!hex(s.originalSHA)||originalSHA!==undefined&&s.originalSHA!==originalSHA||!same(s.previousRect,baseRect)||!validRect(s.rect)||!hex(s.cropRGBSHA)||!Array.isArray(s.sourceDimensions)||s.sourceDimensions.length!==2||!s.sourceDimensions.every(n=>Number.isSafeInteger(n)&&n>0)||!Array.isArray(s.sourcePixelBox)||s.sourcePixelBox.length!==4||!Array.isArray(s.sourceVectorInk)||!s.sourceVectorInk.length)return null;
  const [w,h]=s.sourceDimensions,[l,t,r,b]=s.sourcePixelBox,q=cropPixels(s.rect,w,h),contained=z=>Array.isArray(z)&&z.length===4&&z.every(Number.isSafeInteger)&&z[0]>=l&&z[1]>=t&&z[2]<=r&&z[3]<=b&&z[2]>z[0]&&z[3]>z[1];
  if(!same([q.x,q.y,q.x+q.w,q.y+q.h],s.sourcePixelBox)||!s.sourceVectorInk.every(x=>['red-caption-arrow','blue-original-photo-border'].includes(x[0])&&contained(x[1])))return null;
  const inside=r=>{if(!validRect(r))return false;const q=cropPixels(r,w,h);return contained([q.x,q.y,q.x+q.w,q.y+q.h]);};
  if(!Array.isArray(s.photoRects)||!s.photoRects.length||!s.photoRects.every(inside)||!Array.isArray(s.captionMembers)||!s.captionMembers.length||!s.captionMembers.every(x=>inside(x.rect)))return null;
  const captions=s.captionMembers.map(m=>known.rows.find(r=>r.ordinal===m.ordinal&&r.sourceSHA===m.sourceSHA&&r.targetSHA===m.targetSHA&&r.evidenceSHA===m.evidenceSHA));if(!captions.every(Boolean))return null;
  const text=[...new Set(captions.filter(c=>c.route!=='accepted-linked-source-member').map(c=>c.translation))].join('\n');
  return text?{rect:s.rect,sourceCaption:text,sourceCropProofSHA:evidenceSHA,teachingPhotoRects:s.photoRects,captionMemberOrdinals:s.captionMembers.map(r=>r.ordinal)}:null;
 }
 // Adjacent figures can share a caption region. Where both independently
 // verified figures explicitly belong to the same action, one original
 // composite is clearer than two cropped arrow tails. The proof must name
 // every exact member; a second action or unrelated source is not admitted.
 function physicalCompositePresentation(known,group){
  const scopes=figureCropScopes.filter(s=>s.kind==='composite'&&s.key===group.ownerSourceSHA&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA);if(scopes.length!==1)return null;
  const s=scopes[0];if(s.ownerNumber!==group.number||!Array.isArray(s.memberKeys)||s.memberKeys.length<2||new Set(s.memberKeys).size!==s.memberKeys.length)return null;
  const members=s.memberKeys.map(k=>known.crossFigureProjection?.find(g=>g.evidenceSHA===k&&g.kind==='explicit-original-figure'&&g.edition===s.edition&&g.page===known.page&&g.nativeSourceSHA===known.nativeSourceSHA&&g.originalPageSHA===s.originalSHA));
  if(!members.every(g=>g&&g.actions.length===1&&g.actions[0].page===known.page&&g.actions[0].ownerSourceSHA===group.ownerSourceSHA&&g.actions[0].number===group.number&&g.caption&&s.captionMembers.some(r=>r.ordinal===g.caption.ordinal&&r.sourceSHA===g.caption.sourceSHA&&r.targetSHA===g.caption.targetSHA&&r.evidenceSHA===g.caption.evidenceSHA))||members.map(g=>g.number).join('、')!==s.number)return null;
  const rs=members.map(g=>g.figureRect),l=Math.min(...rs.map(r=>r[0])),t=Math.min(...rs.map(r=>r[1])),r=Math.max(...rs.map(r=>r[0]+r[2])),b=Math.max(...rs.map(r=>r[1]+r[3])),base=[l,t,r-l,b-t];
  const proof=physicalFigurePresentation(known,'composite',s.key,base,s.edition,s.originalSHA);
  const captions=members.map((g,i)=>({figure:g.number,assetSHA:g.assets?.length===1?g.assets[0].assetSHA:null,text:proof?.sourceCaption.split('\n').find(t=>new RegExp('^圖\\s*'+g.number+'[：:]','u').test(t)),photoRect:s.photoRects[i]}));
  return proof?{figure:s.number,sourcePage:s.page,key:'cross-composite-'+s.evidenceSHA,assetSHA:s.originalSHA,evidenceSHA:s.evidenceSHA,sourceSet:true,sourceNote:false,memberKeys:s.memberKeys,...proof,teachingAssets:members.flatMap(g=>g.assets||[]),...(captions.every(c=>typeof c.text==='string'&&validRect(c.photoRect))?{captionAnchors:captions}:{})}:null;
 }
 // An independently verified unnumbered original UI photograph can
 // explain an existing source action without minting a new figure number,
 // inferring a different control, or making a source screenshot an executed
 // operation. The independently verified visible label is the sole mark.
 function physicalSourceUI(known,group,s){
  const {evidenceSHA,...body}=s,digest=root.SopPhotoReference?.digestText||(typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:null),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),labels=s.visibleLabels||[s.visibleLabel],a=s.action;
  const member=(row,owner)=>known.rows.find(r=>r.ordinal===row?.ordinal&&r.sourceSHA===row.sourceSHA&&r.targetSHA===row.targetSHA&&r.evidenceSHA===row.evidenceSHA&&r.stepOwnerSHA===owner),approved=member(a,group.ownerSourceSHA);
  if(!digest||!hex(evidenceSHA)||digest(JSON.stringify(body))!==evidenceSHA||!known.sourceGeometryBound||s.sourceOnly!==true||s.operationAuthority!==false||s.automaticStore!==false||!group.rows.includes(a?.ordinal)||!approved||![s.originalPageSHA,s.sourceInventorySHA,s.sourceGeometrySHA,s.assetSHA,s.decodedRGBASHA,s.observationSHA,s.cropRGBSHA].every(hex)||!Number.isSafeInteger(s.operatorIndex)||s.operatorIndex<0||!validRect(s.rect)||typeof s.sourceCaption!=='string'||!s.sourceCaption.trim()||!Array.isArray(labels)||!labels.length||!labels.every(l=>l&&[l.sourceCropSHA,l.sourcePageCropRGBSHA].every(hex)&&validRect(l.rect)&&typeof l.source==='string'&&typeof l.target==='string'&&digest(l.source)===l.sourceSHA&&digest(l.target)===l.targetSHA&&(!l.instructionText||digest(l.instructionText)===l.instructionSHA&&approved.translation.includes(l.instructionText))))return null;
  if(![s.sourceDimensions,s.sourceAssetDimensions].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isSafeInteger(n)&&n>0))||!labels.every(l=>Array.isArray(l.sourceBox)&&l.sourceBox.length===4&&l.sourceBox.every(Number.isSafeInteger)))return null;
  const [w,h]=s.sourceDimensions,[aw,ah]=s.sourceAssetDimensions,[px,py,pw,ph]=s.rect,box=v=>{const q=cropPixels(v,w,h);return[q.x,q.y,q.x+q.w,q.y+q.h];};
  if(!same(box(s.rect),s.sourcePixelBox))return null;const [a0,a1,a2,a3]=s.sourcePixelBox;
  for(const l of labels){const [x,y,r,b]=l.sourceBox;if(x<0||y<0||r<=x||b<=y||r>aw||b>ah||!same(l.rect,[px+x/aw*pw,py+y/ah*ph,(r-x)/aw*pw,(b-y)/ah*ph])||!same(box(l.rect),l.sourcePagePixelBox))return null;const [b0,b1,b2,b3]=l.sourcePagePixelBox;if(b0<a0||b1<a1||b2>a2||b3>a3)return null;}
  for(const l of labels){const z=l.targetRegion;if(!z)continue;if(!['source-maximum-step-time-cell','source-verified-ui-control'].includes(z.role)||z.role==='source-maximum-step-time-cell'&&!l.instructionText||z.sourceAssetSHA!==s.assetSHA||!hex(z.sourceCropRGBSHA)||!hex(z.sourcePageCropRGBSHA)||!hex(z.rowHeaderSourceCropSHA)||typeof z.observedValue!=='string'||!z.observedValue.trim()||typeof z.rowHeaderSource!=='string'||!Array.isArray(z.rowHeaderSourceBox)||z.rowHeaderSourceBox.length!==4||!z.rowHeaderSourceBox.every(Number.isSafeInteger)||!Array.isArray(z.sourceBox)||z.sourceBox.length!==4||!z.sourceBox.every(Number.isSafeInteger)||!validRect(z.rect)||!same(box(z.rect),z.sourcePagePixelBox))return null;const [x,y,r,b]=z.sourceBox;if(x<0||y<0||r<=x||b<=y||r>aw||b>ah||!same(z.rect,[px+x/aw*pw,py+y/ah*ph,(r-x)/aw*pw,(b-y)/ah*ph]))return null;const [b0,b1,b2,b3]=z.sourcePagePixelBox;if(b0<a0||b1<a1||b2>a2||b3>a3)return null;}
  const labelMark=(l,n,ownerAction)=>{const z=l.targetRegion||l;return {rect:{x:z.rect[0],y:z.rect[1],w:z.rect[2],h:z.rect[3]},text:l.instructionText||l.target,step:/^\d+\.?$/u.test(String(n))?Number.parseInt(n,10):n,stepRole:'source-ui-label',sourceSHA:l.sourceSHA,targetSHA:l.targetSHA,detailSourceSHA:l.instructionText?ownerAction.sourceSHA:l.sourceSHA,detailTargetSHA:l.instructionText?ownerAction.targetSHA:l.targetSHA,nativeRect:{x:z.sourceBox[0]/aw,y:z.sourceBox[1]/ah,w:(z.sourceBox[2]-z.sourceBox[0])/aw,h:(z.sourceBox[3]-z.sourceBox[1])/ah},sourceAssetSHA:s.assetSHA,sourceAssetDecodedSHA:s.decodedRGBASHA};},marks=labels.map(l=>labelMark(l,group.number,a));
  const prior=s.precedingAction,priorGroup=prior&&known.procedures.find(g=>g.ownerSourceSHA===prior.ownerSourceSHA&&g.number===prior.number&&g.rows.includes(prior.action?.ordinal));
  const preceding=priorGroup&&member(prior.action,prior.ownerSourceSHA)?{...prior,sourcePage:known.page}:null;
  if(preceding){const l=preceding.observedExampleLabel;if(!l||!validRect(l.rect)||digest(l.source)!==l.sourceSHA||digest(l.target)!==l.targetSHA||![l.sourceCropSHA,l.sourcePageCropRGBSHA].every(hex)||!Array.isArray(l.sourceBox)||l.sourceBox.length!==4||!l.sourceBox.every(Number.isSafeInteger)||!same(box(l.rect),l.sourcePagePixelBox)||l.instructionText&&(digest(l.instructionText)!==l.instructionSHA||!member(preceding.action,preceding.ownerSourceSHA).translation.includes(l.instructionText)))return null;const [x,y,r,b]=l.sourceBox;if(x<0||y<0||r<=x||b<=y||r>aw||b>ah||!same(l.rect,[px+x/aw*pw,py+y/ah*ph,(r-x)/aw*pw,(b-y)/ah*ph]))return null;marks.unshift(labelMark(l,preceding.number,preceding.action));}

  return {figure:'介面參考',sourcePage:known.page,key:'cross-ui-'+evidenceSHA,rect:s.rect,assetSHA:s.originalPageSHA,evidenceSHA,sourceCaption:s.sourceCaption,sourceUI:true,sourceMark:marks[0],sourceMarks:marks,...(s.teachingIcon===true?{teachingIcon:true}:{}),teachingAssets:[{assetSHA:s.assetSHA,decodedRGBASHA:s.decodedRGBASHA,operatorIndex:s.operatorIndex,sourceRect:s.rect}],teachingPhotoRects:[s.rect],sourceSet:false,sourceNote:false,...(preceding?{teachingPrecedingAction:preceding}:{}),...(typeof s.teachingWarning==='string'&&s.teachingWarning&&(!s.followingCondition||member(s.followingCondition.action,s.followingCondition.ownerSourceSHA)?.translation.includes(s.teachingWarning))?{teachingWarning:s.teachingWarning}:{})};
 }
 function physicalSourceUIs(known,group){
  const scopes=uiSourceScopes.filter(s=>s.schema==='exact-current-original-ui-context-v1'&&s.edition===known.exactProcedureBodyScopeEdition&&s.page===known.page&&s.nativeSourceSHA===known.nativeSourceSHA&&s.ownerSourceSHA===group.ownerSourceSHA&&s.number===group.number);
  if(new Set(scopes.map(s=>s.assetSHA)).size!==scopes.length)return [];
  return scopes.map(s=>physicalSourceUI(known,group,s)).filter(Boolean);
 }
 function pageDraft(p,known,nativeText=''){
  if(!known)return {title:'原始文件第 '+p+' 頁（未建立來源關聯）',note:'未核對的 PDF 原文參考，不是已驗證的操作指令。\n'+nativeText,marks:[],procedures:[],summary:{page:p,held:true,heldCount:null,heldSafetyCount:null,conditions:[],omittedSteps:[],context:[nativeText].filter(Boolean)},held:true};
  const lines=[];let held=0;
  const flush=()=>{if(held){lines.push('［'+held+' 個原文項目尚無一致核對譯文，請對照原圖］');held=0;}};
  for(let i=0,j=0;i<known.sourceCount;i++){
   const row=known.rows[j];if(row?.ordinal===i){flush();if(row.step!==undefined)lines.push('【'+sourceLabel(row.step,row.stepRole)+'】');if(row.route!=='accepted-linked-source-member')lines.push(known.referenceCountedItems?.get(row.ordinal)?.join('\n')??row.translation);j++;}else held++;
  }flush();
  if(known.approvedGraphicReferences?.length){
   const images=new Map();for(const r of known.approvedGraphicReferences){const key=r.sourceAssetSHA;if(!images.has(key))images.set(key,{box:r.sourceInventoryOwner.box,rows:[]});images.get(key).rows.push(r.translation);}
   const ordered=[...images.values()].sort((a,b)=>b.box[3]-a.box[3]||a.box[0]-b.box[0]);
   for(const [i,g] of ordered.entries()){const index=ordered.length>1?'（依原頁圖像順序第 '+(i+1)+' 組）':'';lines.push('【原圖可讀標示'+index+'，非操作證明】',...g.rows);}
  }
  const bareStep=t=>/^(?:步驟|Step)\s*\d+(?:[.-]\d+)*[a-z]?\s*[:：.]?$/iu.test(t.trim());
  const noteBoundary=t=>/^(?:備註|附註|注意事項|注意|警告|小心|Note|Caution|Warning)\s*[:：]/iu.test(t.trim());
  const marks=known.rows.filter(r=>r.step!==undefined&&r.rect).map(r=>{
   // The actual printed step owns the exact contiguous original members.
   // An approved unclassified command may precede an authored NOTE. Do
   // not skip it to select a later sentence tagged as "operation" inside
   // the NOTE. Captions/condition-only members are not promoted to action.
   let detail=r;
   const exactAuthored=known.procedures.find(g=>g.ownerSourceSHA===r.sourceSHA&&g.authoredComplete);
   if(exactAuthored)detail=known.rows.find(q=>q.ordinal===exactAuthored.authoredDetailOrdinal)||r;
   else if(bareStep(r.translation)){
    const physical=known.procedures.find(g=>g.ownerSourceSHA===r.sourceSHA&&g.sourceNativeOwnerProofSHA);
    const sequence=physical?physical.rows.slice(1).map(i=>known.rows.find(q=>q.ordinal===i)):Array.from({length:known.sourceCount-r.ordinal-1},(_,i)=>known.rows.find(q=>q.ordinal===r.ordinal+1+i));
    for(const q of sequence){
     if(!q||q.step!==undefined||q.stepOwner!==r.step||q.stepOwnerSHA!==r.sourceSHA||noteBoundary(q.translation))break;
     if(q.caption||q.route==='accepted-linked-source-member')continue;
     if(q.conceptRoles?.includes('operation')||(!q.safetyReference&&!q.conceptRoles?.length)){detail=q;break;}
    }
   }
   return {rect:{x:r.rect[0],y:r.rect[1],w:r.rect[2],h:r.rect[3]},text:detail.translation,step:r.step,stepRole:r.stepRole,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,detailSourceSHA:detail.sourceSHA,detailTargetSHA:detail.targetSHA};
  });
  const procedures=known.procedures.map((group,i)=>{
   const reviewed=reviewedNativeFigureScope(known,group),priorBodyScope=currentExactProcedureBodyScope(known,group),bodyScope=reviewed?{...reviewed,foreign:new Set([...reviewed.foreign,...(priorBodyScope?.foreign||[])])}:priorBodyScope,explicitFigure=known.explicitFigureOwners?.get(group.ownerSourceSHA),figureProof=known.figureProjection?.figureFor(group.ownerSourceSHA),captionOrdinals=known.figureProjection?.captionOrdinals,foreignCrossCaption=new Set((known.crossFigureProjection||[]).filter(g=>(g.kind==='explicit-original-figure'||g.kind==='explicit-original-figure-set')&&g.page===p&&!g.actions.some(a=>a.page===p&&a.ownerSourceSHA===group.ownerSourceSHA)&&g.caption&&known.rows.some(r=>r.ordinal===g.caption.ordinal&&r.sourceSHA===g.caption.sourceSHA&&r.targetSHA===g.caption.targetSHA&&r.evidenceSHA===g.caption.evidenceSHA)).map(g=>g.caption.ordinal)),contextProof=known.procedureContext?.groups.get(group.ownerSourceSHA),withdrawn=known.procedureContext?.withdraw.get(group.ownerSourceSHA), members=group.rows.map(n=>known.rows.find(r=>r.ordinal===n)).filter(r=>r&&r.route!=='accepted-linked-source-member'&&!captionOrdinals?.has(r.ordinal)&&!withdrawn?.has(r.ordinal)&&!bodyScope?.foreign.has(r.ordinal)&&!reviewed?.hidden.has(r.ordinal)&&!foreignCrossCaption.has(r.ordinal)),baseMark=marks.find(r=>r.sourceSHA===group.ownerSourceSHA),detail=members.find(r=>r.sourceSHA===baseMark?.detailSourceSHA&&r.targetSHA===baseMark?.detailTargetSHA);
   let mark=baseMark,selected=detail&&!bareStep(detail.translation)?[detail]:[];
   if(group.authoredComplete&&selected.length)selected=members.filter(r=>group.authoredBodyOrdinals.includes(r.ordinal));
   if(bodyScope?.closedAction&&baseMark)selected=bodyScope.body;
   const terminal=s=>/[。！？.!?](?:[）)\]"”’])?\s*$/u.test(s);
   if(selected.length&&!bodyScope?.closedAction&&!group.authoredComplete&&!detail.sourceGroup&&!terminal(detail.translation)){
    for(let j=members.indexOf(detail)+1;j<members.length;j++){const r=members[j],prev=selected.at(-1);if(!r||r.caption||r.step!==undefined||noteBoundary(r.translation)||!group.sourceNativeOwnerProofSHA&&r.ordinal!==prev.ordinal+1||group.heldCount&&r.ordinal!==prev.ordinal+1)break;selected.push(r);if(terminal(r.translation))break;}
   }
   const incomplete=!selected.length||!bodyScope?.closedAction&&!group.authoredComplete&&!!detail&&!detail.sourceGroup&&!terminal(selected.at(-1).translation);
   if(mark&&incomplete){mark={...mark,text:sourceLabel(group.number,group.sourceRole)};selected=[];}
   else if(mark&&(bodyScope?.closedAction||selected.length>1))mark={...mark,text:selected.map(r=>r.translation).join('\n'),detailMembers:selected.map(r=>[r.sourceSHA,r.targetSHA])};
   if(mark&&bodyScope?.fullActionMark){const [x,y,w,h]=bodyScope.rect;mark={...mark,rect:{x,y,w,h}};}
   const scopedContext=rows=>(rows||[]).filter(r=>r.page!==p||!reviewed?.foreign.has(r.ordinal)&&!foreignCrossCaption.has(r.ordinal));
   const section=scopedContext(contextProof?.section),normalHeadings=section.filter(r=>['section-heading','explicit-cross-page-section-heading'].includes(r.kind)),conditionalHeadings=section.filter(r=>r.kind==='conditional-section-heading'),contextRefs=[...section,...scopedContext(contextProof?.conditions),...scopedContext(contextProof?.body)];
   const represented=r=>selected.some(q=>r.page===p&&q.ordinal===r.ordinal&&q.sourceSHA===r.sourceSHA&&q.targetSHA===r.targetSHA);
   const remaining=r=>!contextRefs.some(q=>q.page===p&&q.ordinal===r.ordinal&&q.sourceSHA===r.sourceSHA&&q.targetSHA===r.targetSHA);
   const refText=r=>(r.page!==p?'（原文第 '+r.page+' 頁）':'')+r.text;
   const seenContext=new Set();const contextBlock=(label,rows)=>{const available=rows.filter(r=>{const key=r.page+':'+(r.linkedOwnerOrdinal??r.ordinal)+':'+r.targetSHA;if(represented(r)||seenContext.has(key))return false;seenContext.add(key);return true;});return available.length?'【'+label+'】\n'+available.map((r,i)=>i>0&&available[i-1].page===r.page?r.text:refText(r)).join('\n')+'\n':'';};
   const adjacent=contextBlock('原文條件章節',conditionalHeadings)+contextBlock('原文前置與安全條件',scopedContext(contextProof?.conditions))+contextBlock('同一原文步驟補充',scopedContext(contextProof?.body));
   const note='原廠手冊第 '+p+' 頁 · '+sourceLabel(group.number,group.sourceRole)+'（非現場操作證明）\n'+(group.sourceRole==='unnumbered-ui-imperative'?'原頁畫面為來源操作情境；紅框僅標原文指令，不推定畫面內控件位置。\n':'')+adjacent+members.filter(r=>!selected.includes(r)&&remaining(r)&&!(r.step!==undefined&&bareStep(r.translation))).map(r=>r.translation).join('\n')+((group.sourceRole==='unnumbered-ui-imperative'&&known.heldCount)?'\n［本頁另有 '+known.heldCount+' 個來源項目待核對；執行前確認完整原頁與前置條件］':'')+(group.heldCount||incomplete?'\n［'+(group.heldCount?group.heldCount+' 個同一步驟原文項目待核對；':'')+(incomplete?'原文段落未完整閉合；':'')+'須對照附錄原圖與安全條件］':'');
   const foreignFigures=(known.crossFigureProjection||[]).filter(g=>(g.kind==='explicit-original-figure'||g.kind==='explicit-original-figure-set')&&g.page===p&&!g.actions.some(a=>a.page===p&&a.ownerSourceSHA===group.ownerSourceSHA));
   const overlaps=(a,b)=>Math.max(a[0],b[0])<Math.min(a[0]+a[2],b[0]+b[2])&&Math.max(a[1],b[1])<Math.min(a[1]+a[3],b[1]+b[3]);
   const photoOrder=f=>(explicitFigure?.figures||[]).indexOf(String(f.figure).toLowerCase()),photoCompare=(a,b)=>{const ai=photoOrder(a),bi=photoOrder(b);return ai<0||bi<0?0:ai-bi;};
   const originalPhotos=group.photos.filter(f=>!foreignFigures.some(g=>g.assets.some(a=>overlaps(f.rect,a.sourceRect)))).filter((f,i,all)=>all.findIndex(q=>q.figure===f.figure&&q.assetSHA===f.assetSHA&&JSON.stringify(q.rect)===JSON.stringify(f.rect))===i).sort(photoCompare);
   const localPhotos=reviewed?reviewed.photos:explicitFigure?.state==='bound'?[]:explicitFigure?.state==='held'||explicitFigure?.state==='prior-bound'?originalPhotos.filter(f=>explicitFigure.figures.includes(String(f.figure).toLowerCase())):figureProof?[{figure:figureProof.figures.map(f=>f.figure).join('、'),rect:figureProof.rect,assetSHA:figureProof.originalPageSHA,evidenceSHA:figureProof.evidenceSHA,sourceCaption:figureProof.figures.flatMap(f=>f.captionMembers.map(x=>known.rows.find(r=>r.ordinal===x.ordinal)?.translation)).filter(Boolean).join('\n')}]:originalPhotos;
   const framePhotos=frameSourcePhotos(known,group,selected).filter(f=>!localPhotos.some(q=>String(q.figure)===String(f.figure)));
   const sourcePhotos=[...localPhotos,...framePhotos].map(f=>{const scope=physicalFigurePresentation(known,'local',group.ownerSourceSHA+':'+f.figure+':'+f.assetSHA,f.rect,known.exactProcedureBodyScopeEdition);return scope?{...f,...scope,...(f.sourceCaption?.startsWith('原廠來源比較')?{sourceCaption:'原廠來源比較（非操作步驟）：'+scope.sourceCaption}:{})}:f;});
   const individuallyBoundCrossPhotos=(known.crossFigureProjection||[]).filter(g=>(g.kind==='explicit-original-figure'||g.kind==='explicit-original-figure-set')&&g.actions.some(a=>a.page===p&&a.ownerSourceSHA===group.ownerSourceSHA)).sort((a,b)=>{const order=explicitFigure?.figures||[],index=g=>order.findIndex(f=>f===g.number||g.figures?.includes(f));const ai=index(a),bi=index(b);return ai<0||bi<0?0:ai-bi;}).map(g=>({figure:g.number,sourcePage:g.page,key:'cross-figure-'+g.evidenceSHA,rect:g.figureRect,assetSHA:g.originalPageSHA,evidenceSHA:g.evidenceSHA,sourceCaption:g.captionText,teachingPhotoRects:g.assets.map(a=>a.sourceRect),teachingAssets:g.assets,sourceSet:g.kind==='explicit-original-figure-set',sourceNote:!!g.sourceNoteMembers?.length,...(g.page===p?physicalFigurePresentation(known,'cross',g.evidenceSHA,g.figureRect,g.edition,g.originalPageSHA)||{}:{})}));
   const composite=physicalCompositePresentation(known,group),sourceUI=physicalSourceUIs(known,group),crossPhotos=[...(composite?[...individuallyBoundCrossPhotos.filter(f=>!composite.memberKeys.includes(f.evidenceSHA)),composite]:individuallyBoundCrossPhotos),...sourceUI];
   const missingFigures=missingExplicitSourceFigures(mark?.text,[...sourcePhotos,...crossPhotos].map(f=>f.figure)),explicitHold=explicitFigure?.state==='held'||missingFigures.length>0;
   const selectedRect=(bodyScope?.narrowCrop?bodyScope.rect:null)||(group.authoredComplete?group.rect:explicitFigure?.actionRect||figureProof?.actionRect||group.rect);
   const foreignInBody=foreignFigures.some(g=>g.assets.some(a=>overlaps(selectedRect,a.sourceRect)));
   // An old source section can contain the adjacent step's confirmed
   // original photograph. Keep readable current text and the full original
   // appendix; use only the actual marker scope rather than wrong photo.
   const bodyRect=foreignInBody&&group.rect&&mark?.rect?[mark.rect.x,mark.rect.y,mark.rect.w,mark.rect.h]:selectedRect;
   // A native marker is not the whole target. If every source-row member of
   // the geometry-bound action is the marker or its exact approved command
   // (including explicitly linked continuations), the original group rectangle
   // covers the complete action. Never expand into mixed captions, unknown
   // source rows, other step owners, or a separately bound source photo.
   const ownActionOrdinals=new Set(selected.map(r=>r.ordinal));const markerRow=known.rows.find(r=>r.sourceSHA===group.ownerSourceSHA);if(markerRow)ownActionOrdinals.add(markerRow.ordinal);
   // An unnumbered UI command's group rectangle intentionally includes its
   // original screen and surrounding context. Its independently admitted
   // row rectangle, not the context crop, is the red source-instruction
   // mark. A context crop is not evidence of ownership of every control.
   const fullOwnAction=group.sourceRole!=='unnumbered-ui-imperative'&&mark&&!incomplete&&!group.heldCount&&known.sourceGeometryBound&&!bodyScope?.fullActionMark&&!foreignInBody&&validRect(bodyRect)&&(JSON.stringify(bodyRect)===JSON.stringify(group.rect)||JSON.stringify(bodyRect)===JSON.stringify(explicitFigure?.actionRect)||JSON.stringify(bodyRect)===JSON.stringify(figureProof?.actionRect))&&group.rows.every(n=>{const r=known.rows.find(v=>v.ordinal===n);if(!r||r.caption||r.stepOwnerSHA!==group.ownerSourceSHA)return false;return ownActionOrdinals.has(n)||r.route==='accepted-linked-source-member'&&ownActionOrdinals.has(r.linkedOwnerOrdinal);})&&!sourcePhotos.some(f=>overlaps(bodyRect,f.rect))&&!crossPhotos.some(f=>f.sourcePage===p&&overlaps(bodyRect,f.rect));
   // A separately authenticated, bound explicit figure owner carries an
   // exact native action rectangle and exact marker/action member pins.
   // A caption or later heading in an old broad group cannot invalidate
   // this narrower proof, but neither can it grant a full-section mark.
   const matchingMember=(r,pin)=>r&&pin&&r.ordinal===pin.ordinal&&r.sourceSHA===pin.sourceSHA&&r.targetSHA===pin.targetSHA&&r.evidenceSHA===pin.evidenceSHA;
   const boundExactAction=group.sourceRole!=='unnumbered-ui-imperative'&&mark&&!incomplete&&!group.heldCount&&known.sourceGeometryBound&&!bodyScope?.fullActionMark&&!foreignInBody&&!explicitHold&&explicitFigure?.state==='bound'&&explicitFigure.sourceOnly===true&&explicitFigure.operationAuthority===false&&explicitFigure.nativeSourceSHA===known.nativeSourceSHA&&explicitFigure.ownerSourceSHA===group.ownerSourceSHA&&explicitFigure.number===group.number&&matchingMember(markerRow,explicitFigure.marker)&&selected.length===explicitFigure.actions.length&&selected.every((r,i)=>matchingMember(r,explicitFigure.actions[i]))&&validRect(bodyRect)&&JSON.stringify(bodyRect)===JSON.stringify(explicitFigure.actionRect)&&!sourcePhotos.some(f=>overlaps(bodyRect,f.rect))&&!crossPhotos.some(f=>f.sourcePage===p&&overlaps(bodyRect,f.rect));
   if(fullOwnAction||boundExactAction){const [x,y,w,h]=bodyRect;mark={...mark,rect:{x,y,w,h}};}

   const reviewedHold=reviewed?.missing?.length||reviewed?.conditionHeld;
   const reviewedNote=(reviewed?.missing?.length&&!explicitHold?'\n［原廠圖 '+reviewed.missing.join('、')+' 尚無完整原圖來源證據；請查閱原廠來源附錄。］':'')+(reviewed?.conditionHeld?'\n［原廠圖說與同章節的清潔介質條件需核對；依原廠完整安全條件確認，不以照片推定介質。］':'');
   const figureNote=explicitHold?'\n［原文指向圖 '+[...new Set([...((explicitFigure?.state==='held')?explicitFigure.figures:[]),...missingFigures])].join('、')+'；原圖與目前步驟關聯尚未完整核對，請查閱原廠來源附錄。］':'';
   // Caption ownership belongs to the exact verified original photo. Remove
   // only an identical complete caption occurrence from the action narrative;
   // preserve the full original source appendix and fallback when no crop exists.
   const attachedCaptions=[...new Set([...sourcePhotos,...crossPhotos].map(f=>f.sourceCaption).filter(t=>typeof t==='string'&&/^圖\s*\d/u.test(t.trim())))];
   let linesOfNote=note.split('\n');for(const cap of attachedCaptions){const rows=cap.split('\n');for(let j=linesOfNote.length-rows.length;j>=0;j--)if(rows.every((x,i)=>x===linesOfNote[j+i]))linesOfNote.splice(j,rows.length);}
   // A source caption continuation may have been extracted as a separate
   // older action member. Its exact verified Figure panel now carries it.
   const attachedOrdinals=new Set([...sourcePhotos,...crossPhotos].flatMap(f=>f.captionMemberOrdinals||[]));
   for(const row of members.filter(r=>attachedOrdinals.has(r.ordinal)&&!selected.includes(r)&&!r.safetyReference)){const parts=row.translation.split('\n');for(let j=linesOfNote.length-parts.length;j>=0;j--)if(parts.every((x,i)=>x===linesOfNote[j+i])){linesOfNote.splice(j,parts.length);break;}}

   return {key:String(i),number:group.number,sourceRole:group.sourceRole,ownerSourceSHA:group.ownerSourceSHA,rect:bodyRect,photos:sourcePhotos,crossPhotos,mark,note:linesOfNote.join('\n')+figureNote+reviewedNote,sectionTitle:normalHeadings.map(r=>r.text).concat(conditionalHeadings[0]?.text.match(/^([^:：]+)[:：]/u)?.[1]?.replace(/^\s*\*\s*/u,'')||[]).join(' / '),held:!!reviewedHold||explicitHold||group.heldCount>0||incomplete||(group.sourceRole==='unnumbered-ui-imperative'&&known.heldCount>0)};
  });
  const covered=new Set(known.procedures.flatMap(g=>g.rows)),conditions=known.rows.filter(r=>r.route!=='accepted-linked-source-member'&&!covered.has(r.ordinal)&&(r.safetyReference||r.conceptRoles?.includes('condition')||r.conceptRoles?.includes('purpose'))).map(r=>r.translation),context=known.rows.filter(r=>r.route!=='accepted-linked-source-member'&&!covered.has(r.ordinal)&&r.conceptRoles?.length).map(r=>r.translation);
  const summary={page:p,held:known.heldCount>0,heldCount:known.heldCount,heldSafetyCount:known.heldSafetyCount,conditions:[...new Set([...conditions,...(known.procedureContext?.standalone||[])])],context,omittedSteps:known.sourceSteps.filter(r=>!known.procedures.some(g=>g.ownerSourceSHA===r.sourceSHA)).map(r=>r.number===null?'未編號操作':r.number)};
  const role=marks.length?(marks.some(r=>r.step==null)?'原文未編號操作':'原文已編號步驟'):known.rows.some(r=>r.conceptRoles?.includes('operation'))?'未編號操作相關原文':'背景、規格及原文參考';
  const referenceTable=projectProductTable(known);
  const comparison=(known.crossFigureProjection||[]).filter(g=>g.kind==='manufacturer-label-comparison'&&g.page===p);
  const comparisonMarks=comparison.flatMap(g=>g.labels.map(l=>({rect:{x:l.rect[0],y:l.rect[1],w:l.rect[2],h:l.rect[3]},text:l.text,step:null,stepRole:'source-comparison-label',sourceSHA:l.member.sourceSHA,targetSHA:l.member.targetSHA,detailSourceSHA:l.member.sourceSHA,detailTargetSHA:l.member.targetSHA})));
  let sourceLines=lines;if(comparison.length){
   const oldLabels=new Set(comparison.flatMap(g=>g.labels.map(l=>l.text)));
   sourceLines=lines.filter(s=>!oldLabels.has(s));
   sourceLines.push(...comparison.map(g=>'原廠來源比較（非現場操作／完成證明）：'+g.labels.map(l=>(l.role==='before'?'左圖：':'右圖：')+l.text).join('；')));
  }
  const composites=known.procedures.map(group=>physicalCompositePresentation(known,group)).filter(Boolean),memberKeys=new Set(composites.flatMap(g=>g.memberKeys));
  const crossSourceFigures=[...(known.crossFigureProjection||[]).filter(g=>(g.kind==='explicit-original-figure'||g.kind==='explicit-original-figure-set')&&g.page===p&&!memberKeys.has(g.evidenceSHA)).map(g=>({key:'cross-figure-'+g.evidenceSHA,rect:physicalFigurePresentation(known,'cross',g.evidenceSHA,g.figureRect,g.edition,g.originalPageSHA)?.rect||g.figureRect,teachingAssets:g.assets})),...composites.map(g=>({key:g.key,rect:g.rect,teachingAssets:g.teachingAssets})),...known.procedures.flatMap(g=>physicalSourceUIs(known,g)).map(g=>({key:g.key,rect:g.rect,teachingAssets:g.teachingAssets}))];
  return {title:'原廠／公開手冊第 '+p+' 頁 · '+(comparison.length&&!procedures.length?'原文比較參考':role)+(known.heldCount?'（部分待核對）':''),note:referenceTable?tableReferenceNote(referenceTable):'原始手冊內容參考（非現場操作／完成證明）\n'+sourceLines.join('\n'),marks:[...marks,...comparisonMarks],procedures,summary,crossSourceFigures,documentConditions:known.documentConditions,sourceSummary:known.procedureContext?.sourceSummary||[],postProcedureReferences:known.postProcedureReferences||[],held:known.heldCount>0,...(referenceTable?{referenceTable}: {})};

 }
 let catalogPromise,readerPromise;
 async function catalog(){
  if(!catalogPromise)catalogPromise=(async()=>{const response=await fetch('builtin-manual-pdf-source-drafts.json');if(!response.ok)throw Error('來源索引無法讀取');const bytes=await response.arrayBuffer();if(await sha(bytes)!==pin)throw Error('手冊來源索引指紋不符');if(!(typeof module==='object'&&module.exports)){const source=await fetch('builtin-manual-procedure-body-scope-registry.json');if(!source.ok)throw Error('原廠步驟位置來源索引無法讀取');const raw=await source.arrayBuffer();if(await sha(raw)!==bodyScopePin)throw Error('原廠步驟位置來源索引指紋不符');const registry=JSON.parse(new TextDecoder().decode(raw));if(registry.schema!=='exact-existing-native-procedure-body-scope-v1'||registry.sourceOnly!==true||registry.operationAuthority!==false||!Array.isArray(registry.scopes))throw Error('原廠步驟位置來源索引不符');exactProcedureBodyScopes=registry.scopes;reviewedFigureScopes=Array.isArray(registry.reviewedFigureScopes)?registry.reviewedFigureScopes:[];figureCropScopes=Array.isArray(registry.figureCropScopes)?registry.figureCropScopes:[];uiSourceScopes=Array.isArray(registry.uiSourceScopes)?registry.uiSourceScopes:[];framePhotoScopes=Array.isArray(registry.framePhotoScopes)?registry.framePhotoScopes:[];}return readCatalog(JSON.parse(new TextDecoder().decode(bytes)),root.SopPhotoReference.digestText);})().catch(e=>{catalogPromise=null;throw e;});
  return catalogPromise;
 }
 async function reader(){
  if(!readerPromise)readerPromise=import('./node_modules/pdfjs-dist/legacy/build/pdf.min.mjs').then(m=>{if(m.version!=='6.5.438')throw Error('PDF 閱讀元件版本不符');m.GlobalWorkerOptions.workerSrc=new URL('./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',document.baseURI).href;return m;}).catch(e=>{readerPromise=null;throw e;});
  return readerPromise;
 }
 function scopedAuthoredOwners(known,sourceView){
  const scoped=known?.authoredScopedGeometry,actual={viewBox:sourceView?.viewBox,rotation:sourceView?.rotation,userUnit:sourceView?.userUnit};
  const viewportOK=scoped&&JSON.stringify(actual)===JSON.stringify(scoped.originalViewport)&&JSON.stringify([sourceView?.width,sourceView?.height,sourceView?.rotation])===JSON.stringify(scoped.sourceView);
  return new Set(viewportOK?scoped.ownerSHAs:[]);
 }
 async function open(file,{pdf=reader,catalogue=catalog,render,progress=()=>{}}={}){
  const buf=await file.arrayBuffer(),sourceBytes=buf.byteLength,sourceSHA=await sha(buf),lib=await pdf(),base=new URL('./node_modules/pdfjs-dist/',typeof document!=='undefined'?document.baseURI:'file:///').href;
  const loading=lib.getDocument({data:new Uint8Array(buf),cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/',iccUrl:base+'iccs/',isEvalSupported:false,enableXfa:false,stopAtErrors:true});
  let source;try{
   source=await loading.promise;let ref=null,lookup=null;try{lookup=await catalogue();ref=lookup.lookup(sourceSHA,sourceBytes,source.numPages);}catch{/* source stays unknown */}
   const pages=[];for(let n=1;n<=source.numPages;n++){
    const page=await source.getPage(n),known=ref?lookup.page(ref,n):null;
    try{
     const text=known?'':(await page.getTextContent()).items.map(x=>x.str||'').join('\n');
     const sourceView=page.getViewport({scale:1}),geometryCurrent=!!known&&known.sourceGeometryBound&&Math.abs(known.view[0]-sourceView.width)<.001&&Math.abs(known.view[1]-sourceView.height)<.001&&known.view[2]===sourceView.rotation;
     const draft=pageDraft(n,known,text);if(ref)draft.title=ref.id+' · '+draft.title;if(known&&!geometryCurrent&&draft.marks.length){
      const owners=scopedAuthoredOwners(known,sourceView);draft.marks=draft.marks.filter(m=>owners.has(m.sourceSHA));draft.procedures=draft.procedures.filter(g=>owners.has(g.ownerSourceSHA));draft.note+='\n［其餘未核對原文標記位置已保留原圖及來源譯文；不推定操作］';draft.held=true;
     }
     const original=await render(page,n,draft,lib);
     pages.push({...original,...draft,sourceManual:{schema:'sop-manual-page-reference-v1',sourceSHA,page:n,pageCount:source.numPages,sourceId:ref?.id||null,imageSHA:original.sha,held:draft.held,sourceOnly:true,operationAuthority:false,automaticStore:false}});
     progress(n,source.numPages);
    }finally{page.cleanup?.();}
   }
   return {sourceSHA,sourceId:ref?.id||null,pages,operationAuthority:false,automaticStore:false};
  }finally{await loading.destroy();}
 }
 function cropPlans(draft){
  return [...(draft.procedures||[]).flatMap(g=>[...(!g.rect.every((v,i)=>v===[0,0,1,1][i])?[{key:g.key+':body',rect:g.rect}]:[]),...g.photos.map((f,i)=>({key:g.key+':photo:'+i,rect:f.rect,teachingAssets:f.teachingAssets}))]),...(draft.crossSourceFigures||[])];
 }
 function cropPixels(rect,w,h){const [x,y,a,b]=rect,snap=n=>Math.abs(n-Math.round(n))<=Number.EPSILON*Math.max(1,Math.abs(n))*2?Math.round(n):n,l=Math.max(0,Math.floor(snap(x*w))),t=Math.max(0,Math.floor(snap(y*h))),r=Math.min(w,Math.ceil(snap((x+a)*w))),bottom=Math.min(h,Math.ceil(snap((y+b)*h)));return {x:l,y:t,w:r-l,h:bottom-t};}
 async function renderPage(page,n,draft,lib=null){
  const view=page.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
  const encode=async cv=>{const blob=await new Promise((yes,no)=>cv.toBlob(b=>b?yes(b):no(Error('PDF 頁面無法輸出')),'image/png'));return {sha:await sha(await blob.arrayBuffer()),data:await new Promise((yes,no)=>{const fr=new FileReader();fr.onload=()=>yes(fr.result);fr.onerror=()=>no(fr.error);fr.readAsDataURL(blob);}),w:cv.width,h:cv.height};};
  try{await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport:view}).promise;
   const original=await encode(canvas),crops={},plans=cropPlans(draft),nativeAssets=new Map(),needed=plans.flatMap(q=>q.teachingAssets||[]);
   if(needed.length)try{const list=await page.getOperatorList(),ops=(lib||await reader()).OPS;
    for(const a of needed){if(nativeAssets.has(a.assetSHA)||!hex(a.assetSHA)||!hex(a.decodedRGBASHA))continue;const args=list.argsArray[a.operatorIndex];if(list.fnArray[a.operatorIndex]!==ops.paintImageXObject||!args)continue;
     try{const pool=String(args[0]).startsWith('g_')?page.commonObjs:page.objs,im=pool.get(args[0]);if(!im||im.width!==args[1]||im.height!==args[2]||!(im.width>0&&im.height>0))continue;
      const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;try{const ctx=cv.getContext('2d');if(im.bitmap)ctx.drawImage(im.bitmap,0,0);else if(im.kind===2||im.kind===3){const rgb=im.data,rgba=new Uint8ClampedArray(im.width*im.height*4);if(im.kind===3)rgba.set(rgb);else for(let j=0,k=0;k<rgba.length;j+=3,k+=4){rgba[k]=rgb[j];rgba[k+1]=rgb[j+1];rgba[k+2]=rgb[j+2];rgba[k+3]=255;}ctx.putImageData(new ImageData(rgba,im.width,im.height),0,0);}else continue;
       const decoded=await sha(ctx.getImageData(0,0,cv.width,cv.height).data);if(decoded!==a.decodedRGBASHA)continue;nativeAssets.set(a.assetSHA,{...await encode(cv),assetSHA:a.assetSHA,decodedRGBASHA:decoded});
      }finally{cv.width=cv.height=1;}
     }catch{/* unverified browser-decoder variation falls back to exact source-photo boundary */}
    }
   }catch{/* original rendered page remains source; no separate source rerender */}
   for(const q of plans){const box=cropPixels(q.rect,canvas.width,canvas.height);if(box.w<1||box.h<1)continue;const cropped=document.createElement('canvas');cropped.width=box.w;cropped.height=box.h;try{cropped.getContext('2d').drawImage(canvas,box.x,box.y,box.w,box.h,0,0,box.w,box.h);crops[q.key]={...await encode(cropped),pixelRect:box,...(q.teachingAssets?.some(a=>nativeAssets.has(a.assetSHA))?{teachingNative:[...new Set(q.teachingAssets.map(a=>a.assetSHA))].map(k=>nativeAssets.get(k)).filter(Boolean)}:{})};}finally{cropped.width=cropped.height=1;}}
   return {...original,crops};
  }finally{canvas.width=canvas.height=1;}
 }
 function addToDocument(doc,draft,C,index=doc.steps.length){
  const added=[],storedNative=new Set([...doc.steps,...doc.trash].flatMap(s=>(s.sourceManual?.teachingNative||[]).map(n=>n.assetSHA)));
  const stamp=(step,row)=>{const m=C.addMark(step,row.rect,true);if(!m)return;m.text=row.text;if(Number.isSafeInteger(row.step)&&row.step>0){m.numberMode='custom';m.customNumber=row.step;}else m.numberMode='none';m.observed={source:'manual-pdf-source-reference',imageSHA:step.sha,sourceSHA:row.sourceSHA,targetSHA:row.targetSHA,detailSourceSHA:row.detailSourceSHA,detailTargetSHA:row.detailTargetSHA,detailMembers:row.detailMembers,printedStep:row.step,...(row.nativeRect?{nativeRect:row.nativeRect,sourceAssetSHA:row.sourceAssetSHA,sourceAssetDecodedSHA:row.sourceAssetDecodedSHA}:{}),label:'原始手冊來源'};m.observed.manualGeometry=C.teachingSnapshot(m);};
  const add=(page,asset,title,note,{kind='reference',number=null,marks=[],groupId=null,ownerSourceSHA=null,procedureHeld=false,procedureStepId=null,uiContext=false,captionAnchors=null,teachingPhotoRects=null,teachingAssets=null,teachingPrecedingAction=null,teachingWarning=null,teachingIcon=false,teachingPartLabels=null,teachingSupplement=false}={})=>{
   const existing=doc.steps.find(s=>!C.isText(s)&&s.sha===asset?.sha);
   const sourceManual={...page.sourceManual,kind,number,ownerSourceSHA,...(procedureStepId?{procedureStepId}:{}),...(kind==='procedure-photo'&&uiContext?{uiContext:true}:{}),...(kind==='procedure-photo'&&captionAnchors?{captionAnchors}:{}),...(kind==='procedure-photo'&&teachingPhotoRects?{teachingPhotoRects}:{}),...(kind==='procedure-photo'&&teachingAssets?{teachingAssets}:{}),...(kind==='procedure-photo'&&teachingPrecedingAction?{teachingPrecedingAction}:{}),...(kind==='procedure-photo'&&teachingWarning?{teachingWarning}:{}),...(kind==='procedure-photo'&&teachingIcon?{teachingIcon:true}:{}),...(kind==='procedure-photo'&&teachingPartLabels?{teachingPartLabels}:{}),...(kind==='procedure-photo'&&teachingSupplement?{teachingSupplement:true}:{}),...(kind==='procedure'?{procedureHeld}:{}),...(kind==='reference'?{summary:page.summary,...(page.referenceTable?{referenceTable:page.referenceTable}:{})}:{}),originalPageSHA:page.sha,imageSHA:asset?.sha??null,originalNote:note,...(asset?.pixelRect?{pixelRect:asset.pixelRect}:{})};
   const sameSource=s=>{const m=s.sourceManual;return !!m&&m.sourceSHA===sourceManual.sourceSHA&&m.page===sourceManual.page&&m.kind===kind&&m.number===number&&m.ownerSourceSHA===ownerSourceSHA&&m.originalPageSHA===page.sha&&m.imageSHA===sourceManual.imageSHA&&(!m.procedureStepId||m.procedureStepId===procedureStepId);};
   const unrelatedRemoved=asset&&doc.trash.find(s=>!C.isText(s)&&s.sha===asset.sha),original=existing||unrelatedRemoved,m=original?.sourceManual,rect=asset?.pixelRect;
   const equalRect=(a,b)=>!!a&&!!b&&['x','y','w','h'].every(k=>a[k]===b[k]);
   // A distinct source-authorized action may cite the same original
   // figure. Only its current exact physical source can be reused.
   const shared=kind==='procedure-photo'&&asset&&procedureStepId&&groupId&&original;
   const proven=shared&&m?.kind==='procedure-photo'&&m.sourceSHA===sourceManual.sourceSHA&&m.page===sourceManual.page&&m.originalPageSHA===page.sha&&m.imageSHA===asset.sha&&equalRect(m.pixelRect,rect)&&original.w===asset.w&&original.h===asset.h&&original.data===asset.data;
   if(!shared&&kind==='procedure-photo'&&Array.isArray(asset?.teachingNative)){const unique=asset.teachingNative.filter(v=>!storedNative.has(v.assetSHA)&&storedNative.add(v.assetSHA));if(unique.length)sourceManual.teachingNative=unique;}
   const visualReference=shared?{assetStepId:proven?original.id:null,procedureStepId,width:asset.w,height:asset.h}:null;
   // An explicitly repeated import can restore this exact source occurrence
   // (as before), but export and another action never restore unrelated images.
   const active=doc.steps.find(sameSource);
   if(active){
    // Upgrade the old automatically emitted duplicate-reference text only
    // when its exact untouched string and source are still independently
    // witnessed by this import. Never overwrite edited captions or titles.
    const oldSuffix=existing?'\n原圖與已加入來源完全相同；見 '+existing.title+'。':unrelatedRemoved?'\n同一原圖仍在回收區；未自動恢復其他來源的編輯內容。':'';
    if(proven&&C.isText(active)&&!active.sourceManual.visualReference&&active.title===title&&active.sourceManual.originalNote===note&&oldSuffix&&active.note===note+oldSuffix){
     active.note=note;active.sourceManual={...active.sourceManual,procedureStepId,visualReference};added.push(active);
    }
    return active;
   }
   const removed=doc.trash.find(sameSource);
   if(removed&&C.restoreStep(doc,removed.id)){added.push(removed);return removed;}
   if(shared){
    const s=C.addTextStep(doc,index++);s.title=title;s.note=note;s.sourceManual={...sourceManual,visualReference};added.push(s);return s;
   }
   if(!asset||existing||unrelatedRemoved){const s=C.addTextStep(doc,index++);s.title=title;s.note=note+(existing?'\n原圖與已加入來源完全相同；見 '+existing.title+'。':unrelatedRemoved?'\n同一原圖仍在回收區；未自動恢復其他來源的編輯內容。':'');s.sourceManual=sourceManual;added.push(s);return s;}
   const {step,duplicate,restored}=C.addStep(doc,asset,index++);if(restored){if(!doc.steps.includes(step))return null;added.push(step);return step;}if(duplicate)return null;
   step.title=title;step.note=note;step.sourceManual=sourceManual;if(groupId)step.groupId=groupId;for(const mark of marks)stamp(step,mark);added.push(step);return step;
  };
  // Documented operations first, original source references afterwards. The
  // source page is still retained exactly once; a crop is not a new photo or
  // evidence of execution. Background and parts pages are not numbered steps.
  const seenDocumentSafety=new Set();
  for(const page of draft.pages){const global=page.documentConditions,key=page.sourceManual?.sourceSHA;
   if(!global||seenDocumentSafety.has(key))continue;seenDocumentSafety.add(key);
   const first=draft.pages.find(x=>x.sourceManual?.sourceSHA===key&&x.sourceManual.page===global.refs[0].page);
   if(!first||global.refs.some(r=>!draft.pages.some(x=>x.sourceManual?.sourceSHA===key&&x.sourceManual.page===r.page)))continue;
   const unique=new Set(),lines=[];for(const r of global.refs){const k=r.page+':'+(r.linkedOwnerOrdinal??r.ordinal)+':'+r.targetSHA;if(unique.has(k))continue;unique.add(k);lines.push('原文第 '+r.page+' 頁：'+r.text);}
   const safety=add(first,null,(first.sourceManual.sourceId||'原文')+' · 原廠全冊安全與前置條件','原廠全冊來源規定（非現場操作證明）\n'+lines.join('\n'),{kind:'review',ownerSourceSHA:global.evidenceSHA});
   if(safety&&safety.note===safety.sourceManual.originalNote)safety.sourceManual.coveredConditions=global.refs.map(r=>r.text);
  }
  const photoCoordinates=(rs,image,original)=>rs&&image.pixelRect?rs.map(r=>[(r[0]*original.w-image.pixelRect.x)/image.pixelRect.w,(r[1]*original.h-image.pixelRect.y)/image.pixelRect.h,r[2]*original.w/image.pixelRect.w,r[3]*original.h/image.pixelRect.h]):null;
  for(const page of draft.pages){for(const g of page.procedures||[]){
   const whole=g.rect.every((v,i)=>v===[0,0,1,1][i]),crop=page.crops?.[g.key+':body']||(whole?{...page,pixelRect:{x:0,y:0,w:page.w,h:page.h}}:null),groupId=C.uid(),label=(page.sourceManual.sourceId||'原文')+' · '+(g.sectionTitle?g.sectionTitle.trim().replace(/[：:]\s*$/u,'')+' · ':'')+sourceLabel(g.number,g.sourceRole)+(g.sourceRole!=='indexed-source-step'?' · 第 '+page.sourceManual.page+' 頁':'')+(g.held?'（待核對）':''),marks=[];
   if(crop&&g.mark){const b=crop.pixelRect,r=g.mark.rect,x=(r.x*page.w-b.x)/b.w,y=(r.y*page.h-b.y)/b.h,w=r.w*page.w/b.w,h=r.h*page.h/b.h;if(x>=0&&y>=0&&x+w<=1.00001&&y+h<=1.00001)marks.push({...g.mark,rect:{x,y,w,h}});}
   const crossRefs=(g.crossPhotos||[]).map(f=>({f,original:draft.pages.find(q=>q.sourceManual?.sourceSHA===page.sourceManual.sourceSHA&&q.sourceManual.page===f.sourcePage)}));
   const missingCross=crossRefs.filter(({f,original})=>!original?.crops?.[f.key]).map(({f})=>(f.sourceCaption?f.sourceCaption+'\n':'')+(f.sourceUI?'［原廠介面來源第 '+f.sourcePage+' 頁未加入；請核對原廠畫面］':'［原文指向圖 '+f.figure+'，來源第 '+f.sourcePage+' 頁未加入；請核對原廠圖］'));
   const missingLocal=g.photos.flatMap((f,i)=>page.crops?.[g.key+':photo:'+i]?[]:[(f.sourceCaption?f.sourceCaption+'\n':'')+'［原文指向圖 '+f.figure+'，未取得原圖裁切；請核對原廠來源附錄］']);
   const note=(g.mark?.text?g.mark.text+'\n':'')+g.note+([...missingCross,...missingLocal].length?'\n'+[...missingCross,...missingLocal].join('\n'):'');
   const step=add(page,crop,label,note,{kind:'procedure',number:g.number,ownerSourceSHA:g.ownerSourceSHA,marks,groupId:crop?groupId:null,procedureHeld:g.held||missingCross.length>0||missingLocal.length>0});
   if(!step)continue;
   for(const [i,f] of g.photos.entries()){const image=page.crops?.[g.key+':photo:'+i];if(image)add(page,image,'原廠圖 '+f.figure,f.sourceCaption||'確切原廠圖像參考。',{kind:'procedure-photo',number:g.number,groupId:step.groupId??null,procedureStepId:step.id,ownerSourceSHA:f.sourceCaption?g.ownerSourceSHA:null,teachingPhotoRects:photoCoordinates(f.teachingPhotoRects||[f.rect],image,page),teachingAssets:f.teachingAssets,teachingPartLabels:f.teachingPartLabels,teachingSupplement:f.teachingSupplement===true});}
   for(const {f,original} of crossRefs){
    const image=original?.crops?.[f.key];
    if(image){
     const sourceMarks=[];if(f.sourceUI&&f.sourceMark&&image.pixelRect)for(const mark of f.sourceMarks||[f.sourceMark]){const b=image.pixelRect,r=mark.rect,x=(r.x*original.w-b.x)/b.w,y=(r.y*original.h-b.y)/b.h,w=r.w*original.w/b.w,h=r.h*original.h/b.h;if(x>=0&&y>=0&&x+w<=1.00001&&y+h<=1.00001)sourceMarks.push({...mark,rect:{x,y,w,h}});}
     add(original,image,f.sourceUI?'原廠介面參考':'原廠圖 '+f.figure,(f.sourceNote?'同一步驟原文 NOTE 補充：\n':'')+(f.sourceCaption||'確切原廠圖像參考。')+(f.sourcePage!==page.sourceManual.page?'\n（原文第 '+f.sourcePage+' 頁）':''),{kind:'procedure-photo',number:g.number,groupId:step.groupId??null,procedureStepId:step.id,ownerSourceSHA:g.ownerSourceSHA,marks:sourceMarks,uiContext:f.sourceUI===true,teachingIcon:f.teachingIcon===true,teachingWarning:f.teachingWarning,teachingPrecedingAction:f.teachingPrecedingAction,teachingPhotoRects:photoCoordinates(f.teachingPhotoRects,image,original),teachingAssets:f.teachingAssets,captionAnchors:f.captionAnchors&&image.pixelRect?f.captionAnchors.map(c=>({...c,photoRect:[(c.photoRect[0]*original.w-image.pixelRect.x)/image.pixelRect.w,(c.photoRect[1]*original.h-image.pixelRect.y)/image.pixelRect.h,c.photoRect[2]*original.w/image.pixelRect.w,c.photoRect[3]*original.h/image.pixelRect.h]})):null});
    }
   }
  }
   for(const x of page.postProcedureReferences||[]){add(page,null,(page.sourceManual.sourceId||'原文')+' · '+x.section.text,'原廠檢查項目（非現場完成證明）\n'+x.rows.map(r=>r.text).join('\n'),{kind:'review',ownerSourceSHA:x.evidenceSHA});}
   for(const x of page.sourceSummary||[]){const lines=x.refs.map(r=>r.text).join('\n');add(page,null,(page.sourceManual.sourceId||'原文')+' · 後續原文章節參考','原文第 '+page.sourceManual.page+' 頁，後續章節尚未形成完整已核對操作（非現場操作證明）\n'+lines,{kind:'review',ownerSourceSHA:x.ownerSourceSHA});}
  }
  for(const page of draft.pages)add(page,page,'來源附錄 · '+page.title,page.note,{marks:page.procedures?.length?[]:page.marks});
  // Durable occurrences are lightweight editable text, not second image
  // steps. Keep such new occurrences after any contiguous actual media of
  // their own group even when more source figures were inserted later.
  for(const ref of added.filter(s=>s.sourceManual?.visualReference)){
   const owner=doc.steps.find(s=>s.id===ref.sourceManual.procedureStepId);
   if(!owner?.groupId)continue;
   const at=doc.steps.indexOf(ref),last=doc.steps.findLastIndex(s=>s.groupId===owner.groupId);
   if(at>=0&&at<last){doc.steps.splice(at,1);doc.steps.splice(last,0,ref);}
  }
  return added;
 }
 function projectSourceProcedureNote(s){
  const core=root.SopCore||(typeof module==='object'&&module.exports?require('./core.js'):null);
  return core?.sourceProcedurePresentationNote?.(s)??s.note;
 }
 function projectSharedFigureOccurrences(doc){
  const refs=doc.steps.filter(s=>s.sourceManual?.visualReference);
  if(!refs.length)return doc;
  const steps=doc.steps.filter(s=>!s.sourceManual?.visualReference),assets=new Map(steps.map(s=>[s.id,s]));
  const equalRect=(a,b)=>!!a&&!!b&&['x','y','w','h'].every(k=>Number.isFinite(a[k])&&a[k]===b[k]);
  for(const ref of refs){
   const m=ref.sourceManual,v=m.visualReference,owner=assets.get(v.procedureStepId),asset=assets.get(v.assetStepId),a=asset?.sourceManual,o=owner?.sourceManual;
   if(ref.kind!=='text'||m.kind!=='procedure-photo'||o?.kind!=='procedure'||!owner.groupId||o.sourceSHA!==m.sourceSHA||m.procedureStepId!==owner.id||o.number!==m.number||(m.ownerSourceSHA!==null&&o.ownerSourceSHA!==m.ownerSourceSHA))continue;
   const valid=a?.kind==='procedure-photo'&&asset.kind!=='text'&&a.sourceSHA===m.sourceSHA&&a.page===m.page&&a.originalPageSHA===m.originalPageSHA&&a.imageSHA===m.imageSHA&&asset.sha===m.imageSHA&&asset.w===v.width&&asset.h===v.height&&equalRect(a.pixelRect,m.pixelRect)&&typeof asset.data==='string';
   if(!valid){const at=steps.findIndex(s=>s.id===owner.id),old=steps[at];steps[at]={...old,note:old.note+'\n［'+ref.title+' 原圖未在目前文件中；請核對或從回收區復原原圖。］'+(ref.note?'\n原圖補充（待核對）：'+ref.note:''),sourceManual:{...old.sourceManual,procedureHeld:true}};continue;}
   const {visualReference,...sourceManual}=m;
   const occurrence={...ref,kind:'image',sha:asset.sha,data:asset.data,w:asset.w,h:asset.h,groupId:owner.groupId,sourceManual,sourceVisualReference:{...v}};
   const at=steps.findLastIndex(s=>s.groupId===owner.groupId);steps.splice(at+1,0,occurrence);
  }
  return {...doc,steps};
 }
 // The stored editor document and the transient native presentation
 // have different image invariants. A verified reusable source figure is
 // stored once with an editable text occurrence, but is displayed under
 // every independently bound action. Never accept its materialized
 // image as a second stored screenshot.
 function validateExportProjection(source,projected,C){
  const fail=()=>{throw Error('原圖投影來源關聯不符');};
  const refs=new Map(source.steps.filter(s=>s.sourceManual?.visualReference).map(s=>[s.id,s]));
  if(!refs.size){C.validate(projected);return projected;}
  const assets=new Map(source.steps.map(s=>[s.id,s])),visible=new Map(projected.steps.map(s=>[s.id,s]));
  const equalRect=(a,b)=>!!a&&!!b&&['x','y','w','h'].every(k=>Number.isFinite(a[k])&&a[k]===b[k]),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const normalized=[];
  for(const s of projected.steps){
   const ref=refs.get(s.id);
   if(!ref){normalized.push(s);continue;}
   const m=ref.sourceManual,{visualReference:v,...metadata}=m,owner=assets.get(v.procedureStepId),asset=assets.get(v.assetStepId),o=owner?.sourceManual,a=asset?.sourceManual,p=visible.get(owner?.id);
   if(ref.kind!=='text'||ref.marks.length||m.kind!=='procedure-photo'||o?.kind!=='procedure'||!owner.groupId||o.sourceSHA!==m.sourceSHA||m.procedureStepId!==owner.id||o.number!==m.number||(m.ownerSourceSHA!==null&&o.ownerSourceSHA!==m.ownerSourceSHA)||p?.groupId!==owner.groupId||p?.sourceManual?.ownerSourceSHA!==o.ownerSourceSHA||a?.kind!=='procedure-photo'||asset.kind==='text'||a.sourceSHA!==m.sourceSHA||a.page!==m.page||a.originalPageSHA!==m.originalPageSHA||a.imageSHA!==m.imageSHA||asset.sha!==m.imageSHA||asset.w!==v.width||asset.h!==v.height||!equalRect(a.pixelRect,m.pixelRect)||typeof asset.data!=='string')fail();
   if(s.kind!=='image'||s.sha!==asset.sha||s.data!==asset.data||s.w!==asset.w||s.h!==asset.h||s.groupId!==owner.groupId||s.title!==ref.title||s.note!==ref.note||!same(s.marks,ref.marks)||!same(s.sourceManual,metadata)||!same(s.sourceVisualReference,v))fail();
   // Only this exact proven occurrence may be normalized for the strict
   // stored-backup validator. Keep its own ID/title/note, never suppress
   // arbitrary duplicated images or mutate the authoritative source.
   const {groupId,...durable}=ref;normalized.push(durable);
  }
  const groups=new Set();for(const g of C.stepGroups(projected.steps)){const id=g[0].groupId;if(id){if(groups.has(id)||g.some(C.isText))fail();groups.add(id);}}
  C.validate({...projected,steps:normalized});return projected;
 }
 function exportProjection(doc,{includeAppendix=false}={}){
  doc=projectSharedFigureOccurrences(doc);
  const sourceRefs=doc.steps.filter(s=>s.sourceManual?.kind==='reference');
  const partial=sourceRefs.some(s=>s.sourceManual.held||s.sourceManual.summary?.held||s.sourceManual.summary?.omittedSteps?.length)||doc.steps.some(s=>s.sourceManual?.kind==='procedure'&&s.sourceManual.procedureHeld)||
   [...new Set(sourceRefs.map(s=>s.sourceManual.sourceSHA))].some(k=>{const matched=sourceRefs.filter(s=>s.sourceManual.sourceSHA===k),count=matched[0]?.sourceManual.pageCount;return Number.isSafeInteger(count)&&new Set(matched.map(s=>s.sourceManual.page)).size!==count;});
  const title=partial&&!/部分[^）)]*待核對|來源／步驟待核對/u.test(doc.title)?doc.title+'（來源／步驟待核對）':doc.title;
  if(includeAppendix||!sourceRefs.length){const steps=doc.steps.map(s=>{const note=projectSourceProcedureNote(s);return note===s.note?s:{...s,note};});return title===doc.title&&steps.every((s,i)=>s===doc.steps[i])?doc:{...doc,title,steps};}
  const sourceKey=s=>s.sourceManual?.sourceSHA,refs=doc.steps.filter(s=>s.sourceManual?.kind==='reference'),groups=new Map();
  for(const s of refs){const key=sourceKey(s),g=groups.get(key)||{refs:[],procedure:false};g.refs.push(s);groups.set(key,g);}
  for(const s of doc.steps)if(s.sourceManual?.kind==='procedure'&&groups.has(sourceKey(s)))groups.get(sourceKey(s)).procedure=true;
  const summary=(key,g)=>{
   const issues=[],safety=[],context=[],seen=new Set(),seenCtx=new Set();
   for(const s of g.refs){const p=s.sourceManual.summary,n=s.sourceManual.page;if(!p){issues.push('第 '+n+' 頁：來源說明需要重新核對。');continue;}
    const covered=new Set(doc.steps.filter(v=>v.sourceManual?.kind==='review'&&v.sourceManual.sourceSHA===key&&v.note===v.sourceManual.originalNote).flatMap(v=>v.sourceManual.coveredConditions||[]));const conditions=p.conditions.filter(x=>!covered.has(x)&&!seen.has(x)&&seen.add(x));if(conditions.length)safety.push('第 '+n+' 頁：\n'+conditions.join('\n'));
    if(!g.procedure){const rows=p.context.filter(x=>!seenCtx.has(x)&&seenCtx.add(x));if(rows.length)context.push('第 '+n+' 頁：\n'+rows.join('\n'));}
    if(p.omittedSteps?.length)issues.push('第 '+n+' 頁：原文步驟 '+p.omittedSteps.join('、')+' 尚未建立可用的完整操作群組。');
    if(p.held||s.sourceManual.held){issues.push('第 '+n+' 頁：'+(p.heldCount===null?'原文尚無核對關聯':p.heldCount+' 個來源項目待核對')+(p.heldSafetyCount?'（含 '+p.heldSafetyCount+' 個安全／限制相關項目）':'')+'。');}
   }
   const pages=g.refs.map(s=>s.sourceManual.page).join('、'),name=g.refs[0].sourceManual.sourceId||'原始 PDF';
   const note=(g.procedure?'原廠原始程序及安全條件參考，不代表現場已執行。':'此文件未建立已核對操作；以下為原文參考綱要，不推定操作。')+'\n'+(safety.length?'【來源安全／條件／用途】\n'+safety.join('\n')+'\n':'')+(!g.procedure&&context.length?'【已核對原文相關知識】\n'+context.join('\n')+'\n':'')+(issues.length?'【待核對】\n'+issues.join('\n')+'\n':'')+'完整原始頁面（'+pages+'）保留於編輯器來源附錄；需核對實際原圖、規格及其他原文時可勾選一併匯出。';
   return {id:'source-review-'+key,kind:'text',title:name+' · '+(g.procedure?'來源安全與待核對事項':'來源參考綱要'),note,marks:[],sourceManual:{sourceSHA:key,kind:'review',operationAuthority:false,automaticStore:false}};
  };
  const seen=new Set(),steps=[];for(const s of doc.steps){const key=sourceKey(s),g=groups.get(key);if(g&&!seen.has(key)){seen.add(key);steps.push(summary(key,g));
    for(const r of g.refs){const a=r.sourceManual;if(!a.referenceTable||r.note!==a.originalNote||a.referenceTable.tableKind==='comparison')continue;const table={...a.referenceTable,before:[a.referenceTable.tableKind==='comparison'?'原廠手冊規格比較參考（非現場操作／完成證明）':'原廠手冊用品資料參考（非現場操作／完成證明）'],after:[]},note=tableReferenceNote(table);steps.push({id:'source-materials-'+key+'-'+a.page,kind:'text',title:(a.sourceId||'原文')+' · 第 '+a.page+(a.referenceTable.tableKind==='comparison'?' 頁規格比較參考':' 頁用品參考'),note,marks:[],sourceManual:{sourceSHA:key,sourceId:a.sourceId,page:a.page,kind:'materials',originalNote:note,referenceTable:table,operationAuthority:false,automaticStore:false}});}
   }if(s.sourceManual?.kind!=='reference'||s.sourceManual.referenceTable?.tableKind==='comparison'){
    const note=projectSourceProcedureNote(s);
    steps.push(note===s.note?s:{...s,note});
   }}
  return {...doc,title,steps};
 }
 // Older local drafts may predate the optional individual-photo geometry.
 // Rebind only to the same current source edition, procedure owner, actual
 // source page and independently verified photo occurrence. The original
 // encoded page retained by the user is reused without opening the PDF.
 async function recoverTeachingPhoto(s,sourceDocument,lookup){
  const a=s.sourceManual;if(!a||a.kind!=='procedure-photo'||!a.ownerSourceSHA||!a.procedureStepId||!sourceDocument||!lookup?.sourceForPresentation)return null;
  const owner=sourceDocument.steps.find(x=>x.id===a.procedureStepId),o=owner?.sourceManual;if(o?.kind!=='procedure'||o.sourceSHA!==a.sourceSHA||o.ownerSourceSHA!==a.ownerSourceSHA||o.number!==a.number)return null;
  const original=sourceDocument.steps.find(x=>x.sourceManual?.kind==='reference'&&x.sourceManual.sourceSHA===a.sourceSHA&&x.sourceManual.page===a.page&&x.sha===a.originalPageSHA&&x.sourceManual.originalPageSHA===x.sha&&x.kind!=='text');
  if(!original||!hex(original.sha)||!Number.isSafeInteger(original.w)||!Number.isSafeInteger(original.h))return null;
  const d=lookup.sourceForPresentation(a.sourceSHA,a.sourceId,a.pageCount),p=d&&lookup.page(d,o.page);if(!p?.sourceGeometryBound)return null;
  const g=pageDraft(o.page,p).procedures.find(x=>x.ownerSourceSHA===o.ownerSourceSHA&&x.number===o.number);if(!g)return null;
  const candidates=[...g.photos.map(f=>({...f,sourcePage:o.page})),...g.crossPhotos].filter(f=>f.sourcePage===a.page&&!f.sourceUI&&a.originalNote===(f.sourceCaption||'確切原廠圖像參考。')+(f.sourcePage!==o.page?'\n（原文第 '+f.sourcePage+' 頁）':'')&&s.title==='原廠圖 '+f.figure&&f.assetSHA===original.sha);
  // For old local-figure entries the stored crop may be a true standalone
  // image asset rather than a page-backed cross source; do not infer it.
  if(candidates.length!==1)return null;const f=candidates[0],rects=f.teachingPhotoRects||f.captionAnchors?.map(c=>c.photoRect),boxes=rects?.map(r=>cropPixels(r,original.w,original.h));if(!boxes?.length||boxes.some(b=>b.w<=0||b.h<=0))return null;
  try{if(await sha(await (await fetch(original.data)).arrayBuffer())!==original.sha)return null;}catch{return null;}
  return {source:original,rects,captionAnchors:f.captionAnchors,teachingAssets:f.teachingAssets,evidenceSHA:f.evidenceSHA};
 }
 // Teaching output is a transient presentation, not a new stored source
 // or learning authority. Full editable evidence and original source images
 // stay in the document/roundtrip path. Only source-owned actual photographs
 // are cropped; the native English command is never an instruction image.
 async function teachingProjection(doc,C,{crop,nativePhoto,includeAppendix=false,sourceDocument=null,catalogue=null}={}){
  let currentCatalogue=null;const steps=[],groups=new Map(doc.steps.filter(s=>s.sourceManual?.kind==='procedure').map(s=>[s.id,s.groupId||'teaching-'+s.id])),nativeByAsset=new Map(doc.steps.flatMap(s=>(s.sourceManual?.teachingNative||[]).map(n=>[n.assetSHA,n])));for(const s of doc.steps){const a=s.sourceManual;if(!a){steps.push(s);continue;}
   if(a.kind==='procedure'){
    if(s.marks.some(m=>m.observed?.source!=='manual-pdf-source-reference')){steps.push(s);continue;}
    const mark=s.marks.find(m=>C.annotationHasText(m));let action=mark?C.annotationActionText(s.marks,s.marks.indexOf(mark)):'';
    // An original inline button picture splits adjacent native text runs. In
    // teaching output only, suppress the empty printed image placeholder after
    // an already named control; the original text/source and user edits stay.
    const ownUI=doc.steps.filter(q=>q.sourceManual?.kind==='procedure-photo'&&q.sourceManual.procedureStepId===s.id&&q.sourceManual.uiContext===true&&q.sourceManual.ownerSourceSHA===a.ownerSourceSHA).flatMap(q=>q.marks.filter(m=>m.observed?.sourceAssetSHA&&m.observed.manualGeometry===C.teachingSnapshot(m)));
    if(mark&&ownUI.length&&mark.observed?.manualGeometry===C.teachingSnapshot(mark)){for(const m of ownUI){const escaped=m.text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');action=action.replace(new RegExp('('+escaped+')\\s*（\\s*）','gu'),'$1');}action=action.replace(/）\s*（\s*）/gu,'）');}
    const note=C.sourceProcedurePresentationNote(s)||'',prefix=/^原廠手冊第 \d+ 頁 · [^\n]+（非現場操作證明）\n?/u,rest=note.replace(prefix,'').trim(),title=s.title.replace(/^([^·]+ · )/u,'').replace(/原文步驟/u,'步驟');
    // Only explicit source-owned prerequisite blocks move before their
    // operation. Other notes and manually edited text keep their order.
    const prereq=note===C.sourceProcedurePresentationNote({...s,note:a.originalNote})&&mark?.observed?.manualGeometry===C.teachingSnapshot(mark)&&rest.startsWith('【原文前置與安全條件】\n')?rest:'';
    const nextHeading=prereq?.indexOf('\n【',1)??-1,pre=prereq?(nextHeading>=0?prereq.slice(0,nextHeading):prereq):'',remaining=pre?rest.slice(pre.length).trim():rest;
    const {data,sha,w,h,sourceRowPanel,...body}=s;steps.push({...body,groupId:groups.get(s.id),kind:'text',title,note:[pre,action,remaining].filter(Boolean).join('\n'),marks:[],sourceManual:{...a,teachingAction:action,...(pre?{teachingPrerequisites:pre}:{}),teachingCitation:'原廠手冊第 '+a.page+' 頁',teachingOnly:true}});continue;
   }
   if(a.kind==='procedure-photo'&&s.kind!=='text'){
    if(a.uiContext===true){
     const ref=a.teachingAssets?.[0],payload=nativeByAsset.get(ref?.assetSHA),native=payload||ref&&nativePhoto&&await nativePhoto(ref);let nativeOK=native&&native.assetSHA===ref?.assetSHA&&native.decodedRGBASHA===ref.decodedRGBASHA&&hex(native.sha)&&native.w>0&&native.h>0&&/^data:image\/(?:jpeg|png);base64,/u.test(native.data)&&s.marks.length&&s.marks.every(m=>m.observed?.sourceAssetSHA===ref.assetSHA&&m.observed.sourceAssetDecodedSHA===ref.decodedRGBASHA&&m.observed.nativeRect&&C.validRect(m.observed.nativeRect)&&C.teachingSnapshot(m)===m.observed.manualGeometry);
     if(nativeOK)try{nativeOK=await sha(await (await fetch(native.data)).arrayBuffer())===native.sha;}catch{nativeOK=false;}
     const ui=nativeOK?{...s,...native,marks:s.marks.map(m=>{const next={...m,rect:{...m.observed.nativeRect}};next.observed={...m.observed,manualGeometry:C.teachingSnapshot(next)};return next;})}:s;
     steps.push({...ui,groupId:groups.get(a.procedureStepId)||s.groupId,note:s.note===a.originalNote?(a.teachingWarning||''):s.note,sourceManual:{...a,teachingOnly:true,...(nativeOK?{teachingNativeAssetSHA:ref.assetSHA,teachingDecodedRGBASHA:ref.decodedRGBASHA}:{})}});continue;
    }
    if(s.marks.some(m=>m.observed?.source!=='manual-pdf-source-reference')||s.note!==a.originalNote){steps.push(s);continue;}
    let captions=Array.isArray(a.captionAnchors)&&a.captionAnchors.length&&s.note===a.originalNote?a.captionAnchors:null,rects=captions?captions.map(c=>c.photoRect):a.teachingPhotoRects,basis=s,teachingAssets=a.teachingAssets;
    if((!Array.isArray(rects)||!rects.length)&&sourceDocument&&catalogue){try{currentCatalogue||=await catalogue();const recovered=await recoverTeachingPhoto(s,sourceDocument,currentCatalogue);if(recovered){basis=recovered.source;rects=recovered.rects;captions=recovered.captionAnchors;teachingAssets=recovered.teachingAssets;}}catch{/* unknown source remains held */}}
    if(!Array.isArray(rects)||!rects.length){const {data,sha,w,h,sourceRowPanel,...body}=s;steps.push({...body,groupId:groups.get(a.procedureStepId)||s.groupId,kind:'text',marks:[],note:[s.note,'［原圖個別邊界未核對；完整來源保留於附錄］'].filter(Boolean).join('\n'),sourceManual:{...a,teachingOnly:true}});continue;}
    for(const [i,r] of rects.entries()){
     const [x,y,w,h]=r,box=cropPixels([Math.max(0,x),Math.max(0,y),Math.min(1,x+w)-Math.max(0,x),Math.min(1,y+h)-Math.max(0,y)],basis.w,basis.h);
     if(!box.w||!box.h||!Number.isFinite(box.x+box.y+box.w+box.h))throw Error('原廠個別圖片邊界無法確認');
     const ref=(teachingAssets||[]).find(v=>v.assetSHA===captions?.[i]?.assetSHA)||(teachingAssets||[])[i],payload=nativeByAsset.get(ref?.assetSHA),native=payload||ref&&nativePhoto&&await nativePhoto(ref);
     let nativeOK=native&&native.assetSHA===ref?.assetSHA&&native.decodedRGBASHA===ref.decodedRGBASHA&&hex(native.sha)&&native.w>0&&native.h>0&&/^data:image\/(?:jpeg|png);base64,/u.test(native.data);if(nativeOK)try{nativeOK=await sha(await (await fetch(native.data)).arrayBuffer())===native.sha;}catch{nativeOK=false;}
     const image=nativeOK?native:box.x===0&&box.y===0&&box.w===basis.w&&box.h===basis.h?{data:basis.data,sha:basis.sha,w:basis.w,h:basis.h}:await crop(basis,box);
     if(!image||!nativeOK&&(image.w!==box.w||image.h!==box.h)||!hex(image.sha))throw Error('原廠個別圖片尺寸不符');
     const caption=captions?.[i]?.text||(!i?s.note:''),figure=captions?.[i]?.figure;
     steps.push({...s,...image,groupId:groups.get(a.procedureStepId)||s.groupId,id:rects.length===1?s.id:s.id+'-teaching-photo-'+i,title:figure?'原圖 '+figure:rects.length>1?s.title+'（'+(i+1)+'）':s.title,note:caption,marks:[],sourceManual:{...a,teachingOnly:true,teachingCaption:caption,teachingOriginalCropSHA:basis.sha,teachingCropBox:box,...(nativeOK?{teachingNativeAssetSHA:ref.assetSHA,teachingDecodedRGBASHA:ref.decodedRGBASHA}:{}),originalNote:caption}});
    }continue;
   }
   if(a.kind==='review'&&s.id.startsWith('source-review-')){
    const note=(s.note||'').replace(/^原廠原始程序及安全條件參考，不代表現場已執行。\n?/u,'').replace(/\n?完整原始頁面（[^\n]*?）保留於編輯器來源附錄；需核對實際原圖、規格及其他原文時可勾選一併匯出。$/u,'').trim();
    if(note)steps.push({...s,title:s.title.endsWith('來源安全與待核對事項')?'操作前安全與待核對事項':s.title,note});continue;
   }
   if(a.kind==='reference'&&!includeAppendix){
    if(a.referenceTable?.tableKind==='comparison'){const {data,sha,w,h,sourceRowPanel,...body}=s;steps.push({...body,kind:'text',marks:[]});}continue;
   }
   steps.push(s);
  }
  for(let i=0;i<steps.length;i++){const photo=steps[i],a=photo.sourceManual,prior=a?.teachingPrecedingAction;if(!a?.teachingOnly||!prior||a.kind!=='procedure-photo')continue;
   const body=steps[i-1],previous=steps[i-2],b=body?.sourceManual,p=previous?.sourceManual;
   if(b?.kind!=='procedure'||p?.kind!=='procedure'||b.ownerSourceSHA!==a.ownerSourceSHA||b.sourceSHA!==a.sourceSHA||p.sourceSHA!==a.sourceSHA||p.page!==prior.sourcePage||p.ownerSourceSHA!==prior.ownerSourceSHA||p.number!==prior.number)continue;
   const old=doc.steps.find(s=>s.id===previous.id),exact=old?.marks?.some(m=>m.observed?.source==='manual-pdf-source-reference'&&m.observed.sourceSHA===prior.action.sourceSHA&&m.observed.targetSHA===prior.action.targetSHA&&C.annotationHasText(m));if(!exact)continue;
   const joined=body.groupId||photo.groupId;steps[i-2]={...previous,groupId:joined,title:'步驟 '+String(prior.number).replace(/\.$/u,'')+'、'+String(b.number).replace(/\.$/u,'')};steps[i-1]={...body,groupId:joined};steps[i]={...photo,groupId:joined};
  }
  return {...doc,steps,manualTeachingProjection:true};
 }
 const api={readCatalog,loadCatalog:catalog,pageDraft,scopedAuthoredOwners,open,renderPage,cropPlans,cropPixels,addToDocument,exportProjection,teachingProjection,recoverTeachingPhoto,validateExportProjection,sha};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopManualPdfDraft=api;
})(globalThis);
