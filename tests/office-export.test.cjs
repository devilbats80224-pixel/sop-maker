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
