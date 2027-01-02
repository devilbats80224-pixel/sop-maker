'use strict';
const A=require('node:assert/strict');
// Geometry is checked against its own image or page, never against a fixed
// display size or percentage. Blank-background metrics are historical
// diagnostics only; they cannot establish whether the content is essential.
function guideAnnotation(img,a){
 const within=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>r[0]&&r[3]>r[1]&&r[2]<=img.width&&r[3]<=img.height;
 A.ok(typeof a.text==='string'&&a.text.trim(),'visible guide annotation text missing');
 A.ok(within(a.box)&&within(a.label),'guide target or label is outside actual source image');
 A.ok(Number.isFinite(a.font)&&a.font>0,'guide annotation has no visible typography');
}
function nativePictureLayout(slides,slideW,slideH){
 A.ok(slideW>0&&slideH>0);let total=0;
 for(const page of slides){const pics=[...page.matchAll(/<p:pic(?:\s[^>]*)?>[\s\S]*?<\/p:pic>/g)];const boxes=pics.map(m=>{const v=m[0].match(/<a:off x="(\d+)" y="(\d+)"[^>]*\/>\s*<a:ext cx="(\d+)" cy="(\d+)"[^>]*\/>/);A.ok(v,'actual native picture geometry missing');return v.slice(1).map(Number);});total+=boxes.length;
 for(const [i,[x,y,w,h]] of boxes.entries()){A.ok(w>0&&h>0&&x+w<=slideW&&y+h<=slideH,'native screenshot is clipped/outside slide');A.ok(boxes.slice(i+1).every(([a,b,c,d])=>x+w<=a||a+c<=x||y+h<=b||b+d<=y),'native screenshots cover each other');}
 }A.ok(total,'no actual native picture');
}
async function nativeWordPictures(zip,xml){
 const rels=await zip.file('word/_rels/document.xml.rels').async('string'),links=new Map([...rels.matchAll(/<Relationship Id="([^"]+)" Type="[^"]+\/image" Target="([^"]+)"\/>/g)].map(m=>m.slice(1))),ids=[...xml.matchAll(/<a:blip r:embed="([^"]+)"/g)].map(m=>m[1]);
 A.ok(ids.length,'Word contains no actual source figure');for(const id of ids){const name=links.get(id);A.ok(name&&zip.file('word/'+name),'Word source figure relationship is missing');A.ok((await zip.file('word/'+name).async('uint8array')).length>0,'Word source figure bytes missing');}
}
function associatedSourcePages(pages,sourceIds,rows){
 const known=new Set(sourceIds),shown=new Set();
 for(const page of pages){
  A.ok(!page.overflow&&page.images.length&&page.steps.length,'measured source page has overflow or lacks image/description');
  const local=new Set(page.images.map(im=>im.id));
  for(const im of page.images){A.ok(known.has(im.id)&&im.width>0&&im.height>0,'foreign or absent source figure geometry');shown.add(im.id);}
  for(const row of page.steps)A.ok(row.imageIds?.some(id=>local.has(id)),'description lacks its own source image');
 }
 A.deepEqual(shown,known,'source image roster changed');
 for(const [i,row] of rows.entries()){
  const parts=pages.flatMap(p=>p.steps.filter(r=>r.rowId===(row.rowId||'row:'+i)));
  A.ok(parts.length,'original description missing');
  A.equal(parts.map(r=>r.action).join(''),row.action);
  A.equal(parts.map(r=>r.result).join(''),row.result);
  A.ok(parts.every(r=>r.number===row.number&&r.imageIds.every(id=>row.imageIds.includes(id))),'source description ownership changed');
 }
}
module.exports={guideAnnotation,nativePictureLayout,nativeWordPictures,associatedSourcePages};
