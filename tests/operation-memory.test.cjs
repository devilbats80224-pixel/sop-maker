const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../operation-memory.js'),r=require('../guide-action-index.json').records[0];
const frame=f=>({sha:f.rawSHA,width:f.width,height:f.height});
const source={kind:'guide',id:r.sourceId,version:r.sourceCommit,evidence:[r.receiptSHA,r.guideSHA]};
const observation={source,before:frame(r.before),after:frame(r.after)};
const draft={...observation,action:r.sourceAction,result:r.observedResult};
function storage(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),raw:()=>Array.from(m.values()).join('')};}
test('real reviewed guide evidence only enters after explicit confirmation, survives saved JSON and exact lookups',()=>{
 const s=storage(),a=M.open(s);assert.equal(a.lookup(observation).status,'unknown');assert.throws(()=>a.confirm(draft),/確認/);
 const entry=a.confirm(draft,{confirmed:true});assert.equal(entry.revision,1);
 assert.equal(M.open(s).lookup(observation).record.action,draft.action);
 assert.equal(a.lookup({...observation,source:{...source,version:'0'.repeat(40)}}).status,'unknown');
 assert.equal(a.lookup({...observation,after:{...observation.after,sha:'e'.repeat(64)}}).status,'unknown');
 assert.equal(a.lookup({...observation,before:observation.after,after:observation.before}).status,'unknown');
 const b=M.open(storage());b.restore(a.backup(),{confirmed:true});assert.deepEqual(b.lookup(observation),a.lookup(observation));
});
test('conflicting drafts require revision and explicit confirmation; revocation persists and old backup cannot resurrect',()=>{
 const s=storage(),a=M.open(s),entry=a.confirm(draft,{confirmed:true}),old=a.backup();
 assert.throws(()=>a.confirm({...draft,action:'不同動作'},{confirmed:true}),/衝突/);
 assert.throws(()=>a.revise(entry.key,0,{action:'修正'},{confirmed:true}),/版本/);
 const updated=a.revise(entry.key,1,{action:'修正'},{confirmed:true});assert.equal(updated.revision,2);
 assert.throws(()=>a.restore(old,{confirmed:true}),/衝突/);
 assert.equal(a.lookup(observation).record.action,'修正');
 a.revoke(entry.key,2,{confirmed:true});assert.equal(M.open(s).lookup(observation).status,'revoked');
 assert.throws(()=>a.restore(old,{confirmed:true}),/衝突/);assert.equal(a.lookup(observation).status,'revoked');
});
test('malformed data and unreviewed imports cannot add cases; no raw images or network references persisted',()=>{
 const s=storage(),a=M.open(s);assert.throws(()=>a.confirm({...draft,action:'',result:'未知'},{confirmed:true}),/內容/);
 assert.throws(()=>a.confirm({...draft,source:{...source,evidence:[]}},{confirmed:true}),/來源/);
 a.confirm({...draft,rawImage:'data:image/png;base64,PRIVATE'},{confirmed:true});
 assert.ok(!s.raw().includes('PRIVATE'));assert.throws(()=>M.open(storage()).restore(a.backup()),/確認/);
 const broken=JSON.parse(JSON.stringify(a.backup()));broken.records[0].history[0].revision=9;
 assert.throws(()=>M.open(storage()).restore(broken,{confirmed:true}),/版本/);
});
test('unfamiliar same-source frame only returns candidate reference; not automatic result; revoked and wrong-version omitted',()=>{
 const a=M.open(storage()),entry=a.confirm(draft,{confirmed:true});
 const q={...observation,after:{...observation.after,sha:'e'.repeat(64)},text:'HTML'};
 assert.equal(a.lookup(q).status,'unknown');const hits=a.candidates(q);assert.equal(hits.length,1);assert.equal(hits[0].authority,'candidate-only');assert.equal(hits[0].anchorMatches,1);
 assert.deepEqual(a.candidates({...q,source:{...source,version:'new'}}),[]);
 a.revoke(entry.key,1,{confirmed:true});assert.deepEqual(a.candidates(q),[]);
});
test('independently imported exact local pair resolves from original bytes; changed second frame gives one candidate not learned result',()=>{
 const a=M.open(storage()),first={sha:r.before.rawSHA,w:r.before.width,h:r.before.height},second={sha:r.after.rawSHA,w:r.after.width,h:r.after.height};
 const q=M.pairObservation(first,second);a.confirm({...q,action:draft.action,result:draft.result},{confirmed:true});
 assert.equal(a.lookup(M.pairObservation({...first,id:'different document'},{...second,id:'new step'})).status,'confirmed');
 const novel=M.pairObservation(first,{...second,sha:'e'.repeat(64)});assert.equal(a.lookup(novel).status,'unknown');assert.equal(a.candidates(novel)[0].authority,'candidate-only');
});
test('two open handles see corrected persisted version; returned records and backup cannot secretly mutate case',()=>{
 const s=storage(),a=M.open(s),b=M.open(s),entry=a.confirm(draft,{confirmed:true});
 const qr=b.lookup(observation);qr.record.action='tampered';b.backup().records[0].history[0].action='tampered';
 assert.equal(b.lookup(observation).record.action,draft.action);
 a.revise(entry.key,1,{action:'new'},{confirmed:true});assert.equal(b.lookup(observation).record.action,'new');
});
test('formal guide revision must still match; generic source context selected only from currently shipped profile',()=>{
 const a=M.open(storage()),pair={before:{sha:r.before.rawSHA,w:r.before.width,h:r.before.height},after:{sha:r.after.rawSHA,w:r.after.width,h:r.after.height},guide:{record:r}};
 const q=M.resolvePair(a,pair);a.confirm({...q.observation,action:draft.action,result:draft.result},{confirmed:true});
 assert.equal(M.resolvePair(a,pair).lookup.status,'confirmed');assert.equal(M.resolvePair(a,{...pair,guide:{record:{...r,sourceCommit:'a'.repeat(40)}}}).lookup.status,'unknown');
 const g={...pair,guide:null},profile={id:'test',sourceCommit:'a'.repeat(40),sourceSHA:'c'.repeat(64),forms:[{id:'query'}]},row={source:'test/query',sourceCommit:profile.sourceCommit};
 const fresh=M.resolvePair(a,g,[profile],row);assert.equal(fresh.observation.source.id,'test/query');a.confirm({...fresh.observation,action:draft.action,result:draft.result},{confirmed:true});
 assert.equal(M.resolvePair(a,g,[profile]).lookup.status,'confirmed');assert.equal(M.resolvePair(a,g,[{...profile,sourceCommit:'b'.repeat(40)}]).lookup.status,'unknown');
 const local=M.pairObservation(g.before,g.after);a.confirm({...local,action:'another',result:'different'},{confirmed:true});assert.equal(M.resolvePair(a,g,[profile]).lookup.status,'ambiguous');
});
test('confirmed pair stores only pair-associated mark geometry, optional text style and no image bytes; malformed geometry rejected',()=>{
 const a=M.open(storage()),pair={key:'pair',before:{marks:[{kind:'box',text:'按鈕',rect:{x:.1,y:.2,w:.3,h:.1},label:null,fontSize:.04,observed:{batchPairKey:'pair'}},{kind:'box',text:'他處',rect:{x:.1,y:.4,w:.2,h:.1},label:null,observed:{batchPairKey:'different'}}]},after:{marks:[]}};
 const marks=M.collectMarks(pair);assert.equal(marks.length,1);assert.equal(marks[0].fontSize,.04);
 a.confirm({...draft,marks},{confirmed:true});assert.deepEqual(a.lookup(observation).record.marks,marks);
 assert.throws(()=>M.open(storage()).confirm({...draft,marks:[{...marks[0],rect:{x:2,y:0,w:1,h:1}}]},{confirmed:true}),/座標/);
});
test('apply confirmed geometry and source text only to same ordered original frames; edited mark not overwritten or duplicated',()=>{
 const A=require('../operation-memory-apply.js'),a=M.open(storage()),pair={key:'new',basis:'generic-v2:end',kind:'generic',before:{id:'a',sha:observation.before.sha,w:observation.before.width,h:observation.before.height,marks:[]},after:{id:'b',sha:observation.after.sha,w:observation.after.width,h:observation.after.height,marks:[]}};
 const marks=[{frame:'before',kind:'box',text:'選擇文件',rect:{x:.1,y:.1,w:.2,h:.1},label:null}];
 const record=a.confirm({...draft,marks},{confirmed:true});
 assert.equal(A.row(pair,record).status,'memory-confirmed');assert.equal(A.applyMarks(pair,record),1);assert.equal(pair.before.marks[0].text,'選擇文件');pair.before.marks[0].text='使用者修正';
 assert.equal(A.applyMarks(pair,record),0);assert.equal(pair.before.marks[0].text,'使用者修正');assert.throws(()=>A.row({...pair,after:{...pair.after,sha:'d'.repeat(64)}},record),/原圖不符/);
 const d={batchReview:[A.row(pair,record)]};assert.equal(A.revokeRows(d,record.key),true);assert.equal(d.batchReview[0].status,'held');assert.equal(d.batchReview[0].action,draft.action);
});
test('selected multiple cases revoke and recover atomically; permanent removal needs separate consent and revoked revision',()=>{
 const a=M.open(storage()),r1=a.confirm(draft,{confirmed:true}),q={...draft,after:{...draft.after,sha:'c'.repeat(64)}},r2=a.confirm(q,{confirmed:true});
 assert.throws(()=>a.revokeMany([{key:r1.key,revision:1},{key:r2.key,revision:9}],{confirmed:true}),/版本/);assert.equal(a.get(r1.key).status,'confirmed');
 const removed=a.revokeMany([{key:r1.key,revision:1},{key:r2.key,revision:1}],{confirmed:true});assert.equal(removed.length,2);
 a.recoverMany([{key:r1.key,revision:2}],{confirmed:true});assert.equal(a.get(r1.key).status,'confirmed');
 assert.throws(()=>a.purge([{key:r2.key,revision:2}],{confirmed:true}),/第二次/);
 assert.throws(()=>a.purge([{key:r1.key,revision:3}],{confirmed:true,permanent:true}),/已撤銷/);
 assert.equal(a.purge([{key:r2.key,revision:2}],{confirmed:true,permanent:true}),1);assert.equal(a.get(r2.key),null);
});
test('revoking one of two competing exact cases leaves the remaining confirmed source applicable; multiline authoring retained',()=>{
 const a=M.open(storage()),pair={before:{sha:r.before.rawSHA,w:r.before.width,h:r.before.height},after:{sha:r.after.rawSHA,w:r.after.width,h:r.after.height}},profile={id:'test',sourceCommit:'a'.repeat(40),sourceSHA:'c'.repeat(64),forms:[{id:'query'}]},q=M.resolvePair(a,pair,[profile],{source:'test/query',sourceCommit:profile.sourceCommit}),local=M.pairObservation(pair.before,pair.after);
 const one=a.confirm({...q.observation,action:'先輸入\n再查詢',result:'已顯示\n注意結果'},{confirmed:true}),two=a.confirm({...local,action:'不同',result:'另一結果'},{confirmed:true});
 assert.equal(M.resolvePair(a,pair,[profile]).lookup.status,'ambiguous');a.revoke(two.key,1,{confirmed:true});const selected=M.resolvePair(a,pair,[profile]);assert.equal(selected.lookup.record.key,one.key);assert.equal(selected.lookup.record.action,'先輸入\n再查詢');
});
test('appending a following screenshot does not remove remembered before/after case row or unedited red marks',()=>{
 const B=require('../batch-evidence.js'),a=M.open(storage()),A=require('../operation-memory-apply.js');
 const pair={before:{id:'a',kind:'image',sha:observation.before.sha,w:observation.before.width,h:observation.before.height,note:'',marks:[]},after:{id:'b',kind:'image',sha:observation.after.sha,w:observation.after.width,h:observation.after.height,note:'',marks:[]},basis:'generic-v2:end',kind:'generic'};pair.key=B.key(pair.before,pair.after);
 const rec=a.confirm({...draft,marks:[{frame:'before',kind:'box',text:'已記住',rect:{x:.1,y:.1,w:.2,h:.1},label:null}]},{confirmed:true});A.applyMarks(pair,rec);
 const d={steps:[pair.before,pair.after,{id:'c',kind:'image',sha:'c'.repeat(64),w:100,h:100,note:'',marks:[]}],batchReview:[A.row(pair,rec)]};B.prune(d);assert.equal(d.batchReview.length,1);assert.equal(d.steps[0].marks.length,1);
 d.steps.splice(1,1);B.prune(d);assert.equal(d.batchReview.length,0);assert.equal(d.steps[0].marks.length,0);
});
test('source state transitions retain exact versioned confirmation scope, deduplicated by topic',()=>{
 const a=M.open(storage()),pair={before:{sha:r.before.rawSHA,w:r.before.width,h:r.before.height},after:{sha:r.after.rawSHA,w:r.after.width,h:r.after.height}},profile={id:'gas-state',sourceCommit:'a'.repeat(40),sourceSHA:'c'.repeat(64),transitions:[{topic:'recycle'},{topic:'recycle'},{topic:'photos'}]},row={source:'gas-state/recycle',sourceCommit:profile.sourceCommit};
 const resolved=M.resolvePair(a,pair,[profile],row);assert.equal(resolved.observation.source.id,row.source);assert.equal(M.pairSources(pair,[profile]).filter(x=>x?.id===row.source).length,1);
 a.confirm({...resolved.observation,action:'還原資料',result:'確認已恢復實際資料'},{confirmed:true});assert.equal(M.resolvePair(a,pair,[profile]).lookup.status,'confirmed');assert.equal(M.resolvePair(a,pair,[{...profile,sourceCommit:'b'.repeat(40)}]).lookup.status,'unknown');
});
test('promoted exact guide sources retain pre-existing local confirmed operations',()=>{
 const a=M.open(storage()),r2=require('../guide-action-index.json').records.find(x=>x.sourceId==='gas-detector-app/desktop'),pair={before:{sha:r2.before.rawSHA,w:r2.before.width,h:r2.before.height},after:{sha:r2.after.rawSHA,w:r2.after.width,h:r2.after.height}},q=M.resolvePair(a,pair);
 const saved=a.confirm({...q.observation,action:'我已核對的操作',result:'我已核對的結果'},{confirmed:true});const promoted=M.resolvePair(a,{...pair,guide:{record:r2}});assert.equal(promoted.lookup.status,'confirmed');assert.equal(promoted.lookup.record.key,saved.key);
});
