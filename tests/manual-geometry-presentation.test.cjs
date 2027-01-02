const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),C=require('../core.js'),I=require('../builtin-manual-pdf-source-drafts.json');
const {applyPresentationGeometry,revertPresentationGeometry}=require('../scripts/apply-manual-presentation-geometry.cjs'),{hash}=require('../scripts/apply-manual-native-step-owners.cjs');
const n=require('../scripts/manual-pdf-native-step-owner-registry.json'),f=require('../scripts/manual-current-figure-reference-registry.json'),c=require('../scripts/manual-current-cross-page-figure-references.json');
const input=I.referenceFigureOwnershipGroups?revertPresentationGeometry(I):I,overlay=applyPresentationGeometry(input,n,f,c,require('../builtin-manual-procedure-context-reference-pack.json')),catalog=M.readCatalog(overlay,R.digestText);
const raw=id=>overlay.documents.find(d=>d.id===id);
const page=(id,p)=>catalog.page(raw(id),p),draft=(id,p)=>M.pageDraft(p,page(id,p));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
test('verified native physical owner ordering selects the actual Fo08 Step1 and Step2 and never imports prior prep or NOTE as lift-ring action',()=>{
 const p=page('foamtec-08',2),d=draft('foamtec-08',2),first=d.procedures.find(x=>x.number===1),second=d.procedures.find(x=>x.number===2);
 assert.equal(first.mark.detailSourceSHA,p.rows.find(r=>r.ordinal===7).sourceSHA);
 assert.equal(second.mark.detailSourceSHA,p.rows.find(r=>r.ordinal===8).sourceSHA);
 assert.match(second.mark.text,/升降環/);assert.doesNotMatch(second.mark.text,/濕式清潔前的準備/);
 assert.ok(!second.note.includes(p.rows.find(r=>r.ordinal===7).translation));
 const third=draft('foamtec-33',8).procedures.find(g=>g.number===26),heading=page('foamtec-33',8).rows.find(x=>x.ordinal===12).translation;
 assert.ok(!third.note.includes(heading));assert.ok(!third.mark.text.includes(heading));assert.ok(draft('foamtec-33',8).note.includes(heading));
 assert.equal(hash(revertPresentationGeometry(overlay)),hash(input));
});
test('actual same-page source figure band and caption follow the verified step, never the raw adjacent step or an invented procedure',()=>{
 const p=page('foamtec-18',4),d=draft('foamtec-18',4),g=d.procedures.find(x=>x.number===7),proof=p.figureProjection.figureFor(g.ownerSourceSHA);
 assert.deepEqual(g.rect,proof.actionRect);assert.deepEqual(g.photos[0].rect,proof.rect);assert.equal(g.photos[0].figure,'7');assert.ok(g.photos[0].sourceCaption);
 const map=draft('foamtec-30',2),first=map.procedures.find(x=>x.number===3),second=map.procedures.find(x=>x.number===4),third=map.procedures.find(x=>x.number===5);
 assert.ok(first.photos.some(x=>x.figure==='1'));assert.ok(second.photos.some(x=>x.figure==='2'));assert.ok(!third.photos.some(x=>['1','2'].includes(x.figure)));
 const other=draft('foamtec-35',2);assert.ok(!other.procedures.some(x=>x.number===5));assert.ok(other.procedures.find(x=>x.number===6).photos.some(x=>x.figure.includes('4')));
});
test('cross-page original figure is cropped once and shared by explicit source actions; before-after labels use actual source coordinates',()=>{
 const owner=draft('kla-tencor-utah',3),source=draft('kla-tencor-utah',5);
 const refs=owner.procedures.flatMap(g=>g.crossPhotos);assert.ok(refs.length>=3);
 const figure3=refs.filter(f=>f.figure==='3');assert.equal(new Set(figure3.map(f=>f.key)).size,1);assert.equal(M.cropPlans(source).filter(x=>x.key===figure3[0].key).length,1);
 const d=draft('foamtec-05',4);const marks=d.marks.filter(x=>x.stepRole==='source-comparison-label');
 assert.equal(marks.length,2);assert.ok(marks[0].rect.x<marks[1].rect.x);assert.ok(d.note.includes('左圖：'+marks[0].text+'；右圖：'+marks[1].text));assert.ok(!d.title.includes('未編號操作'));
 const damaged=structuredClone(overlay);damaged.referenceFigureOwnershipGroups.figures.groups[0].rect[0]+=.01;assert.throws(()=>M.readCatalog(damaged,R.digestText),/圖文來源證據/);
});
test('original cross-page Figure3 is stored once, downstream exact source actions reference that source image, and a missing source is visible',()=>{
 const d=raw('kla-tencor-utah'),doc=C.fresh(),image='data:image/png;base64,AAAA';
 const make=n=>{const pd=draft(d.id,n),p={...pd,sha:sha('page-'+n),data:image,w:1200,h:1600,sourceManual:{sourceSHA:d.sourceSHA,page:n,pageCount:d.pages.length,sourceId:d.id,imageSHA:sha('page-'+n),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
  for(const plan of M.cropPlans(pd)){const r=M.cropPixels(plan.rect,p.w,p.h);p.crops[plan.key]={sha:sha('crop-'+n+'-'+plan.key),data:image,w:r.w,h:r.h,pixelRect:r};}return p;};
 const original=make(5),source=make(3),refs=source.procedures.flatMap(g=>g.crossPhotos).filter(f=>f.figure==='3'),figureSHA=original.crops[refs[0].key].sha;
 M.addToDocument(doc,{pages:[source,original]},C);
 assert.equal(doc.steps.filter(s=>s.kind!=='text'&&s.sha===figureSHA).length,1);
 assert.ok(doc.steps.filter(s=>s.sourceManual?.kind==='procedure-photo'&&s.title==='原廠圖 3').length>=3);
 const sourceAsset=doc.steps.find(s=>s.kind!=='text'&&s.sha===figureSHA);assert.ok(doc.steps.some(s=>s.kind==='text'&&s.title==='原廠圖 3'&&s.sourceManual?.visualReference?.assetStepId===sourceAsset.id&&doc.steps.some(body=>body.id===s.sourceManual.visualReference.procedureStepId&&body.sourceManual?.kind==='procedure')));assert.ok(!doc.steps.some(s=>s.note?.includes('原圖與已加入來源完全相同；見 原廠圖 3')));
 const missing=C.fresh();M.addToDocument(missing,{pages:[source]},C);
 assert.ok(missing.steps.some(s=>s.sourceManual?.kind==='procedure'&&s.note.includes('來源第 5 頁未加入')));
});
