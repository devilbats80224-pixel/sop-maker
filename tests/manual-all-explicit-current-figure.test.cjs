'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),H=x=>require('node:crypto').createHash('sha256').update(x).digest('hex'),cat=require('../builtin-manual-pdf-source-drafts.json'),R=require('../scripts/manual-current-cross-page-figure-references.json'),M=require('../manual-cross-page-figure-source-registry.js'),D=require('../scripts/derive-all-explicit-current-figure-references.cjs');
const doc=id=>structuredClone(cat.documents.find(x=>x.id===id));
test('current native figure referrals exact lists, ranges and no caption-only or unrelated text',()=>{A.deepEqual(D.refs('See Figs. 8–10 and 13'),['8','10','13','9']);A.deepEqual(D.refs('Fig 2: caption'),[]);A.deepEqual(D.refs('place about 8 to 10'),[]);});
test('all 364 current source pages: admitted exact figures, unresolved explicit references are held and no neighbor photo is substituted',()=>{
 const d=doc('foamtec-29'),r=M.resolve(R,d,H),q=M.resolveActionOwners(R,d,H,r);
 const find=(p,n)=>q.find(x=>x.page===p&&x.number===n);
 A.equal(find(2,1).state,'bound');A.equal(find(3,4).state,'bound');A.equal(find(7,16).state,'held');A.deepEqual(find(10,27).figures,['23','24','25']);
 A.ok(r.find(x=>x.number==='1').actions.some(x=>x.page===2&&x.number===1));
 A.ok(!r.find(x=>x.number==='1').actions.some(x=>x.number===3));
 const u=doc('kla-tencor-utah'),ur=M.resolve(R,u,H),uq=M.resolveActionOwners(R,u,H,ur);
 A.ok(ur.find(x=>x.number==='3').actions.some(x=>x.number==='7.1.1'));
 A.ok(ur.find(x=>x.number==='3').actions.some(x=>x.number==='7.4.1'));
 A.equal(uq.find(x=>x.number==='7.2.1').state,'held');
 const all=cat.documents.flatMap(d=>M.resolveActionOwners(R,d,H,M.resolve(R,d,H)));
 A.equal(all.length,R.actionOwners.length);A.ok(all.some(x=>x.state==='held')&&all.some(x=>x.state==='bound'));
});
test('changed source owner/target and changed signed source geometry reject exact graph',()=>{
 const d=doc('foamtec-29'),g=R.actionOwners.find(x=>x.sourceId===d.id&&x.number===1&&x.page===2),bad=structuredClone(R),b=bad.actionOwners.find(x=>x.evidenceSHA===g.evidenceSHA);b.actionRect[2]/=2;A.ok(!M.resolveActionOwners(bad,d,H,M.resolve(bad,d,H)).some(x=>x.evidenceSHA===g.evidenceSHA));
 d.pages[1].rows.find(x=>x.ordinal===g.actions[0].ordinal).targetSHA='0'.repeat(64);
 A.ok(!M.resolveActionOwners(R,d,H,M.resolve(R,d,H)).some(x=>x.evidenceSHA===g.evidenceSHA));
});
test('actual product projection separates source text from complete original photo and retains prior independently approved reimport group',()=>{
 const P=require('../manual-pdf-draft.js'),photo=require('../photo-reference.js'),c=P.readCatalog(cat,photo.digestText);
 const d=doc('foamtec-29'),p=P.pageDraft(2,c.page(d,2)),one=p.procedures.find(x=>x.number===1),three=p.procedures.find(x=>x.number===3);
 A.ok(one.crossPhotos.some(x=>x.figure==='1'));A.ok(!three.crossPhotos.some(x=>x.figure==='1'));
 A.ok(P.cropPlans(p).some(x=>x.key===one.crossPhotos[0].key));
 const late=P.pageDraft(7,c.page(d,7)).procedures.find(x=>x.number===16);A.equal(late.held,true);A.match(late.note,/原文指向圖 14/);A.equal(late.crossPhotos.length,0);
 const fo17=doc('foamtec-17'),prior=P.pageDraft(3,c.page(fo17,3)).procedures.find(x=>x.number===7);A.equal(prior.photos.length,2);A.equal(prior.crossPhotos.length,0);
});
