const test=require('node:test'),assert=require('node:assert/strict'),V=require('../local-vlm.js');
const images=[{sha:'a'.repeat(64),data:'a'},{sha:'b'.repeat(64),data:'b'}];
test('shared host must be exact HTTPS endpoint, authenticated, no redirects or credentials in URL, no image upload during probe',async()=>{
 for(const endpoint of ['http://example.test/sop-vlm/v1','https://user@host.test/sop-vlm/v1','https://host.test/sop-vlm/v1?token=x','https://host.test/other'])assert.throws(()=>V.privateHost({endpoint,token:'test-token',fetcher:()=>{throw Error('unexpected fetch')}}));
 const calls=[];const h=V.privateHost({endpoint:'https://host.test/sop-vlm/v1',token:'test-token',fetcher:async(u,o)=>{calls.push([u,o]);return {ok:true,json:async()=>({protocol:'sop-vlm-pair-v1',ready:true,qualified:true})}}});
 assert.equal(await h.probe(),true);assert.equal(calls.length,1);assert.equal(calls[0][1].body,undefined);assert.equal(calls[0][1].redirect,'error');assert.equal(calls[0][1].credentials,'omit');assert.equal(calls[0][1].headers.Authorization,'Bearer test-token');
 await assert.rejects(h.compare({images,options:[]}),/consent/);assert.equal(calls.length,1);
});
test('explicit pair-bound consent, accepted model observation is unverified and invalid host reply denied',async()=>{
 let answer={selected:[],observation:'觀察'},calls=0;
 const h=V.privateHost({endpoint:'https://host.test/sop-vlm/v1',token:'test-token',fetcher:async(u,o)=>{calls++;return {ok:true,json:async()=>o.method==='GET'?{protocol:'sop-vlm-pair-v1',ready:true,qualified:true}:answer}}});
 assert.equal(await h.probe(),true);h.authorize(images);await assert.rejects(h.compare({images:[...images].reverse(),options:[]}),/consent/);
 h.authorize(images);assert.deepEqual(await h.compare({images,options:[]}),{chosen:[],observation:'觀察'});await assert.rejects(h.compare({images,options:[]}),/consent/);
 h.authorize(images);answer={selected:['999']};await assert.rejects(h.compare({images,options:[]}),/unverified/);assert.equal(calls,3);
});
test('private host advertises bounded time without infinite wait or silent acceptance',async()=>{
 let seconds=420;const h=V.privateHost({endpoint:'https://host.test/sop-vlm/v1',token:'test-token',fetcher:async()=>({ok:true,json:async()=>({protocol:'sop-vlm-pair-v1',ready:true,qualified:true,maxPairSeconds:seconds})})});
 assert.equal(await h.probe(),true);assert.equal(h.maxPairSeconds,420);seconds=99999;assert.equal(await h.probe(),false);assert.equal(h.maxPairSeconds,90);
});
