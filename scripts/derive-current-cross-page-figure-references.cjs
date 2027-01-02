// Existing source-only approved legend and same-document figure relations.
// No generated photograph or screen; no model, OCR, PDF or renderer.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),A=require('node:assert/strict');
const [packPath,actualDir,out]=process.argv.slice(2),read=p=>JSON.parse(fs.readFileSync(p)),H=v=>crypto.createHash('sha256').update(v).digest('hex'),R=path.join(__dirname,'..');
const cat=read(path.join(R,'builtin-manual-pdf-source-drafts.json')),index=read(path.join(R,'builtin-manual-source-index.json')),knowledge=read(path.join(R,'builtin-equipment-photo-knowledge-index.json')),pack=read(packPath);
const groups=[];
function context(id,page,slide){
 const d=cat.documents.find(x=>x.id===id),p=d.pages[page-1],orig=pack.find(x=>x.id===id),n=orig.nativeSkeleton[page-1],si=index.sourceIndex.docs.find(x=>x.sourceId===id).pages[page-1],actual=read(path.join(actualDir,id,'receipt.json'));
 A.equal(d.sourceSHA,orig.rawSHA);A.equal(actual.edition,d.sourceSHA);A.equal(si.nativeSourceSHA,p.nativeSourceSHA);A.equal(H(JSON.stringify(n.units.map(x=>x.orig))),p.nativeSourceSHA);A.equal(actual.operationAuthority,false);
 const originalPageSHA=actual.pages.find(x=>x.page===page)?.originalSHA;A.ok(originalPageSHA);
 const rMember=ordinal=>{const r=p.rows.find(r=>r.ordinal===ordinal);A.ok(r);A.equal(H(n.units[ordinal].orig),r.sourceSHA);return {ordinal,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA};};
 const rect=box=>{const v=n.view,m=v.transform,[x,y,rr,bb]=box,q=[[x,y],[rr,y],[x,bb],[rr,bb]].map(([u,z])=>[(m[0]*u+m[2]*z+m[4])/v.width,(m[1]*u+m[3]*z+m[5])/v.height]);const l=Math.min(...q.map(x=>x[0])),t=Math.min(...q.map(x=>x[1])),r=Math.max(...q.map(x=>x[0])),b=Math.max(...q.map(x=>x[1]));return [l,t,r-l,b-t];};
 const union=rs=>{const l=Math.min(...rs.map(r=>r[0])),t=Math.min(...rs.map(r=>r[1])),r=Math.max(...rs.map(r=>r[0]+r[2])),b=Math.max(...rs.map(r=>r[1]+r[3]));return [l,t,r-l,b-t];};
 const textRect=o=>union(n.units[o].boxes.map(b=>rect([b.x,b.y,b.x+b.w,b.y+b.h])));
 const photo=(op,assetPrefix)=>{const a=si.assets.find(a=>a.operatorIndex===op),obs=knowledge.observations.find(q=>q.sourceId===id&&q.page===page&&q.sourceSHA===d.sourceSHA&&q.assetSHA.startsWith(assetPrefix));A.ok(a&&obs);A.equal(obs.operationAuthority,false);return {operatorIndex:op,assetSHA:obs.assetSHA,decodedRGBASHA:a.decodedRGBASHA,sourceRect:rect(a.box),reviewEvidenceSHA:obs.evidenceSHA};};
 return {d,p,n,rMember,rect,union,textRect,photo,source:{sourceId:id,edition:d.sourceSHA,page,nativeSourceSHA:p.nativeSourceSHA,originalPageSHA,sourceInventorySHA:si.sourceInventorySHA,visualReviewSHA:H(fs.readFileSync(path.join(actualDir,id,'native-visual','slide-'+String(slide).padStart(3,'0')+'.png'))),sourceOnly:true,operationAuthority:false,automaticStore:false}};
}
function add(g){groups.push({...g,evidenceSHA:H(JSON.stringify(g))});}
const u=context('kla-tencor-utah',3,22),v=context('kla-tencor-utah',5,25);
function link(ctx,ordinal,figure){const p=ctx.p.rows.find(r=>r.ordinal===ordinal);A.ok(p.stepOwnerSHA&&p.stepOwner);A.match(ctx.n.units[ordinal].orig,new RegExp('See Figure '+figure+'\\b','i'));return {page:ctx.p.page,nativeSourceSHA:ctx.p.nativeSourceSHA,number:p.stepOwner,ownerSourceSHA:p.stepOwnerSHA,action:ctx.rMember(ordinal)};}
const sample=u.photo(90,'a87a3548');A.match(u.n.units[3].orig,/^Figure 1, Sample Loading/);
add({...u.source,kind:'explicit-original-figure',number:'1',caption:u.rMember(3),figureRect:u.union([sample.sourceRect,u.textRect(3)]),assets:[sample],actions:[link(u,18,1)]});
const toolbar=v.photo(209,'6de7334c');A.match(v.n.units[18].orig,/^Figure 3, XY Toolbar/);
const upper=v.textRect(25),fig3Band=[0,upper[1]+upper[3],1,1-upper[1]-upper[3]];A.ok(toolbar.sourceRect[1]>=fig3Band[1]);A.ok(v.textRect(18)[1]>=fig3Band[1]);
add({...v.source,kind:'explicit-original-figure',number:'3',caption:v.rMember(18),figureRect:fig3Band,assets:[toolbar],actions:[19,20,23].map(o=>link(u,o,3))});
const f=context('foamtec-05',4,4),before=f.photo(37,'469faca8'),after=f.photo(43,'6da9e502');A.equal(f.n.units[6].orig,'BEFORE');A.equal(f.n.units[5].orig,'AFTER');A.ok(before.sourceRect[0]+before.sourceRect[2]<after.sourceRect[0]);A.ok(f.textRect(6)[0]>=before.sourceRect[0]&&f.textRect(6)[0]+f.textRect(6)[2]<=before.sourceRect[0]+before.sourceRect[2]);A.ok(f.textRect(5)[0]>=after.sourceRect[0]&&f.textRect(5)[0]+f.textRect(5)[2]<=after.sourceRect[0]+after.sourceRect[2]);
add({...f.source,kind:'manufacturer-label-comparison',figureRect:f.union([before.sourceRect,after.sourceRect,f.textRect(6),f.textRect(5)]),actions:[],labels:[{role:'before',member:f.rMember(6),rect:f.textRect(6),asset:before},{role:'after',member:f.rMember(5),rect:f.textRect(5),asset:after}]});
fs.writeFileSync(out,JSON.stringify({schema:'manual-current-cross-page-figure-reference-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,groups},null,2)+'\n');
console.log(JSON.stringify({groups:groups.length,actionRefs:groups.flatMap(x=>x.actions).length,sha:H(fs.readFileSync(out))}));
