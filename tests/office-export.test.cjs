const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs');
test('office exporter is local, callable and publishes all three editable/portable formats',()=>{
 const x=require('../office-export.js');
 assert.deepEqual(Object.keys(x.formats),['md','pptx','docx']);
 assert.equal(typeof x.generate,'function');
 assert.match(fs.readFileSync('index.html','utf8'),/id="export-format"/);
 assert.match(fs.readFileSync('scripts/build-pages.cjs','utf8'),/public-assets\.cjs/);assert.ok(require('../scripts/public-assets.cjs').includes('office-export.js'));
});
test('ordered logical groups include multiple contiguous media and text separately',()=>{
 const x=require('../office-export.js'), d={steps:[{title:'A',groupId:'g'},{title:'B',groupId:'g'},{kind:'text',title:'C'},{title:'D',groupId:'g'}]};
 assert.deepEqual(x.entries(d,{}).map(s=>[s.index,s.part,s.title]),[[1,1,'1．A（1/2）'],[1,2,'1．B（2/2）'],[2,1,'2．C'],[3,1,'3．D']]);
});
test('native PowerPoint outlines have deck-unique identities and explicit no-fill without altering geometry or original media',async()=>{
 const O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js'),z=new Zip();
 const outline='<p:sp><p:nvSpPr><p:cNvPr id="3" name="Shape 2"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="111" y="222"/><a:ext cx="333" cy="444"/></a:xfrm><a:prstGeom prst="rect"/><a:solidFill><a:srgbClr val="FFFFFF"><a:alpha val="0"/></a:srgbClr></a:solidFill><a:ln w="22860"><a:solidFill><a:srgbClr val="D00019"/></a:solidFill></a:ln></p:spPr></p:sp>';
 const slide=(ref)=>'<p:sld><p:cNvPr id="1" name=""/><p:cNvPr id="2" name="'+ref+'"/>'+outline+'<a:stCxn id="3" idx="0"/></p:sld>';
 z.file('ppt/slides/slide1.xml',slide('SOPRT_test_a_1'));z.file('ppt/slides/slide2.xml',slide('SOPRT_test_b_1'));z.file('ppt/slideMasters/slideMaster1.xml','<p:cNvPr id="19" name="Master"/>');z.file('ppt/media/image1.png',new Uint8Array([1,2,3]));const raw=await z.generateAsync({type:'uint8array'}),patched=await O.uniqueSlideObjects(raw,Zip),out=await Zip.loadAsync(patched);
 const texts=await Promise.all([1,2].map(i=>out.file('ppt/slides/slide'+i+'.xml').async('string'))),ids=texts.flatMap(t=>[...t.matchAll(/<p:cNvPr id="(\d+)"/g)].map(m=>m[1])),names=texts.flatMap(t=>[...t.matchAll(/<p:cNvPr id="\d+" name="([^"]*)"/g)].map(m=>m[1]));
 assert.equal(new Set(ids).size,6);assert.ok(ids.every(id=>Number(id)>19));assert.equal(new Set(names).size,6);assert.ok(names.includes('SOPRT_test_a_1')&&names.includes('SOPRT_test_b_1'));for(const t of texts){assert.match(t,/<a:off x="111" y="222"\/><a:ext cx="333" cy="444"\/>/);assert.match(t,/<a:noFill\/><a:ln w="22860">/);const shape=t.match(/<p:cNvPr id="(\d+)" name="SOP-S\d+-O3 Shape 2"/)[1];assert.ok(t.includes('<a:stCxn id="'+shape+'" idx="0"/>'));}
 assert.deepEqual(await out.file('ppt/media/image1.png').async('uint8array'),new Uint8Array([1,2,3]));assert.equal(await out.file('ppt/slideMasters/slideMaster1.xml').async('string'),'<p:cNvPr id="19" name="Master"/>');
});
