'use strict';
const test=require('node:test'),A=require('node:assert/strict'),R=require('../photo-reference.js'),M=require('../manual-pdf-draft.js'),I=require('../builtin-manual-pdf-source-drafts.json');
test('actual approved remaining authored groups preserve each source member and exact step boundary',()=>{
 const v=M.readCatalog(I,R.digestText),doc=id=>I.documents.find(d=>d.id===id),page=(id,n)=>v.page(doc(id),n);
 for(const reg of [I.referenceRemainingAuthoredExtension,I.referenceRemainingAlternateAuthoredExtension])for(const scope of reg.scopes){
  const p=page(scope.sourceId,scope.page);for(const g of scope.groups){const a=p.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA);A.ok(a?.authoredComplete);A.deepEqual(a.rows,g.members.map(r=>r.ordinal));A.equal(a.number,g.number)}
 }
 const t=page('amat-p5000-rit-teos',7);for(const [n,rows] of [['6.11.9',[19,20]],['6.11.10',[21,22]],['6.11.11',[23]],['6.11.12',[24,25]]])A.deepEqual(t.procedures.find(g=>g.number===n).rows,rows);
 const f=M.pageDraft(6,page('foamtec-30',6));A.doesNotMatch(f.procedures.find(g=>g.number===14).sectionTitle,/石英/);A.match(f.procedures.find(g=>g.number===15).sectionTitle,/石英/);
});
test('tampering current source member, prior owner or foreign source cannot authorize a new action',()=>{
 for(const mutate of [x=>x.referenceRemainingAuthoredExtension.scopes[0].groups[0].members[0].targetSHA='f'.repeat(64),x=>x.referenceRemainingAuthoredExtension.scopes[0].groups[0].previousOwner={},x=>x.referenceRemainingAlternateAuthoredExtension.scopes[0].sourceId='foreign']){const x=structuredClone(I);mutate(x);A.throws(()=>M.readCatalog(x,R.digestText));}
});
test('current Fo13 p4 exact reopened reading replaces old scoped target and narrows only Step7',()=>{
 const v=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='foamtec-13'),p=v.page(d,4),g=M.pageDraft(4,p),step=g.procedures.find(x=>x.number===7);
 A.deepEqual(p.procedures.find(x=>x.number===7).rows,[10,11]);A.equal(step.mark.text,'清潔出口時，重複步驟 5 與步驟 6 的相同操作。');A.equal(step.held,false);
 A.match(g.note,/清潔前/);A.match(g.note,/清潔後/);A.match(g.note,/圖 7/);A.match(g.note,/圖 8/);A.match(g.note,/圖 9/);A.doesNotMatch(step.note,/清潔前|清潔後|圖 7|圖 8|圖 9/);
 const wrong=structuredClone(I);delete wrong.referenceCurrent374CommonSourceExtension;wrong.referenceCurrent374TargetReplacement.replacementRows[0].currentRow.targetSHA='f'.repeat(64);A.throws(()=>M.readCatalog(wrong,R.digestText),/現行來源譯文證據不符/);
});
test('current common exact authored source and warning contexts retain complete actions and remove only allocated wrong warning',()=>{
 const v=M.readCatalog(I,R.digestText),page=(id,n)=>v.page(I.documents.find(d=>d.id===id),n),out=(id,n,number)=>M.pageDraft(n,page(id,n)).procedures.find(x=>x.number===number);
 for(const [id,n,step] of [['foamtec-07',3,4],['foamtec-07',6,12],['foamtec-07',12,20],['foamtec-07',12,21],['foamtec-07',14,24]])A.ok(out(id,n,step)?.mark?.text?.includes('高纖無塵布')||out(id,n,step)?.mark?.text?.includes('擦拭')||out(id,n,step)?.mark?.text?.includes('廢棄物袋'));
 const a=out('foamtec-08',15,31),b=out('foamtec-08',15,32);A.doesNotMatch(a.note,/吸塵器吸嘴摩擦/);A.match(b.note,/吸塵器吸嘴摩擦/);
 for(const n of ['6.9.2','6.9.3','6.9.4']){const g=out('amat-p5000-rit-teos',6,n);A.match(g.note,/腔室完成抽真空前，請勿開啟燈管電源/);A.equal((g.note.match(/請勿開啟燈管電源/g)||[]).length,1);}
 A.match(out('foamtec-07',12,21).mark.text,/視需要更換全新/);
 const wrong=structuredClone(I);wrong.referenceCurrent374CommonSourceExtension.extension.scopes[0].groups[0].detail.targetSHA='a'.repeat(64);A.throws(()=>M.readCatalog(wrong,R.digestText),/現行共同來源證據不符/);
});
