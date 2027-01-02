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
