const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),L=require('../office-roundtrip-learning.js'),M=require('../operation-memory.js'),B=require('../batch-evidence.js'),T=require('../topic-layout.js');
const images=['before','after'].map((name,i)=>{const b=fs.readFileSync('tests/fixtures/hybrid-unseen-public/'+name+'.png');return{id:'real-'+i,kind:'image',title:'真實公開畫面',note:'',marks:[],sha:crypto.createHash('sha256').update(b).digest('hex'),w:b.readUInt32BE(16),h:b.readUInt32BE(20),data:'data:image/png;base64,'+b.toString('base64')};});
const pair={key:B.key(...images),kind:'generic',basis:'generic-v2:end',before:images[0],after:images[1],action:'改手冊名稱',result:'顯示 SOP1234'},row={key:pair.key,kind:pair.kind,basis:pair.basis,beforeId:images[0].id,afterId:images[1].id,status:'evidence-draft',action:pair.action,result:pair.result},doc={version:1,title:'私有修訂',steps:images,trash:[],batchReview:[row]};
doc.topicDrafts=T.draftTopics(doc);doc.topicDrafts[0].title='使用者修訂主題';doc.topicDrafts[0].edited=true;
const review={verifiedMedia:images.map(s=>s.id),manifest:{exportId:'export1'},revisionSHA:'a'.repeat(64)};
const storage=()=>{let x=null;return {getItem:()=>x,setItem:(_,v)=>x=v};};
test('plan a batch review with exact current source version, expected revision and Office file fingerprint; contradictory cases held',()=>{
 const memory=M.open(storage()),args={review,document:doc,cases:[pair],memory},p=L.plan(args);assert.equal(p.entries.length,1);assert.equal(p.entries[0].expectedRevision,null);assert.equal(p.entries[0].fields.provenance.fileSHA,review.revisionSHA);
 memory.confirm({...p.entries[0].observation,action:'已確認前版',result:'舊結果'},{confirmed:true});const update=L.plan(args);assert.equal(update.entries[0].expectedRevision,1);
 assert.equal(L.plan({...args,cases:[pair,{...pair,action:'另一動作'}]}).entries.length,0);
 assert.equal(L.plan({...args,review:{...review,verifiedMedia:[images[0].id]}}).held.length,1);
});
test('apply committed batch receipt preserves manually revised topic title, action/result and original images',()=>{
 const memory=M.open(storage()),p=L.plan({review,document:doc,cases:[pair],memory}),e=p.entries[0],record=memory.confirm({...e.observation,action:e.fields.action,result:e.fields.result},{confirmed:true}),revised=L.applyCommitted(doc,p.entries,[record]);
 assert.equal(revised.batchReview[0].status,'memory-confirmed');assert.equal(revised.topicDrafts[0].title,'使用者修訂主題');assert.deepEqual(revised.steps.map(s=>s.sha),images.map(s=>s.sha));
 assert.throws(()=>L.applyCommitted(doc,p.entries,[]),/數量/);
});

test('Office provenance follows exact revision only, later manual edits keep the file source solely in history',()=>{
 const memory=M.open(storage()),p=L.plan({review,document:doc,cases:[pair],memory}),e=p.entries[0],r=memory.confirm({...e.observation,...e.fields},{confirmed:true});
 assert.equal(r.provenance.fileSHA,review.revisionSHA);
 const second=memory.revise(r.key,r.revision,{action:'網頁內修改'},{confirmed:true});assert.equal(second.provenance,undefined);assert.equal(memory.backup().records[0].history[0].provenance.fileSHA,review.revisionSHA);
});
test('distinct text-only topic headings stay individually editable after unrelated Office revision',()=>{
 const d={version:1,title:'多頁',steps:[{id:'t1',kind:'text',title:'第一頁',note:'說明1',marks:[]},{id:'t2',kind:'text',title:'第二頁',note:'說明2',marks:[]}],trash:[]};d.topicDrafts=T.draftTopics(d);d.topicDrafts[1].title='第二頁新標題';
 assert.deepEqual(L.preserveTopics(d).topicDrafts.map(t=>t.title),['第一頁','第二頁新標題']);
});
test('explicitly confirmed pending result replaces stale topic row for that exact evidence',()=>{
 const revised=JSON.parse(JSON.stringify(doc)),memory=M.open(storage()),confirmed={...pair,action:'確認後新動作',result:'確認後實際結果'},p=L.plan({review,document:revised,cases:[confirmed],memory}),e=p.entries[0],r=memory.confirm({...e.observation,...e.fields},{confirmed:true});
 const out=L.applyCommitted(revised,p.entries,[r]);assert.equal(out.topicDrafts[0].steps[0].action,confirmed.action);assert.equal(out.topicDrafts[0].steps[0].result,confirmed.result);
});
