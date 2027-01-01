const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),C=require('../core.js'),B=require('../batch-evidence.js'),I=require('../builtin-manual-pdf-source-drafts.json'),P=require('../builtin-manual-source-index.json'),K=require('../builtin-manual-knowledge-index.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
test('exact 51 source identities, 384 ordered pages, target-only independently accepted reference and closed missing rows',()=>{
 const catalog=M.readCatalog(I,R.digestText),known=I.documents.find(d=>d.id==='foamtec-07');
 assert.equal(I.operationAuthority,false);assert.equal(I.automaticStore,false);assert.equal(I.ledgerSHA,K.ledgerSHA);
 assert.equal(I.sourceIndexSHA,sha(fs.readFileSync(require.resolve('../builtin-manual-source-index.json'))));assert.equal(I.knowledgeSHA,sha(fs.readFileSync(require.resolve('../builtin-manual-knowledge-index.json'))));
 assert.equal(I.documents.length,51);assert.equal(I.documents.reduce((n,d)=>n+d.pages.length,0),384);
 assert.equal(I.documents.reduce((n,d)=>n+d.pages.reduce((m,p)=>m+p.rows.filter(r=>r.step!==undefined).length,0),0),627);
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
