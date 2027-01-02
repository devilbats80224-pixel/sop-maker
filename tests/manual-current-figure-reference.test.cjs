'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),crypto=require('node:crypto');
const M=require('../manual-figure-source-registry.js'),registry=require('../scripts/manual-current-figure-reference-registry.json'),cat=require('../builtin-manual-pdf-source-drafts.json');
const h=s=>crypto.createHash('sha256').update(s).digest('hex'),clone=x=>structuredClone(x),doc=id=>clone(cat.documents.find(d=>d.id===id));
const redigest=g=>{let {evidenceSHA,...rest}=g;g.evidenceSHA=h(JSON.stringify(rest));};
test('current explicit native figure action membership resolves all six groups eight true figures, not late extraction-step owner',()=>{
 let total=0,figures=0;
 for(const id of new Set(registry.groups.map(g=>g.sourceId))){const d=doc(id);if(id==="foamtec-35")d.pages[1].procedures=d.pages[1].procedures.filter(x=>x.number!==5);for(const pg of new Set(registry.groups.filter(g=>g.sourceId===id).map(g=>g.page))){const p=d.pages[pg-1],expected=registry.groups.filter(g=>g.sourceId===id&&g.page===pg),proof=M.project(registry,d,p,h);const actual=expected.filter(g=>p.procedures.some(q=>q.ownerSourceSHA===g.ownerSourceSHA));A.deepEqual(proof.groups,actual);total+=proof.groups.length;figures+=proof.groups.flatMap(g=>g.figures).length;for(const g of proof.groups){A.equal(proof.figureFor(g.ownerSourceSHA),g);for(const q of g.figures.flatMap(f=>f.captionMembers))A.ok(proof.captionOrdinals.has(q.ordinal));}}}
 A.equal(total,6);A.equal(figures,8);
 const heldDoc=doc("foamtec-35"),heldPage=heldDoc.pages[1];heldPage.procedures=heldPage.procedures.filter(x=>x.number!==5);const held=M.project(registry,heldDoc,heldPage,h);A.deepEqual(held.held.map(x=>x.number),[5]);A.deepEqual([...held.captionOrdinals].sort((a,b)=>a-b),[17,18,19,20,21]);
 const g=held.held[0];heldPage.procedures.push({number:5,ownerSourceSHA:g.ownerSourceSHA,rows:[13,14]});const admitted=M.project(registry,heldDoc,heldPage,h);A.deepEqual(admitted.groups.map(x=>x.number),[5,6]);A.equal(admitted.held.length,0);
 const d=doc('foamtec-30'),p=d.pages[1],r=M.project(registry,d,p,h);A.equal(r.figureFor(p.procedures.find(x=>x.number===5).ownerSourceSHA),null);A.deepEqual([...r.captionOrdinals],[15,16]);A.deepEqual(r.groups.map(x=>x.number),[3,4]);
 const q=M.project(registry,d,d.pages[3],h);A.equal(q.groups[0].number,9);A.deepEqual([...q.captionOrdinals],[11,12,13,14]);
});
test('changed source, target, caption, wrong owner, stale source digest or out-of-band figure are held without guessing',()=>{
 for(const alter of [d=>d.pages[1].nativeSourceSHA='0'.repeat(64),d=>d.pages[1].rows.find(r=>r.ordinal===10).targetSHA='0'.repeat(64),d=>d.pages[1].rows.find(r=>r.ordinal===15).sourceSHA='0'.repeat(64),d=>d.pages[1].procedures[0].rows=[9]]){const d=doc('foamtec-30');alter(d);A.deepEqual(M.resolve(registry,d,d.pages[1],h),[]);}
 for(const alter of [g=>g.ownerSourceSHA='0'.repeat(64),g=>g.figures[0].sourceRect=[0,0,1,1],g=>g.figures[0].captionMembers[0].targetSHA='0'.repeat(64),g=>g.operationAuthority=true]){const d=doc('foamtec-30'),r=clone(registry),g=r.groups.find(x=>x.sourceId===d.id&&x.page===2);alter(g);redigest(g);A.deepEqual(M.resolve(r,d,d.pages[1],h),[]);}
 const d=doc('foamtec-30'),r=clone(registry),g=r.groups.find(x=>x.sourceId===d.id&&x.page===2);g.figures[0].figure='999';A.deepEqual(M.resolve(r,d,d.pages[1],h),[]);d.sourceSHA='0'.repeat(64);A.deepEqual(M.resolve(registry,d,d.pages[1],h),[]);
});
