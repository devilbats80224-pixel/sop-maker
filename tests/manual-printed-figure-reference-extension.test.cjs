'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),H=require('../photo-reference.js').digestText,C=require('../builtin-manual-pdf-source-drafts.json'),E=require('../scripts/manual-current-printed-figure-extension.json'),M=require('../manual-pdf-draft.js'),R=require('../scripts/derive-all-explicit-current-figure-references.cjs'),F=require('../scripts/derive-printed-figure-reference-extension.cjs');
const catalog=()=>M.readCatalog({...C,referencePrintedFigureExtension:E},H),doc=id=>C.documents.find(d=>d.id===id);
const draft=(v,id,page)=>M.pageDraft(page,v.page(doc(id),page));
const resign=o=>{const {evidenceSHA,...body}=o;o.evidenceSHA=H(JSON.stringify(body));};
test('explicit original parentheses without See, exact numeric ranges and source order, not captions or ambiguous decimal/suffix',()=>{
 const cp=require('node:child_process'),vm=require('node:vm'),old=/\b(?:see|refer\s+to|shown\s+in)\s+(?:the\s+)?fig(?:ure)?s?\.?\s*(\d+[a-z]?(?:\s*(?:,|&|and|[-–—]|to)\s*\d+[a-z]?)*)/gi;
 A.equal([...'(Fig 16-19)'.matchAll(old)].length,0); // Exact old failure.
 A.deepEqual(R.refs('(Fig 16-19)'),['16','17','18','19']);A.deepEqual(R.refs('(Figs. 24 & 25)'),['24','25']);A.deepEqual(R.refs('See Fig 5. 6 & 7'),['5','6','7']);A.deepEqual(R.refs('See Fig 8–10 and 13'),['8','9','10','13']);
 for(const s of ['Fig 3: printed caption','(Fig 3.14)','(Fig 8a–8b)','room 2 to 5','(Fig 4 is unknown)'])A.deepEqual(R.parentheticalRefs(s),[]);
 A.deepEqual(F.sourceSetLabel('物件 137（圖16–19左上）'),{operatorIndex:137,figures:['16','17','18','19'],position:'左上'});A.equal(F.sourceSetLabel('物件 137（附近照片）'),null);
});
test('real source product current TEL exact 2/4 original photo sets, no unverified figure or pretend individual photo numbers',()=>{
 const v=catalog(),p5=draft(v,'tel-rie-pc',5),a=p5.procedures.find(x=>x.number===9),b=p5.procedures.find(x=>x.number===10);
 A.deepEqual(a.crossPhotos.map(x=>x.figure),['16–19']);A.deepEqual(b.crossPhotos.map(x=>x.figure),['20–23']);A.ok(a.crossPhotos[0].sourceSet&&b.crossPhotos[0].sourceSet);A.equal(a.held,false);A.equal(b.held,false);
 const group=v.page(doc('tel-rie-pc'),5).crossFigureProjection.find(x=>x.number==='16–19');
 A.deepEqual(group.assets.map(a=>a.operatorIndex),[137,151,157,145]);A.deepEqual(group.assets.map(a=>a.sourcePosition),['左上','右上','左下','右下']);A.ok(group.assets.every(a=>!('figure' in a)));
 A.equal(M.cropPlans(p5).filter(x=>x.key===a.crossPhotos[0].key).length,1);
 const q=draft(v,'tel-rie-pc',3).procedures.find(x=>x.number===3);A.deepEqual(q.crossPhotos.map(x=>x.figure),['9–10']);
 for(const [pg,number] of [[2,1],[2,2],[6,11],[6,12]]){const g=draft(v,'tel-rie-pc',pg).procedures.find(x=>x.number===number);A.equal(g.held,true);A.deepEqual(g.crossPhotos,[]);A.match(g.note,/原圖與目前步驟關聯尚未完整核對/);}
});
test('source NOTE photos are distinct from actual action and exact original photo order and duplicate source asset preserved once',()=>{
 const v=catalog(),q=draft(v,'foamtec-03',4).procedures.find(x=>x.number===9),r=draft(v,'foamtec-34',4).procedures.find(x=>x.number===12);
 A.deepEqual(q.crossPhotos.map(x=>[x.figure,x.sourceNote]),[['5',false],['6',false],['7',false],['8',true],['9',true]]);A.deepEqual(r.photos.map(x=>x.figure),['5','6','7']);A.equal(new Set(r.photos.map(x=>x.assetSHA)).size,3);
});
test('forged asset position, incomplete source set, altered current action and wrong source scope held by exact extension',()=>{
 for(const change of [e=>{const g=e.groups.find(x=>x.number==='16–19');g.assets.reverse();resign(g);},e=>{const g=e.groups.find(x=>x.number==='16–19');g.assets.pop();resign(g);},e=>{const g=e.groups.find(x=>x.number==='16–19');g.actions[0].action.targetSHA='0'.repeat(64);resign(g);},e=>{e.scopes[0].ownerSourceSHA='0'.repeat(64);}]){
  const bad=structuredClone(E);change(bad);resign(bad);const {referenceCurrent374CommonSourceExtension,...prior}=C;A.throws(()=>M.readCatalog({...prior,referencePrintedFigureExtension:bad},H),/原廠明示圖號來源證據/);
 }
});
