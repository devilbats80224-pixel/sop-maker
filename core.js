/* Local-only authoring helpers. No network, analytics, or dependencies. */
(function (g) {
  'use strict';
  const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(hi, x));
  const uid = () => globalThis.crypto?.randomUUID?.() || 'sop-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const fresh = () => ({version:1,title:'我的操作手冊',steps:[],trash:[]});
  const copy = x => Array.isArray(x)?x.map(copy):(x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,copy(v)])):x);
  function box(a,b){const x=clamp(Math.min(a.x,b.x)),y=clamp(Math.min(a.y,b.y));return {x,y,w:clamp(Math.abs(b.x-a.x),0,1-x),h:clamp(Math.abs(b.y-a.y),0,1-y)};}
  function move(r,x,y){return {...r,x:clamp(x,0,1-r.w),y:clamp(y,0,1-r.h)};}
  function resize(r,x,y){return {...r,w:clamp(x-r.x,.006,1-r.x),h:clamp(y-r.y,.006,1-r.y)};}
  const overlaps=(a,b,p=0)=>a.x<b.x+b.w+p&&a.x+a.w>b.x-p&&a.y<b.y+b.h+p&&a.y+a.h>b.y-p;
  const validRect=r=>r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1.00001&&r.y+r.h<=1.00001;
  function reorder(list, from, to) {if(from<0||to<0||from>=list.length||to>=list.length)return false;list.splice(to,0,list.splice(from,1)[0]);return true;}
  const isText=s=>s?.kind==='text';
  function addStep(doc,data,index=doc.steps.length){const old=doc.steps.find(s=>!isText(s)&&s.sha===data.sha);if(old)return {step:old,duplicate:true};const removed=doc.trash.findIndex(s=>!isText(s)&&s.sha===data.sha);if(removed>=0){const [step]=doc.trash.splice(removed,1);delete step.trashIndex;doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return {step,restored:true,duplicate:true};}const step={id:uid(),kind:'image',sha:data.sha,data:data.data,w:data.w,h:data.h,title:'操作畫面',note:'',marks:[]};doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return {step,duplicate:false};}
  function addTextStep(doc,index=doc.steps.length){const step={id:uid(),kind:'text',title:'文字說明',note:'',marks:[]};doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return step;}
  function replaceImage(doc,id,data){const s=doc.steps.find(x=>x.id===id);if(!s||isText(s))return {ok:false};if(s.sha===data.sha)return {ok:true,unchanged:true};if([...doc.steps,...doc.trash].some(a=>a.id!==id&&!isText(a)&&a.sha===data.sha))return {ok:false,duplicate:true};Object.assign(s,{sha:data.sha,data:data.data,w:data.w,h:data.h});for(const m of s.marks)if(m.label)m.label.safe=false;return {ok:true};}
  function deleteStep(doc,id){const i=doc.steps.findIndex(s=>s.id===id);if(i<0)return false;const [s]=doc.steps.splice(i,1);s.trashIndex=i;doc.trash.push(s);return true;}
  function restoreStep(doc,id){const i=doc.trash.findIndex(s=>s.id===id);if(i<0)return false;if(!isText(doc.trash[i])&&doc.steps.some(s=>!isText(s)&&s.sha===doc.trash[i].sha))return false;const [s]=doc.trash.splice(i,1),at=Number.isInteger(s.trashIndex)?clamp(s.trashIndex,0,doc.steps.length):doc.steps.length;delete s.trashIndex;doc.steps.splice(at,0,s);return true;}
  function addMark(step,r,verified=false){if(!validRect(r)||(!verified&&(r.w<.006||r.h<.006))||(verified&&(r.w*step.w<1||r.h*step.h<1)))return null;const m={id:uid(),rect:{...r},text:'請輸入操作說明',label:null};step.marks.push(m);return m;}
  function labelSize(text,w,h){
    const font=Math.max(15,Math.min(22,w*.016)),lines=String(text).split('\n'),unit=c=>/\s/u.test(c)?.5:(c.codePointAt(0)>0xffff?1.2:1),weight=l=>Array.from(l).reduce((n,c)=>n+unit(c),0);
    const max=Math.max(...lines.map(weight),3),pxWidth=Math.min(w*.92,max*font+14),available=Math.max(1,pxWidth-6);
    let wrapped=0;for(const line of lines){let row=0;wrapped++;for(const c of Array.from(line)){const advance=unit(c)*font;if(row+advance>available&&row>0){wrapped++;row=0;}row+=advance;}}
    const pxHeight=wrapped*font*1.35+8;return {w:pxWidth/w,h:pxHeight/h,font,fits:pxHeight<=h*.85&&pxWidth>=font*2};
  }
  // Bounded candidate search, outside every marked rectangle + existing labels.
  // Blank predicate is provided by sampling the ORIGINAL image, not a painted view.
  function placeLabel(r,size,blocked,blank){if(size.fits===false||size.h>=1||size.w>=1)return null;const c=[];const {w,h}=size;for(const delta of [.003,.006,.012,.02,.035,.055,.08,.12]){const along=(start,end,extent)=>{const out=[start,start+(end-start-extent)/2,end-extent];for(let i=Math.max(0,start-extent+.006);i<=Math.min(1-extent,end-.006);i+=.012)out.push(i);return out;};const xs=along(r.x,r.x+r.w,w),ys=along(r.y,r.y+r.h,h);
    for(const x of xs)for(const y of [r.y-h-delta,r.y+r.h+delta])c.push({x:clamp(x,0,1-w),y,w,h,delta});
    for(const y of ys)for(const x of [r.x-w-delta,r.x+r.w+delta])c.push({x,y:clamp(y,0,1-h),w,h,delta});}
    const eligible=c.filter(a=>validRect(a)&&!blocked.some(b=>overlaps(a,b,.002)));
    const safe=eligible.find(a=>blank(a));
    if(safe)return {...safe,safe:true};
    // No safe place on the original screenshot. Do not cover another control.
    const near=eligible[0];
    if(near)return {...near,safe:false};
    return null;
  }
  const imageURL=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  function validate(input){if(!input||input.version!==1||typeof input.title!=='string'||!Array.isArray(input.steps)||!Array.isArray(input.trash))throw Error('不是有效的 SOP 備份');
    const ids=new Set(),hash=new Set();
    for(const s of [...input.steps,...input.trash]){if(!s||typeof s.id!=='string'||ids.has(s.id)||typeof s.title!=='string'||typeof s.note!=='string'||!Array.isArray(s.marks))throw Error('備份內有不正確的步驟');
      if(isText(s)){if(s.marks.length||s.data||s.sha)throw Error('文字步驟格式不正確');ids.add(s.id);continue;}
      if((s.kind&&s.kind!=='image')||typeof s.sha!=='string'||!/^([a-f0-9]{64})$/.test(s.sha)||hash.has(s.sha)||!imageURL.test(s.data)||!Number.isInteger(s.w)||!Number.isInteger(s.h)||s.w<=0||s.h<=0)throw Error('備份內有不正確或重複的截圖');
      ids.add(s.id);hash.add(s.sha);const markids=new Set();
      for(const m of s.marks){if(!m||typeof m.id!=='string'||markids.has(m.id)||!validRect(m.rect)||typeof m.text!=='string'||(m.label!==null&&!validRect(m.label)))throw Error('備份內有不正確的紅框');markids.add(m.id);}
    }
    if(input.lexicon!==undefined&&(!Array.isArray(input.lexicon)||input.lexicon.length>100000||input.lexicon.some(r=>!termRow(r?.source,r?.target,r?.scope,r?.origin))))throw Error('詞庫備份格式不正確。');
    return copy(input);
  }
  const html = t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const styleRect=r=>`left:${r.x*100}%;top:${r.y*100}%;width:${r.w*100}%;height:${r.h*100}%`;
  function exportHTML(doc){return '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+html(doc.title)+'</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:1100px;margin:auto;padding:20px;color:#142235}h1{font-size:1.9rem}section{margin:24px 0;break-inside:avoid-page}h2{font-size:1.2rem}.plane{position:relative;max-width:100%;margin:auto;container-type:inline-size}.plane img{width:100%;display:block;height:auto}.box,.label{position:absolute;box-sizing:border-box}.box{outline:max(2px,.35cqw) solid #d00019;outline-offset:-1px}.badge{position:absolute;left:0;top:-1em;background:#d00019;color:white;border-radius:3px;padding:0 .2em;font-size:clamp(9px,1.8cqw,22px);font-weight:bold;line-height:1.15}.label{color:#c00013;font-size:var(--f);font-weight:800;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}.label.unsafe{background:white;border:1px dashed #c00013}.hint{color:#38516c;font-size:.9rem}.actions{padding-left:1.4rem}.print{padding:10px 16px;border:1px solid #ccc;background:white;border-radius:8px}@media print{.print{display:none}body{padding:0}section{break-inside:avoid-page}}@media(max-width:600px){body{padding:10px}.plane{overflow:auto}.label{min-width:0}.actions{font-size:.95rem}}</style><h1>'+html(doc.title)+'</h1><button class="print" onclick="print()">列印／PDF</button>'+doc.steps.map((s,i)=>isText(s)?'<section><h2>'+String(i+1)+'．'+html(s.title)+'</h2><p>'+html(s.note).replace(/\n/g,'<br>')+'</p></section>':'<section><h2>'+String(i+1)+'．'+html(s.title)+'</h2><div class="plane" style="width:'+s.w+'px"><img src="'+s.data+'" alt="'+html(s.title)+'">'+s.marks.map((m,j)=>'<div class="box" style="'+styleRect(m.rect)+'">'+(!m.label||m.label.safe===false?'<span class="badge">'+(j+1)+'</span>':'')+'</div>'+(m.label&&m.label.safe!==false?'<div class="label" style="'+styleRect(m.label)+';--f:'+labelSize((j+1)+' '+m.text,s.w,s.h).font/s.w*100+'cqw">'+(j+1)+' '+html(m.text)+'</div>':'')).join('')+'</div>'+(s.note?'<p>'+html(s.note).replace(/\n/g,'<br>')+'</p>':'')+(s.marks.some(m=>!m.label||m.label.safe===false)?'<div class="actions">'+s.marks.map((m,j)=>!m.label||m.label.safe===false?'<p>'+String(j+1)+'．'+html(m.text)+'</p>':'').join('')+'</div>':'')+'</section>').join('')+'</html>';}
  // Exact labels only. Imported domain-specific or conflicting targets never broaden by substring.
  const uiTerms = [
    ...Object.entries({'Accept':'接受','Apply':'套用','Exit':'離開','Add':'新增','Next':'下一個','New':'新增','Copy':'複製','Specify':'指定','Main Menu':'主選單','Utilities':'工具程式'}).map(([source,target])=>({source,target,scope:'exact printed UI label',origin:'translator-ui-7735b6b'})),
    ...Object.entries({'Open':'開啟','Choose File':'選擇檔案','Save':'儲存','Save As':'另存新檔','Cancel':'取消','Close':'關閉','OK':'確定','Confirm':'確認','Search':'查詢','Import':'匯入','Export':'匯出','Delete':'刪除','Edit':'編輯','Select':'選取','Browse':'瀏覽'}).map(([source,target])=>({source,target,scope:'general exact UI label',origin:'sop-general-ui'}))
  ];
  const termKey = v=>String(v??'').normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
  const short = v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=200;
  function termRow(source,target,scope,origin){if(!short(source)||!short(target)||!short(scope)||!short(origin))return null;return {source:source.trim(),target:target.trim(),scope:scope.trim(),origin:origin.trim()};}
  function importTerms(text){
    if(typeof text!=='string'||text.length>4_000_000)throw Error('詞庫檔過大或格式不正確。');
    let rows=[];
    if(text.trimStart().startsWith('{')){
      let d;try{d=JSON.parse(text);}catch{throw Error('詞庫 JSON 格式不正確。');}
      if(d.schema==='semiconductor-terminology-v1'){
        const groups=[[d.explicitlyApproved?.terms,'translator-explicit-approved'],[d.existingReviewedOperational?.terms,'translator-reviewed-operational']];
        for(const [terms,origin] of groups)for(const item of Array.isArray(terms)?terms:[]) {
          const targets=Array.isArray(item?.target)?item.target:[item?.target];
          for(const target of targets){const t=termRow(item?.term,target,item?.scope,origin);if(t)rows.push(t);}
        }
      }else if(d.schema==='sop-action-lexicon-v1'&&Array.isArray(d.terms)){
        for(const item of d.terms){const t=termRow(item?.source,item?.target,item?.scope||'local explicit UI label','user-selected');if(t)rows.push(t);}
      }else throw Error('請選獨立的公開核准詞庫或英文 = 繁中詞表，不能匯入含私有文件或限定原檔的整套翻譯備份。');
    }else{
      for(const line of text.split(/\r?\n/u)){if(/^\s*#|^\s*$/u.test(line))continue;const n=line.indexOf('=');if(n<1)continue;const t=termRow(line.slice(0,n),line.slice(n+1),'local explicit UI label','user-selected');if(t)rows.push(t);}
    }
    if(!rows.length)throw Error('沒有可用的精確術語。');
    return mergeTerms([],rows);
  }
  function mergeTerms(base,rows){const map=new Map();for(const r of [...base,...rows]){const t=termRow(r?.source,r?.target,r?.scope,r?.origin);if(t)map.set([termKey(t.source),t.target,t.scope,t.origin].join('\u0000'),t);}return [...map.values()];}
  function termFor(label,rows=[]){
    const k=termKey(label);if(!k)return null;
    const manual=rows.filter(r=>r.origin==='user-selected'&&termKey(r.source)===k);
    const imported=rows.filter(r=>r.origin!=='user-selected'&&termKey(r.source)===k);
    const general=uiTerms.filter(r=>termKey(r.source)===k);
    const matched=manual.length?manual:general.length?general:imported;
    if(new Set(matched.map(r=>r.target)).size!==1)return null;
    return matched[0]||null;
  }
  const applicableTerm=t=>!!t&&['user-selected','translator-ui-7735b6b','sop-general-ui'].includes(t.origin);
  const targetRoles=new Set(['button','link','text-entry','select','checkbox','radio','file','other']);
  function describeTarget(t,rows=[]){
    const observed=(t.label||'').trim(),name=termFor(observed,rows),printed=observed?(applicableTerm(name)&&name.target!==observed?'「'+observed+'（'+name.target+'）」':'「'+observed+'」'):'（名稱待確認）';
    if(t.role==='other')return observed?'辨識到'+printed+'（操作待確認）':'已選取畫面位置（操作待確認）';
    if(t.role==='text-entry')return '點選'+printed+'欄位';
    if(t.role==='select')return '點選'+printed+'選單';
    if(t.role==='checkbox'||t.role==='radio')return '點選'+printed+'選項';
    return '點選'+printed;
  }
  function validateObservedCapture(d){
    if(d?.schema!=='sop-observed-capture-v1'||!d.image||!/^([a-f0-9]{64})$/u.test(d.image.sha)||!imageURL.test(d.image.data)||!Number.isInteger(d.image.w)||!Number.isInteger(d.image.h)||d.image.w<1||d.image.h<1)throw Error('不是有效的操作截圖。');
    const t=d.target;
    if(!t||t.source!=='browser-visible-control'||t.userSelected!==true||t.stable!==true||!targetRoles.has(t.role)||typeof t.label!=='string'||t.label.length>200||!validRect(t.rect)||t.rect.w*d.image.w<1||t.rect.h*d.image.h<1)throw Error('操作目標未確認或不在原圖範圍。');
    return {schema:d.schema,image:{sha:d.image.sha,data:d.image.data,w:d.image.w,h:d.image.h},target:{source:t.source,role:t.role,label:t.label.trim(),rect:copy(t.rect),userSelected:true,stable:true}};
  }
  function addObservedCapture(doc,value,rows=doc.lexicon||[]){
    const cap=validateObservedCapture(value),res=addStep(doc,cap.image),s=res.step,t=cap.target;
    const duplicate=s.marks.find(m=>m.observed?.role===t.role&&termKey(m.observed.label)===termKey(t.label)&&['x','y','w','h'].every(k=>Math.abs(m.rect[k]-t.rect[k])<.003));
    if(duplicate)return {...res,mark:duplicate,duplicateMark:true};
    const mark=addMark(s,t.rect,true);if(!mark)throw Error('辨識控制太小，無法建立實際紅框。');
    const term=termFor(t.label,rows);mark.text=describeTarget(t,rows);mark.observed={source:'visible-control',label:t.label,role:t.role,draft:true,...(term?{term:{source:term.source,target:term.target,scope:term.scope,origin:term.origin,candidate:!applicableTerm(term)}}:{})};
    return {...res,mark,duplicateMark:false};
  }
  function validateOCR(d,sha){
    if(d?.schema!=='sop-ocr-candidates-v1'||d.imageSHA!==sha||!Array.isArray(d.candidates)||d.candidates.length>5000)throw Error('OCR候選與目前圖片不符。');
    return d.candidates.filter(r=>r&&short(r.text)&&validRect(r.rect)&&(r.confidence===null||Number.isFinite(r.confidence)&&r.confidence>=0&&r.confidence<=1)).map(r=>({text:r.text.trim(),rect:copy(r.rect),confidence:r.confidence}));
  }
  function addOCRMark(step,row,rows=[],selectedAction=false){
    if(!row||!short(row.text)||!validRect(row.rect))return null;
    const old=step.marks.find(m=>m.observed?.source==='ocr-candidate'&&termKey(m.observed.label)===termKey(row.text)&&['x','y','w','h'].every(k=>Math.abs(m.rect[k]-row.rect[k])<.003));if(old)return old;
    const m=addMark(step,row.rect,true);if(!m)return null;const term=termFor(row.text,rows);
    m.text=selectedAction?describeTarget({role:'button',label:row.text},rows):describeTarget({role:'other',label:row.text},rows);
    m.observed={source:'ocr-candidate',label:row.text,role:selectedAction?'user-selected':'other',draft:true,confidence:row.confidence,...(term?{term:{source:term.source,target:term.target,scope:term.scope,origin:term.origin,candidate:!applicableTerm(term)}}:{})};return m;
  }
  const api={clamp,uid,fresh,copy,box,move,resize,overlaps,validRect,reorder,isText,addStep,addTextStep,replaceImage,deleteStep,restoreStep,addMark,labelSize,placeLabel,validate,html,styleRect,exportHTML,imageURL,uiTerms,termKey,importTerms,mergeTerms,termFor,applicableTerm,describeTarget,validateObservedCapture,addObservedCapture,validateOCR,addOCRMark};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.SopCore=api;
})(globalThis);
