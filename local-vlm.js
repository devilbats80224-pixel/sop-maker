// Selection only. The model cannot author geometry or action/result wording
// that does not already have independently observed screenshot evidence.
(function(root){
 'use strict';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
 const rect=r=>r&&['x','y','w','h'].every(k=>Number.isFinite(r[k]))&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1.00001&&r.y+r.h<=1.00001;
 const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=300;
 const rows=s=>s?.ocrReading?.imageSHA===s.sha?s.ocrReading.candidates.filter(r=>text(r.text)&&rect(r.rect)&&r.confidence>=.65):[];
 const near=(a,b)=>Math.abs(a.x-b.x)<.025&&Math.abs(a.y-b.y)<.025;
 const norm=x=>x.replace(/\s+/gu,'');
 function verifiedPairInput(before,after,fieldFor){
  if(!before||!after||before.w!==after.w||before.h!==after.h||!hex(before.sha)||!hex(after.sha)||before.sha===after.sha||typeof fieldFor!=='function')return [];
  const a=rows(before),b=rows(after),same=a.filter(x=>b.some(y=>near(x.rect,y.rect)&&norm(x.text)===norm(y.text)));
  if(same.length<3)return [];
  const found=[];
  for(const x of a){
   if(!/^輸入(?:[0-9]{0,2}|[\p{Script=Han}]{1,15})$/u.test(norm(x.text)))continue;
   const field=fieldFor(x.rect);if(!rect(field))continue;
   const contained=y=>y.rect.x>=field.x-.008&&y.rect.y>=field.y-.008&&y.rect.x+y.rect.w<=field.x+field.w+.008&&y.rect.y+y.rect.h<=field.y+field.h+.008;
   const matches=b.filter(y=>contained(y)&&/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/u.test(norm(y.text))&&/\d/u.test(y.text)&&/[A-Za-z]/u.test(y.text)&&norm(y.text).length<=24);
   if(matches.length!==1||a.some(y=>contained(y)&&norm(y.text)===norm(matches[0].text)))continue;
   found.push({imageSHA:before.sha,key:before.sha+':pair-input:'+after.sha+':'+field.x+':'+field.y,kind:'input',rect:field,text:'輸入 '+norm(matches[0].text)+'（後一張畫面已顯示此值）',label:x.text,evidence:'state-change',physicalControl:true,requiresReview:true});
  }
  return found;
 }
 function makeOptions(before,after,proposals){
  if(!hex(before?.sha)||!hex(after?.sha)||before.sha===after.sha||!Array.isArray(proposals))return [];
  const seen=new Set(),out=[];for(const p of proposals){
   if(!p||![before.sha,after.sha].includes(p.imageSHA)||!text(p.key)||!text(p.text)||!rect(p.rect)||p.evidence!=='state-change'||!['control','input','status'].includes(p.kind)||p.kind!=='status'&&p.physicalControl!==true||seen.has(p.key))continue;
   seen.add(p.key);out.push(Object.freeze({...p,rect:Object.freeze({...p.rect}),id:String(out.length+1),beforeSHA:before.sha,afterSHA:after.sha}));if(out.length===12)break;
  }return out;
 }
 function admitChoice(value,options,beforeSHA,afterSHA){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).some(k=>!['selected','observation'].includes(k))||value.observation!==undefined&&(typeof value.observation!=='string'||value.observation.length>360)||!Array.isArray(value.selected)||value.selected.length>4||new Set(value.selected).size!==value.selected.length||!Array.isArray(options)||options.some(o=>o.beforeSHA!==beforeSHA||o.afterSHA!==afterSHA))return null;
  const selected=value.selected.map(id=>options.find(o=>o.id===id));return selected.some(x=>!x)?null:selected;
 }
 // Provider-neutral capability check. WebGPU presence is not a claim that a
 // particular multimodal model, quantization or device is qualified.
 async function browserCapability(nav=globalThis.navigator){
  try{if(!nav?.gpu?.requestAdapter)return {webgpu:false,qualifiedProvider:false};const adapter=await nav.gpu.requestAdapter();return {webgpu:!!adapter,qualifiedProvider:false};}catch{return {webgpu:false,qualifiedProvider:false};}
 }
 function createEvidenceProvider({infer,qualified=false,kind}={}){
  if(qualified!==true||typeof infer!=='function'||!['local-helper','browser','authorized-private'].includes(kind))return null;
  return Object.freeze({kind,async compare({images,options,signal}){
   if(!Array.isArray(images)||images.length!==2||!Array.isArray(options)||signal?.aborted)throw Error('invalid pair');
   const value=await infer({images,options,signal});if(signal?.aborted)throw Error('cancelled');
   const chosen=admitChoice(value,options,images[0].sha,images[1].sha);if(chosen===null)throw Error('unverified answer');
   return {chosen,observation:typeof value.observation==='string'?value.observation.trim():''};
  }});
 }
 const api={makeOptions,admitChoice,verifiedPairInput,browserCapability,createEvidenceProvider};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SopLocalVLM=api;
})(globalThis);
