// Each browser suite has a separate process, ephemeral server and browser
// context. Run independent suites concurrently without skipping any required
// suite; retain per-suite capture paths and specific failure diagnostics.
const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const read=p=>{try{return fs.readFileSync(p,'utf8').trim()}catch{return ''}};
function capacity({cpu=os.availableParallelism(),memory=os.freemem(),quota=read('/sys/fs/cgroup/cpu.max'),memoryMax=read('/sys/fs/cgroup/memory.max'),memoryCurrent=read('/sys/fs/cgroup/memory.current')}={}){
 const [q,period]=quota.split(/\s+/).map(Number);if(Number.isFinite(q)&&q>0&&period>0)cpu=Math.min(cpu,q/period);
 if(Number(memoryMax)>0&&memoryCurrent!==''&&Number.isFinite(Number(memoryCurrent)))memory=Math.min(memory,Math.max(0,Number(memoryMax)-Number(memoryCurrent)));
 // One active browser suite can contain Chromium and WebKit sequentially.
 // Leave CPU and memory for the runner; this is capacity, not a test gate.
 return Math.max(1,Math.min(Math.floor(cpu),Math.floor(memory/(1.5*1024**3))));
}
async function runSuites(suites,{jobs=capacity(),runner=runOne,report=console.log}={}){
 if(!Array.isArray(suites)||!suites.length||new Set(suites).size!==suites.length)throw Error('Browser suite list must be nonempty and unique');
 const results=new Array(suites.length);let cursor=0;await Promise.all(Array.from({length:Math.min(jobs,suites.length)},async()=>{
  while(cursor<suites.length){const i=cursor++,suite=suites[i],started=Date.now();report('START '+suite);
   try{results[i]=await runner(suite)}catch(error){results[i]={code:1,signal:null,output:String(error)}}
   report((results[i].code===0?'PASS SUITE ':'FAIL SUITE ')+suite+(results[i].code===0?'':' expected exit 0, actual '+results[i].code+(results[i].signal?' signal '+results[i].signal:''))+' ('+(Date.now()-started)+'ms)\n'+results[i].output);
  }
 }));return results.map((r,i)=>({suite:suites[i],...r}));
}
function runOne(suite){
 return new Promise((resolve,reject)=>{
  const env={...process.env};if(env.SOP_MAKER_CAPTURE_DIR){env.SOP_MAKER_CAPTURE_DIR=path.join(env.SOP_MAKER_CAPTURE_DIR,path.basename(suite,'.cjs'));fs.mkdirSync(env.SOP_MAKER_CAPTURE_DIR,{recursive:true});}
  const p=spawn(process.execPath,[suite],{env,stdio:['ignore','pipe','pipe']});let output='';for(const s of [p.stdout,p.stderr])s.setEncoding('utf8').on('data',c=>{output+=c});p.on('error',reject);p.on('close',(code,signal)=>resolve({code:code??1,signal,output}));
 });
}
if(require.main===module){const suites=require('./browser-suites.json');const jobs=capacity();console.log('Browser suites: '+suites.length+', resource-adaptive parallel workers: '+jobs);runSuites(suites,{jobs}).then(results=>{const failed=results.filter(r=>r.code!==0);console.log('Browser suites finished: '+(results.length-failed.length)+'/'+results.length+' pass');for(const r of failed)console.error('FAIL SUITE '+r.suite+' expected exit 0, actual '+r.code+(r.signal?' signal '+r.signal:''));if(failed.length)process.exitCode=1;}).catch(error=>{console.error(error);process.exitCode=1;});}
module.exports={capacity,runSuites};
