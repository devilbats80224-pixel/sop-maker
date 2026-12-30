'use strict';
// Vision-only feature extraction. Source: Meta DINOv2 (Apache-2.0),
// ipsilondev/dinov2-small-onnx b5c7415ae507fcb621de3efac37c6ffa24eaa9e5,
// conversion lineage in docs/semantic-photo-reference.md. No model bytes in Git.
const fs=require('node:fs/promises'),crypto=require('node:crypto'),{spawn,execFileSync}=require('node:child_process'),os=require('node:os'),S=require('../semantic-photo.js');
const SHA=b=>crypto.createHash('sha256').update(b).digest('hex');
const decode=`import sys,io, warnings
from PIL import Image,ImageOps
import numpy as np
Image.MAX_IMAGE_PIXELS=16000000
warnings.simplefilter("error",Image.DecompressionBombWarning)
im=ImageOps.exif_transpose(Image.open(io.BytesIO(sys.stdin.buffer.read()))).convert('RGB')
a=np.asarray(im.resize((224,224),Image.Resampling.BILINEAR),dtype=np.float32)/255
a=(a-np.array([.485,.456,.406],dtype=np.float32))/np.array([.229,.224,.225],dtype=np.float32)
sys.stdout.buffer.write(a.transpose(2,0,1).astype('<f4').tobytes())`;
function preprocess(buffer,signal,python='python3'){return new Promise((ok,no)=>{if(signal?.aborted)return no(Error('cancelled'));const child=spawn(python,['-c',decode],{stdio:['pipe','pipe','ignore'],env:{...process.env,OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1'}}),chunks=[];let bytes=0,done=false;const finish=(e,v)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);e?no(e):ok(v);},cancel=()=>{child.kill('SIGKILL');finish(Error('cancelled'));},timer=setTimeout(cancel,10000);signal?.addEventListener('abort',cancel,{once:true});child.on('error',()=>finish(Error('decoder unavailable')));child.stdin.on('error',()=>{});child.stdout.on('data',b=>{bytes+=b.length;if(bytes>3*224*224*4)cancel();else chunks.push(b);});child.on('close',code=>{if(code||bytes!==3*224*224*4)return finish(Error('image decode failed'));const b=Buffer.concat(chunks),v=new Float32Array(3*224*224);for(let i=0;i<v.length;i++)v[i]=b.readFloatLE(i*4);finish(null,v);});child.stdin.end(buffer);});}
function availableMemory(){try{
 if(process.platform==='darwin'){const pressure=Number(execFileSync('/usr/sbin/sysctl',['-n','kern.memorystatus_vm_pressure_level'],{encoding:'utf8',timeout:800}).trim());return pressure===1?os.totalmem():0;}
 if(process.platform==='linux'){const fs=require('node:fs'),available=Number(fs.readFileSync('/proc/meminfo','utf8').match(/MemAvailable:\s+(\d+)/)?.[1])*1024;let cap=Infinity;try{const max=fs.readFileSync('/sys/fs/cgroup/memory.max','utf8').trim(),current=Number(fs.readFileSync('/sys/fs/cgroup/memory.current','utf8'));if(max!=='max')cap=Number(max)-current;}catch{}return Math.min(Number.isFinite(available)?available:os.freemem(),cap);}
 return os.freemem();
 }catch{return 0;}}
function createEncoder({modelFile,python='python3',runtime,decodeImage=preprocess,free=availableMemory,cacheSize=256,minFree=384*1024*1024}={}){
 if(typeof modelFile!=='string'||!modelFile||!Number.isInteger(cacheSize)||cacheSize<2||cacheSize>1024)throw Error('encoder configuration');
 const cache=new Map();let active=false;
 async function embedMany(images,{signal}={}){if(active)throw Error('encoder busy');if(!Array.isArray(images)||!images.length||images.length>2||images.some(x=>!Buffer.isBuffer(x.buffer)||!x.buffer.length||x.buffer.length>12*1024*1024||SHA(x.buffer)!==x.sha))throw Error('invalid image');active=true;let session;for(const i of images){if(cache.has(i.sha)){const d=cache.get(i.sha);cache.delete(i.sha);cache.set(i.sha,d);}}
 try{const missing=images.filter(x=>!cache.has(x.sha));if(missing.length){if(signal?.aborted||free()<minFree)throw Error('encoder unavailable');const model=await fs.readFile(modelFile);if(model.length!==25127916||SHA(model)!==S.modelSHA)throw Error('model digest mismatch');const ort=runtime||require('onnxruntime-node');session=await ort.InferenceSession.create(model,{executionProviders:['cpu'],intraOpNumThreads:2,interOpNumThreads:1,executionMode:'sequential'});for(const i of missing){if(cache.has(i.sha))continue;if(signal?.aborted||free()<minFree)throw Error('encoder unavailable');const data=await decodeImage(i.buffer,signal,python);if(signal?.aborted)throw Error('cancelled');const result=await session.run({pixel_values:new ort.Tensor('float32',data,[1,3,224,224])});if(signal?.aborted)throw Error('cancelled');const output=result.last_hidden_state;if(!output||output.dims.join(',')!=='1,257,384')throw Error('invalid encoder output');const vals=Array.from(output.data.slice(0,384)),norm=Math.hypot(...vals),d=S.descriptor({recipe:S.recipe,modelSHA:S.modelSHA,assetSHA:i.sha,vector:vals.map(v=>v/norm)},i.sha);cache.set(i.sha,d);while(cache.size>cacheSize)cache.delete(cache.keys().next().value);}}
 return images.map(i=>S.descriptor(cache.get(i.sha),i.sha));}finally{try{await session?.release();}finally{active=false;}}}
 async function checkReady(){try{if(active||free()<minFree)return false;const b=await fs.readFile(modelFile);return b.length===25127916&&SHA(b)===S.modelSHA;}catch{return false;}}
 return Object.freeze({embedMany,checkReady,get available(){return !active;}});
}
module.exports={createEncoder,preprocess};
