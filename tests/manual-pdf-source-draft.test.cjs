const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),C=require('../core.js'),B=require('../batch-evidence.js'),I=require('../builtin-manual-pdf-source-drafts.json'),P=require('../builtin-manual-source-index.json'),K=require('../builtin-manual-knowledge-index.json');
const priorConceptRows=K.rows.filter(r=>!(r.sourceId==='foamtec-14'&&r.page===2&&r.ordinal===18&&r.sourceSHA256==='b853f57aec9a9d54eaf6ab23e779e30996329f04f61747389a8963c5c8ac8263'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function withdrawReferenceFollowups(data){
 const prior=structuredClone(data),followups=prior.referenceProjectionFollowups||[];delete prior.referenceProjectionFollowups;
 for(let i=followups.length-1;i>=0;i--){const inc=followups[i];for(const s of inc.scopes){const p=prior.documents.find(d=>d.id===s.sourceId).pages[s.page-1],previous=new Map(s.priorRows.map(r=>[r.ordinal,r]));p.rows=p.rows.filter(r=>!s.addedOrdinals.includes(r.ordinal)).map(r=>previous.get(r.ordinal)||r);p.heldCount=s.priorHeldCount;p.heldSafetyCount=s.priorHeldSafetyCount;p.sourceGeometryBound=s.priorSourceGeometryBound;p.sourceStepNumbers=s.priorSourceStepNumbers;p.sourceSteps=s.priorSourceSteps;p.procedures=s.priorProcedures;}for(const key of inc.addedTargetSHAs)delete prior.targets[key];if(i>0)prior.referenceProjectionFollowups=followups.slice(0,i);else delete prior.referenceProjectionFollowups;assert.equal(sha(JSON.stringify(prior)),inc.previousCanonicalSHA,'exact previous reference from only source-qualified delta');}return prior;
}

test('exact 51 source identities, 384 ordered pages, target-only independently accepted reference and closed missing rows',()=>{
 const catalog=M.readCatalog(I,R.digestText),known=I.documents.find(d=>d.id==='foamtec-07');
 assert.equal(I.operationAuthority,false);assert.equal(I.automaticStore,false);assert.equal(I.ledgerSHA,K.ledgerSHA);
 assert.equal(I.sourceIndexSHA,sha(fs.readFileSync(require.resolve('../builtin-manual-source-index.json'))));const currentKnowledgeSHA=sha(fs.readFileSync(require.resolve('../builtin-manual-knowledge-index.json')));
 // This is the actual creation provenance of the independent reference asset,
 // not a requirement to rebuild an unchanged 384-page source reference after
 // a source-concept-only increment. Admit only an explicitly bound unchanged
 // prior pack and all independently proven newly admitted concept origins.
 if(I.knowledgeSHA!==currentKnowledgeSHA){const c=K.manualDraftCompatibility;assert.equal(c?.schema,'source-concept-increment-reference-compatibility-v1');assert.equal(c.referencePackSHA,sha(fs.readFileSync(require.resolve('../builtin-manual-pdf-source-drafts.json'))));assert.equal(c.referenceKnowledgeSHA,I.knowledgeSHA);assert.equal(c.referenceAssociationSHA,I.associationSHA);assert.equal(c.sourceIndexSHA,I.sourceIndexSHA);assert.equal(c.ledgerSHA,I.ledgerSHA);assert.equal(c.sourceOnly,true);if(I.referenceProjectionIncrement){const inc=I.referenceProjectionIncrement;assert.equal(c.referenceContentUnchanged,false);assert.equal(c.referencePriorRowsUnchanged,true);assert.equal(c.referencePriorPackSHA,inc.previousReferencePackSHA);assert.equal(c.referenceProjectionIncrementSHA,sha(JSON.stringify(inc)));assert.deepEqual(c.referenceProjectionFollowupSHAs||[],(I.referenceProjectionFollowups||[]).map(x=>sha(JSON.stringify(x))));assert.equal(inc.sourceOnly,true);assert.equal(inc.operationAuthority,false);assert.equal(inc.automaticStore,false);}else assert.equal(c.referenceContentUnchanged,true);assert.equal(c.operationAuthority,false);assert.match(c.sourceProofPackSHA,/^[a-f0-9]{64}$/u);const fresh=K.rows.filter(r=>r.evidenceKind==='fresh-approved-source-association');assert.ok(fresh.length);assert.deepEqual(c.approvedSourceEvidenceSHAs,[...new Set(fresh.map(r=>r.evidenceSHA))].sort());for(const r of fresh){const o=r.sourceOrigin;assert.equal(o.sourceOnly,true);assert.equal(o.operationAuthority,false);if(o.supersededSourceSHA256===r.sourceSHA256&&o.supersededTranslationSHA256!==r.translationSHA256){const oldPage=I.documents.find(d=>d.id===r.sourceId).pages[r.page-1];assert.ok(!oldPage.rows.some(x=>x.sourceSHA===r.sourceSHA256&&x.targetSHA===o.supersededTranslationSHA256),'a retained reference may not keep an explicitly superseded exact source target');}}}
 else assert.equal(I.knowledgeSHA,currentKnowledgeSHA);
 assert.equal(I.documents.length,51);assert.equal(I.documents.reduce((n,d)=>n+d.pages.length,0),384);
 assert.equal(I.documents.reduce((n,d)=>n+d.pages.reduce((m,p)=>m+p.rows.filter(r=>r.step!==undefined).length,0),0),792+(I.referenceProjectionFollowups||[]).reduce((a,x)=>a+x.scopes.reduce((n,v)=>n+(v.addedStepCount??v.newSourceSteps.length),0),0));
 for(const d of I.documents){const source=P.sourceIndex.docs.find(q=>q.sourceId===d.id);assert.equal(source.sourceSHA,d.sourceSHA);assert.equal(source.sourceBytes,d.bytes);assert.equal(source.pageCount,d.pages.length);assert.ok(catalog.lookup(d.sourceSHA,d.bytes,d.pages.length));assert.equal(catalog.lookup(d.sourceSHA,d.bytes+1,d.pages.length),null);for(const p of d.pages){
  assert.equal(source.pages[p.page-1].nativeSourceSHA,p.nativeSourceSHA);const draft=M.pageDraft(p.page,catalog.page(d,p.page));
  assert.ok(draft.note.includes('非現場操作／完成證明'));assert.equal(draft.held,p.heldCount>0);for(const r of p.rows)assert.equal(sha(I.targets[r.targetSHA]),r.targetSHA);
 }}
 assert.equal(catalog.lookup('a'.repeat(64),known.bytes,known.pages.length),null);
 const unknown=M.pageDraft(1,null,'Source only');assert.equal(unknown.held,true);assert.deepEqual(unknown.marks,[]);assert.ok(unknown.note.includes('Source only'));
 const bad=structuredClone(I);bad.targets[Object.keys(bad.targets)[0]]+='changed';assert.throws(()=>M.readCatalog(bad,R.digestText),/譯文指紋/);
});
test('source image documents never become inferred operation pairs; imported reference and editable annotations survive export/backup',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='foamtec-07'),p=M.pageDraft(9,cat.page(d,9));
 const make=(page,h)=>({sha:h,data:'data:image/png;base64,AAAA',w:1000,h:1200,title:p.title,note:p.note,marks:p.marks,sourceManual:{sourceSHA:d.sourceSHA,page,pageCount:17,imageSHA:h,sourceOnly:true,automaticStore:false,operationAuthority:false}});
 const doc=C.fresh(),added=M.addToDocument(doc,{pages:[make(9,'a'.repeat(64)),make(10,'b'.repeat(64))]},C);
 assert.equal(added.length,2);assert.ok(added[0].marks.length>0);assert.ok(C.validate(doc));const html=C.exportHTML(doc);assert.match(html,/原始手冊內容參考/);assert.match(html,/data:image\/png/);
 assert.equal(B.plan(doc.steps,{},{}).pairs.length,0);assert.equal(M.addToDocument(doc,{pages:[make(9,'a'.repeat(64))]},C).length,0);
 const s=added[0];s.note+=' edited';C.replaceImage(doc,s.id,{sha:'c'.repeat(64),data:s.data,w:s.w,h:s.h});assert.equal(s.sourceManual,undefined);assert.match(s.note,/重新核對/);assert.equal(s.marks.length,0);
});
test('real source numbered native operation groups are separate from the original-page appendix and use only independently tied photo crop plans',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='foamtec-17'),known=cat.page(d,3),draft=M.pageDraft(3,known);
 assert.ok(draft.procedures.some(g=>g.number===8&&g.mark?.text.includes('不得刷洗')));
 assert.equal(M.pageDraft(9,cat.page(I.documents.find(r=>r.id==='foamtec-07'),9)).procedures.some(g=>g.number===18),false);
 assert.ok(draft.procedures.some(g=>g.photos.length===2),'exact reviewed figures in this source page');
 assert.equal(I.documents.flatMap(d=>d.pages.flatMap(p=>p.procedures)).length,546+(I.referenceProjectionIncrement?.scopes.filter(s=>s.procedure!==null).length||0)+(I.referenceProjectionFollowups||[]).reduce((a,x)=>a+x.scopes.reduce((n,v)=>n+(v.addedProcedureCount??v.newSourceSteps.length),0),0),'prior documented source groups plus individually proven new source groups');
 const fake={...draft,sha:'a'.repeat(64),data:'data:image/png;base64,AAAA',w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page:3,pageCount:4,imageSHA:'a'.repeat(64),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(draft).entries()){const b=M.cropPixels(q.rect,fake.w,fake.h);fake.crops[q.key]={sha:sha('crop'+i),data:fake.data,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh(),all=M.addToDocument(doc,{pages:[fake]},C);C.validate(doc);
 const source=all.at(-1);assert.equal(source.sourceManual.kind,'reference');assert.match(source.title,/來源附錄/);assert.equal(source.sha,fake.sha);
 assert.ok(all.some(s=>s.sourceManual.kind==='procedure'&&s.marks.length>0));assert.ok(all.some(s=>s.sourceManual.kind==='procedure-photo'));assert.equal(B.plan(doc.steps,{},{}).pairs.length,0);
 const step=all.find(s=>s.sourceManual.kind==='procedure'&&s.marks.length),mark=step.marks[0],band=C.teachingCallouts(step);
 assert.ok(band.items[0].wrap&&band.items[0].font>0);assert.match(C.teachingBandHTML(step),/white-space:normal/);
 assert.equal(C.teachingGeometry(mark,step.marks,step.w,step.h,mark.customNumber).badge,null,'original printed step remains readable');
 const html=C.exportHTML(doc);assert.match(html,/<h2>來源附錄/);assert.doesNotMatch(html,/<h2>\d+．來源附錄/);
 mark.text+=' edited';assert.equal(C.teachingGeometry(mark,step.marks,step.w,step.h,mark.customNumber).automatic,false);
});
test('default SOP presentation exports documented procedure and a source safety/review outline, not the complete manual attachment',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='foamtec-17'),known=cat.page(d,3),draft=M.pageDraft(3,known),fake={...draft,sha:'a'.repeat(64),data:'data:image/png;base64,AAAA',w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page:3,pageCount:4,sourceId:d.id,imageSHA:'a'.repeat(64),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(draft).entries()){const b=M.cropPixels(q.rect,fake.w,fake.h);fake.crops[q.key]={sha:sha('crop'+i),data:fake.data,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh();M.addToDocument(doc,{pages:[fake]},C);const output=M.exportProjection(doc);
 assert.ok(output.steps.some(s=>s.sourceManual.kind==='review'));assert.ok(output.steps.some(s=>s.sourceManual.kind==='procedure'));
 assert.equal(output.steps.some(s=>s.sourceManual.kind==='reference'),false);if(draft.held)assert.match(output.steps[0].note,/待核對/);else assert.doesNotMatch(output.steps[0].note,/【待核對】/);assert.match(output.steps[0].note,/原始頁面/);
 assert.ok(doc.steps.some(s=>s.sourceManual.kind==='reference'));assert.equal(M.exportProjection(doc,{includeAppendix:true}),doc);
 const only=C.fresh(),unknown=M.pageDraft(1,null,'Reference only');
 M.addToDocument(only,{pages:[{...unknown,sha:'b'.repeat(64),data:fake.data,w:300,h:300,sourceManual:{sourceSHA:'b'.repeat(64),page:1,pageCount:1,sourceId:null,imageSHA:'b'.repeat(64),held:true,sourceOnly:true,operationAuthority:false,automaticStore:false}}]},C);
 const ref=M.exportProjection(only);assert.equal(ref.steps.length,1);assert.equal(ref.steps[0].kind,'text');assert.match(ref.steps[0].note,/不推定操作/);assert.match(ref.steps[0].note,/Reference only/);
});
test('real distinct authored printed numbering keeps source commands, not section titles, process descriptions or bounds',()=>{
 const cp=require('node:child_process'),result=cp.spawnSync('python3',[require('node:path').resolve(__dirname,'../scripts/manual_pdf_numbered_source.py')],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/controls pass/);
 const cat=M.readCatalog(I,R.digestText),get=id=>I.documents.find(d=>d.id===id);
 const yale=M.pageDraft(2,cat.page(get('yale-kla-p7'),2));assert.ok(yale.procedures.some(g=>g.number==='1.'&&g.mark.text.includes('FOM')));
 const rit=M.pageDraft(5,cat.page(get('rit-asml'),5));assert.ok(rit.procedures.some(g=>g.number==='6.2.5'&&g.sourceRole==='printed-numbered-imperative'));
 const p15=cat.page(get('kla-arizona-p15'),4);assert.ok(p15.procedures.some(g=>g.number==='6.3.1'));assert.equal(p15.procedures.some(g=>g.number==='6.3'),false);
 const mit=M.pageDraft(1,cat.page(get('mit-lam-rainbow'),1));assert.ok(mit.procedures.some(g=>g.number==='1.'));assert.equal(mit.procedures.some(g=>g.number==='a.'||g.number==='b.'),false);
 const draft=M.pageDraft(5,cat.page(get('rit-asml'),5)),source='c'.repeat(64),p={...draft,sha:source,data:'data:image/png;base64,AAAA',w:1000,h:1200,sourceManual:{sourceSHA:get('rit-asml').sourceSHA,page:5,pageCount:11,sourceId:'rit-asml',imageSHA:source,sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(draft).entries()){const b=M.cropPixels(q.rect,p.w,p.h);p.crops[q.key]={sha:sha('dotted-'+i),data:p.data,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh();M.addToDocument(doc,{pages:[p]},C);C.validate(doc);const step=doc.steps.find(s=>s.sourceManual.number==='6.2.5'&&s.sourceManual.kind==='procedure');
 assert.match(step.title,/6\.2\.5/);assert.equal(step.marks[0].numberMode,'none');assert.ok(C.teachingCallouts(step)?.items[0].wrap);assert.equal(B.plan(doc.steps,{},{}).pairs.length,0);
});
test('actual unnumbered UI commands use uniquely current source owners, prior reviewed exact targets and no invented source step number',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='asml-cornell-job-programming'),pins=require('../scripts/manual-pdf-prior-reviewed-ui.json');
 const groups=d.pages.flatMap(p=>p.procedures);assert.equal(groups.length,21);assert.ok(groups.every(g=>g.number===null&&g.sourceRole==='unnumbered-ui-imperative'&&g.rows.length===1&&g.photos.length===0));
 const rows=d.pages.flatMap(p=>p.rows.filter(r=>r.priorReviewedTarget&&!r.priorReviewedTarget.role));assert.equal(rows.length,14);
 for(const pin of pins.rows){const row=d.pages[pin.page-1].rows.find(r=>r.sourceSHA===pin.sourceSHA);assert.equal(row.targetSHA,pin.targetSHA);assert.deepEqual(row.priorReviewedTarget,{currentTargetSHA:pin.currentTargetSHA,reviewSHA:pin.reviewSHA});assert.equal(row.evidenceSHA,pin.reviewSHA);}
 const p=M.pageDraft(10,cat.page(d,10)),g=p.procedures.find(g=>g.ownerSourceSHA==='ce4fea8768c96d711d57a8985218497365100582ecc7c18a569166d75d989a73');assert.equal(g.mark.text,'指定要曝光對準標記的圖層。');assert.ok(g.note.includes('不推定畫面內控件位置'));assert.equal(g.mark.step,null);assert.ok(g.rect[2]*g.rect[3]>.3);
 const bad=structuredClone(I),q=bad.documents.find(r=>r.id===d.id).pages[9];q.rows.find(r=>r.priorReviewedTarget).priorReviewedTarget.reviewSHA='a'.repeat(64);assert.throws(()=>M.readCatalog(bad,R.digestText),/舊核准來源證據/);
 const bad2=structuredClone(I);bad2.documents.find(r=>r.id===d.id).pages[9].procedures[0].number=1;assert.throws(()=>M.readCatalog(bad2,R.digestText),/手冊步驟來源關聯/);
 const cp=require('node:child_process'),result=cp.spawnSync('python3',[require('node:path').resolve(__dirname,'../scripts/manual_pdf_numbered_source.py')],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/unnumbered UI source controls pass/);
});
test('exact prior approved priority source roles restore only explicitly reviewed current source rows; safety and headings are not operation grants',()=>{
 const cat=M.readCatalog(I,R.digestText),pins=require('../scripts/manual-pdf-prior-reviewed-roles.json');assert.equal(pins.rows.length,75);
 for(const pin of pins.rows){const d=I.documents.find(d=>d.sourceSHA===pin.edition),p=d.pages[pin.page-1],r=p.rows.find(r=>r.sourceSHA===pin.sourceSHA);assert.ok(r&&p.sourceGeometryBound);assert.equal(r.targetSHA,pin.targetSHA);assert.equal(r.evidenceSHA,pin.reviewSHA);assert.deepEqual(r.priorReviewedTarget,{currentTargetSHA:pin.currentTargetSHA,reviewSHA:pin.reviewSHA,role:pin.role});if(pin.role==='condition-reference'||pin.role==='heading-reference'){assert.equal(r.step,undefined);assert.ok(!p.procedures.some(g=>g.ownerSourceSHA===r.sourceSHA));}if(pin.role==='condition-reference')assert.equal(r.safetyReference,true);}
 const c=I.documents.find(d=>d.id==='asml-cornell-stepper-training');assert.equal(c.pages.flatMap(p=>p.procedures).length,0);assert.ok(c.pages.flatMap(p=>p.rows).filter(r=>r.priorReviewedTarget?.role==='condition-reference').length>=9);
 for(const [id,n] of [['foamtec-20',5],['yale-kla-p7',7],['amat-p5000-rit-teos',7]]){const p=I.documents.find(d=>d.id===id).pages[n-1],verified=(I.referenceProjectionFollowups||[]).flatMap(x=>x.scopes).find(s=>s.sourceId===id&&s.page===n);if(verified)assert.equal(p.heldCount,verified.priorHeldCount-verified.addedOrdinals.length);else assert.ok(p.heldCount>0);}
 const pin=pins.rows.find(x=>x.role==='condition-reference'),bad=structuredClone(I),r=bad.documents.find(d=>d.sourceSHA===pin.edition).pages[pin.page-1].rows.find(r=>r.sourceSHA===pin.sourceSHA);delete r.safetyReference;assert.throws(()=>M.readCatalog(bad,R.digestText),/舊核准來源證據/);
 const p=cat.page(I.documents.find(d=>d.id==='uic-kla-p7'),1);assert.ok(p.procedures.some(g=>g.number==='3.'));assert.ok(p.procedures.some(g=>g.number==='4.'));
});

test('real source PDF reimport restores edited procedure group and source appendix with genuine added identities, not duplicates',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='foamtec-17'),draft=M.pageDraft(3,cat.page(d,3)),source=sha('actual-source-page'),page={...draft,sha:source,data:'data:image/png;base64,AAAA',w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page:3,pageCount:4,sourceId:d.id,imageSHA:source,sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(draft).entries()){const b=M.cropPixels(q.rect,page.w,page.h);page.crops[q.key]={sha:sha('restore-crop-'+i),data:page.data,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh(),first=M.addToDocument(doc,{pages:[page]},C),body=first.find(s=>s.sourceManual.kind==='procedure'&&s.sourceManual.number===7),group=doc.steps.filter(s=>s.groupId===body.groupId),ref=first.find(s=>s.sourceManual.kind==='reference');
 assert.equal(group.length,3);body.title='使用者修訂標題';body.note+='\n已核對補充';body.marks[0].text='使用者修訂註解';const original=C.copy([...group,ref]);assert.ok(C.deleteSteps(doc,[...group,ref].map(s=>s.id)));
 const restored=M.addToDocument(doc,{pages:[page]},C);assert.deepEqual(new Set(restored.map(s=>s.id)),new Set(original.map(s=>s.id)));for(const s of original)assert.deepEqual(doc.steps.find(x=>x.id===s.id),s);assert.equal(doc.trash.length,0);assert.ok(C.validate(JSON.parse(JSON.stringify(doc))));
 const photo=group[1];assert.ok(C.deleteStep(doc,photo.id));const one=M.addToDocument(doc,{pages:[page]},C);assert.deepEqual(one.map(s=>s.id),[photo.id]);assert.deepEqual(doc.steps.find(s=>s.id===photo.id),photo);assert.equal(M.addToDocument(doc,{pages:[page]},C).length,0);
});
test('hidden original source annotation keeps the editable procedure command in default export note',()=>{
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(r=>r.id==='foamtec-17'),draft=M.pageDraft(3,cat.page(d,3)),source=sha('hidden-source-page'),page={...draft,sha:source,data:'data:image/png;base64,AAAA',w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page:3,pageCount:4,sourceId:d.id,imageSHA:source,sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(draft).entries()){const b=M.cropPixels(q.rect,page.w,page.h);page.crops[q.key]={sha:sha('hidden-crop-'+i),data:page.data,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh();M.addToDocument(doc,{pages:[page]},C);const s=doc.steps.find(s=>s.sourceManual.kind==='procedure'&&s.sourceManual.number===7),mark=s.marks[0],command=mark.text;assert.ok(s.note.startsWith(command+'\n'));
 assert.ok(!M.exportProjection(doc).steps.find(x=>x.id===s.id).note.startsWith(command+'\n'));
 assert.ok(C.setAnnotationVisible(mark,false));const restored=M.exportProjection(doc).steps.find(x=>x.id===s.id);assert.ok(restored.note.startsWith(command+'\n'));assert.equal(C.annotationHasText(restored.marks[0]),false);assert.match(C.exportHTML(M.exportProjection(doc)),new RegExp(command.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')));
});

test('current exact Fo19 linked Save and Fo33 footer literal promote only their held reference owners; prior 384-page reference is reversible',()=>{
 const inc=I.referenceProjectionIncrement;assert.equal(inc?.schema,'source-reference-verified-projection-increment-v1');assert.equal(inc.previousReferencePackSHA,'e41a24e81f2bd9f91fad25c58f3d60f8450eff1e0fcd5d396250d43733fbb2f7');assert.deepEqual(inc.scopes.map(x=>[x.sourceId,x.page,x.addedRows.map(y=>y.ordinal)]),[['foamtec-19',7,[5,7]],['foamtec-33',3,[3]]]);
 const cat=M.readCatalog(I,R.digestText),prior=withdrawReferenceFollowups(I);delete prior.referenceProjectionIncrement;
 for(const x of inc.scopes){const d=I.documents.find(d=>d.id===x.sourceId),p=d.pages[x.page-1],before=prior.documents.find(d=>d.id===x.sourceId).pages[x.page-1];assert.equal(d.sourceSHA,x.edition);assert.equal(p.nativeSourceSHA,x.nativeSourceSHA);assert.equal(p.heldCount,0);assert.equal(x.sourceOnly,true);assert.equal(x.operationAuthority,false);
  for(const a of x.addedRows){assert.deepEqual(p.rows.find(r=>r.ordinal===a.ordinal),a);if(a.route==='accepted-printed-literal'){assert.equal(a.sourceSHA,a.targetSHA);assert.equal(I.targets[a.targetSHA],'LAM 9600 Metal Etch VAT Valve PM 102210.Docx');}else{const k=K.rows.find(r=>r.sourceId===x.sourceId&&r.page===x.page&&r.ordinal===a.ordinal);assert.equal(k.sourceSHA256,a.sourceSHA);assert.equal(k.translationSHA256,a.targetSHA);assert.equal(k.operationAuthority,false);}}
  const draft=M.pageDraft(x.page,cat.page(d,x.page));assert.equal(draft.held,false);assert.ok(draft.note.includes('非現場操作／完成證明'));before.rows=before.rows.filter(r=>!x.addedRows.some(z=>z.ordinal===r.ordinal));before.heldCount=x.priorHeldCount;if(x.procedure){assert.deepEqual(x.procedure.rows,[4,5,6,7]);assert.deepEqual(x.procedure.photos,[]);assert.deepEqual(p.procedures,[x.procedure]);assert.ok(draft.note.includes('HT5790S MiraWIPES'));assert.ok(draft.marks.some(m=>m.text?.includes('HT5790S')||m.label?.includes('HT5790S'))||draft.procedures.length===1);before.procedures=before.procedures.filter(g=>g.ownerSourceSHA!==x.procedure.ownerSourceSHA);}else assert.ok(draft.note.includes('LAM 9600 Metal Etch VAT Valve PM 102210.Docx'));
 }
 for(const key of inc.addedTargetSHAs)delete prior.targets[key];assert.equal(sha(JSON.stringify(prior)),inc.previousCanonicalSHA,'all prior pages, source rows and targets remain byte-equivalent after withdrawing only approved projection');
 assert.equal(priorConceptRows.length,3317);
});

test('RIT exact effective authored outline restores held source reference owners and complete decimal commands, not headings or hazards',()=>{
 const followup=I.referenceProjectionFollowups?.[0];assert.equal(followup?.schema,'source-reference-verified-linked-projection-v1');assert.equal(followup.previousReferencePackSHA,'c10fbfd539b178298a7c7d95f5aa60133c677ac37b77b0be8e6ea34a94676979');
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='rit-asml'),pages=followup.scopes;
 assert.deepEqual(pages.map(p=>[p.page,p.addedOrdinals]),[[3,[8,9,10,11,13,18,19,20]],[9,[7,10,18,24]],[10,[12,14,15,16,17,20,21,23]]]);
 assert.equal(pages[0].reviewSHA,'50281862101027d76590e19f924f0ad5d4dbb172c719c3d413d5b46b264a016c');assert.equal(pages[1].reviewSHA,'1e6330101a4a210ac773bcce6a325a0d51865f3523f8e4438470681a227c457b');assert.equal(pages[2].reviewSHA,pages[1].reviewSHA);
 for(const v of pages){const p=d.pages[v.page-1];assert.equal(p.heldCount,0);assert.equal(p.sourceGeometryBound,true);assert.equal(v.priorSourceGeometryBound,false);assert.equal(v.operationAuthority,false);assert.ok(p.procedures.every(q=>q.photos.length===0&&q.heldCount===0));assert.equal(v.sourceOnly,true);assert.equal(M.pageDraft(v.page,cat.page(d,v.page)).held,false);}
 const p3=cat.page(d,3),draft3=M.pageDraft(3,p3);assert.deepEqual(p3.sourceStepNumbers,[]);assert.deepEqual(draft3.marks,[]);assert.deepEqual(draft3.procedures,[]);
 for(const n of [10,19]){const owner=p3.rows.find(r=>r.ordinal===n),link=p3.rows.find(r=>r.ordinal===n+1);assert.deepEqual(owner.sourceGroup.memberOrdinals,[n,n+1]);assert.equal(link.linkedOwnerOrdinal,n);assert.equal(link.targetSHA,owner.targetSHA);assert.equal((draft3.note.split(owner.translation).length-1),1,'complete verified grouped target shown exactly once');assert.equal(draft3.summary.conditions.filter(s=>s===owner.translation).length,1);}
 assert.ok(draft3.summary.conditions.some(s=>s.includes('護目鏡')));assert.ok(draft3.summary.conditions.some(s=>s.includes('不得操作')));
 const p9=cat.page(d,9),p10=cat.page(d,10),draft9=M.pageDraft(9,p9),draft10=M.pageDraft(10,p10);
 assert.deepEqual(p9.sourceStepNumbers,['8.1.12','8.2.2','8.2.3','8.2.4','8.2.5','8.2.6','8.2.7','8.2.8','8.2.9','8.2.10','8.3.1','8.3.2','8.3.3','8.3.4']);
 assert.deepEqual(p10.sourceStepNumbers,['8.3.5','8.3.6','8.3.7','8.3.8','8.3.9','8.3.10','8.3.11','8.3.12','8.3.13','8.3.14','8.4.2','8.4.3','8.4.4','8.4.5','8.4.6','8.4.7']);
 assert.ok([p9.rows.find(r=>r.ordinal===10),p9.rows.find(r=>r.ordinal===24),p10.rows.find(r=>r.ordinal===17)].every(r=>r.sectionHeading===true&&r.step===undefined));
 assert.match(draft9.procedures.find(r=>r.number==='8.2.8').mark.text,/每個晶粒都是完整的焦點／曝光矩陣/);assert.match(draft10.procedures.find(r=>r.number==='8.4.6').mark.text,/1200Å/);
 assert.equal(pages.flatMap(x=>x.sourceGroups).filter(x=>x.equivalentPriorWording).length,2,'current equivalent variants do not create new target aliases');
 const forged=structuredClone(I),q=forged.documents.find(d=>d.id==='rit-asml').pages[2].rows.find(r=>r.ordinal===11);q.linkedOwnerOrdinal=19;assert.throws(()=>M.readCatalog(forged,R.digestText),/續行關聯/);q.linkedOwnerOrdinal=10;q.targetSHA=forged.documents.find(d=>d.id==='rit-asml').pages[2].rows.find(r=>r.ordinal===19).targetSHA;assert.throws(()=>M.readCatalog(forged,R.digestText),/續行關聯/);
 const prior=withdrawReferenceFollowups(I);assert.equal(prior.documents.find(d=>d.id==='rit-asml').pages[2].heldCount,8);assert.equal(priorConceptRows.length,3317);
});

test('Fo20 and TEOS current qualified reference projections preserve complete action groups, exact labels and no invented source numbers',()=>{
 const inc=I.referenceProjectionFollowups?.[1];assert.equal(inc?.schema,'source-reference-verified-linked-projection-v1');assert.equal(inc.previousReferencePackSHA,'8470489eb11577a48b19ffba0d79b27e5c8380caea68ab9893e8c4084de16c4f');assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals.length,s.addedStepCount,s.addedProcedureCount]),[['foamtec-20',5,5,1,2],['amat-p5000-rit-teos',1,5,0,0],['amat-p5000-rit-teos',3,9,3,3],['amat-p5000-rit-teos',5,20,12,12]]);
 const cat=M.readCatalog(I,R.digestText),get=(id,n)=>{const d=I.documents.find(d=>d.id===id),p=cat.page(d,n);return [p,M.pageDraft(n,p)];};
 for(const s of inc.scopes){const [p,md]=get(s.sourceId,s.page);assert.equal(p.heldCount,0);assert.equal(md.held,false);assert.equal(p.sourceGeometryBound,true);assert.equal(s.operationAuthority,false);assert.ok(p.procedures.every(g=>g.heldCount===0&&g.photos.length===0));assert.ok(md.note.includes('非現場操作／完成證明'));}
 const [f,fd]=get('foamtec-20',5);assert.deepEqual(f.sourceStepNumbers,[11,12,13]);assert.match(fd.procedures.find(g=>g.number===12).mark.text,/ESC 的保護罩/);assert.match(fd.procedures.find(g=>g.number===13).mark.text,/沉積物都已充分去除/);assert.equal(f.rows.find(r=>r.ordinal===11).stepOwner,12);assert.equal(f.rows.find(r=>r.ordinal===12).stepOwner,12);assert.deepEqual(f.rows.find(r=>r.ordinal===12).sourceGroup.memberOrdinals,[12,13]);assert.equal(fd.note.split(f.rows.find(r=>r.ordinal===12).translation).length-1,1);
 const [t1,d1]=get('amat-p5000-rit-teos',1);assert.deepEqual(t1.sourceStepNumbers,[]);assert.deepEqual(d1.marks,[]);assert.ok(d1.summary.conditions.some(s=>s.includes('物質安全資料表')));
 const [t3,d3]=get('amat-p5000-rit-teos',3);assert.deepEqual(t3.sourceStepNumbers,['6.3.1','6.3.2','6.3.3']);assert.ok(t3.rows.filter(r=>[8,9,15,16,17,18,19].includes(r.ordinal)).every(r=>r.step===undefined));assert.match(d3.procedures.find(r=>r.number==='6.3.2').mark.text,/橘色注水旋鈕加水/);
 const [t5,d5]=get('amat-p5000-rit-teos',5);assert.deepEqual(t5.sourceStepNumbers,['6.5.1','6.5.2','6.5.3','6.5.4','6.5.5','6.6.1','6.6.2','6.6.3','6.6.4','6.6.5','6.7.2','6.7.3']);assert.match(d5.procedures.find(r=>r.number==='6.5.3').mark.text,/HX1.*Low/);assert.equal(d5.procedures.find(r=>r.number==='6.5.3').held,false,'complete source group does not demand arbitrary terminal punctuation');assert.match(d5.procedures.find(r=>r.number==='6.5.4').mark.text,/38°C.*100%/);assert.match(d5.procedures.find(r=>r.number==='6.5.5').mark.text,/Manual（手動）/);assert.match(d5.procedures.find(r=>r.number==='6.6.5').mark.text,/保持距離/);
 assert.match(d5.procedures.find(r=>r.number==='6.7.3').mark.text,/Start Load Chamber Pump Down/);
 for(const n of [8,10,12,14,18,31]){const row=t5.rows.find(r=>r.ordinal===n);assert.ok(row.sourceGroup);assert.equal(d5.note.split(row.translation).length-1,1);}
 const previous=withdrawReferenceFollowups(I);assert.equal(previous.documents.find(r=>r.id==='foamtec-20').pages[4].heldCount,5);assert.equal(priorConceptRows.length,3317);
});

test('qualified Fo35 and OXS1 source notes add only missing accepted origins; OXS2 already exact and no damaged source or action is learned',()=>{
 const inc=I.referenceProjectionFollowups[2];assert.equal(inc.previousReferencePackSHA,'708b2c2888c647417db703a53d0248c8ab956b4fce7ef1094430948192704418');
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['foamtec-35',1,[2,15,19,24,25,28]],['tel-oxs-appnote',1,[5,8,12,13]]]);assert.equal(inc.addedTargetSHAs.length,7);
 assert.equal(inc.verifiedNoChange[0].reviewSHA,'7da5d2b754fd692d03d78c20fc8b2e389f9238f08791b11ca78d7a334d44ec23');assert.equal(inc.verifiedNoChange[0].exactExistingMembers,11);
 const cat=M.readCatalog(I,R.digestText),doc=id=>I.documents.find(d=>d.id===id),page=(id,n)=>cat.page(doc(id),n);
 for(const s of inc.scopes){
  const p=page(s.sourceId,s.page),draft=M.pageDraft(s.page,p);assert.equal(p.heldCount,0);assert.equal(p.heldSafetyCount,0);assert.equal(draft.held,false);assert.deepEqual(p.procedures,[]);assert.deepEqual(draft.marks,[]);assert.equal(s.sourceOnly,true);assert.equal(s.operationAuthority,false);
  for(const group of s.sourceGroups){const owner=p.rows.find(r=>r.ordinal===group.ownerOrdinal);assert.equal(owner.targetSHA,group.approvedTargetSHA);assert.equal(group.currentObservedTargetSHA,group.approvedTargetSHA);assert.equal(owner.evidenceSHA,group.approvedOriginEvidenceSHA);}
 }
 const fo=page('foamtec-35',1),fd=M.pageDraft(1,fo),owner=fo.rows.find(r=>r.ordinal===24),link=fo.rows.find(r=>r.ordinal===25);assert.deepEqual(owner.sourceGroup.memberOrdinals,[24,25]);assert.equal(link.linkedOwnerOrdinal,24);assert.equal(link.targetSHA,owner.targetSHA);assert.equal(fd.note.split(owner.translation).length-1,1);assert.match(owner.translation,/HT179028D.*角落及溝槽中的硬化沉積物/u);assert.equal(fo.rows.find(r=>r.ordinal===2).translation,'metal-etch-chamber-pm.doc');
 const ox=page('tel-oxs-appnote',1),od=M.pageDraft(1,ox);assert.equal(inc.scopes[1].reviewSHA,'633cc19341061e0897ff4ac8e17c5ad8ad58dc788fb099bb54cfccee38b11ee1');assert.equal(ox.rows.find(r=>r.ordinal===12).sectionHeading,true);assert.equal(ox.rows.find(r=>r.ordinal===8).translation,'清潔前');assert.match(od.note,/FoamTec.*預防保養套件零組件/u);assert.equal(page('tel-oxs-appnote',2).heldCount,0);
 assert.equal(priorConceptRows.length,3317,'no new concept or operation data');withdrawReferenceFollowups(I);
});

test('current qualified Cornell, RIT and two mounted Foamtec source notes close only exact missing owners, keeping Stepper6 held',()=>{
 const inc=I.referenceProjectionFollowups[3];
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['asml-cornell-job-programming',5,[0,2,3]],['asml-cornell-job-programming',11,[1,2,6]],['asml-cornell-job-programming',12,[1,2,3]],['asml-cornell-stepper-training',5,[5]],['rit-asml',4,[8]],['asml-cornell-job-programming',7,[0,5]],['foamtec-14',4,[6,7,8,12]],['foamtec-18',5,[12,14,15]]]);
 const cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(page.heldCount,0);assert.equal(s.operationAuthority,false);assert.deepEqual(page.procedures,s.priorProcedures);for(const g of s.sourceGroups){const r=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(r.targetSHA,g.approvedTargetSHA);assert.equal(r.evidenceSHA,g.approvedOriginEvidenceSHA);assert.equal(g.approvedTargetSHA,g.currentObservedTargetSHA);}}
 const later=I.referenceProjectionFollowups.slice(4).flatMap(x=>x.scopes).find(x=>x.sourceId==='asml-cornell-stepper-training'&&x.page===6);if(later){assert.equal(later.priorHeldCount,4);assert.equal(later.priorHeldSafetyCount,1);assert.ok(later.addedOrdinals.includes(0));}else{const stepper=p('asml-cornell-stepper-training',6);assert.equal(stepper.heldCount,4);assert.equal(stepper.heldSafetyCount,1);assert.equal(stepper.rows.some(r=>r.ordinal===0),false);}
 const j=p('asml-cornell-job-programming',11);assert.equal(j.rows.find(r=>r.ordinal===1).sectionHeading,true);assert.match(M.pageDraft(11,j).note,/標記／影像合併曝光說明/);assert.match(M.pageDraft(11,j).note,/逐一取消勾選 Layer 0/);
 const r=p('rit-asml',4).rows.find(r=>r.ordinal===8);assert.equal(r.sectionHeading,true);assert.equal(r.step,undefined);
 const f=p('foamtec-18',5),owner=f.rows.find(r=>r.ordinal===14),link=f.rows.find(r=>r.ordinal===16);assert.deepEqual(owner.sourceGroup.memberOrdinals,[14,15,16]);assert.equal(link.linkedOwnerOrdinal,14);assert.equal(link.targetSHA,owner.targetSHA);assert.equal(M.pageDraft(5,f).note.split(owner.translation).length-1,1);
 assert.equal(priorConceptRows.length,3317);withdrawReferenceFollowups(I);
});

test('corrected cross-page timing, source-bound Stepper group and exact selected RIT Save complete only their reference members',()=>{
 const inc=I.referenceProjectionFollowups[4],cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['asml-cornell-stepper-training',6,[0,5,6,7]],['asml-cornell-stepper-training',9,[1,2]],['rit-asml',2,[10,12,13,14,15,16]]]);assert.equal(inc.verifiedNoChange[0].page,7);
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(page.heldCount,0);assert.equal(page.heldSafetyCount,0);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.operationAuthority,false);}
 const left=p('asml-cornell-stepper-training',5).rows.find(r=>r.ordinal===6),right=p('asml-cornell-stepper-training',6).rows.find(r=>r.ordinal===0),group=right.crossPageSourceGroup;
 assert.equal(group.sourceSHA,'18e50913c69d57eb834083325dbf26016a38be392f0d7018bec87923cffd9bfd');assert.equal(sha(left.translation+right.translation),group.targetSHA);assert.equal(group.targetSHA,'e8d538216dd8e79db1325c2a2d44bfc8b15f50b2668292b83a8889b836954b82');assert.match(right.translation,/在製作任何光罩之前先規劃對準策略/);assert.equal(right.step,undefined);assert.equal(right.safetyReference,true);
 const p9=p('asml-cornell-stepper-training',9),g=p9.rows.find(r=>r.ordinal===1),last=p9.rows.find(r=>r.ordinal===2);assert.equal(last.linkedOwnerOrdinal,1);assert.equal(g.targetSHA,last.targetSHA);assert.match(g.translation,/120nm.*120 的奇數倍/);assert.match(g.translation,/透明圖層標記可能產生問題/);assert.equal(M.pageDraft(9,p9).note.split(g.translation).length-1,1);
 const r=p('rit-asml',2);for(const o of [15,16]){const literal=r.rows.find(x=>x.ordinal===o);assert.equal(literal.translation,'RIT');assert.equal(literal.route,'accepted-printed-literal');}assert.equal(r.procedures.length,0);assert.match(M.pageDraft(2,r).note,/1200A \+\/- 10%/);
 const bad=structuredClone(I);bad.documents.find(d=>d.id==='asml-cornell-stepper-training').pages[5].rows.find(r=>r.ordinal===0).crossPageSourceGroup.targetSHA='f'.repeat(64);assert.throws(()=>M.readCatalog(bad,R.digestText),/跨頁完整譯文指紋/);
 assert.equal(priorConceptRows.length,3317);withdrawReferenceFollowups(I);
});

test('Fo19 p5 selected Save and corrected UIC6 include only six missing approved source members, not new terms or guessed controls',()=>{
 const inc=I.referenceProjectionFollowups[5],cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['foamtec-19',5,[14,15,19]],['uic-kla-p7',6,[0,1,4]]]);
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(page.heldCount,0);assert.equal(page.heldSafetyCount,0);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.operationAuthority,false);for(const g of s.sourceGroups){const r=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(r.targetSHA,g.approvedTargetSHA);assert.equal(r.evidenceSHA,g.approvedOriginEvidenceSHA);}}
 const fo=p('foamtec-19',5);assert.equal(inc.scopes[0].reviewSHA,'e0f082f7f4dadd77ed54ac5bc4acd40bad9bca5ba5204c60a182f1deb6e3a1fa');assert.match(fo.rows.find(r=>r.ordinal===19).translation,/HT5790S.*總成.*石英視窗.*槽口.*真空密封面/);
 const u=p('uic-kla-p7',6),g=u.rows.find(r=>r.ordinal===0),link=u.rows.find(r=>r.ordinal===1);assert.deepEqual(g.sourceGroup.memberOrdinals,[0,1]);assert.equal(g.sourceGroup.sourceSHA,'c9b1422f987650ab47b69de0d3be95ee3500312e51214671298397d519ea65c2');assert.equal(g.targetSHA,'df04c1d48a86af9163a4bd270eaf5fc242e373b73429c65674e744223f8e7704');assert.equal(link.linkedOwnerOrdinal,0);assert.equal(g.step,undefined);assert.match(g.translation,/Calc.*重新計算先前選取的參數/);assert.equal(M.pageDraft(6,u).note.split(g.translation).length-1,1);assert.match(u.rows.find(r=>r.ordinal===4).translation,/參閱附錄/);
 assert.equal(priorConceptRows.length,3317);withdrawReferenceFollowups(I);
});

test('current qualified Fo06p4 and Arizona P15p8 extend only approved exact or independently equivalent source-reference rows',()=>{
 const inc=I.referenceProjectionFollowups[6],cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['foamtec-06',4,[5,7,9,12,13]],['kla-arizona-p15',8,[4,9,10,13,15]]]);
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(page.heldCount,s.priorHeldCount-s.addedOrdinals.length);assert.equal(s.operationAuthority,false);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.addedStepCount,0);assert.equal(s.addedProcedureCount,0);for(const g of s.sourceGroups){const r=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(r.targetSHA,g.approvedTargetSHA);assert.equal(r.evidenceSHA,g.approvedOriginEvidenceSHA);if(g.equivalentPriorWording)assert.equal(r.currentEquivalentTargetSHA,g.currentObservedTargetSHA);else assert.equal(g.approvedTargetSHA,g.currentObservedTargetSHA);}}
 const f=p('foamtec-06',4);assert.equal(f.heldCount,0);assert.match(f.rows.find(r=>r.ordinal===5).translation,/HT4536D-10 360 Grit/);assert.match(f.rows.find(r=>r.ordinal===7).translation,/O 型環溝槽和孔洞/);assert.match(f.rows.find(r=>r.ordinal===9).translation,/HT4580DC3-1 800 Grit.*HT4513PDC3-1 1350 Grit.*FT901/);
 const z=p('kla-arizona-p15',8);assert.equal(z.heldCount,3);assert.equal(z.rows.find(r=>r.ordinal===9).translation,'探針施力');assert.equal(z.rows.find(r=>r.ordinal===10).translation,'接觸速度');assert.equal(z.rows.find(r=>r.ordinal===9).currentEquivalentTargetSHA,sha('探針力（Stylus Force）'));assert.equal(z.rows.find(r=>r.ordinal===10).currentEquivalentTargetSHA,sha('接觸速度（Contact Speed）'));assert.deepEqual([0,12,14].filter(n=>z.rows.some(r=>r.ordinal===n)),[],'unapproved metadata or original literal rows do not become new language associations');assert.deepEqual(z.procedures,[],'parameter labels are not invented operations');
 assert.equal(priorConceptRows.length,3317);withdrawReferenceFollowups(I);
});

test('independent Cornell and UIC source reference completion preserves original UI meaning and all existing group/procedure ownership',()=>{
 const inc=I.referenceProjectionFollowups[7],cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['asml-cornell-job-programming',9,[0,1,2,3]],['asml-cornell-job-programming',1,[0,1]],['asml-cornell-job-programming',10,[2,4]],['uic-kla-p7',5,[9]]]);
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(page.heldCount,0);assert.equal(s.operationAuthority,false);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.addedStepCount,0);assert.equal(s.addedProcedureCount,0);for(const g of s.sourceGroups){const r=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(r.targetSHA,g.approvedTargetSHA);assert.equal(r.evidenceSHA,g.approvedOriginEvidenceSHA);assert.equal(g.approvedTargetSHA,g.currentObservedTargetSHA);}}
 const c1=p('asml-cornell-job-programming',1),c9=p('asml-cornell-job-programming',9),c10=p('asml-cornell-job-programming',10),u5=p('uic-kla-p7',5);
 assert.equal(c1.rows.find(r=>r.ordinal===0).translation,'ASML 作業速查表');assert.match(c1.rows.find(r=>r.ordinal===2).translation,/作業定義.*修改作業/);
 assert.match(c9.rows.find(r=>r.ordinal===2).translation,/曝光.*<Enter>.*Apply.*Zero/);assert.match(c9.rows.find(r=>r.ordinal===4).translation,/Next.*Exit/);
 assert.match(c10.rows.find(r=>r.ordinal===2).translation,/零圖層.*Mark Exposure.*Layer 0.*Add/);assert.match(c10.rows.find(r=>r.ordinal===4).translation,/合併曝光（不建議）.*Single Mark.*下一頁/);
 assert.match(u5.rows.find(r=>r.ordinal===9).translation,/兩個量測游標.*整張曲線圖/);const prior=withdrawReferenceFollowups(I);assert.equal(priorConceptRows.length,3317);
 const old=prior.documents.find(d=>d.id==='uic-kla-p7').pages[4];assert.deepEqual(u5.rows.filter(r=>r.ordinal<9).map(r=>r.targetSHA),old.rows.map(r=>r.targetSHA),'existing group members remain exact, not fragment replacements');
});

test('seven independently reopened 316-ledger pages add only fourteen exact approved native draft owners, without duplicate concepts, graphics or operation claims',()=>{
 const inc=I.referenceProjectionFollowups.find(x=>x.ledgerSourceSHA==='5051255fd11a9f60b088320dcd7e95cf75630a2c29a77b0ce7d1b46211210288');
 assert.ok(inc);assert.equal(inc.sourceProofCommit,'92be1c95c971c3dac5da36bd7cbf3ff250f7ebb7');
 assert.equal(inc.actualComparisonJournalSHA,'7d0c220c589df8a7c678b289243665ea7442a530f9835ab4b0c3f1d97945fd6b');
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['kla-arizona-p15',1,[0]],['kla-tencor-utah',1,[0,3]],['kla-tencor-utah',5,[6,15,24]],['asml-cornell-job-programming',15,[0,1,2,3,4]],['tel-lithius-pm',3,[9]],['tel-rie-pc',2,[4,5]]]);
 const cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);let additions=0,conceptReuses=0;
 for(const s of inc.scopes){const page=p(s.sourceId,s.page);assert.equal(s.nativeSourceSHA,P.sourceIndex.docs.find(d=>d.sourceId===s.sourceId).pages[s.page-1].nativeSourceSHA);assert.equal(s.sourceOnly,true);assert.equal(s.operationAuthority,false);assert.equal(page.heldCount,s.priorHeldCount-s.addedOrdinals.length);assert.equal(page.heldSafetyCount,s.priorHeldSafetyCount);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.addedStepCount,0);assert.equal(s.addedProcedureCount,0);assert.match(s.actualSavedPDFSHA,/^[a-f0-9]{64}$/);assert.match(s.reviewSHA,/^[a-f0-9]{64}$/);
  for(const g of s.sourceGroups){const r=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(r.sourceSHA,g.sourceGroupSHA);assert.equal(r.targetSHA,g.approvedTargetSHA);assert.equal(r.targetSHA,g.currentObservedTargetSHA);assert.equal(r.evidenceSHA,g.approvedOriginEvidenceSHA);assert.equal(r.step,undefined);assert.equal(r.route,'accepted-page-association');assert.equal(g.existingConcept,K.rows.some(x=>x.sourceId===s.sourceId&&x.page===s.page&&x.ordinal===r.ordinal&&x.sourceSHA256===r.sourceSHA&&x.translationSHA256===r.targetSHA));conceptReuses+=Number(g.existingConcept);additions++;}
 }
 assert.equal(additions,14);assert.equal(conceptReuses,8);assert.equal(inc.addedTargetSHAs.length,13);assert.equal(inc.sourceOnly,true);assert.equal(inc.operationAuthority,false);assert.equal(inc.automaticStore,false);
 const title=p('kla-tencor-utah',1);assert.equal(title.rows.find(r=>r.ordinal===0).translation,'Tencor 輪廓儀操作規程（Profilometer SOP）');assert.equal(title.rows.find(r=>r.ordinal===3).translation,'Tencor 輪廓儀操作規程（SOP）');assert.ok(inc.scopes[1].sourceGroups.every(g=>g.positiveDefaultEligible===false),'exact distinct title instances are source references, not ambiguous general defaults');
 const utah=p('kla-tencor-utah',5);assert.equal(utah.rows.find(r=>r.ordinal===15).translation,'手動裝卸');assert.deepEqual(inc.heldNative.map(r=>[r.sourceId,r.page,r.ordinal]),[['kla-tencor-utah',5,7],['kla-tencor-utah',5,20]]);assert.equal(utah.heldCount,2);assert.ok(!utah.rows.some(r=>r.ordinal===7||r.ordinal===20),'unapproved exact current wording stays held');assert.equal(M.pageDraft(5,utah).held,true);
 assert.equal(inc.verifiedNoChange[0].sourceId,'foamtec-13');assert.equal(inc.verifiedNoChange[0].exactExistingMembers,20);assert.equal(K.rows.length,3318);withdrawReferenceFollowups(I);
});

test('327-ledger selected actual owner projections add twenty exact source members and keep mismatched Fo34 original roster held',()=>{
 const inc=I.referenceProjectionFollowups.find(x=>x.ledgerSourceSHA==='6cf9e0ee0719a4193e2310c6904c7be2c5e05cc2c4ea0db1cdfcfd7e06e14eaf');assert.ok(inc);assert.equal(inc.actualComparisonJournalSHA,'aa1976245352a6cbc43345ffd30e9f98e65ff0f7da585367ff745c22ad0a1369');assert.equal(inc.sourceProofCommit,'92be1c95c971c3dac5da36bd7cbf3ff250f7ebb7');
 assert.deepEqual(inc.scopes.map(s=>[s.sourceId,s.page,s.addedOrdinals]),[['asml-cornell-stepper-training',3,[7,15,24]],['foamtec-18',1,[4,6,16]],['foamtec-22',6,[7,12,14,15]],['foamtec-26',3,[7]],['tel-oxs-appnote',7,[4,5,11]],['tel-rie-pc',6,[10]],['yale-kla-p7',1,[7,12,18,20,21]]]);
 const cat=M.readCatalog(I,R.digestText),p=(id,n)=>cat.page(I.documents.find(d=>d.id===id),n);let refs=0,approved=0,literals=0,reused=0;
 for(const s of inc.scopes){const page=p(s.sourceId,s.page),source=P.sourceIndex.docs.find(d=>d.sourceId===s.sourceId).pages[s.page-1];assert.equal(s.nativeSourceSHA,source.nativeSourceSHA);assert.equal(page.heldCount,s.priorHeldCount-s.addedOrdinals.length);assert.equal(page.heldSafetyCount,s.priorHeldSafetyCount);assert.deepEqual(page.procedures,s.priorProcedures);assert.equal(s.addedStepCount,0);assert.equal(s.addedProcedureCount,0);assert.match(s.actualSavedPDFSHA,/^[a-f0-9]{64}$/);for(const g of s.sourceGroups){const row=page.rows.find(r=>r.ordinal===g.ownerOrdinal);assert.equal(row.sourceSHA,g.sourceGroupSHA);assert.equal(row.targetSHA,g.currentObservedTargetSHA);assert.equal(row.evidenceSHA,g.approvedOriginEvidenceSHA);assert.equal(row.step,undefined);if(g.printedLiteral){assert.equal(row.route,'accepted-printed-literal');assert.equal(row.sourceSHA,row.targetSHA);assert.equal(row.evidenceSHA,s.reviewSHA);assert.equal(g.existingConcept,false);literals++;}else{assert.equal(row.route,'accepted-page-association');assert.equal(row.targetSHA,g.approvedTargetSHA);approved++;}reused+=Number(g.existingConcept);refs++;}}
 assert.equal(refs,20);assert.equal(approved,16);assert.equal(literals,4);assert.equal(reused,13);assert.equal(inc.addedTargetSHAs.length,19);assert.equal(inc.sourceOnly,true);assert.equal(inc.operationAuthority,false);assert.equal(inc.automaticStore,false);assert.equal(K.rows.length,3318);
 const stepper=p('asml-cornell-stepper-training',3);assert.equal(stepper.rows.find(r=>r.ordinal===7).translation,'曝光視野');assert.equal(stepper.rows.find(r=>r.ordinal===15).translation,'數值孔徑（N.A.）');const fo22=p('foamtec-22',6);assert.equal(fo22.rows.find(r=>r.ordinal===7).step,undefined,'continuation does not create an independent new procedure');
 const fo34=p('foamtec-34',9);assert.equal(fo34.heldCount,4);assert.deepEqual(inc.heldNative.map(r=>r.ordinal),[9,12,14,17]);assert.ok(inc.heldNative.every(r=>r.sourceId==='foamtec-34'&&r.originalRosterSHA===fo34.nativeSourceSHA&&r.currentRosterSHA!==r.originalRosterSHA&&!fo34.rows.some(x=>x.ordinal===r.ordinal)));assert.equal(M.pageDraft(9,fo34).held,true);
 assert.deepEqual(inc.verifiedNoChange.map(r=>[r.sourceId,r.page,r.exactExistingMembers]),[['tel-oxs-appnote',5,9],['tel-oxs-appnote',6,8],['tel-rie-pc',5,9]]);withdrawReferenceFollowups(I);
});
