const test=require('node:test'),assert=require('node:assert/strict'),{capacity,runSuites}=require('../scripts/run-browser-tests.cjs');
test('browser parallel capacity follows real CPU quota and available memory',()=>{
 assert.equal(capacity({cpu:8,memory:12*1024**3,quota:'200000 100000',memoryMax:'max'}),2);
 assert.equal(capacity({cpu:8,memory:12*1024**3,quota:'max 100000',memoryMax:String(4*1024**3),memoryCurrent:String(2*1024**3)}),1);
 assert.equal(capacity({cpu:4,memory:12*1024**3,quota:'max 100000',memoryMax:'max'}),4);
});
test('parallel independent browser suites run every case and preserve failing suite without dropping any',async()=>{
 const suites=['a','b','c','d','e'];let active=0,peak=0,seen=[];const rows=await runSuites(suites,{jobs:3,report:()=>{},runner:async suite=>{active++;peak=Math.max(peak,active);seen.push(suite);await new Promise(r=>setTimeout(r,10));active--;return {code:suite==='b'?1:0,output:'actual '+suite};}});
 assert.equal(peak,3);assert.deepEqual(seen,suites);assert.deepEqual(rows.map(x=>x.suite),suites);assert.deepEqual(rows.filter(x=>x.code!==0).map(x=>x.suite),['b']);
 await assert.rejects(runSuites(['a','a'],{runner:async()=>({code:0})}));
});
