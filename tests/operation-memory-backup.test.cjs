const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),B=require('../operation-memory-backup.js'),M=require('../operation-memory.js');
const doc={version:1,title:'Fixture',steps:[],trash:[],lexicon:[]};
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
test('complete backup includes all locally stored documents, case history, trusted public snapshot metadata without installing snapshots',async()=>{
 const assets=B.names.map(name=>({name,content:'public fixture '+name,sha:hash('public fixture '+name)})),extra=[{key:'other',document:{...doc,title:'Other saved document'}}],memory={schema:M.schema,records:[],disabledKeys:['public-key']},d=B.compose(doc,extra,memory,{release:null,assets,missing:[]},{activeId:'current-view'});
 const r=await B.inspect(d);assert.deepEqual(r.extras,extra);assert.deepEqual(r.memory,memory);assert.equal(r.view.activeId,'current-view');assert.ok(r.archive.assets.every(x=>!('content'in x)));assert.deepEqual(r.document,doc);
 const bad=structuredClone(d);bad.backupMeta.publicSnapshot.assets[0].content='tampered public snapshot';await assert.rejects(B.inspect(bad),/校驗不一致/);
 const badCount=structuredClone(d);badCount.backupMeta.counts.documents=1;await assert.rejects(B.inspect(badCount),/筆數不符/);
 const dup=structuredClone(d);dup.savedDocuments.push(dup.savedDocuments[0]);await assert.rejects(B.inspect(dup),/重複/);
});
test('older personal backups still restore without interpreting arbitrary embedded public data',async()=>{
 const r=await B.inspect(doc);assert.deepEqual(r.document,doc);assert.equal(r.memory,null);
});

test('complete backup from before formal guide knowledge still restores, but any other missing or untrusted asset stays rejected',async()=>{
 const legacy=B.names.filter(n=>!['builtin-formal-guide-knowledge-index.json','builtin-equipment-photo-knowledge-index.json'].includes(n)),assets=legacy.map(name=>({name,content:'old fixture '+name,sha:hash('old fixture '+name)})),d=B.compose(doc,[],null,{release:null,assets,missing:[]});
 assert.deepEqual((await B.inspect(d)).document,doc);const missing=structuredClone(d);missing.backupMeta.publicSnapshot.assets.pop();await assert.rejects(B.inspect(missing),/清單不完整/);
 const forged=structuredClone(d),content='{"operationAuthority":true}';forged.backupMeta.publicSnapshot.assets.push({name:'builtin-formal-guide-knowledge-index.json',content,sha:hash(content)});const inert=await B.inspect(forged);assert.ok(inert.archive.assets.every(x=>!('content'in x)));assert.deepEqual(inert.document,doc);const previous=B.compose(doc,[],null,{release:null,assets:B.names.filter(n=>n!=='builtin-equipment-photo-knowledge-index.json').map(name=>({name,content:'previous fixture '+name,sha:hash('previous fixture '+name)})),missing:[]});assert.deepEqual((await B.inspect(previous)).document,doc);
});
