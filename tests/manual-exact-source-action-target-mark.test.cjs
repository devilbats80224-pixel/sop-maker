'use strict';
const test=require('node:test'),A=require('assert/strict'),I=require('../builtin-manual-pdf-source-drafts.json'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),C=M.readCatalog(I,R.digestText);
const page=(id,n)=>C.page(I.documents.find(d=>d.id===id),n),markRect=g=>[g.mark.rect.x,g.mark.rect.y,g.mark.rect.w,g.mark.rect.h];
test('actual full source action groups mark the whole approved native action, not marker or first row only',()=>{
 for(const [id,n,step] of [['foamtec-34',3,9],['tel-lithius-pm',8,7],['rit-asml',10,'8.4.6'],['tel-oxs-sop',2,'7.']]){
  const p=page(id,n),g=p.procedures.find(x=>x.number===step),out=M.pageDraft(n,p).procedures.find(x=>x.number===step);A.equal(out.held,false);A.deepEqual(markRect(out),out.rect,id+':'+step);
 }
});
test('unknown/mixed physical scope stays marker-only or explicitly held; no adjacent original figure gets an operation mark',()=>{
 const p=page('foamtec-33',11),out=M.pageDraft(11,p).procedures.find(x=>x.number===32),g=p.procedures.find(x=>x.number===32);A.ok(out.held);A.notDeepEqual(markRect(out),g.rect);
});
test('actual original explicit figure references without attached current source never look like complete figure instructions',()=>{
 const g=M.pageDraft(3,page('foamtec-30',3)).procedures.find(q=>q.number===7);
 A.ok(g.held);A.match(g.note,/圖 4、5、6|圖 4、5、6/);A.match(g.note,/來源|核對/);
 const bound=M.pageDraft(5,page('tel-rie-pc',5)).procedures.find(q=>q.number===9);
 A.ok(bound.crossPhotos.length||bound.photos.length);A.equal(bound.held,false);
});

test('actual unnumbered source commands keep their exact native row mark inside the independently retained UI context',()=>{
 const d=I.documents.find(q=>q.id==='asml-cornell-job-programming');let count=0;
 for(const p of d.pages){const k=C.page(d,p.page),out=M.pageDraft(p.page,k);
  for(const g of k.procedures.filter(q=>q.sourceRole==='unnumbered-ui-imperative')){
   const owner=k.rows.find(r=>r.sourceSHA===g.ownerSourceSHA),actual=out.procedures.find(q=>q.ownerSourceSHA===g.ownerSourceSHA);
   A.equal(g.rows.length,1,'actual context group owns one approved command: page '+p.page);
   A.equal(g.rows[0],owner.ordinal);A.deepEqual(actual.rect,g.rect,'retain original UI/source context');
   A.deepEqual(markRect(actual),owner.rect,'only native command row receives red mark: page '+p.page+' ordinal '+owner.ordinal);
   A.equal(actual.mark.text,owner.translation);A.equal(actual.held,false);A.match(actual.note,/不推定畫面內控件位置/);count++;
  }
 }
 A.equal(count,21);
});

test('independent current explicit figure action mark covers the whole authenticated command even when old row group also contains a caption or heading',()=>{
 const registry=require('../builtin-manual-procedure-body-scope-registry.json'),proofRoutes=new Set();
 for(const [id,n,step] of [['foamtec-06',5,12],['foamtec-08',2,3],['foamtec-19',2,5],['foamtec-26',5,8],['foamtec-29',3,5],['foamtec-29',5,9]]){
  const p=page(id,n),g=p.procedures.find(q=>q.number===step),e=p.explicitFigureOwners.get(g.ownerSourceSHA),out=M.pageDraft(n,p).procedures.find(q=>q.number===step);
  A.equal(e.state,'bound');A.equal(out.held,false);A.deepEqual(out.rect,e.actionRect);A.deepEqual(markRect(out),e.actionRect);
  A.ok(out.crossPhotos.length);A.ok(out.crossPhotos.every(f=>f.rect!==e.actionRect));
  const foreign={...p,explicitFigureOwners:new Map(p.explicitFigureOwners)};foreign.explicitFigureOwners.set(g.ownerSourceSHA,{...e,actions:e.actions.map(a=>({...a,targetSHA:'a'.repeat(64)}))});
  const project=x=>M.pageDraft(n,x).procedures.find(q=>q.number===step),body=registry.scopes.find(s=>s.edition===p.exactProcedureBodyScopeEdition&&s.page===n&&s.nativeSourceSHA===p.nativeSourceSHA&&s.ownerSourceSHA===g.ownerSourceSHA&&s.fullActionMark),marker=p.rows.find(r=>r.sourceSHA===g.ownerSourceSHA&&r.step===step);
  // Exact native body proof and explicit figure owner proof are independent.
  // Reject the foreign explicit target, but do not undo a separately verified
  // body mark merely because its other authority is held.
  if(body){proofRoutes.add('both');A.deepEqual(body.actionRect,e.actionRect);A.deepEqual(markRect(project(foreign)),body.actionRect,'independently verified native body mark survives invalid figure target');}
  else{proofRoutes.add('explicit-only');A.deepEqual(markRect(project(foreign)),marker.rect,'foreign explicit target without independent body proof cannot expand mark');}
  const staleBody={...p,exactProcedureBodyScopeEdition:'f'.repeat(64)};
  A.deepEqual(markRect(project(staleBody)),e.actionRect,'independent exact explicit figure proof survives a mismatched body edition');
  const bothInvalid={...foreign,exactProcedureBodyScopeEdition:'f'.repeat(64)};
  A.deepEqual(markRect(project(bothInvalid)),marker.rect,'neither invalid proof can authorize expansion');
  A.notDeepEqual(markRect(project(bothInvalid)),e.actionRect);
 }
 A.ok(proofRoutes.has('both')&&proofRoutes.has('explicit-only'),'exercise independent alternatives and a sole-authority case');
});
