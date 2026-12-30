// Isolated public feasibility test. No product assets, account or user files.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const modelId='llava-hf/llava-onevision-qwen2-0.5b-ov-hf',modelRev='74dd0bf867a4cda7950c17663794267c60cf4b40';
const modelSha={
  "chat_template.json": "2466d1704df30f0067f28d8e30e0190a1bf74e5b430942697af974d162a056bd",
  "config.json": "839a4fba0bd6949f0db22d4f840935cb0318f6ac28b29c9ce1a5b15735a4a740",
  "generation_config.json": "89dc53229f50b59570b6852056dafeac8116c458f1a748bff491b6d4d24d3b51",
  "preprocessor_config.json": "3644c108b9f0fa53e62ff422a9be6639642f0e64dab4a71f961c7911d4386384",
  "processor_config.json": "04e9899e93f2a412c94e153cab4081457c9a44defb3b2c0b9df673d42c42cdd0",
  "special_tokens_map.json": "f4f79e08d97f4d1c87f8d89264f525c8789da3b73b3bb55d1e12f692f41a7b1b",
  "tokenizer.json": "3c0ce3213b50ff38d8aa1e91136a2d2cb142a3f569246170872e439cb2a29d15",
  "tokenizer_config.json": "494a5592a446535be00acc531ccf7a53fd6c6c392c122d444c389160261572e0",
  "onnx/decoder_model_merged_q4.onnx": "76b912a695768539fd63a155ccf7ee4eeffeb7e82e56d008593c7577ac4e05c8",
  "onnx/embed_tokens_int8.onnx": "4b4dec69949d75a775d871c5e1dc3db6bd4fd6e8ceffb3deafe64e8f16a8323d",
  "onnx/vision_encoder_q4.onnx": "02509d861e604a9501f8a160b87ab1446e6e0d53e514cab483eafa7bacbd37ab"
};
const runtimeSha={'ort-wasm-simd-threaded.jsep.mjs':'08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9','ort-wasm-simd-threaded.jsep.wasm':'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39','transformers.min.js':'aa5002b70e789798da263f5f99c62bd3e8fcd0c119258a493c40c180648365fa'};
const publicApp={url:'https://raw.githubusercontent.com/devilbats80224-pixel/gas-detector-app/9ddac593b6a53f545f33e6e70aa3442575c14134/site/index.single.html',sha:'1e65ec9c7381cd4c6123bc8d1da80d36a8ed856990251dd6da6ddd6faf727b5b'};
const realPhotos=[{file:'real-object-a.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/a/ac/Build_a_paper_Airplane_step_1.JPG',sha:'0cd88667b13d1742b76d2437667dc48c51cbe87192cb27973b6b11f82bc584e9',attribution:'ABF, Build a paper Airplane step 1.JPG, Wikimedia Commons, CC BY-SA 3.0, original unchanged'},{file:'real-object-b.jpg',url:'https://upload.wikimedia.org/wikipedia/commons/3/35/Build_a_paper_Airplane_step_6.JPG',sha:'7da8f1be1e3aa983f1328f0a824c6ede945295a7f821e458e4f0617027e77616',attribution:'ABF, Build a paper Airplane step 6.JPG, Wikimedia Commons, CC BY-SA 3.0, original unchanged'}];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=process.env.VLM_PROOF;
assert.ok(proof,'required isolated report directory');
const record={modelId,modelRev,realPhotos,photoLicense:'https://creativecommons.org/licenses/by-sa/3.0/',license:'Apache-2.0',runtime:'Transformers.js 3.8.1 / ORT Web 1.22 dev 20250409-89f8206ba4',dtype:{embed_tokens:'int8',vision_encoder:'q4',decoder_model_merged:'q4'},outputs:[],downloads:[],networkExternal:[],renderMetrics:[]};
async function save(){await fs.writeFile(path.join(proof,'report.json'),JSON.stringify(record,null,2)+'\n');}
async function download(root,url,rel,digest){const t=Date.now(),res=await fetch(url,{signal:AbortSignal.timeout(120000)});assert.ok(res.ok,'public download '+rel+' HTTP '+res.status);const b=Buffer.from(await res.arrayBuffer());assert.equal(sha(b),digest,'exact bytes '+rel);const dst=path.join(root,rel);await fs.mkdir(path.dirname(dst),{recursive:true});await fs.writeFile(dst,b);record.downloads.push({file:rel,bytes:b.length,sha256:digest,ms:Date.now()-t});console.log('verified public download',rel,b.length);}
const pageJS=String.raw`import {env,AutoTokenizer,AutoImageProcessor,LlavaOnevisionForConditionalGeneration,RawImage} from '/vendor/transformers.min.js';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/model/';env.useBrowserCache=true;env.backends.onnx.wasm.numThreads=2;env.backends.onnx.wasm.wasmPaths='/vendor/';
let model,processor,tokenizer;
const modelId='llava-hf/llava-onevision-qwen2-0.5b-ov-hf';
window.initVLM=async()=>{const t=performance.now();const gpu=!!navigator.gpu;let adapter=false;try{adapter=!!(gpu&&await navigator.gpu.requestAdapter());}catch{}
tokenizer=await AutoTokenizer.from_pretrained(modelId,{local_files_only:true});processor=await AutoImageProcessor.from_pretrained(modelId,{local_files_only:true});const procMs=performance.now()-t;
model=await LlavaOnevisionForConditionalGeneration.from_pretrained(modelId,{device:'wasm',dtype:{embed_tokens:'int8',vision_encoder:'q4',decoder_model_merged:'q4'},local_files_only:true});
return {backend:'wasm',threads:2,webgpuAvailable:gpu,webgpuAdapter:adapter,processorMs:procMs,loadMs:performance.now()-t,cacheKeys:await caches.keys().catch(()=>[]),jsHeap:performance.memory?.usedJSHeapSize??null};};
window.inferVLM=async(files,instruction)=>{const t=performance.now();
const images=await Promise.all(files.map(f=>RawImage.read(new URL('/'+f,location.href).href)));
const vis=await processor(images);
if(vis.pixel_values.dims[0]!==images.length)throw Error('Expected independent pixel batch per image; actual '+JSON.stringify(vis.pixel_values.dims));
// This model's official processor_config sets 729 visual tokens per 384x384 image.
// Its pinned chat template emits all image placeholders before user text, then assistant marker.
// v3.8.1 generic processor does not expand all placeholders; explicit identical token expansion.
const prompt='<|im_start|>user '+'<image>'.repeat(729*images.length)+'\n'+instruction+'<|im_end|><|im_start|>assistant\n';
const txt=tokenizer(prompt);
const actual=Array.from(txt.input_ids.data).filter(x=>Number(x)===151646).length;
if(actual!==729*images.length)throw Error('Visual token count mismatch '+actual+' expected '+729*images.length);
const preprocessMs=performance.now()-t;
const out=await model.generate({...txt,...vis,max_new_tokens:32,do_sample:false});
const output=tokenizer.decode(out.slice(0,[txt.input_ids.dims.at(-1),null]),{skip_special_tokens:true}).trim();
return {rawOutput:output,preprocessMs,generationMs:performance.now()-t-preprocessMs,totalMs:performance.now()-t,inputDims:txt.input_ids.dims,pixelDims:vis.pixel_values.dims,imageTokens:actual,jsHeap:performance.memory?.usedJSHeapSize??null};};
window.readyVLM=true;
`;
function rss(){try{return execFileSync('ps',['-eo','rss,comm'],{encoding:'utf8'}).split('\n').filter(s=>/chrome-headless|chromium/.test(s)).reduce((n,s)=>n+Number(s.trim().split(/\s+/)[0]||0),0)*1024;}catch{return null;}}
(async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'sop-vlm-public-'));let browser,server;await fs.mkdir(proof,{recursive:true});try{
const started=Date.now();
const files=[...Object.entries(modelSha).map(([f,d])=>['https://huggingface.co/'+modelId+'/resolve/'+modelRev+'/'+f,'model/'+modelId+'/'+f,d]),...Object.entries(runtimeSha).map(([f,d])=>['https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'+f,'vendor/'+f,d]),[publicApp.url,'gas.html',publicApp.sha],...realPhotos.map(x=>[x.url,x.file,x.sha])];
// At most two simultaneous public downloads; one inference instance.
let next=0;await Promise.all([0,1].map(async()=>{for(;;){const i=next++;if(i>=files.length)return;await download(root,...files[i]);}}));record.downloadMs=Date.now()-started;for(const photo of realPhotos)await fs.copyFile(path.join(root,photo.file),path.join(proof,photo.file));await fs.writeFile(path.join(proof,'photo-attribution.txt'),realPhotos.map(p=>p.attribution+'\n'+p.url+'\nhttps://creativecommons.org/licenses/by-sa/3.0/').join('\n\n'));await save();
await fs.writeFile(path.join(root,'runner.js'),pageJS);
await fs.writeFile(path.join(root,'index.html'),'<!doctype html><script type="module" src="/runner.js"></script>');
const mime={'.js':'application/javascript','.mjs':'application/javascript','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.html':'text/html;charset=utf-8','.onnx':'application/octet-stream'};
server=http.createServer(async(req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';const full=path.resolve(root,rel);assert.ok(full.startsWith(root+path.sep));const st=await fs.stat(full);assert.ok(st.isFile());res.writeHead(200,{'Content-Type':mime[path.extname(rel)]||'application/octet-stream','Cache-Control':'public,max-age=3600','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Content-Security-Policy':"default-src 'self' blob: data:; connect-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:"});require('node:fs').createReadStream(full).pipe(res);}catch{res.writeHead(404).end();}});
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
for(const [name,files] of [['gas',['gas-start.png','gas-entered.png','gas-result.png']],['objects',['objects-0.png','objects-1.png']],['reversed-objects',['objects-1.png','objects-0.png']],['real-state',['real-object-a.jpg','real-object-b.jpg']],['real-reversed',['real-object-b.jpg','real-object-a.jpg']]]){const prompt=name.startsWith('real-')?'請依照片順序以繁體中文描述可見的物件狀態變化；不確定就說不確定，不推測沒有看到的動作。':q;const a=await p.evaluate(({files,q})=>window.inferVLM(files,q),{files,q:prompt});assert.equal(typeof a.rawOutput,'string');record.outputs.push({name,files,...a,processRSS:rss()});await save();console.log('RAW MODEL OUTPUT',name,JSON.stringify(a));}
assert.equal(record.networkExternal.length,0,'no external browser requests with model and images');assert.ok(record.outputs.every(x=>x.rawOutput.length>0),'model produced nonempty text on all actual invocations');record.complete=true;await save();
}finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await save();await fs.rm(root,{recursive:true,force:true});}})().catch(e=>{record.failure=String(e.stack||e);console.error('FIRST FAILED PHASE',record.failure);save().finally(()=>process.exitCode=1);});
