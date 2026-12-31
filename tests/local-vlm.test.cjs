const test=require('node:test'),assert=require('node:assert/strict'),V=require('../local-vlm.js');
const A='a'.repeat(64),B='b'.repeat(64),r={x:.1,y:.2,w:.15,h:.05},before={sha:A,ocrReading:{imageSHA:A,candidates:[{text:'輸入 1',rect:r,confidence:.99}]}},after={sha:B,ocrReading:{imageSHA:B,candidates:[{text:'HNO3',rect:r,confidence:.99}]}};
test('local VLM may only choose source-verified current options, never invent a dropdown or geometry',()=>{
 const candidates=V.makeOptions(before,after,[{imageSHA:A,key:'input',kind:'input',rect:r,text:'輸入 HNO3',evidence:'state-change',physicalControl:true},{imageSHA:B,key:'result',kind:'status',rect:r,text:'確認 HNO3 結果',evidence:'state-change',physicalControl:true},{imageSHA:'c'.repeat(64),key:'foreign',kind:'control',rect:r,text:'錯誤',evidence:'state-change'},{imageSHA:A,key:'visible',kind:'control',rect:r,text:'點選其他選項',evidence:'visible-control'}]);
 assert.deepEqual(candidates.map(x=>x.id),['1','2']);assert.equal(V.admitChoice({selected:['1'],description:'展開下拉選單'},candidates,A,B),null);
 assert.equal(V.admitChoice({selected:['3']},candidates,A,B),null);assert.equal(V.admitChoice({selected:['1']},candidates,B,A),null);
 assert.deepEqual(V.admitChoice({selected:['1','2']},candidates,A,B).map(x=>x.text),['輸入 HNO3','確認 HNO3 結果']);
 assert.deepEqual(V.admitChoice({selected:[]},candidates,A,B),[]);assert.equal(V.admitChoice({selected:['1','1']},candidates,A,B),null);
});
const {createServer,validateRequest,parseAnswer,runChild}=require('../scripts/local-vlm-server.cjs'),crypto=require('node:crypto'),http=require('node:http'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const fixtureImage=(byte)=>{const b=Buffer.from([137,80,78,71,13,10,26,10,byte]);return {sha:crypto.createHash('sha256').update(b).digest('hex'),data:'data:image/png;base64,'+b.toString('base64')};};
const pairRequest=()=>{const images=[fixtureImage(1),fixtureImage(2)];return {images,options:[{id:'1',imageSHA:images[0].sha,kind:'input',text:'輸入 HNO3',rect:r}]};};
test('input evidence must have stable unchanged anchors and an actual bounded field with visible new literal, not an inferred dropdown',()=>{
 const make=(sha,word)=>({sha,w:1000,h:800,ocrReading:{imageSHA:sha,candidates:[{text:word,rect:r,confidence:.99},...['氣體查詢','使用說明','查詢管理'].map((text,i)=>({text,rect:{x:.6,y:.1+i*.1,w:.13,h:.04},confidence:.99}))]}});
 const a=make(A,'輸入 1'),b=make(B,'HNO3'),field={x:.09,y:.19,w:.19,h:.08};
 assert.equal(V.verifiedPairInput(a,b,()=>null).length,0);const out=V.verifiedPairInput(a,b,()=>field);assert.equal(out.length,1);assert.match(out[0].text,/HNO3/);assert.doesNotMatch(out[0].text,/下拉|展開/);assert.deepEqual(out[0].rect,field);
 b.ocrReading.candidates.pop();assert.equal(V.verifiedPairInput(a,b,()=>field).length,0);
});
test('local server rejects foreign origin, model-invalid response and source hash mismatch; one request runs at a time',async()=>{
 const body=pairRequest();assert.equal(validateRequest(body).images.length,2);assert.throws(()=>validateRequest({...body,images:[{...body.images[0],sha:'a'.repeat(64)},body.images[1]]}));
 assert.equal(parseAnswer('other text {"selected":["9"]}',new Set(['1'])),null);assert.equal(parseAnswer('{"selected":["1"],"text":"dropdown"}',new Set(['1'])),null);
 assert.deepEqual(parseAnswer('{"selected":["1"]}',new Set(['1'])),{selected:['1']});
 const probe=http.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));let calls=0,release;const wait=new Promise(r=>release=r);
 const server=createServer({port,run:async()=>{calls++;await wait;return {selected:['1']};}});
 await new Promise(r=>server.listen(port,'127.0.0.1',r));const origin='http://127.0.0.1:'+port;
 try{
  const send=from=>fetch(origin+'/__local-vlm/compare',{method:'POST',headers:{'Content-Type':'application/json',Origin:from},body:JSON.stringify(body)});
  assert.equal((await send('https://example.invalid')).status,403);assert.equal(calls,0);
  assert.equal((await fetch(origin+'/private/model.gguf')).status,404);
  const first=send(origin);for(let i=0;i<30&&!calls;i++)await new Promise(r=>setTimeout(r,5));assert.equal(calls,1);
  assert.equal((await send(origin)).status,409);release();const response=await first;assert.deepEqual(await response.json(),{selected:['1']});assert.equal(calls,1);
 }finally{release();await new Promise(r=>server.close(r));}
});
test('bounded single child receives only exact pair and deletes temporary image data on cancellation',async()=>{
 const modelDir=await fs.mkdtemp(path.join(os.tmpdir(),'sop-vlm-test-')),ctrl=new AbortController();let child,called=0,childDir;
 const spawnFn=(cli,args,opts)=>{called++;childDir=opts.cwd;assert.equal(opts.shell,false);assert.equal(args[args.indexOf('--image')+1].split(',').length,2);child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{queueMicrotask(()=>child.emit('close',-15));return true;};return child;};
 try{const task=runChild({cli:'/test/llama',modelDir,signal:ctrl.signal,validated:validateRequest(pairRequest()),pressure:()=>({pressure:1,swap:0,free:8000}),spawnFn});
  for(let i=0;i<50&&!child;i++)await new Promise(r=>setTimeout(r,5));assert.ok(child);ctrl.abort();await assert.rejects(task,/cancelled/);assert.equal(called,1);assert.equal((await fs.readdir(modelDir)).length,0);await assert.rejects(fs.stat(childDir));
 }finally{await fs.rm(modelDir,{recursive:true,force:true});}
});
test('WebGPU capability is an observation, never inferred model readiness',async()=>{assert.deepEqual(await V.browserCapability({gpu:{requestAdapter:async()=>({})}}),{webgpu:true,qualifiedProvider:false});assert.deepEqual(await V.browserCapability({}),{webgpu:false,qualifiedProvider:false});});
test('provider-neutral observation with no OCR candidates never creates marks; unsupported provider is not inferred',async()=>{
 const images=[{sha:A},{sha:B}],options=[];
 assert.equal(V.createEvidenceProvider({kind:'browser',qualified:false,infer:async()=>({selected:[]})}),null);
 const p=V.createEvidenceProvider({kind:'local-helper',qualified:true,infer:async()=>({selected:[],observation:'零件從桌上移至盒內；照片看不出實際移動方法。'})});
 const r=await p.compare({images,options});assert.deepEqual(r.chosen,[]);assert.match(r.observation,/零件/);
 assert.deepEqual(parseAnswer('{"selected":[],"observation":"可見兩個不同狀態"}',new Set()),{selected:[],observation:'可見兩個不同狀態'});
 assert.throws(()=>validateRequest({...pairRequest(),options:[{id:'1'}]}));assert.equal(validateRequest({...pairRequest(),options:[]}).options.length,0);
});
test('legacy loopback editor serves the exact same public script and source catalog allowlist as Pages, never private paths',()=>{
 const {allowedAssets}=require('../scripts/local-vlm-server.cjs'),html=require('node:fs').readFileSync('index.html','utf8');
 assert.ok(Array.isArray(allowedAssets),'expected a shared exact public package allowlist, got missing local allowlist');
 for(const m of html.matchAll(/<script src="([^"]+)"/gu))assert.ok(allowedAssets.includes(m[1]),'missing public editor asset '+m[1]);
 for(const n of ['builtin-manual-knowledge-index.json','ui-form-reference-index.json','release.json'])assert.ok(allowedAssets.includes(n),'missing public source catalog '+n);
 assert.ok(!allowedAssets.some(n=>n.startsWith('private/')||n.includes('..')),'private/local model assets must never be served');
});
