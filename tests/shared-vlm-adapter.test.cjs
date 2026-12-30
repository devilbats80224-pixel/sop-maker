const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),crypto=require('node:crypto'),{createAdapter,createInference}=require('../scripts/shared-vlm-adapter.cjs');
const ORIGIN='https://devilbats80224-pixel.github.io',TOKEN='t'.repeat(48);
const img=n=>{const b=Buffer.from([137,80,78,71,13,10,26,10,n]);return {sha:crypto.createHash('sha256').update(b).digest('hex'),data:'data:image/png;base64,'+b.toString('base64')};};
const images=[img(1),img(2)],body={images,options:[{id:'1',imageSHA:images[0].sha,kind:'control',text:'點選查詢',rect:{x:.1,y:.2,w:.15,h:.05}}]};
async function serve(server){await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port;}
function close(server){server.closeAllConnections();return new Promise(r=>server.close(r));}
test('shared adapter exact Pages origin, auth, preflight, qualification, bounded single pair and no fabricated coordinates',async()=>{
 let calls=0,release;const wait=new Promise(r=>release=r);const server=createAdapter({token:TOKEN,qualified:true,health:async()=>true,infer:async()=>{calls++;await wait;return {selected:['1'],observation:'畫面出現資料'};},minIntervalMs:0});const url=await serve(server),headers={Origin:ORIGIN,Authorization:'Bearer '+TOKEN,'Content-Type':'application/json'};
 const send=(suffix,init={})=>fetch(url+'/sop-vlm/v1/'+suffix,init);
 try{
  const pre=await send('compare',{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});assert.equal(pre.status,204);assert.equal(pre.headers.get('Access-Control-Allow-Origin'),ORIGIN);
  assert.equal((await send('status',{headers:{Origin:'https://foreign.test',Authorization:'Bearer '+TOKEN}})).status,403);
  assert.equal((await send('status',{headers:{Origin:ORIGIN}})).status,401);
  const st=await send('status',{headers});assert.equal(st.status,200);assert.equal((await st.json()).qualified,true);
  const first=send('compare',{method:'POST',headers,body:JSON.stringify(body)});for(let i=0;i<40&&!calls;i++)await new Promise(r=>setTimeout(r,5));assert.equal(calls,1);
  assert.equal((await send('compare',{method:'POST',headers,body:JSON.stringify(body)})).status,409);
  release();assert.deepEqual(await (await first).json(),{selected:['1'],observation:'畫面出現資料'});assert.equal(calls,1);
  assert.equal((await send('compare',{method:'POST',headers,body:JSON.stringify({...body,images:[{...images[0],sha:'a'.repeat(64)},images[1]]})})).status,400);
 }finally{release();await close(server);}
});
test('loopback llama request preserves exact two images and rejects invalid model answer',async()=>{
 let seen,answer={selected:['1'],observation:'狀態不同'};
 const backend=http.createServer(async(req,res)=>{let parts=[];for await(const c of req)parts.push(c);if(req.url==='/health'){res.end('{"status":"ok"}');return;}assert.equal(req.url,'/v1/chat/completions');seen=JSON.parse(Buffer.concat(parts));res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(answer)}}]}));});const base=await serve(backend);
 try{const a=createInference({base,model:'pinned-test'});assert.equal(await a.health(),true);const validated=require('../scripts/local-vlm-server.cjs').validateRequest(body);assert.deepEqual(await a.infer({validated}),answer);assert.deepEqual(seen.messages[0].content.filter(x=>x.type==='image_url').map(x=>x.image_url.url),images.map(x=>x.data));assert.equal(seen.model,'pinned-test');answer={selected:['2'],rect:{x:0}};await assert.rejects(a.infer({validated}),/unverified/);assert.throws(()=>createInference({base:'https://external.test',model:'x'}));}finally{await close(backend);}
});
test('unqualified adapter never invokes model, rejects wrong origin even for preflight',async()=>{let calls=0;const server=createAdapter({token:TOKEN,qualified:false,health:async()=>true,infer:async()=>{calls++;}});const url=await serve(server);try{const h={Origin:ORIGIN,Authorization:'Bearer '+TOKEN,'Content-Type':'application/json'};assert.equal((await (await fetch(url+'/sop-vlm/v1/status',{headers:h})).json()).qualified,false);assert.equal((await fetch(url+'/sop-vlm/v1/compare',{method:'POST',headers:h,body:JSON.stringify(body)})).status,503);assert.equal((await fetch(url+'/sop-vlm/v1/compare',{method:'OPTIONS',headers:{Origin:'https://foreign.test','Access-Control-Request-Method':'POST'}})).status,403);assert.equal(calls,0);}finally{await close(server);}});
test('abort releases bounded single inference and rate limit prevents immediate repeated compute',async()=>{
 let started=0,aborted=0,now=10000;
 const server=createAdapter({token:TOKEN,qualified:true,health:async()=>true,minIntervalMs:2000,clock:()=>now,infer:({signal})=>new Promise((resolve,reject)=>{started++;signal.addEventListener('abort',()=>{aborted++;reject(Error('cancelled'));},{once:true});})});
 const url=await serve(server),ctrl=new AbortController(),headers={Origin:ORIGIN,Authorization:'Bearer '+TOKEN,'Content-Type':'application/json'},send=signal=>fetch(url+'/sop-vlm/v1/compare',{method:'POST',headers,body:JSON.stringify(body),signal});
 try{const task=send(ctrl.signal);for(let i=0;i<60&&!started;i++)await new Promise(r=>setTimeout(r,5));assert.equal(started,1);ctrl.abort();await assert.rejects(task);for(let i=0;i<60&&!aborted;i++)await new Promise(r=>setTimeout(r,5));assert.equal(aborted,1);assert.equal((await send()).status,429);assert.equal(started,1);}
 finally{await close(server);}
});
