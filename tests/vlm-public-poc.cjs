// Isolated public feasibility test. No product assets, account or user files.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const modelId='HuggingFaceTB/SmolVLM2-256M-Video-Instruct',modelRev='9cda5c165b28c68a52e9bb542d2b89f0f6963709';
const modelSha={
 'config.json':'756cb7d37d7659c9d5a71c563f9d2530f9dd674ab7e909d8d0dd5b1a2d3e8317',
 'generation_config.json':'34835060c9f0f74d1acb456cc72ca32746d3843d9eb5f578f9cbffac1d2eb840',
 'preprocessor_config.json':'149e315d9410368e5491455bb06e0f763426e9e56cca731c13b24404a29b6374',
 'processor_config.json':'f3ad45028447b3562b4752be0d5916d6806c1ef589091a469608dcf0faa1737c',
 'special_tokens_map.json':'2dfea2a426162316ff1567c82bc6d36d9690cd9f90455f075c77daca78b45c60',
 'tokenizer.json':'5ece781dc8d2b2f3e2f289ca0ae50b17cfc27dd27bfe7971bb8241e0b964331a',
 'tokenizer_config.json':'8b262ec2acb7773caac7b1e59edf921671cdb4c7c815a9c714242540d3fcb531',
 'onnx/decoder_model_merged_q4.onnx':'ce4021b8e2242cbd4caac06b259e1b15e085c6a4b900af40f1e0abec7a6c6df2',
 'onnx/embed_tokens_int8.onnx':'e2cdc3690af5719c7463254f96c3b665a9e24add2a1fa6f594347d67a422710a',
 'onnx/vision_encoder_q4.onnx':'253d225bf96b6203118d16e57bb2890c2dc542dd989d484cb9541dc4d4ae719b'
};
const runtimeSha={'ort-wasm-simd-threaded.jsep.mjs':'08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9','ort-wasm-simd-threaded.jsep.wasm':'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39','transformers.min.js':'aa5002b70e789798da263f5f99c62bd3e8fcd0c119258a493c40c180648365fa'};
const publicApp={url:'https://raw.githubusercontent.com/devilbats80224-pixel/gas-detector-app/9ddac593b6a53f545f33e6e70aa3442575c14134/site/index.single.html',sha:'1e65ec9c7381cd4c6123bc8d1da80d36a8ed856990251dd6da6ddd6faf727b5b'};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=process.env.VLM_PROOF;
assert.ok(proof,'required isolated report directory');
const record={modelId,modelRev,license:'Apache-2.0',runtime:'Transformers.js 3.8.1 / ORT Web 1.22 dev 20250409-89f8206ba4',dtype:{embed_tokens:'int8',vision_encoder:'q4',decoder_model_merged:'q4'},outputs:[],downloads:[],networkExternal:[],renderMetrics:[]};
async function save(){await fs.writeFile(path.join(proof,'report.json'),JSON.stringify(record,null,2)+'\n');}
async function download(root,url,rel,digest){const t=Date.now(),res=await fetch(url,{signal:AbortSignal.timeout(120000)});assert.ok(res.ok,'public download '+rel+' HTTP '+res.status);const b=Buffer.from(await res.arrayBuffer());assert.equal(sha(b),digest,'exact bytes '+rel);const dst=path.join(root,rel);await fs.mkdir(path.dirname(dst),{recursive:true});await fs.writeFile(dst,b);record.downloads.push({file:rel,bytes:b.length,sha256:digest,ms:Date.now()-t});console.log('verified public download',rel,b.length);}
const pageJS=String.raw`import {env,AutoProcessor,AutoModelForVision2Seq,RawImage} from '/vendor/transformers.min.js';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/model/';env.useBrowserCache=true;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.wasmPaths='/vendor/';
let model,processor;
const modelId='HuggingFaceTB/SmolVLM2-256M-Video-Instruct';
window.initVLM=async()=>{const t=performance.now();const gpu=!!navigator.gpu;let adapter=false;try{adapter=!!(gpu&&await navigator.gpu.requestAdapter());}catch{}
processor=await AutoProcessor.from_pretrained(modelId,{local_files_only:true});const procMs=performance.now()-t;
model=await AutoModelForVision2Seq.from_pretrained(modelId,{device:'wasm',dtype:{embed_tokens:'int8',vision_encoder:'q4',decoder_model_merged:'q4'},local_files_only:true});
return {backend:'wasm',threads:1,webgpuAvailable:gpu,webgpuAdapter:adapter,processorMs:procMs,loadMs:performance.now()-t,cacheKeys:await caches.keys().catch(()=>[]),jsHeap:performance.memory?.usedJSHeapSize??null};};
window.inferVLM=async(files,instruction)=>{const t=performance.now();
const images=await Promise.all(files.map(f=>RawImage.read(new URL('/'+f,location.href).href)));
const messages=[{role:'user',content:[...images.map(()=>({type:'image'})),{type:'text',text:instruction}]}];
const prompt=processor.apply_chat_template(messages,{add_generation_prompt:true});
const inputs=await processor(prompt,images,{do_image_splitting:false});
const preprocessMs=performance.now()-t;
const out=await model.generate({...inputs,max_new_tokens:64,do_sample:false});
const output=processor.batch_decode(out.slice(null,[inputs.input_ids.dims.at(-1),null]),{skip_special_tokens:true})[0].trim();
return {rawOutput:output,preprocessMs,generationMs:performance.now()-t-preprocessMs,totalMs:performance.now()-t,inputDims:inputs.input_ids.dims,pixelDims:inputs.pixel_values?.dims,jsHeap:performance.memory?.usedJSHeapSize??null};};
window.readyVLM=true;
`;
function rss(){try{return execFileSync('ps',['-eo','rss,comm'],{encoding:'utf8'}).split('\n').filter(s=>/chrome-headless|chromium/.test(s)).reduce((n,s)=>n+Number(s.trim().split(/\s+/)[0]||0),0)*1024;}catch{return null;}}
(async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'sop-vlm-public-'));let browser,server;await fs.mkdir(proof,{recursive:true});try{
const started=Date.now();
const files=[...Object.entries(modelSha).map(([f,d])=>['https://huggingface.co/'+modelId+'/resolve/'+modelRev+'/'+f,'model/'+modelId+'/'+f,d]),...Object.entries(runtimeSha).map(([f,d])=>['https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'+f,'vendor/'+f,d]),[publicApp.url,'gas.html',publicApp.sha]];
// At most two simultaneous public downloads; one inference instance.
let next=0;await Promise.all([0,1].map(async()=>{for(;;){const i=next++;if(i>=files.length)return;await download(root,...files[i]);}}));record.downloadMs=Date.now()-started;await save();
await fs.writeFile(path.join(root,'runner.js'),pageJS);
await fs.writeFile(path.join(root,'index.html'),'<!doctype html><script type="module" src="/runner.js"></script>');
const mime={'.js':'application/javascript','.mjs':'application/javascript','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.html':'text/html;charset=utf-8','.onnx':'application/octet-stream'};
server=http.createServer(async(req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';const full=path.resolve(root,rel);assert.ok(full.startsWith(root+path.sep));const b=await fs.readFile(full);res.writeHead(200,{'Content-Type':mime[path.extname(rel)]||'application/octet-stream','Cache-Control':'public,max-age=3600','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Content-Security-Policy':"default-src 'self' blob: data:; connect-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:"});res.end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
browser=await chromium.launch({args:['--disable-dev-shm-usage','--no-sandbox']});const ctx=await browser.newContext({viewport:{width:1040,height:760},deviceScaleFactor:1,serviceWorkers:'block'});
await ctx.route(/^https?:/u,r=>{const u=r.request().url();if(u.startsWith(url))return r.continue();record.networkExternal.push({origin:new URL(u).origin,method:r.request().method()});return r.abort();});
const p=await ctx.newPage();await p.goto(url+'gas.html');await p.locator('#btnSearch').waitFor({state:'visible'});const gas=p.locator('#gasRow input').first();await gas.waitFor();
async function shot(name){const b=await p.screenshot({scale:'css'});await fs.writeFile(path.join(root,name),b);await fs.writeFile(path.join(proof,name),b);return sha(b);}
const shots=[];shots.push(await shot('gas-start.png'));await gas.fill('HNO3');shots.push(await shot('gas-entered.png'));await p.locator('#btnSearch').click();await p.waitForFunction(()=>document.querySelector('#resultGas').textContent.includes('HNO3'));record.actualGasUI=(await p.locator('#resultGas').innerText()).slice(0,2000);shots.push(await shot('gas-result.png'));assert.equal(new Set(shots).size,3);record.gasImageSHA=shots;console.log('actual public UI three states captured',record.actualGasUI);
const synth=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');const out=[];for(const assembled of [false,true]){g.fillStyle='#f5f6f8';g.fillRect(0,0,512,512);g.fillStyle='#ddd';g.fillRect(0,350,512,50);g.fillStyle='#1762c2';g.fillRect(assembled?176:95,250,160,100);g.fillStyle='#d52f2f';g.fillRect(assembled?176:310,assembled?150:250,160,100);out.push(c.toDataURL('image/png').split(',')[1]);}return out;});
for(const [i,b64] of synth.entries()){const n='objects-'+i+'.png',b=Buffer.from(b64,'base64');await fs.writeFile(path.join(root,n),b);await fs.writeFile(path.join(proof,n),b);}
await p.goto(url);await p.waitForFunction(()=>window.readyVLM===true,{},{timeout:25000});record.beforeRSS=rss();
record.load=await p.evaluate(()=>window.initVLM());record.afterLoadRSS=rss();await save();console.log('actual model init',JSON.stringify(record.load));
const q='Describe the visible changes between these images in order. State only what you can see, including any readable labels or codes. Do not guess missing steps; say unknown if you cannot read them.';
for(const [name,files] of [['gas',['gas-start.png','gas-entered.png','gas-result.png']],['objects',['objects-0.png','objects-1.png']],['reversed-objects',['objects-1.png','objects-0.png']],['warm-gas',['gas-start.png','gas-entered.png','gas-result.png']]]){const a=await p.evaluate(({files,q})=>window.inferVLM(files,q),{files,q});assert.equal(typeof a.rawOutput,'string');record.outputs.push({name,files,...a,processRSS:rss()});await save();console.log('RAW MODEL OUTPUT',name,JSON.stringify(a));}
assert.equal(record.networkExternal.length,0,'no external browser requests with model and images');assert.ok(record.outputs.every(x=>x.rawOutput.length>0),'model produced nonempty text on all actual invocations');record.complete=true;await save();
}finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await save();await fs.rm(root,{recursive:true,force:true});}})().catch(e=>{record.failure=String(e.stack||e);console.error('FIRST FAILED PHASE',record.failure);save().finally(()=>process.exitCode=1);});
