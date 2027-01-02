const test=require('node:test'),assert=require('node:assert/strict'),C=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),PUBLISHED=require('../builtin-manual-pdf-source-drafts.json'),A=require('../scripts/manual-current-authored-step-admission.json');
const {referencePostAuthoredContext,referenceAlternateAuthoredStepAdmission,referenceAuthoredFigureExtension,referenceAuthoredStepAdmission,...I}=require('../scripts/apply-manual-current-normal-save-source.cjs').revert(PUBLISHED);
A.catalogSHA=R.digestText(JSON.stringify(I));
const catalog=(data=I,reg=A)=>C.readCatalog({...data,referenceAuthoredStepAdmission:reg},R.digestText);
const get=(id,p,cat)=>C.pageDraft(p,cat.page(I.documents.find(d=>d.id===id),p));
test('actual TEL Lithius source p3 Step2 independently reviewed same native baseline admits an exact previously omitted authored owner',()=>{
 const before=C.readCatalog(I,R.digestText),old=get('tel-lithius-pm',3,before);assert.equal(old.procedures.some(g=>g.number===2),false);
 const cat=catalog(),draft=get('tel-lithius-pm',3,cat),g=draft.procedures.find(q=>q.number===2),p=cat.page(I.documents.find(d=>d.id==='tel-lithius-pm'),3);
 assert.ok(g?.mark&&!g.held);const marker=p.rows.find(r=>r.ordinal===7),body=p.rows.find(r=>r.ordinal===8);
 assert.equal(g.mark.sourceSHA,marker.sourceSHA);assert.equal(g.mark.detailSourceSHA,body.sourceSHA);assert.equal(g.mark.text,body.translation);assert.equal(g.ownerSourceSHA,marker.sourceSHA);
 assert.equal(p.rows.find(r=>r.ordinal===11).stepOwnerSHA===marker.sourceSHA,false,'previous-step Fig6 not inferred as current Step2');assert.equal(g.photos.length,0,'separate figure proof required');
});
test('actual Fo25 p3 admitted Step4, and source body crop never sweeps in prior/subsequent figure caption',()=>{
 const before=C.readCatalog(I,R.digestText),old=get('foamtec-25',3,before);assert.equal(old.procedures.some(g=>g.number===4),false);
 const cat=catalog(),d=get('foamtec-25',3,cat),p=cat.page(I.documents.find(x=>x.id==='foamtec-25'),3),g=d.procedures.find(g=>g.number===4);
 assert.ok(g?.mark&&g.held);assert.match(g.note,/原文指向圖.*尚未完整核對/);assert.equal(g.mark.text,p.rows.find(r=>r.ordinal===5).translation);const local=p.procedures.find(q=>q.number===4);assert.deepEqual(local.rows,[4,5]);
 assert.deepEqual(g.rect,A.scopes.find(s=>s.sourceId==='foamtec-25'&&s.page===3).groups.find(x=>x.number===4).rect);assert.equal(g.photos.length,0);
});
test('all exact current authored source groups use verified row identity, complete body and no operation authority; source untouched',()=>{
 const before=JSON.stringify(I),cat=catalog();
 for(const s of A.scopes){const d=I.documents.find(q=>q.sourceSHA===s.edition),p=cat.page(d,s.page),v=C.pageDraft(s.page,p);
  for(const g of s.groups){const a=v.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA),detail=p.rows.find(r=>r.ordinal===g.detail.ordinal);assert.ok(a?.mark);assert.ok(p.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA)?.authoredComplete);if(p.explicitFigureOwners?.get(g.ownerSourceSHA)?.state==='held')assert.ok(a.held);if(a.held)assert.match(a.note,/原文指向圖.*尚未完整核對/);assert.equal(a.mark.detailSourceSHA,detail.sourceSHA);assert.equal(a.mark.text,g.sourceRole==='printed-numbered-imperative'?g.members.map(m=>p.rows.find(r=>r.ordinal===m.ordinal)).filter(r=>r.route!=='accepted-linked-source-member').map(r=>r.translation).join('\n'):detail.translation);assert.equal(g.operationAuthority,false);assert.equal(g.sourceOnly,true);}
 }
 assert.equal(JSON.stringify(I),before);
 assert.equal(A.operationAuthority,false);assert.equal(A.automaticStore,false);
});
test('reject changed target, foreign body/geometry, false operation authority and duplicate owner even with freshly hashed scope',()=>{
 const mutate=fn=>{const a=structuredClone(A),s=a.scopes[0];fn(a,s,s.groups[0]);let {proofSHA,...raw}=s;s.proofSHA=R.digestText(JSON.stringify(raw));return a;};
 assert.throws(()=>catalog(I,mutate((a,s,g)=>g.detail.targetSHA='a'.repeat(64))),/完整編號/);
 assert.throws(()=>catalog(I,mutate((a,s,g)=>g.bodyRect=[0,0,1,1])),/完整編號/);
 assert.throws(()=>catalog(I,mutate((a,s,g)=>g.operationAuthority=true)),/完整編號/);
 assert.throws(()=>catalog(I,mutate((a,s,g)=>s.groups.push(g))),/完整編號/);
 const a=structuredClone(A);a.catalogSHA='a'.repeat(64);assert.throws(()=>catalog(I,a),/完整編號/);
});

test('actual grouped source owners Fo14 and TEOS admit complete exact inline printed command, not partial first line',()=>{
 const cat=catalog(),old=C.readCatalog(I,R.digestText);
 for(const [id,page,number] of [['foamtec-14',3,'4.1'],['amat-p5000-rit-teos',7,'6.11.8']]){
  assert.equal(get(id,page,old).procedures.some(g=>g.number===number),false);
  const p=cat.page(I.documents.find(d=>d.id===id),page),g=get(id,page,cat).procedures.find(q=>q.number===number);
  assert.ok(g?.mark&&!g.held);const reg=A.scopes.find(s=>s.sourceId===id&&s.page===page).groups.find(x=>x.number===number);
  assert.deepEqual(g.rect,reg.rect);assert.equal(g.mark.text,reg.members.map(m=>p.rows.find(r=>r.ordinal===m.ordinal)).filter(r=>r.route!=='accepted-linked-source-member').map(r=>r.translation).join('\n'));assert.equal(g.photos.length,0);
 }
});
