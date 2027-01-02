'use strict';
const{test}=require('node:test'),A=require('node:assert/strict'),crypto=require('node:crypto'),cat=require('../builtin-manual-pdf-source-drafts.json'),registry=require('../scripts/manual-current-cross-page-figure-references.json'),M=require('../manual-cross-page-figure-source-registry.js');
const h=s=>crypto.createHash('sha256').update(s).digest('hex'),doc=id=>structuredClone(cat.documents.find(d=>d.id===id)),redigest=g=>{const {evidenceSHA,...rest}=g;g.evidenceSHA=h(JSON.stringify(rest));};
test('explicit source figure references preserve one shared figure across actual native source actions and independently mapped before/after positions',()=>{
 const u=doc('kla-tencor-utah'),refs=M.resolve(registry,u,h);A.deepEqual(refs.map(x=>[x.number,x.page,x.actions.map(a=>a.number)]),[['1',3,['6.3.2']],['3',5,['6.3.3','6.3.4','6.4.1','7.1.1','7.4.1']]]);A.ok(refs.every(x=>x.operationAuthority===false));
 const f=doc('foamtec-05'),cmp=M.resolve(registry,f,h)[0];A.equal(cmp.kind,'manufacturer-label-comparison');A.deepEqual(cmp.labels.map(l=>[l.role,l.member.ordinal,l.asset.operatorIndex]),[['before',6,37],['after',5,43]]);A.deepEqual(cmp.actions,[]);
});
test('wrong/missing source relationship, altered target, exchanged state label or source asset are held',()=>{
 const u=doc('kla-tencor-utah');u.pages[2].rows.find(r=>r.ordinal===19).targetSHA='0'.repeat(64);A.deepEqual(M.resolve(registry,u,h).map(x=>x.number),['1']);
 const f=doc('foamtec-05'),r=structuredClone(registry),g=r.groups.find(x=>x.sourceId===f.id);[g.labels[0].rect,g.labels[1].rect]=[g.labels[1].rect,g.labels[0].rect];redigest(g);A.deepEqual(M.resolve(r,f,h),[]);
 const c=structuredClone(registry),j=c.groups.find(x=>x.sourceId===f.id);j.labels[0].asset.assetSHA='0'.repeat(64);A.deepEqual(M.resolve(c,f,h),[]);
});

test('current verified graph reuses that exact approved figure caption, never a generic photo label',()=>{const C=require('../builtin-manual-pdf-source-drafts.json'),M=require('../manual-pdf-draft.js'),H=require('../photo-reference.js').digestText,v=M.readCatalog(C,H);for(const [id,page,num,figures] of [['foamtec-03',2,3,['2']],['foamtec-03',3,4,['3']],['foamtec-07',6,12,['17','18','19']],['foamtec-07',14,24,['44','45']],['foamtec-08',3,7,['6']],['foamtec-13',6,11,['12']]]){const d=C.documents.find(x=>x.id===id),p=v.page(d,page),g=M.pageDraft(page,p).procedures.find(o=>o.number===num);for(const f of figures){const photo=g.crossPhotos.find(x=>x.figure===f),source=p.crossFigureProjection.find(x=>x.page===photo.sourcePage&&x.number===f);A.equal(photo.sourceCaption.split('\n').slice(0,C.targets[source.caption.targetSHA].split('\n').length).join('\n'),C.targets[source.caption.targetSHA],id+' Figure '+f+' exact source caption');A.ok(photo.sourceCaption);}}});
