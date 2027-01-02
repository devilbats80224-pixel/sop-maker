const test=require('node:test'),assert=require('node:assert/strict'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),PUBLISHED=require('../builtin-manual-pdf-source-drafts.json'),A=require('../scripts/manual-current-alternate-authored-step-admission.json');
const {referencePostAuthoredContext,referenceAlternateAuthoredStepAdmission,referenceAuthoredFigureExtension,referenceAuthoredStepAdmission,...I}=require('../scripts/apply-manual-current-normal-save-source.cjs').revert(PUBLISHED);
A.catalogSHA=R.digestText(JSON.stringify(I));
const cat=(a=A)=>M.readCatalog({...I,referenceAuthoredStepAdmission:a},R.digestText);
test('Actual TEOS p4 original source heading number discrepancy does not block source-bound complete authored owner; page geometry still held',()=>{
 const d=I.documents.find(d=>d.id==='amat-p5000-rit-teos'),before=M.readCatalog(I,R.digestText),s=A.scopes.find(s=>s.sourceId===d.id&&s.page===4);
 assert.equal(before.page(d,4).sourceGeometryBound,false);assert.equal(M.pageDraft(4,before.page(d,4)).procedures.length,0);
 const p=cat().page(d,4);assert.equal(p.sourceGeometryBound,false,'no blanket page-geometry admission');
 const draft=M.pageDraft(4,p);for(const number of ['6.4.1','6.4.2','6.4.3']){const g=draft.procedures.find(q=>q.number===number);assert.ok(g?.mark&&!g.held);}
 assert.deepEqual(p.procedures.find(q=>q.number==='6.4.1').rows,[8,9,10]);assert.deepEqual(p.procedures.find(q=>q.number==='6.4.2').rows,[11,12]);
 assert.equal(draft.procedures.find(q=>q.number==='6.4.1').mark.text,p.rows.find(r=>r.ordinal===8).translation,'complete approved native group appears once');
 const viewport={...s.alternateRoster.originalViewport,width:p.view[0],height:p.view[1]};assert.deepEqual([...M.scopedAuthoredOwners(p,viewport)],s.groups.map(g=>g.ownerSourceSHA));
 assert.equal(M.scopedAuthoredOwners(p,{...viewport,rotation:90}).size,0);assert.equal(M.scopedAuthoredOwners(p,{...viewport,userUnit:2}).size,0);
 assert.equal(s.alternateRoster.differingOrdinals.some(x=>x.ordinal===7),true);assert.equal(s.groups.some(g=>g.members.some(m=>m.ordinal===7)),false,'heading not action');
});
test('all alternate scopes exact owner membership and viewport only, old source unchanged; no scope for substantive RIT8 or unrelated OXS sources',()=>{
 const snapshot=JSON.stringify(I),c=cat();for(const s of A.scopes){const d=I.documents.find(x=>x.sourceSHA===s.edition),p=c.page(d,s.page),v=M.pageDraft(s.page,p);assert.equal(p.sourceGeometryBound,d.pages[s.page-1].sourceGeometryBound);
 for(const g of s.groups){const a=v.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA);assert.ok(a?.mark&&!a.held);assert.deepEqual(a.rect,g.rect);assert.ok(g.sourceGeometryMembers.every(x=>g.members.some(m=>m.ordinal===x.ordinal&&m.sourceSHA===x.sourceSHA)));}}
 assert.equal(JSON.stringify(I),snapshot);assert.equal(A.scopes.some(s=>s.sourceId==='rit-asml'&&s.page===8||s.sourceId==='tel-oxs-sop'),false);
});
test('alternate proof cannot grant geometry to mismatched heading, changed source roster or other owner',()=>{
 const mutate=fn=>{const a=structuredClone(A),s=a.scopes[0];fn(s);let{proofSHA,...raw}=s;s.proofSHA=R.digestText(JSON.stringify(raw));return a;};
 assert.throws(()=>cat(mutate(s=>s.alternateRoster.geometryRosterSHA=s.nativeSourceSHA)),/完整編號/);
 assert.throws(()=>cat(mutate(s=>s.alternateRoster.originalViewport.rotation=90)),/完整編號/);
 assert.throws(()=>cat(mutate(s=>s.groups[0].sourceGeometryMembers[0].sourceSHA='a'.repeat(64))),/完整編號/);
 assert.throws(()=>cat(mutate(s=>s.groups[0].sourceGeometryMembers[0].rect[0]+=0.01)),/完整編號/);
});
