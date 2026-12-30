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
 // An existing value may be edited without a literal "輸入" placeholder.
 // Require a different clearly read short value, the same actual outline,
 // and a stable separate field label next to that outline.
 function verifiedPairFieldEdit(before,after,fieldFor){
  if(!before||!after||before.w!==after.w||before.h!==after.h||before.sha===after.sha||typeof fieldFor!=='function')return [];
  const a=rows(before),b=rows(after),out=[];
  for(const y of b){const value=y.text.trim();if(!/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/u.test(value)||!/[A-Za-z]/u.test(value)||!/[0-9]/u.test(value)||y.confidence<.85||a.some(x=>near(x.rect,y.rect)&&norm(x.text)===norm(value)))continue;
   const old=a.filter(x=>near(x.rect,y.rect)&&x.text.trim().length<=40&&x.rect.w<=.27&&x.rect.h<=.12);if(old.length!==1)continue;
   const field=fieldFor(old[0].rect);if(!rect(field))continue;
   const within=r=>r.x>=field.x-.005&&r.y>=field.y-.005&&r.x+r.w<=field.x+field.w+.005&&r.y+r.h<=field.y+field.h+.005;if(!within(y.rect))continue;
   const labels=a.filter(x=>!within(x.rect)&&/^[\p{Script=Han}A-Za-z ]{2,24}$/u.test(x.text.trim())&&((x.rect.x+x.rect.w<=field.x+.004&&field.x-x.rect.x-x.rect.w<.12&&Math.abs(x.rect.y-field.y)<.035)||(x.rect.y+x.rect.h<=field.y+.004&&field.y-x.rect.y-x.rect.h<.045&&Math.abs(x.rect.x-field.x)<.04))&&b.some(z=>near(x.rect,z.rect)&&norm(x.text)===norm(z.text)));
   if(labels.length!==1||out.some(x=>near(x.rect,field)))continue;
   out.push({imageSHA:before.sha,key:before.sha+':field-edit:'+after.sha+':'+field.x+':'+field.y,kind:'input',rect:field,text:'將'+norm(labels[0].text)+'欄位設為 '+value+'（後一張畫面顯示此值）',label:labels[0].text,evidence:'state-change',physicalControl:true,requiresReview:true});
  }
  return out;
 }
 // OCR can merge a label, very wide input and adjacent status into one
 // line. Recover only the two small independently bounded regions in the
 // real before/after pixels; never promote the noisy raw value.
 function planFieldEditRepair(before,after,left,right,fieldBefore,fieldAfter){
  if(before.w!==after.w||before.h!==after.h||left.sha!==before.sha||right.sha!==after.sha||left.w!==right.w||left.h!==right.h)return null;
  const a=rows(before),b=after.ocrReading?.imageSHA===after.sha?after.ocrReading.candidates:[],out=[];
  const diff=r=>{let changed=0,total=0;const {w,h}=left;for(let j=Math.floor(r.y*h);j<Math.ceil((r.y+r.h)*h);j++)for(let k=Math.floor(r.x*w);k<Math.ceil((r.x+r.w)*w);k++){const i=(j*w+k)*4;total++;if(Math.max(Math.abs(left.rgba[i]-right.rgba[i]),Math.abs(left.rgba[i+1]-right.rgba[i+1]),Math.abs(left.rgba[i+2]-right.rgba[i+2]))>35)changed++;}return changed/Math.max(total,1);};
  for(const y of b){if(!rect(y.rect)||y.confidence<.35||y.confidence>=.85||y.rect.w>.22||!/^["'“”‘’\s]*[A-Z0-9][A-Za-z0-9 ._-]{1,39}$/u.test(y.text.trim())||!/[A-Za-z]/u.test(y.text)||!/[0-9]/u.test(y.text))continue;
   const old=fieldBefore(y.rect),now=fieldAfter(y.rect);if(!rect(old)||!rect(now)||Math.abs(old.x-now.x)>.008||Math.abs(old.y-now.y)>.008||Math.abs(old.h-now.h)>.008||Math.abs(old.w-now.w)>.04)continue;
   if(y.rect.x<now.x||y.rect.y<now.y||y.rect.x+y.rect.w>now.x+now.w||y.rect.y+y.rect.h>now.y+now.h)continue;
   const candidate=a.filter(x=>x.rect.x+x.rect.w<=old.x+.003&&old.x-x.rect.x-x.rect.w<.10&&Math.abs(x.rect.y-old.y)<.04&&x.rect.w<.15&&b.some(z=>near(x.rect,z.rect)&&norm(x.text)===norm(z.text)&&z.confidence>=.65));
   if(!candidate.length)continue;const lx=Math.max(0,Math.min(...candidate.map(x=>x.rect.x))-4/before.w),ly=Math.max(0,old.y+3/before.h),label={x:lx,y:ly,w:old.x-3/before.w-lx,h:old.h-6/before.h};
   const vx=Math.max(now.x+3/after.w,y.rect.x-4/after.w),vy=Math.max(now.y+3/after.h,y.rect.y-4/after.h),value={x:vx,y:vy,w:Math.min(now.x+now.w-4/after.w,y.rect.x+y.rect.w+8/after.w)-vx,h:Math.min(now.y+now.h-3/after.h,y.rect.y+y.rect.h+4/after.h)-vy};
   if(!rect(label)||!rect(value)||label.w*before.w>350||value.w*after.w>350||diff(label)>.012||diff(value)<.025)continue;
   out.push({field:old,label,value,key:'field-repair-'+before.sha+'-'+after.sha.slice(0,12)+'-'+Math.round(old.x*before.w)+':'+Math.round(old.y*before.h)});
  }
  return out.length===1?out[0]:null;
 }
 function admitFieldEditRepair(before,after,plan,labelRows,valueRows){
  if(!plan||!rect(plan.field)||!Array.isArray(labelRows)||!Array.isArray(valueRows))return null;
  const inside=(r,box)=>rect(r)&&r.x>=box.x-.002&&r.y>=box.y-.002&&r.x+r.w<=box.x+box.w+.002&&r.y+r.h<=box.y+box.h+.002;
  const label=labelRows.filter(r=>inside(r.rect,plan.label)&&r.confidence>=.65&&/^[\p{Script=Han}A-Za-z ]{2,24}$/u.test(r.text.trim())).sort((a,b)=>b.text.length-a.text.length)[0],value=valueRows.filter(r=>inside(r.rect,plan.value)&&r.confidence>=.78&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/u.test(r.text.trim())&&/[A-Za-z]/u.test(r.text)&&/[0-9]/u.test(r.text)).sort((a,b)=>b.confidence-a.confidence)[0];
  if(!label||!value)return null;
  return {imageSHA:before.sha,key:plan.key,kind:'input',rect:plan.field,text:'將'+norm(label.text)+'欄位設為 '+value.text.trim()+'（後一張畫面顯示此值）',label:label.text,evidence:'state-change',physicalControl:true,requiresReview:true};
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
  return Object.freeze({kind,async compare({images,options,signal,reference}){
   if(!Array.isArray(images)||images.length!==2||!Array.isArray(options)||signal?.aborted)throw Error('invalid pair');
   const value=await infer({images,options,signal,reference});if(signal?.aborted)throw Error('cancelled');
   const chosen=admitChoice(value,options,images[0].sha,images[1].sha);if(chosen===null)throw Error('unverified answer');
   return {chosen,observation:typeof value.observation==='string'?value.observation.trim():''};
  }});
 }
 // Authenticated private host only: credentials remain in this closure, no
 // persistent configuration, no image bytes in the capability probe.
 function privateHost({endpoint,token,fetcher=globalThis.fetch}={}){
  const u=new URL(endpoint);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/sop-vlm/v1'||typeof token!=='string'||!token.trim()||token!==token.trim()||/[\r\n]/u.test(token))throw Error('invalid private host');
  let ready=false,semanticReady=false,consent=null,semanticConsent=null,maxPairSeconds=90;
  const request=(suffix,method,signal,body)=>fetcher(u.href+'/'+suffix,{method,signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body}: {})});
  const pairKey=images=>Array.isArray(images)&&images.length===2&&images.every(x=>hex(x.sha))&&images[0].sha!==images[1].sha?images.map(x=>x.sha).join(':'):null;
  return Object.freeze({origin:u.origin,get maxPairSeconds(){return maxPairSeconds;},get semanticReady(){return semanticReady;},get vlmReady(){return ready;},async probe(signal){ready=false;semanticReady=false;maxPairSeconds=90;consent=null;semanticConsent=null;const r=await request('status','GET',signal);if(!r.ok)return false;const v=await r.json();ready=v?.protocol==='sop-vlm-pair-v1'&&v.ready===true&&v.qualified===true&&(v.maxPairSeconds===undefined||Number.isSafeInteger(v.maxPairSeconds)&&v.maxPairSeconds>=10&&v.maxPairSeconds<=480);semanticReady=v?.protocol==='sop-vlm-pair-v1'&&v.semanticReady===true;if(ready)maxPairSeconds=v.maxPairSeconds??90;return ready||semanticReady;},
   authorize(images,reference){const k=pairKey(images);consent=k?k+":"+JSON.stringify(reference??null):null;if(!consent||!ready)throw Error('host not ready');},revoke(){consent=null;semanticConsent=null;ready=false;semanticReady=false;},
   authorizeFeatures(images){semanticConsent=pairKey(images);if(!semanticConsent||!semanticReady)throw Error('feature host not ready');},
   async features({images,signal}){const key=pairKey(images),approved=semanticConsent;semanticConsent=null;if(!semanticReady||!key||key!==approved||signal?.aborted)throw Error('missing feature consent');const r=await request('features','POST',signal,JSON.stringify({images}));if(!r.ok)throw Error('feature host unavailable');const v=await r.json();if(v?.protocol!=='sop-photo-features-v1'||!Array.isArray(v.descriptors)||v.descriptors.length!==2)throw Error('invalid feature response');return v.descriptors.map((d,i)=>root.SopSemanticPhoto.descriptor(d,images[i].sha));},
   async compare({images,options,signal,reference}){const k=pairKey(images),approved=consent;consent=null;if(!ready||!k||k+':'+JSON.stringify(reference??null)!==approved||signal?.aborted)throw Error('missing pair consent');
    const provider=createEvidenceProvider({kind:'authorized-private',qualified:true,infer:async({images,options,signal,reference})=>{const body=JSON.stringify({images,options:options.map(({id,imageSHA,kind,text,rect})=>({id,imageSHA,kind,text,rect})),...(reference?{reference}:{})});const r=await request('compare','POST',signal,body);if(!r.ok)throw Error('private host unavailable');return r.json();}});
    return provider.compare({images,options,signal,reference});
   }});
 }
 // One source-bound local refinement only for an actually changed,
 // independently outlined field whose original placeholder is readable.
 function changedInputCrop(before,after,left,right,fieldFor){
  if(before.w!==after.w||before.h!==after.h||left.sha!==before.sha||right.sha!==after.sha||left.w!==right.w||left.h!==right.h)return null;
  const found=[],{w,h}=left;
  for(const x of rows(before)){if(!/^輸入(?:[0-9]{0,2}|[\p{Script=Han}]{1,15})$/u.test(norm(x.text)))continue;
   const field=fieldFor(x.rect);if(!rect(field))continue;
   const crop={x:Math.max(field.x+4/before.w,x.rect.x-6/before.w),y:Math.max(field.y+3/before.h,x.rect.y-4/before.h),w:0,h:0};
   crop.w=Math.min(field.x+field.w-5/before.w,crop.x+160/before.w)-crop.x;crop.h=Math.min(field.y+field.h-3/before.h,x.rect.y+x.rect.h+4/before.h)-crop.y;if(!rect(crop))continue;
   let changed=0,inside=0;for(let j=Math.floor(crop.y*h);j<Math.ceil((crop.y+crop.h)*h);j++)for(let k=Math.floor(crop.x*w);k<Math.ceil((crop.x+crop.w)*w);k++){const i=(j*w+k)*4;inside++;if(Math.max(Math.abs(left.rgba[i]-right.rgba[i]),Math.abs(left.rgba[i+1]-right.rgba[i+1]),Math.abs(left.rgba[i+2]-right.rgba[i+2]))>45)changed++;}
   if(changed>=5&&changed/inside>=.025&&!found.some(z=>near(z.rect,crop)))found.push({key:'pair-field-'+before.sha+'-'+Math.round(crop.x*before.w)+':'+Math.round(crop.y*before.h),rect:crop,field});
  }
  return found.length===1?found[0]:null;
 }
 function withRefinedReading(step,refinements=[]){const original=step?.ocrReading;if(!original||original.imageSHA!==step.sha)return step;const all=[...original.candidates];for(const z of refinements){if(z?.imageSHA!==step.sha||!Array.isArray(z.candidates))continue;for(const r of z.candidates){if(!text(r.text)||!rect(r.rect)||r.confidence<.65)continue;if(!all.some(q=>norm(q.text)===norm(r.text)&&near(q.rect,r.rect)))all.push(r);}}return {...step,ocrReading:{...original,candidates:all}};}
 // The fast route proves a narrowly observed UI transition from the
 // same viewport, current OCR and independent changed pixels. It never
 // classifies general photos as UI based on dimensions or an OCR word alone.
 function verifiedUIRoute({before,after,options,left,right}={}){
  const held={kind:'vlm',chosen:[],observation:''};
  if(!before||!after||before.sha===after.sha||before.w!==after.w||before.h!==after.h||!Array.isArray(options)||options.length<1||options.length>4||new Set(options.map(x=>x.id)).size!==options.length||options.some(x=>x.beforeSHA!==before.sha||x.afterSHA!==after.sha||!rect(x.rect)))return held;
  if(!left||!right||left.sha!==before.sha||right.sha!==after.sha||left.w!==right.w||left.h!==right.h||left.sourceW!==before.w||right.sourceW!==after.w||left.sourceH!==before.h||right.sourceH!==after.h||left.rgba?.length!==left.w*left.h*4||right.rgba?.length!==right.w*right.h*4)return held;
  const a=rows(before),b=rows(after),stable=a.filter(x=>(norm(x.text).length>=3||/^[\p{Script=Han}]{2}$/u.test(norm(x.text)))&&b.some(y=>near(x.rect,y.rect)&&norm(x.text)===norm(y.text)));
  if(new Set(stable.map(x=>norm(x.text))).size<3||Math.max(...stable.map(x=>x.rect.y))-Math.min(...stable.map(x=>x.rect.y))<.08)return held;
  const ui=/輸入|選擇|選取|查詢|搜尋|篩選|資料|管理|檔案|匯入|匯出|設定|取消|確認|search|select|filter|file|upload|download|settings|cancel|apply/iu;
  if(!stable.some(x=>ui.test(x.text)))return held;
  const {w,h}=left;let total=0;const stats=new Map(options.map(q=>[q.id,{inside:0,pixels:0}]));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4,delta=Math.max(Math.abs(left.rgba[j]-right.rgba[j]),Math.abs(left.rgba[j+1]-right.rgba[j+1]),Math.abs(left.rgba[j+2]-right.rgba[j+2])),changed=delta>35;if(changed)total++;for(const q of options){const r=q.rect;if((x+.5)/w>=r.x&&(x+.5)/w<=r.x+r.w&&(y+.5)/h>=r.y&&(y+.5)/h<=r.y+r.h){const z=stats.get(q.id);z.pixels++;if(changed)z.inside++;}}}
  if(total<4||total/(w*h)>.56)return held;
  const changed=q=>{const z=stats.get(q.id);return z.inside>=4&&z.inside/Math.max(1,z.pixels)>=.012;};
  const actions=options.filter(x=>x.imageSHA===before.sha&&['control','input'].includes(x.kind)&&x.physicalControl===true),statuses=options.filter(x=>x.imageSHA===after.sha&&x.kind==='status'&&changed(x));
  if(actions.length!==1)return held;const act=actions[0];
  if(act.kind==='input'&&changed(act)&&total-stats.get(act.id).inside<=w*h*.03&&statuses.length===0)return {kind:'verified-ui',chosen:[act],observation:'相同畫面中有已定位的輸入欄位與新出現的文字，請核對操作。'};
  if(act.kind==='control'&&statuses.length===1&&options.length===2){
   const q=statuses[0],visual=act.key.includes(':visual:')&&q.key.includes(':visual:'),observed=typeof q.observedText==='string'&&q.observedText.length>0;
   if(!visual&&!observed)return held;
   const purpose=observed?q.text.replace(/^查看/u,'').replace(/（請核對）$/u,''):'';const action=purpose?{...act,text:act.text+'，以查看'+purpose}:act;
   return {kind:'verified-ui',chosen:[action,q],observation:observed?'後一張已顯示新的結果欄位。實際欄位值仍需核對；低信心 OCR 不寫入說明。':'後一張已顯示可見資料區變化。請核對實際操作。'};
  }
  return held;
 }
 // Explicit approved source terminology, not inferred equipment procedure.
 // The caller must pass the actual identified model and edition; absent
 // identity intentionally yields no equipment-specific relation.
 function lookupApprovedRelations(records,{model,edition,terms=[]}={}){
  if(!Array.isArray(records)||!text(model)||!text(edition)||!Array.isArray(terms)||!terms.every(text))return [];
  const wanted=new Set(terms.map(norm)),seen=new Set(),out=[];
  for(const r of records){if(!r||r.verification!=='reviewed'||r.scope?.model!==model||r.scope?.edition!==edition||!hex(r.sourceSHA)||!Number.isInteger(r.page)||r.page<1||!text(r.sourceText)||!text(r.targetText)||!wanted.has(norm(r.sourceText))||seen.has(r.sourceSHA+':'+r.page+':'+r.sourceText))continue;
   seen.add(r.sourceSHA+':'+r.page+':'+r.sourceText);out.push({sourceSHA:r.sourceSHA,page:r.page,sourceText:r.sourceText,targetText:r.targetText,scope:{model,edition},verification:'reviewed'});if(out.length===20)break;}return out;
 }
 const api={makeOptions,admitChoice,verifiedPairInput,verifiedPairFieldEdit,planFieldEditRepair,admitFieldEditRepair,browserCapability,createEvidenceProvider,privateHost,verifiedUIRoute,changedInputCrop,withRefinedReading,lookupApprovedRelations};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SopLocalVLM=api;
})(globalThis);
