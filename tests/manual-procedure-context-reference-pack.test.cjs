const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const I=require('../scripts/apply-manual-current373-normal-save-source.cjs').revert(require('../builtin-manual-pdf-source-drafts.json'));
const R=require('../builtin-manual-procedure-context-reference-pack.json');
const H=s=>crypto.createHash('sha256').update(s).digest('hex'),hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const doc=(id,edition)=>{const d=I.documents.find(x=>x.id===id&&x.sourceSHA===edition);assert.ok(d,'exact source edition');return d;};
const page=(d,n,native)=>{const p=d.pages.find(x=>x.page===n&&x.nativeSourceSHA===native);assert.ok(p,'exact native source page');return p;};
function row(d,r){
 const p=page(d,r.page,r.nativeSourceSHA),owner=p.rows.find(x=>x.ordinal===r.ordinal);
 assert.ok(owner,'reference exact source row');
 for(const k of ['sourceSHA','targetSHA','evidenceSHA'])assert.equal(r[k],owner[k],k);
 assert.equal(H(I.targets[owner.targetSHA]),owner.targetSHA,'actual approved target text fingerprint');
 assert.equal(r.sourceOnly,true);assert.equal(r.operationAuthority,false);
 if(r.sourceGroup)assert.deepEqual(r.sourceGroup,owner.sourceGroup);
 if(r.linkedOwnerOrdinal!==undefined){assert.equal(r.linkedOwnerOrdinal,owner.linkedOwnerOrdinal);assert.equal(r.linkedSourceGroupSHA,owner.linkedSourceGroupSHA);}
 return owner;
}
function group(g){
 const d=doc(g.sourceId,g.edition),p=page(d,g.ownerPage,g.ownerNativeSourceSHA),owner=p.rows.find(x=>x.ordinal===g.ownerOrdinal);
 assert.ok(owner,'active operation owner row');assert.equal(owner.sourceSHA,g.ownerSourceSHA);assert.equal(owner.targetSHA,g.ownerTargetSHA);assert.equal(owner.evidenceSHA,g.ownerEvidenceSHA);
 const actual=p.procedures.find(x=>x.ownerSourceSHA===g.ownerSourceSHA);
 assert.ok(actual,'do not introduce a new procedure');assert.equal(actual.number,g.ownerStep);assert.equal(actual.sourceRole,g.ownerSourceRole);
 assert.equal(g.sourceOnly,true);assert.equal(g.operationAuthority,false);
 const {evidenceSHA,...content}=g;assert.equal(H(JSON.stringify(content)),evidenceSHA,'exact compact source receipt');
 const refs=[...g.section,...g.conditions,...g.body];
 for(const r of refs){row(d,r);if(r.page!==g.ownerPage)assert.ok(['explicit-cross-page-condition','explicit-cross-page-section-heading'].includes(r.kind));}
 for(const p of g.sourcePages){page(d,p.page,p.nativeSourceSHA);for(const k of ['sourceProofSHA','captureSHA','reviewSHA'])assert.ok(hex(p[k]),k);}
 assert.deepEqual(g.sourcePages.map(p=>p.page),[...new Set([g.ownerPage,...refs.map(r=>r.page)])].sort((a,b)=>a-b));
 return g;
}
test('exact current context registry is display-only, matches every active owner and approved source row',()=>{
 assert.equal(R.schema,'manual-current-procedure-context-reference-pack-v1');assert.equal(R.sourceOnly,true);assert.equal(R.operationAuthority,false);assert.equal(R.automaticStore,false);
 assert.ok(hex(R.catalogSHA)&&hex(R.qualifiedLedgerSHA));assert.equal(new Set(R.groups.map(g=>[g.sourceId,g.ownerPage,g.ownerSourceSHA].join(':'))).size,R.groups.length);
 R.groups.forEach(group);
 for(const s of R.standaloneConditions){const d=doc(s.sourceId,s.edition);s.context.forEach(r=>row(d,r));assert.equal(s.operationAuthority,false);assert.equal(s.ownerSourceSHA,undefined);}
 assert.equal(R.groups.some(g=>g.sourceId==='foamtec-15'&&g.ownerPage===3&&[8,9,10,12,13,14,15,17,18,19,20].includes(g.ownerOrdinal)),false,'do not create owners from already approved source appendix');
});
test('repeated printed numbers stay under their true section, not matching by number alone',()=>{
 const g=R.groups.filter(x=>x.sourceId==='foamtec-15'&&x.ownerPage===3);
 assert.deepEqual(g.map(x=>[x.ownerOrdinal,x.section[0].ordinal]),[[1,0],[2,0],[3,0],[5,4],[6,4],[7,4],[16,11]]);
 assert.equal(g[0].ownerStep,g[3].ownerStep);assert.notEqual(g[0].ownerSourceSHA,g[3].ownerSourceSHA);assert.notEqual(g[0].section[0].sourceSHA,g[3].section[0].sourceSHA);
 const yale=R.groups.filter(x=>x.sourceId==='yale-kla-p7'&&x.ownerPage===7);
 assert.deepEqual(yale.filter(x=>[38,39,40].includes(x.ownerOrdinal)).map(x=>x.section.map(r=>r.ordinal)),[[36,37],[36,37],[36,37]]);
 for(const g of R.withdraw.filter(g=>g.sourceId==='yale-kla-p7'&&g.ownerPage===7)){const d=doc(g.sourceId,g.edition),p=page(d,g.ownerPage,g.ownerNativeSourceSHA),owner=p.rows.find(x=>x.ordinal===g.ownerOrdinal);assert.equal(owner.sourceSHA,g.ownerSourceSHA);assert.equal(g.retainOriginalAppendix,true);assert.equal(g.operationAuthority,false);for(const r of g.refs)assert.equal(row(d,r).stepOwnerSHA,g.ownerSourceSHA);assert.deepEqual(g.replacementOwnerSHAs,yale.filter(x=>[38,39,40].includes(x.ownerOrdinal)).map(x=>x.ownerSourceSHA));}
});
test('altered owner, target, foreign page or missing cross-page context must fail proof, not infer',()=>{
 const original=R.groups.find(x=>x.sourceId==='kla-arizona-p15'&&x.ownerPage===5&&x.ownerOrdinal===41);const recalc=v=>{delete v.evidenceSHA;v.evidenceSHA=H(JSON.stringify(v));return v;};
 for(const modify of [
 v=>{v.ownerSourceSHA='0'.repeat(64);},
 v=>{v.conditions[0].targetSHA='0'.repeat(64);},
 v=>{v.conditions[0].nativeSourceSHA='0'.repeat(64);},
 v=>{v.conditions[0].kind='same-step-context';}
 ]){const v=structuredClone(original);modify(v);assert.throws(()=>group(recalc(v)));}
 assert.ok(original.conditions.every(r=>r.page===6&&r.kind==='explicit-cross-page-condition'));
 const f=R.groups.find(g=>g.sourceId==='foamtec-12'&&g.ownerPage===6&&g.ownerOrdinal===9);
 assert.equal(f.body[0].kind,'same-step-body');assert.equal(f.body[0].ordinal,10);
 const g=R.groups.find(g=>g.sourceId==='foamtec-32'&&g.ownerPage===5&&g.ownerOrdinal===12);
 assert.equal(g.body[0].ordinal,13);
});
test('runtime places exact chapter and complete safety context adjacent to existing instructions, withdraws only the wrong old note',()=>{
 const M=require('../manual-pdf-draft.js'),P=require('../photo-reference.js'),C=require('../core.js'),cat=M.readCatalog(I,P.digestText);
 const get=(id,n)=>{const d=I.documents.find(x=>x.id===id);return M.pageDraft(n,cat.page(d,n));};
 const fo=get('foamtec-15',3);assert.deepEqual(fo.procedures.map(g=>g.sectionTitle),['6.3 上蓋清潔','6.3 上蓋清潔','6.3 上蓋清潔','6.4 氣體盒清潔','6.4 氣體盒清潔','6.4 氣體盒清潔','6.5 MCA 加熱器清潔']);
 const y=get('yale-kla-p7',7),original=I.documents.find(d=>d.id==='yale-kla-p7').pages[6],targets=[36,37].map(o=>I.targets[original.rows.find(r=>r.ordinal===o).targetSHA]);assert.ok(targets.every(t=>y.note.includes(t)));
 const startup=y.procedures.filter(g=>g.sectionTitle==='啟動軟體');assert.equal(startup.length,3);for(const g of y.procedures){if(startup.includes(g))assert.ok(targets.every(t=>g.note.split(t).length-1===1));else assert.ok(targets.every(t=>!g.note.includes(t)));}
 for(const g of R.groups.filter(x=>x.body.length)){const draft=get(g.sourceId,g.ownerPage),proc=draft.procedures.find(p=>p.ownerSourceSHA===g.ownerSourceSHA);assert.ok(proc.note.includes('同一原文步驟補充'));for(const r of g.body)assert.ok(proc.note.includes(I.targets[r.targetSHA]));}
 const scope=R.groups.find(g=>g.conditions.some(r=>r.kind==='explicit-cross-page-condition')),draft=get(scope.sourceId,scope.ownerPage),group=draft.procedures.find(g=>g.ownerSourceSHA===scope.ownerSourceSHA);const crossRefs=scope.conditions.filter(r=>r.kind==='explicit-cross-page-condition');for(const r of crossRefs){assert.ok(group.note.includes(I.targets[r.targetSHA]));assert.ok(group.note.includes('（原文第 '+r.page+' 頁）'));}
 const rawFo=I.documents.find(d=>d.id==='foamtec-15');const fake={...fo,sha:'a'.repeat(64),data:'data:image/png;base64,AAAA',w:1000,h:1000,sourceManual:{sourceSHA:rawFo.sourceSHA,sourceId:rawFo.id,page:3,pageCount:4,imageSHA:'a'.repeat(64),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 const out=C.fresh();M.addToDocument(out,{pages:[fake]},C);assert.ok(out.steps.some(s=>s.title.includes('6.3 上蓋清潔 · 原文步驟 1.')));assert.ok(out.steps.some(s=>s.title.includes('6.4 氣體盒清潔 · 原文步驟 1.')));assert.equal(out.steps.filter(s=>s.sourceManual.kind==='procedure').length,fo.procedures.length);
});
test('runtime rejects altered source context even with freshly rehashed group and registry',()=>{
 const M=require('../manual-pdf-draft.js'),P=require('../photo-reference.js'),f=require('../scripts/apply-manual-current-normal-save-source.cjs').revert(I),o=f.referenceFigureOwnershipGroups,reg=o.procedureContext;
 const g=reg.groups.find(g=>g.conditions.length),r=g.conditions[0];r.targetSHA='f'.repeat(64);delete g.evidenceSHA;g.evidenceSHA=H(JSON.stringify(g));o.procedureContextSHA=H(JSON.stringify(reg));assert.throws(()=>M.readCatalog(f,P.digestText),/上下文來源證據不符/);
});

test('entire frozen material source context is exact and cannot add new owners or unapproved rows',()=>{
 assert.equal(R.qualifiedLedgerSHA,'988cab895727311ef442ff8cf5d72d1e048bf65eae660e5c06605b417c591b60');
 for(const g of R.groups){group(g);const d=doc(g.sourceId,g.edition),p=page(d,g.ownerPage,g.ownerNativeSourceSHA);assert.equal(p.procedures.find(x=>x.ownerSourceSHA===g.ownerSourceSHA).heldCount,g.ownerExistingHeldCount);for(const h of g.section){assert.ok(h.kind==='conditional-section-heading'||h.kind==='section-heading'||h.kind==='explicit-cross-page-section-heading');assert.ok(h.page<g.ownerPage||h.page===g.ownerPage&&h.ordinal<g.ownerOrdinal);}}
 const fo=R.groups.filter(g=>g.sourceId==='foamtec-15'&&g.ownerPage===2);
 assert.deepEqual(fo.map(g=>[g.ownerOrdinal,g.section[0].ordinal]).sort((a,b)=>a[0]-b[0]),[[10,9],[11,9],[13,9],[15,14],[16,14],[17,14],[21,14]]);
 const source=R.documentConditions.find(g=>g.sourceId==='foamtec-15');assert.deepEqual(source.context.map(r=>r.ordinal),[4,5,6,7]);assert.match(I.targets[source.context[1].targetSHA],/LOTO/);assert.match(I.targets[source.context[2].targetSHA],/PPE/);
 const rit=R.documentConditions.find(g=>g.sourceId==='rit-asml');assert.ok(rit.context.every(r=>r.page===3));assert.match(rit.context.map(r=>I.targets[r.targetSHA]).join(''),/不得操作/);
 for(const g of R.documentConditions){const d=doc(g.sourceId,g.edition);assert.equal(g.sourceOnly,true);assert.equal(g.operationAuthority,false);assert.ok(g.context.length);const {evidenceSHA,...content}=g;assert.equal(H(JSON.stringify(content)),evidenceSHA);for(const r of g.context){row(d,r);assert.equal(r.kind,'document-wide-safety');}for(const p of g.sourcePages){page(d,p.page,p.nativeSourceSHA);for(const k of ['sourceProofSHA','captureSHA','reviewSHA'])assert.ok(hex(p[k]));}}
 for(const w of [...R.withdraw,...R.crossPageWithdraw]){const d=doc(w.sourceId,w.edition),p=page(d,w.ownerPage,w.ownerNativeSourceSHA),o=p.procedures.find(g=>g.ownerSourceSHA===w.ownerSourceSHA);assert.ok(o);assert.equal(w.retainOriginalAppendix,true);assert.equal(w.operationAuthority,false);for(const r of w.refs){row(d,r);assert.ok(o.rows.includes(r.ordinal));assert.notEqual(r.ordinal,w.ownerOrdinal);}for(const replacement of w.replacementOwners||w.replacementOwnerSHAs.map(ownerSourceSHA=>({page:w.ownerPage,ownerSourceSHA}))){const g=R.groups.find(g=>g.edition===w.edition&&g.ownerPage===replacement.page&&g.ownerSourceSHA===replacement.ownerSourceSHA);assert.ok(g);for(const r of w.refs)assert.ok([...g.section,...g.conditions].some(x=>x.page===r.page&&x.ordinal===r.ordinal&&x.sourceSHA===r.sourceSHA&&x.targetSHA===r.targetSHA));}}
});
test('actual global safety and chapter context precedes the first real source action and uncertain chapters stay separate',()=>{
 const M=require('../manual-pdf-draft.js'),P=require('../photo-reference.js'),Core=require('../core.js'),cat=M.readCatalog(I,P.digestText);
 const wrap=(id,n)=>{const d=I.documents.find(x=>x.id===id),draft=M.pageDraft(n,cat.page(d,n)),sha=H(id+':'+n);return {...draft,sha,data:'data:image/png;base64,AAAA',w:1000,h:1000,sourceManual:{sourceSHA:d.sourceSHA,sourceId:id,page:n,pageCount:d.pages.length,imageSHA:sha,sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};};
 const doc=Core.fresh();doc.title='Fo15 參考';const y=wrap('foamtec-15',2);M.addToDocument(doc,{pages:[y]},Core);
 const idx=doc.steps.findIndex(s=>s.sourceManual.kind==='procedure'),review=doc.steps.find(s=>s.sourceManual.kind==='review');
 assert.ok(idx>0&&review&&doc.steps.indexOf(review)<idx);assert.match(review.title,/全冊安全與前置條件/);
 for(const x of y.documentConditions.refs)assert.ok(review.note.includes(x.text));
 assert.ok(doc.steps.some(s=>s.title.includes('6.1 準備 · 原文步驟 1.')));assert.ok(doc.steps.some(s=>s.title.includes('6.2 腔室本體清潔 · 原文步驟 1.')));
 const out=M.exportProjection(doc,{includeAppendix:true});assert.match(out.title,/來源／步驟待核對/);assert.equal(doc.title,'Fo15 參考','editor title untouched');assert.equal(out.steps.length,doc.steps.length);
 const fo=wrap('foamtec-27',6),v=Core.fresh();M.addToDocument(v,{pages:[fo]},Core);const next=v.steps.find(s=>s.sourceManual.kind==='review'&&s.title.includes('後續原文章節'));
 assert.ok(next);assert.ok(fo.sourceSummary.length&&fo.sourceSummary[0].refs.every(r=>next.note.includes(r.text)));
 assert.ok(!v.steps.filter(s=>s.sourceManual.kind==='procedure').some(s=>s.note.includes(fo.sourceSummary[0].refs[0].text)),'previous step must not get later heading');
});
