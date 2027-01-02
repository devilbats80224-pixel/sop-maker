'use strict';
const test=require('node:test'),A=require('node:assert/strict'),C=require('../core.js'),M=require('../manual-pdf-draft.js'),H=require('../photo-reference.js').digestText,I=require('../builtin-manual-pdf-source-drafts.json');
const cases=[['foamtec-09',2,1,'85797c043453e7a3b2af11b804a2fec80a188f84aad206bc3b3242e52c9f665c'],['foamtec-09',3,10,'f03909c76f3f64201e6fbfe3cf3bac8f09610ccb8e3317ca4704d244df0e89cb'],['foamtec-09',3,11,'9c21e73f9ccb5721dfa604801ea7dd7d26e2f715e01332efb878567f5c407161'],['foamtec-20',5,12,'376b60294f781310c24f909c74d81eeac038660116ec8ae8de0a92073679db2c'],['amat-p5000-arizona-pecvd',2,6,'7010d2ffbc07cffa6490b2077eecbdd4c2d3425aa0f05f4fc2100616a2bee6f6']];
test('actual five source actions do not duplicate a printed exact step number in the red label; native source still intact',()=>{
 const cat=M.readCatalog(I,H);
 for(const [id,page,n,owner] of cases){const doc=I.documents.find(d=>d.id===id),g=M.pageDraft(page,cat.page(doc,page)).procedures.find(p=>p.number===n);A.equal(g.ownerSourceSHA,owner);const text=g.mark.text,mark={text,rect:g.mark.rect,numberMode:'custom',customNumber:n,observed:{source:'manual-pdf-source-reference',printedStep:n}};mark.observed.manualGeometry=C.teachingSnapshot(mark);const old=JSON.stringify(mark),expected=n+'. '+text.replace(new RegExp('^\\s*(?:(?:步驟|Step)\\s*)?'+n+'\\s*[:：]\\s*','iu'),'');A.notEqual(expected,n+'. '+text);A.equal(C.annotationActionText([mark],0),expected);A.equal(C.annotationLabelText([mark],0),expected);A.equal(JSON.stringify(mark),old);
  A.equal(C.annotationLabelText([{...mark,numberMode:'none'}],0),text,'removing generated numbering preserves literal source text');A.equal(C.annotationLabelText([{...mark,customNumber:n+100}],0),(n+100)+'. '+text,'user changed number does not rewrite the original step ID');
 }
});
test('unrelated numeric data and manually authored labels are never stripped',()=>{
 const mark={text:'6.6 nm 校正',numberMode:'custom',customNumber:6,observed:{source:'manual-pdf-source-reference',printedStep:6}};A.equal(C.annotationLabelText([mark],0),'6. 6.6 nm 校正');
 A.equal(C.annotationLabelText([{...mark,text:'步驟 7：閱讀畫面'}],0),'6. 步驟 7：閱讀畫面');
 A.equal(C.annotationLabelText([{...mark,text:'6: 自訂標籤',observed:{source:'visible-control'}}],0),'6. 6: 自訂標籤');
});
