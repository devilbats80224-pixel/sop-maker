// Source-only: exact current approved native rows and existing source photo
// metadata. Never reads PDF, regenerates images, or creates operation authority.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [packPath,actualDir,assetMapPath,outPath]=process.argv.slice(2);
const read=p=>JSON.parse(fs.readFileSync(p)),H=v=>crypto.createHash('sha256').update(v).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const root=path.join(__dirname,'..'),cat=read(path.join(root,'builtin-manual-pdf-source-drafts.json')),index=read(path.join(root,'builtin-manual-source-index.json')),knowledge=read(path.join(root,'builtin-equipment-photo-knowledge-index.json')),pack=read(packPath),assets=fs.statSync(assetMapPath).isDirectory()?fs.readdirSync(assetMapPath,{recursive:true}).filter(x=>x.endsWith('asset-map.json')).flatMap(x=>read(path.join(assetMapPath,x))):read(assetMapPath);
const plans=[
 ['foamtec-18',4,7,3,4,6,[[7,[5],219,'dda05fe1']],5],
 ['foamtec-30',2,3,9,10,11,[[1,[15],797,'e8f1fc6e']],10],
 ['foamtec-30',2,4,11,12,13,[[2,[16],1159,'fd3ce814']],10],
 ['foamtec-30',4,9,3,4,5,[[7,[11,12],301,null],[8,[13,14],318,null]],12],
 ['foamtec-35',2,5,13,14,15,[[1,[17],472,'8cbf9873'],[2,[18],487,'e7119cb9'],[3,[19],481,'868c94b8']],10],
 ['foamtec-35',2,6,15,16,null,[[4,[21],42,'efeda00a'],[5,[20],54,'dd522795']],6],
 ['foamtec-24',3,5,4,5,6,[[4,[8],154,'3afb6401']],8]
];
function rect(box,v){const [x,y,r,b]=box,m=v.transform;const q=[[x,y],[x,b],[r,y],[r,b]].map(([u,z])=>[(m[0]*u+m[2]*z+m[4])/v.width,(m[1]*u+m[3]*z+m[5])/v.height]);const l=Math.min(...q.map(x=>x[0])),t=Math.min(...q.map(x=>x[1])),rr=Math.max(...q.map(x=>x[0])),bb=Math.max(...q.map(x=>x[1]));assert.ok(l>=0&&t>=0&&rr<=1&&bb<=1&&rr>l&&bb>t);return [l,t,rr-l,bb-t];}
function bounds(u,v){assert.ok(u.boxes.length&&!u.boxes.some(b=>b.noOverlay));return u.boxes.map(b=>rect([b.x,b.y,b.x+b.w,b.y+b.h],v))}
const bottom=r=>r[1]+r[3],rMember=(p,n)=>{const r=p.rows.find(r=>r.ordinal===n);assert.ok(r);return {ordinal:n,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA};};
const groups=[];
for(const [id,pg,number,marker,action,next,figures,slide] of plans){
 const d=cat.documents.find(x=>x.id===id),p=d.pages[pg-1],raw=pack.find(x=>x.id===id),n=raw.nativeSkeleton[pg-1],si=index.sourceIndex.docs.find(x=>x.sourceId===id).pages[pg-1],actual=read(path.join(actualDir,id,'receipt.json')),current=actual.pages.find(x=>x.page===pg);
 assert.equal(d.sourceSHA,raw.rawSHA);assert.equal(si.nativeSourceSHA,p.nativeSourceSHA);assert.equal(H(JSON.stringify(n.units.map(x=>x.orig))),p.nativeSourceSHA);assert.equal(actual.edition,d.sourceSHA);assert.equal(current.nativeSourceSHA,p.nativeSourceSHA);assert.equal(actual.operationAuthority,false);
 assert.ok(/^Step\s*\d+:/i.test(n.units[marker].orig));assert.equal(+n.units[marker].orig.match(/\d+/)[0],number);const found=n.units[action].orig.match(/\bSee Fig(?:ure)?\.?\s*([\d,&\s]+)\)/i);assert.ok(found);assert.deepEqual(found[1].match(/\d+/g).map(Number),figures.map(x=>x[0]));
 const markerRow=rMember(p,marker),actionRow=rMember(p,action),row=p.rows.find(x=>x.ordinal===action);assert.equal(row.stepOwnerSHA,markerRow.sourceSHA);assert.equal(row.stepOwner,number);assert.ok(row.conceptRoles.includes('operation')||figures.every(([f,,op,a])=>a&&knowledge.observations.some(o=>o.sourceId===id&&o.sourceSHA===d.sourceSHA&&o.page===pg&&same(o.figures,[String(f)])&&o.actions.some(q=>q.ordinal===action&&q.sourceSHA===actionRow.sourceSHA&&q.targetSHA===actionRow.targetSHA))));
 const upper=Math.max(...bounds(n.units[action],n.view).map(bottom)),lower=next===null?1:Math.min(...bounds(n.units[next],n.view).map(r=>r[1]));assert.ok(lower>upper);
 const fdata=[];
 for(const [figure,ordinals,op,assetPrefix] of figures){
  const c=si.captions.find(x=>x.ordinal===ordinals[0]);assert.ok(c);assert.equal(c.printedFigures,String(figure));assert.equal(c.sourceSHA,rMember(p,ordinals[0]).sourceSHA);assert.ok(n.units[ordinals[0]].orig.match(new RegExp('^Fig\\s+'+figure+'\\s*:','i')));
  for(const ordinal of ordinals){assert.equal(H(n.units[ordinal].orig),rMember(p,ordinal).sourceSHA);for(const r of bounds(n.units[ordinal],n.view))assert.ok(r[1]>=upper&&bottom(r)<=lower,'caption outside exact physical source section');}
  const observation=assetPrefix?knowledge.observations.find(x=>x.sourceId===id&&x.sourceSHA===d.sourceSHA&&x.page===pg&&same(x.figures,[String(figure)])&&x.assetSHA.startsWith(assetPrefix)):null;
  if(assetPrefix){assert.ok(observation);assert.ok(observation.actions.some(a=>a.ordinal===action&&a.sourceSHA===actionRow.sourceSHA&&a.targetSHA===actionRow.targetSHA));assert.equal(observation.operationAuthority,false);}
  const prior=observation&&assets.find(a=>a.id===id&&a.page===pg&&a.assetSHA===observation.assetSHA&&a.sourceSHA===d.sourceSHA&&a.operatorIndex===op),native=si.assets.find(a=>a.operatorIndex===op);
  assert.ok(prior||native,id+':'+pg+' figure '+figure);if(prior&&native){assert.deepEqual(prior.sourceBox,native.box);assert.equal(prior.decodedRGBASHA,native.decodedRGBASHA);}
  const sourceRect=rect(prior?.sourceBox??native.box,n.view);assert.ok(sourceRect[1]>=upper&&bottom(sourceRect)<=lower,'photo outside exact physical source section');
  fdata.push({figure:String(figure),captionMembers:ordinals.map(o=>rMember(p,o)),operatorIndex:op,decodedRGBASHA:prior?.decodedRGBASHA??native.decodedRGBASHA,sourceRect,...(observation?{assetSHA:observation.assetSHA,reviewEvidenceSHA:observation.evidenceSHA}:{}),...(si.sourceInventorySHA?{sourceInventorySHA:si.sourceInventorySHA}:{} )});
 }
 // Full horizontal source section between real adjoining printed operations.
 // This retains caption boxes, leader paths and photos without an arbitrary
 // image crop ratio; the existing original page reference remains separate.
 const visual=path.join(actualDir,id,'native-visual','slide-'+String(slide).padStart(3,'0')+'.png');
 const actionBounds=[...bounds(n.units[marker],n.view),...bounds(n.units[action],n.view)],left=Math.min(...actionBounds.map(r=>r[0])),top=Math.min(...actionBounds.map(r=>r[1])),right=Math.max(...actionBounds.map(r=>r[0]+r[2])),end=Math.max(...actionBounds.map(bottom));
 const result={sourceId:id,edition:d.sourceSHA,page:pg,nativeSourceSHA:p.nativeSourceSHA,originalPageSHA:current.originalSHA,number,ownerSourceSHA:markerRow.sourceSHA,marker:markerRow,action:actionRow,actionRect:[left,top,right-left,end-top],figures:fdata,rect:[0,upper,1,lower-upper],visualReviewSHA:H(fs.readFileSync(visual)),sourceOnly:true,operationAuthority:false,automaticStore:false};
 groups.push({...result,evidenceSHA:H(JSON.stringify(result))});
}
const result={schema:'manual-current-native-figure-reference-registry-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,groups};fs.writeFileSync(outPath,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({groups:groups.length,figures:groups.reduce((n,g)=>n+g.figures.length,0),sha:H(fs.readFileSync(outPath))}));
