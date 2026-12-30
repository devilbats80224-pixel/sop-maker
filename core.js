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
  function stepGroups(list){const out=[];for(const s of list){const prev=out.at(-1);if(s.groupId&&prev?.[0]?.groupId===s.groupId)prev.push(s);else out.push([s]);}return out;}
  function reorder(list,from,to){if(from<0||to<0||from>=list.length||to>=list.length)return false;const groups=stepGroups(list),a=groups.findIndex(g=>g.includes(list[from])),b=groups.findIndex(g=>g.includes(list[to]));if(a===b)return false;groups.splice(b,0,groups.splice(a,1)[0]);list.splice(0,list.length,...groups.flat());return true;}
  function joinMedia(doc,ids){const selected=new Set(ids),groups=stepGroups(doc.steps),parts=groups.filter(g=>g.some(s=>selected.has(s.id)));if(parts.length<2||parts.flat().some(isText))return false;const groupId=uid(),first=groups.indexOf(parts[0]),members=parts.flat();for(const s of members)s.groupId=groupId;const remaining=groups.filter(g=>!parts.includes(g));remaining.splice(first,0,members);doc.steps=remaining.flat();return true;}
  function splitMedia(doc,id){const s=doc.steps.find(x=>x.id===id);if(!s?.groupId)return false;const g=s.groupId;for(const x of [...doc.steps,...doc.trash])if(x.groupId===g)delete x.groupId;return true;}
  function normalizeGroups(doc){const seen=new Set();for(const g of stepGroups(doc.steps)){const id=g[0].groupId;if(!id)continue;if(seen.has(id))for(const s of g)delete s.groupId;else seen.add(id);}}
  const validTime=t=>!!t&&['exif','file'].includes(t.kind)&&Number.isFinite(t.ms)&&t.ms>=Date.UTC(1990,0,1)&&t.ms<=Date.now()+86400000*2;
  function sortIncoming(rows){return rows.every(x=>validTime(x.sourceTime))?rows.slice().sort((a,b)=>a.sourceTime.ms-b.sourceTime.ms):rows.slice();}
  // Read original JPEG EXIF timestamp without altering the source image.
  function jpegCaptureTime(buffer){try{const d=new DataView(buffer);if(d.getUint16(0)!==0xffd8)return null;let p=2;while(p+4<=d.byteLength){if(d.getUint8(p)!==255)return null;const m=d.getUint8(p+1);if(m===0xda||m===0xd9)return null;const len=d.getUint16(p+2);if(len<2||p+2+len>d.byteLength)return null;const b=p+10,end=p+2+len;if(m===0xe1&&len>=16&&d.getUint32(p+4)===0x45786966&&d.getUint16(p+8)===0){const le=d.getUint16(b)===0x4949;if(!le&&d.getUint16(b)!==0x4d4d)return null;const u16=x=>{if(x<b||x+2>end)throw 0;return d.getUint16(x,le);},u32=x=>{if(x<b||x+4>end)throw 0;return d.getUint32(x,le);};if(u16(b+2)!==42)return null;const tags=off=>{const a=b+off,n=u16(a),v=new Map();if(n>4096||a+2+n*12>end)throw 0;for(let k=0;k<n;k++){const x=a+2+k*12;v.set(u16(x),{type:u16(x+2),count:u32(x+4),ptr:x+8});}return v;},root=tags(u32(b+4)),ptr=root.get(0x8769);if(!ptr||ptr.type!==4||ptr.count!==1)return null;const ex=tags(u32(ptr.ptr)),str=t=>{if(!t||t.type!==2||t.count<1||t.count>40)return '';const x=t.count<=4?t.ptr:b+u32(t.ptr);if(x<b||x+t.count>end)return '';let v='';for(let k=0;k<t.count;k++){const c=d.getUint8(x+k);if(c===0)break;v+=String.fromCharCode(c);}return v;},date=str(ex.get(0x9003)).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/),zone=str(ex.get(0x9011));if(!date)return null;const [y,mo,day,h,mi,sec]=date.slice(1).map(Number),base=new Date(y,mo-1,day,h,mi,sec);if(base.getFullYear()!==y||base.getMonth()!==mo-1||base.getDate()!==day||base.getHours()!==h||base.getMinutes()!==mi||base.getSeconds()!==sec)return null;let ms=base.getTime();if(/^[-+]\d{2}:\d{2}$/.test(zone)){const zh=Number(zone.slice(1,3)),zm=Number(zone.slice(4));if(zh>14||zm>59)return null;ms=Date.UTC(y,mo-1,day,h,mi,sec)-(zone[0]==='-'?-1:1)*(zh*60+zm)*60000;}const t={ms,kind:'exif'};return validTime(t)?t:null;}p+=2+len;}return null;}catch{return null;}}
  const isText=s=>s?.kind==='text';
  function addStep(doc,data,index=doc.steps.length){const old=doc.steps.find(s=>!isText(s)&&s.sha===data.sha);if(old)return {step:old,duplicate:true};const removed=doc.trash.findIndex(s=>!isText(s)&&s.sha===data.sha);if(removed>=0){const step=doc.trash[removed];if(step.groupId){restoreStep(doc,step.id);return {step,restored:true,duplicate:true};}doc.trash.splice(removed,1);delete step.trashIndex;delete step.trashOrder;doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return {step,restored:true,duplicate:true};}const step={id:uid(),kind:'image',sha:data.sha,data:data.data,w:data.w,h:data.h,title:'操作畫面',note:'',marks:[],...(validTime(data.sourceTime)?{sourceTime:data.sourceTime}:{})};doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return {step,duplicate:false};}
  function addTextStep(doc,index=doc.steps.length){const step={id:uid(),kind:'text',title:'文字說明',note:'',marks:[]};doc.steps.splice(clamp(index,0,doc.steps.length),0,step);return step;}
  function replaceImage(doc,id,data){const s=doc.steps.find(x=>x.id===id);if(!s||isText(s))return {ok:false};if(s.sha===data.sha)return {ok:true,unchanged:true};if([...doc.steps,...doc.trash].some(a=>a.id!==id&&!isText(a)&&a.sha===data.sha))return {ok:false,duplicate:true};Object.assign(s,{sha:data.sha,data:data.data,w:data.w,h:data.h});if(validTime(data.sourceTime))s.sourceTime=data.sourceTime;else delete s.sourceTime;delete s.ocrReading;delete s.ocrRefinement;delete s.visualTransition;delete s.selectionTransition;delete s.dismissedAutoDraftKeys;for(const m of s.marks){if(isArrow(m))m.rect=arrowRect(m.start,m.end,s.w,s.h);if(m.label)m.label.safe=false;}return {ok:true};}
  function deleteSteps(doc,ids){const wanted=new Set(ids),old=doc.steps.slice(),order=old.map(s=>s.id),removed=old.filter(s=>wanted.has(s.id));if(!removed.length)return false;doc.steps=old.filter(s=>!wanted.has(s.id));for(const s of removed){const i=order.indexOf(s.id);s.trashIndex=i;s.trashOrder=order.slice();doc.trash.push(s);}return true;}
  function deleteStep(doc,id){return deleteSteps(doc,[id]);}
  function restoreStep(doc,id){const i=doc.trash.findIndex(s=>s.id===id);if(i<0)return false;if(!isText(doc.trash[i])&&doc.steps.some(s=>!isText(s)&&s.sha===doc.trash[i].sha))return false;const [s]=doc.trash.splice(i,1);let at=Number.isInteger(s.trashIndex)?clamp(s.trashIndex,0,doc.steps.length):doc.steps.length;const order=Array.isArray(s.trashOrder)?s.trashOrder:[],pos=order.indexOf(id);if(pos>=0){const next=order.slice(pos+1).find(x=>doc.steps.some(v=>v.id===x)),previous=order.slice(0,pos).reverse().find(x=>doc.steps.some(v=>v.id===x));if(next)at=doc.steps.findIndex(v=>v.id===next);else if(previous)at=doc.steps.findIndex(v=>v.id===previous)+1;}if(s.groupId){const siblings=doc.steps.filter(x=>x.groupId===s.groupId);if(siblings.length){const following=order.slice(pos+1).find(x=>siblings.some(v=>v.id===x));at=following?doc.steps.findIndex(v=>v.id===following):doc.steps.indexOf(siblings.at(-1))+1;}}if(at>0&&at<doc.steps.length&&doc.steps[at-1].groupId&&doc.steps[at-1].groupId===doc.steps[at].groupId&&doc.steps[at].groupId!==s.groupId){const g=doc.steps[at].groupId;at=doc.steps.findLastIndex(x=>x.groupId===g)+1;}delete s.trashIndex;delete s.trashOrder;doc.steps.splice(at,0,s);normalizeGroups(doc);return true;}
  function addMark(step,r,verified=false){if(!validRect(r)||(!verified&&(r.w<.006||r.h<.006))||(verified&&(r.w*step.w<1||r.h*step.h<1)))return null;const m={id:uid(),rect:{...r},text:'請輸入操作說明',label:null};step.marks.push(m);return m;}
  const isArrow=m=>m?.kind==='arrow';
  const isEllipse=m=>m?.kind==='ellipse';
  const validLineWidth=v=>Number.isFinite(v)&&v>=.001&&v<=.010;
  function markLineWidth(m){return validLineWidth(m?.lineWidth)?m.lineWidth:isArrow(m) ? .003 : .0035;}
  function setMarkLineWidth(m,v){if(!m||!validLineWidth(v))return false;m.lineWidth=v;return true;}
  function addEllipse(step,r){const m=addMark(step,r);if(m)m.kind='ellipse';return m;}
  const validPoint=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  function arrowRect(a,b,w,h){const rect=box(a,b),mw=1/Math.max(1,w),mh=1/Math.max(1,h);rect.w=Math.max(rect.w,mw);rect.h=Math.max(rect.h,mh);rect.x=Math.min(rect.x,1-rect.w);rect.y=Math.min(rect.y,1-rect.h);return rect;}
  function arrowLength(a,b,w,h){return Math.hypot((b.x-a.x)*w,(b.y-a.y)*h);}
  function addArrow(step,a,b){if(!validPoint(a)||!validPoint(b)||arrowLength(a,b,step.w,step.h)<3)return null;const m={id:uid(),kind:'arrow',start:copy(a),end:copy(b),rect:arrowRect(a,b,step.w,step.h),text:'請輸入操作說明',label:null};step.marks.push(m);return m;}
  function moveArrow(m,dx,dy,w,h){dx=clamp(dx,-Math.min(m.start.x,m.end.x),1-Math.max(m.start.x,m.end.x));dy=clamp(dy,-Math.min(m.start.y,m.end.y),1-Math.max(m.start.y,m.end.y));m.start={x:clamp(m.start.x+dx),y:clamp(m.start.y+dy)};m.end={x:clamp(m.end.x+dx),y:clamp(m.end.y+dy)};m.rect=arrowRect(m.start,m.end,w,h);return m;}
  function setArrowEndpoint(m,key,p,w,h){if(!['start','end'].includes(key)||!validPoint(p)||arrowLength(p,m[key==='start'?'end':'start'],w,h)<3)return false;m[key]=copy(p);m.rect=arrowRect(m.start,m.end,w,h);return true;}
  function arrowInk(m,w,h){const a={x:m.start.x*w,y:m.start.y*h},b={x:m.end.x*w,y:m.end.y*h},l=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/(l||1),uy=(b.y-a.y)/(l||1),stroke=Math.max(m.lineWidth===undefined?2:1,w*markLineWidth(m)),head=Math.min(l*.6,Math.max(10,stroke*4)),base={x:b.x-ux*head,y:b.y-uy*head};return {a,b,stroke,points:[b,{x:base.x-uy*head*.48,y:base.y+ux*head*.48},{x:base.x+uy*head*.48,y:base.y-ux*head*.48}]};}
  function arrowSVG(m,w,h){const q=arrowInk(m,w,h);return '<svg class="arrow-art" viewBox="0 0 '+w+' '+h+'" aria-label="紅色箭頭"><line x1="'+q.a.x+'" y1="'+q.a.y+'" x2="'+q.b.x+'" y2="'+q.b.y+'" stroke="#d00019" stroke-width="'+q.stroke+'" stroke-linecap="round"/><polygon points="'+q.points.map(p=>p.x+','+p.y).join(' ')+'" fill="#d00019"/></svg>';}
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
      if(s.groupId!==undefined&&(typeof s.groupId!=='string'||!s.groupId||s.groupId.length>160))throw Error('圖片群組格式不正確');if((s.kind&&s.kind!=='image')||typeof s.sha!=='string'||!/^([a-f0-9]{64})$/.test(s.sha)||hash.has(s.sha)||!imageURL.test(s.data)||!Number.isInteger(s.w)||!Number.isInteger(s.h)||s.w<=0||s.h<=0)throw Error('備份內有不正確或重複的截圖');
      if(s.sourceTime!==undefined&&!validTime(s.sourceTime))throw Error('圖片時間資料不正確');if(s.selectionTransition!==undefined&&!validSelection(s.selectionTransition,s.sha))throw Error('選取狀態備份不正確');if(s.visualTransition!==undefined&&!validVisualTransition(s.visualTransition,s.sha))throw Error('畫面比較備份不正確');if(s.ocrRefinement!==undefined&&!validRefinement(s.ocrRefinement,s.sha))throw Error('局部辨識備份不正確');if(s.dismissedAutoDraftKeys!==undefined&&(!Array.isArray(s.dismissedAutoDraftKeys)||s.dismissedAutoDraftKeys.length>1000||s.dismissedAutoDraftKeys.some(k=>!short(k))))throw Error('已取消的草稿格式不正確');if(s.ocrReading!==undefined){const r=s.ocrReading;if(!short(r?.recipe)||r.imageSHA!==s.sha||validateOCR(r,s.sha).length!==r.candidates.length)throw Error('圖片辨識備份不正確');}ids.add(s.id);hash.add(s.sha);const markids=new Set();
      for(const m of s.marks){if(m?.kind!==undefined&&!['box','ellipse','arrow'].includes(m.kind))throw Error('標記形狀不正確');if(m?.lineWidth!==undefined&&!validLineWidth(m.lineWidth))throw Error('線條粗細不正確');if(isArrow(m)&&(!validPoint(m.start)||!validPoint(m.end)||arrowLength(m.start,m.end,s.w,s.h)<=0||!['x','y','w','h'].every(k=>Math.abs(m.rect?.[k]-arrowRect(m.start,m.end,s.w,s.h)[k])<1e-8)))throw Error('箭頭座標不正確');if(!m||typeof m.id!=='string'||markids.has(m.id)||!validRect(m.rect)||typeof m.text!=='string'||(m.label!==null&&!validRect(m.label)))throw Error('備份內有不正確的紅框');markids.add(m.id);}
    }
    const groupIds=new Set();for(const g of stepGroups(input.steps)){const id=g[0].groupId;if(id){if(groupIds.has(id)||g.some(isText))throw Error('圖片群組必須相鄰');groupIds.add(id);}}if(input.lexicon!==undefined&&(!Array.isArray(input.lexicon)||input.lexicon.length>100000||input.lexicon.some(r=>!termRow(r?.source,r?.target,r?.scope,r?.origin))))throw Error('詞庫備份格式不正確。');
    return copy(input);
  }
  const html = t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const styleRect=r=>`left:${r.x*100}%;top:${r.y*100}%;width:${r.w*100}%;height:${r.h*100}%`;
  function exportHTML(doc){return '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+html(doc.title)+'</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:1100px;margin:auto;padding:20px;color:#142235}h1{font-size:1.9rem}section{margin:24px 0;break-inside:avoid-page}h2{font-size:1.2rem}.plane{position:relative;max-width:100%;margin:auto;container-type:inline-size}.plane img{width:100%;display:block;height:auto}.box,.label{position:absolute;box-sizing:border-box}.arrow-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.box{border:var(--stroke,max(2px,.35cqw)) solid #d00019}.box.ellipse{border-radius:50%}.badge{position:absolute;left:0;top:-1em;background:#d00019;color:white;border-radius:3px;padding:0 .2em;font-size:clamp(9px,1.8cqw,22px);font-weight:bold;line-height:1.15}.label{color:#c00013;font-size:var(--f);font-weight:800;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}.label.unsafe{background:white;border:1px dashed #c00013}.hint{color:#38516c;font-size:.9rem}.actions{padding-left:1.4rem}.print{padding:10px 16px;border:1px solid #ccc;background:white;border-radius:8px}@media print{.print{display:none}body{padding:0}section{break-inside:avoid-page}}@media(max-width:600px){body{padding:10px}.plane{overflow:auto}.label{min-width:0}.actions{font-size:.95rem}}</style><h1>'+html(doc.title)+'</h1><button class="print" onclick="print()">列印／PDF</button>'+stepGroups(doc.steps).map((group,i)=>'<section><h2>'+String(i+1)+'．'+html(group[0].title)+'</h2>'+group.map((s,k)=>isText(s)?'<p>'+html(s.note).replace(/\n/g,'<br>')+'</p>':(k?'<h3>'+html(s.title)+'</h3>':'')+'<div class="plane" style="width:'+s.w+'px"><img src="'+s.data+'" alt="'+html(s.title)+'">'+s.marks.map((m,j)=>(isArrow(m)?arrowSVG(m,s.w,s.h)+(!m.label||m.label.safe===false?'<span class="badge" style="left:'+m.start.x*100+'%;top:'+m.start.y*100+'%">'+(j+1)+'</span>':''):'<div class="box'+(isEllipse(m)?' ellipse':'')+'" style="'+styleRect(m.rect)+(m.lineWidth!==undefined?';--stroke:max(1px,'+(markLineWidth(m)*100)+'cqw)':'')+'">'+(!m.label||m.label.safe===false?'<span class="badge">'+(j+1)+'</span>':'')+'</div>')+(m.label&&m.label.safe!==false?'<div class="label" style="'+styleRect(m.label)+';--f:'+labelSize((j+1)+' '+m.text,s.w,s.h).font/s.w*100+'cqw">'+(j+1)+' '+html(m.text)+'</div>':'')).join('')+'</div>'+(s.note?'<p>'+html(s.note).replace(/\n/g,'<br>')+'</p>':'')+(s.marks.some(m=>!m.label||m.label.safe===false)?'<div class="actions">'+s.marks.map((m,j)=>!m.label||m.label.safe===false?'<p>'+String(j+1)+'．'+html(m.text)+'</p>':'').join('')+'</div>':'')).join('')+'</section>').join('')+'</html>';}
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
  function saveOCRReading(step,recipe,rows){if(!step||isText(step)||!short(recipe))throw Error('辨識資料格式不正確');const rec={schema:'sop-ocr-candidates-v1',recipe,imageSHA:step.sha,candidates:rows};rec.candidates=validateOCR(rec,step.sha);step.ocrReading=rec;return rec.candidates;}
  function getOCRReading(step,recipe){const r=step?.ocrReading;if(!r||r.recipe!==recipe||r.imageSHA!==step.sha)return null;try{return validateOCR(r,step.sha);}catch{return null;}}
  const refinementVersion='local-control-v1';
  function validRefinement(record,sha){return record?.imageSHA===sha&&record.version===refinementVersion&&record.complete===true&&(record.resultContexts===undefined||Array.isArray(record.resultContexts)&&record.resultContexts.length<=50&&record.resultContexts.every(x=>/^[a-f0-9]{64}$/u.test(x)))&&Array.isArray(record.results)&&record.results.length<=30&&record.results.every(r=>r?.imageSHA===sha&&short(r.key)&&validRect(r.region)&&Array.isArray(r.candidates)&&r.candidates.length<=200&&r.candidates.every(v=>short(v?.text)&&validRect(v.rect)&&(v.confidence===null||Number.isFinite(v.confidence)&&v.confidence>=0&&v.confidence<=1)));}
  function saveOCRRefinements(step,results,{resultContexts=step.ocrRefinement?.resultContexts||[]}={}){const r={imageSHA:step.sha,version:refinementVersion,complete:true,results:copy(results),resultContexts:[...new Set(resultContexts)].slice(-50)};if(!validRefinement(r,step.sha))throw Error('局部辨識結果不正確');step.ocrRefinement=r;return r.results;}
  function getOCRRefinements(step){return step&&validRefinement(step.ocrRefinement,step.sha)?step.ocrRefinement.results:null;}
  function dismissAutoDraft(step,mark){const k=mark?.observed?.autoDraftKey;if(!short(k))return;step.dismissedAutoDraftKeys=[...new Set([...(step.dismissedAutoDraftKeys||[]),k])];}
  // Only source-bound control proposals from the local evidence resolver enter this path.
  // A proposal is an editable draft, not evidence of an action having been performed.
  function applyAutomaticDrafts(step,proposals,blank){const added=[];if(!step||isText(step)||!Array.isArray(proposals))return added;for(const p of proposals.slice(0,6)){if(!p||p.imageSHA!==step.sha||!short(p.key)||!short(p.text)||!validRect(p.rect)||!['visible-control','state-change','visible-photo-label','local-ocr-text'].includes(p.evidence)||!['control','photo','status','input'].includes(p.kind))continue;if(step.dismissedAutoDraftKeys?.includes(p.key)||step.marks.some(m=>m.observed?.autoDraftKey===p.key||overlaps(m.rect,p.rect)&&Math.min(m.rect.w*m.rect.h,p.rect.w*p.rect.h)/Math.max(m.rect.w*m.rect.h,p.rect.w*p.rect.h)>.75&&Math.abs(m.rect.x-p.rect.x)<.015&&Math.abs(m.rect.y-p.rect.y)<.015))continue;
    const m=addMark(step,p.rect,true);if(!m)continue;m.text=p.text.trim();m.observed={source:'ocr-candidate',label:typeof p.label==='string'?p.label:p.text,role:'other',draft:true,autoDraftKey:p.key,evidence:p.evidence,confidence:Number.isFinite(p.confidence)?p.confidence:null};const n=step.marks.indexOf(m)+1,blocks=[...step.marks.map(x=>x.rect),...step.marks.filter(x=>x.id!==m.id&&x.label).map(x=>x.label)];m.label=placeLabel(m.rect,labelSize(n+' '+m.text,step.w,step.h),blocks,blank);for(const old of step.marks)if(old!==m&&old.label&&(overlaps(old.label,m.rect,.002)||(m.label&&overlaps(old.label,m.label,.002))))old.label.safe=false;added.push(m);}if(added.length&&step.title==='操作畫面'&&step.marks.length===added.length){const first=proposals.find(p=>p.key===added[0].observed.autoDraftKey),text=added[0].text.replace(/（例如[^）]*）|（請核對）/gu,'').trim();if(text)step.title=(first?.kind==='status'?'查看結果':text).slice(0,70);}return added;}
  function addOCRMark(step,row,rows=[],selectedAction=false){
    if(!row||!short(row.text)||!validRect(row.rect))return null;
    const old=step.marks.find(m=>m.observed?.source==='ocr-candidate'&&termKey(m.observed.label)===termKey(row.text)&&['x','y','w','h'].every(k=>Math.abs(m.rect[k]-row.rect[k])<.003));if(old)return old;
    const m=addMark(step,row.rect,true);if(!m)return null;const term=termFor(row.text,rows);
    m.text=selectedAction?describeTarget({role:'button',label:row.text},rows):describeTarget({role:'other',label:row.text},rows);
    m.observed={source:'ocr-candidate',label:row.text,role:selectedAction?'user-selected':'other',draft:true,confidence:row.confidence,...(term?{term:{source:term.source,target:term.target,scope:term.scope,origin:term.origin,candidate:!applicableTerm(term)}}:{})};return m;
  }
  // A local OCR crop is only a visible label candidate, not a recorded
  // operation. Refuse unknown words (including high-confidence Latin
  // misreadings), large mixed lines and candidates outside the exact region.
  function suggestControlCandidates({imageSHA,width,height,refinements=[]}={}){
    if(!/^[a-f0-9]{64}$/u.test(imageSHA??'')||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return {imageSHA,candidates:[]};
    const labels=new Set([...uiTerms.flatMap(t=>[t.source,t.target]),'反查','搜尋','查詢','返回','完成','開始','停止','重試','清除','重設','取消'].map(v=>termKey(v).replace(/(?<=[㐀-鿿])\s+(?=[㐀-鿿])/gu,'')));
    const out=[];
    for(const ref of refinements){
      if(ref?.imageSHA!==imageSHA||!validRect(ref.region)||!Array.isArray(ref.candidates))continue;
      const q=ref.region;if(q.w*width>350||q.h*height>160)continue;
      for(const row of ref.candidates){
        if(!short(row?.text)||!validRect(row.rect)||!(row.confidence>=.65))continue;
        const a=row.rect,k=termKey(row.text).replace(/(?<=[㐀-鿿])\s+(?=[㐀-鿿])/gu,'');
        if(!labels.has(k)||a.w*width>180||a.h*height>70||a.x<q.x-1/width||a.y<q.y-1/height||a.x+a.w>q.x+q.w+1/width||a.y+a.h>q.y+q.h+1/height)continue;
        if(out.some(v=>termKey(v.text)===k&&overlaps(v.rect,a)))continue;
        out.push({key:[imageSHA,k,a.x,a.y,a.w,a.h].join(':'),text:row.text.trim(),rect:copy(a),confidence:row.confidence,kind:'control',evidence:'local-ocr-text',reason:'原圖小區可辨識操作文字；請確認是否就是這一步的操作目標。',requiresReview:true});
      }
    }
    return {imageSHA,candidates:out.slice(0,8)};
  }
  // Consecutive same-layout screenshot text can prove a newly visible
  // result, but cannot prove which control was used. Never copy OCR numbers
  // into an instruction or claim the action was executed.
  function suggestStatusCandidates({step,previous,refinements=[]}={}){
    const ready=s=>s&&/^[a-f0-9]{64}$/u.test(s.sha??'')&&Number.isFinite(s.w)&&Number.isFinite(s.h)&&s.w>0&&s.h>0&&s.ocrReading?.imageSHA===s.sha&&Array.isArray(s.ocrReading.candidates);
    if(!ready(step)||!ready(previous)||step.sha===previous.sha||Math.abs(step.w/previous.w-1)>.02)return {imageSHA:step?.sha,candidates:[]};
    const rows=s=>s.ocrReading.candidates.filter(r=>short(r?.text)&&validRect(r.rect)&&r.confidence>=.5);
    const a=rows(previous),b=rows(step),norm=t=>termKey(t).replace(/\s+/gu,''),at=(r,s)=>({x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w,h:r.rect.h*s.h});
    const near=(p,q)=>Math.abs(p.x-q.x)<=6&&Math.abs(p.y-q.y)<=6;
    // Require independent unchanged anchors, not just two screenshots with
    // the same dimensions or a coincidentally identical identifier.
    const stable=new Set();for(const r of b){const k=norm(r.text);if(k.length<3)continue;if(a.some(z=>norm(z.text)===k&&near(at(z,previous),at(r,step))))stable.add(k);}
    if(stable.size<3)return {imageSHA:step.sha,candidates:[]};
    const tokens=t=>[...t.matchAll(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/gu)].map(m=>m[0].replace(/-/gu,'').toUpperCase()).filter(z=>z.length>=4&&/\d/u.test(z)&&(/[A-Z]/u.test(z)||z.length>=6));
    const out=[];
    for(const r of b){const k=norm(r.text),p=at(r,step);if(k.length<10||k.length>140||!/[㐀-鿿]/u.test(k)||p.w<120||p.h<7||p.h>60||a.some(z=>norm(z.text)===k))continue;
      const ids=tokens(r.text);if(!ids.length)continue;
      // OCR spelling on an unchanged already-visible row can fluctuate. A
      // matched prior identifier at the same physical row is not new status.
      if(a.some(z=>{const q=at(z,previous),vertical=Math.max(0,Math.min(q.y+q.h,p.y+p.h)-Math.max(q.y,p.y)),horizontal=Math.max(0,Math.min(q.x+q.w,p.x+p.w)-Math.max(q.x,p.x));return vertical>=Math.min(q.h,p.h)*.5&&horizontal>=Math.min(q.w,p.w)*.5&&tokens(z.text).some(t=>ids.includes(t));}))continue;
      // A prior short value located above the new line, or a long input
      // field consisting mainly of the same literal and an OCR caret.
      const witness=a.filter(z=>{const q=at(z,previous),zt=tokens(z.text),plain=norm(z.text);return q.y+q.h+25<p.y&&plain.length<=22&&zt.some(t=>ids.includes(t));}).sort((u,v)=>at(v,previous).y-at(u,previous).y)[0];if(!witness)continue;
      if(out.some(v=>overlaps(v.rect,r.rect)))continue;
      const labels=[...r.text.matchAll(/([\p{Script=Han}][\p{Script=Han}\s]{0,10})\s*[:：]/gu)].map(m=>({label:m[1].replace(/\s+/gu,''),x:r.rect.x+r.rect.w*m.index/Math.max(1,r.text.length)}));
      // Exact independent local read of a label within this new row can
      // supply missing OCR characters, but never changes the raw full OCR.
      const local=refinements.filter(z=>z?.imageSHA===step.sha&&validRect(z.region)).flatMap(z=>Array.isArray(z.candidates)?z.candidates:[]).filter(z=>short(z?.text)&&z.confidence>=.65&&validRect(z.rect)&&overlaps(z.rect,r.rect)&&/^[A-Z][A-Z0-9]{1,12}\s*[\p{Script=Han}\s]{2,12}$/u.test(z.text)&&r.text.includes(z.text.match(/^[A-Z][A-Z0-9]+/u)?.[0]??'__')).map(z=>({label:z.text.replace(/\s+/gu,''),x:z.rect.x}));
      const descriptor=[...new Set([...labels,...local].sort((a,b)=>a.x-b.x).map(z=>z.label))].slice(0,5),text=descriptor.length?'查看下方顯示的'+(descriptor.length>1?descriptor.slice(0,-1).join('、')+'及'+descriptor.at(-1):descriptor[0])+'等資訊（請核對）':'顯示新的結果內容（請核對）';
      out.push({key:[step.sha,'state',r.rect.x,r.rect.y,r.rect.w,r.rect.h].join(':'),rect:copy(r.rect),text,observedText:r.text,confidence:r.confidence,kind:'status',evidence:'state-change',reason:'同一畫面已有穩定文字錨點，前一張的識別值出現在新顯示的文字行；未推斷點擊行為或數值。',requiresReview:true});
    }
    return {imageSHA:step.sha,candidates:out.sort((x,y)=>x.rect.y-y.rect.y).slice(0,2)};
  }
  // A placeholder may be described as a suggested input only when the
  // following screenshot contains a new literal in the same physical
  // location and a third screenshot confirms that literal/result. A result
  // label or a visible placeholder supplies the description, never a
  // presumed domain dictionary.
  function suggestInputCandidates({step,next,after}={}){
    const ready=s=>s&&/^[a-f0-9]{64}$/u.test(s.sha??'')&&s.w>0&&s.h>0&&s.ocrReading?.imageSHA===s.sha&&Array.isArray(s.ocrReading.candidates);
    if(!ready(step)||!ready(next)||!ready(after)||new Set([step.sha,next.sha,after.sha]).size!==3||Math.abs(step.w/next.w-1)>.02||Math.abs(step.w/after.w-1)>.02)return {imageSHA:step?.sha,candidates:[]};
    const rows=s=>s.ocrReading.candidates.filter(r=>short(r?.text)&&validRect(r.rect)&&r.confidence>=.5),a=rows(step),b=rows(next),c=rows(after),norm=t=>termKey(t).replace(/\s+/gu,''),at=(r,s)=>({x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w,h:r.rect.h*s.h});
    const near=(p,q)=>Math.abs(p.x-q.x)<=18&&Math.abs(p.y-q.y)<=14;
    const stable=new Set();for(const r of b){const k=norm(r.text);if(k.length>=3&&a.some(z=>norm(z.text)===k&&near(at(z,step),at(r,next))))stable.add(k);}if(stable.size<3)return {imageSHA:step.sha,candidates:[]};
    const literals=t=>[...t.matchAll(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/gu)].map(m=>({raw:m[0],key:m[0].replace(/-/gu,'').toUpperCase()})).filter(z=>z.key.length>=4&&/\d/u.test(z.key)&&(/[A-Z]/u.test(z.key)||z.key.length>=6));
    const out=[];
    for(const p of a){const placeholder=norm(p.text),g=at(p,step);if(!/^輸入(?:[\p{Script=Han}]{1,15}|[0-9]{0,2})$/u.test(placeholder)||g.h<7||g.h>50||g.w>200)continue;
      const present=b.filter(z=>near(g,at(z,next))&&norm(z.text)!==placeholder&&z.text.length<=22).flatMap(z=>literals(z.text).map(v=>({z,...v})));
      for(const v of present){const matches=c.filter(z=>near(g,at(z,after))&&literals(z.text).some(t=>t.key===v.key)).flatMap(z=>literals(z.text).filter(t=>t.key===v.key).map(t=>({z,...t}))).sort((x,y)=>y.z.confidence-x.z.confidence||at(x.z,after).w-at(y.z,after).w);const same=matches[0];if(!same||same.z.confidence<.65)continue;
        // Find the literal in the actual new result, at a distinct location.
        const result=suggestStatusCandidates({step:after,previous:next}).candidates.find(z=>literals(z.observedText).some(t=>t.key===v.key));if(!result)continue;
        const rm=result.observedText.match(/([\p{Script=Han}][\p{Script=Han}\s]{0,10})\s*[:：]\s*([A-Za-z0-9-]+)/gu)??[];
        let field='',specificPlaceholder=false;for(const segment of rm){const split=segment.split(/[:：]/u);if(literals(split[1]??'').some(t=>t.key===v.key))field=split[0].replace(/\s+/gu,'');}
        // If the original placeholder itself is specific, keep that
        // wording, taking the shortest complete actual source line.
        if(!field){const specific=a.filter(z=>near(g,at(z,step))&&/^輸入[\p{Script=Han}\s]{3,25}[vV]?$/u.test(z.text.trim())).sort((x,y)=>x.text.length-y.text.length)[0];if(specific){field=specific.text.replace(/\s+/gu,'').replace(/^輸入|[vV]$/gu,'');specificPlaceholder=true;}}
        if(!field)continue;
        const text='輸入'+(specificPlaceholder||/查詢/u.test(field)?field:'要查詢的'+field)+'（例如 '+same.raw+'）';
        if(!out.some(z=>overlaps(z.rect,p.rect)))out.push({key:[step.sha,'input',p.rect.x,p.rect.y,p.rect.w,p.rect.h].join(':'),rect:copy(p.rect),text,confidence:Math.min(p.confidence,v.z.confidence,same.z.confidence),kind:'input',evidence:'state-change',reason:'原圖同位置的輸入提示，在後一張出現識別值，第三張原位及結果同時可見；建議操作，未聲稱已執行。',requiresReview:true});
        break;
      }
    }
    return {imageSHA:step.sha,candidates:out.slice(0,3)};
  }
  function suggestActionCandidates({step,next,refinements=[]}={}){
    const controls=suggestControlCandidates({imageSHA:step?.sha,width:step?.w,height:step?.h,refinements}),result=suggestStatusCandidates({step:next,previous:step});
    if(!result.candidates.length)return {imageSHA:step?.sha,candidates:[]};
    // The inspected label and following same-screen result provide a
    // plausible suggested instruction, never proof of an actual click.
    const labels=/^(查詢|搜尋|反查|search)$/iu;
    return {imageSHA:step.sha,candidates:controls.candidates.filter(c=>labels.test(c.text.replace(/\s+/gu,''))).map(c=>({...c,text:'按「'+c.text.replace(/\s+/gu,'')+'」',reason:'原圖局部操作文字已辨識；下一張同一畫面顯示新的結果。請核對此操作順序。',evidence:'state-change',requiresReview:true}))};
  }
  // Identical viewport dimensions alone do not prove that two screenshots
  // show the same screen region. Hold scroll/navigation changes unless
  // independently recognized text is still bound to the same positions.
  function sameViewportAnchors(a,b){if(!a||!b||a.w!==b.w||a.h!==b.h||a.ocrReading?.imageSHA!==a.sha||b.ocrReading?.imageSHA!==b.sha)return false;
    const rows=s=>Array.isArray(s.ocrReading.candidates)?s.ocrReading.candidates.filter(r=>validRect(r.rect)&&short(r.text)&&r.confidence>=.65).map(r=>({t:termKey(r.text).replace(/\s+/gu,''),x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w})).filter(r=>r.t.length>=3):[],x=rows(a),y=rows(b),found=new Set();
    for(const r of x)if(y.some(q=>q.t===r.t&&Math.abs(q.x-r.x)<=6&&Math.abs(q.y-r.y)<=6&&Math.abs(q.w-r.w)<=Math.max(10,r.w*.25)))found.add(r.t);
    return found.size>=3;
  }
  // Visual state evidence is independent of language recognition. Compare the
  // same viewport only; a changed control must be a bounded, dense color fill
  // and a distinct changed result area must coexist. No click is asserted
  // merely because a visible word looks like an action.
  const transitionVersion='visual-transition-v1',validSHA=s=>/^[a-f0-9]{64}$/u.test(s??'');
  function visualTransition(before,after){
    const empty={version:transitionVersion,previousSHA:before?.sha,imageSHA:after?.sha,comparable:false,control:null,result:null};
    const good=v=>v&&validSHA(v.sha)&&Number.isInteger(v.w)&&Number.isInteger(v.h)&&v.w>40&&v.h>40&&v.w<=640&&v.h<=640&&v.rgba?.length===v.w*v.h*4;
    if(!good(before)||!good(after)||before.sha===after.sha||before.w!==after.w||before.h!==after.h||before.sourceW!==after.sourceW||before.sourceH!==after.sourceH)return empty;
    const {w,h}=before,N=w*h,a=before.rgba,b=after.rgba,mask=new Uint8Array(N),visited=new Uint8Array(N),queue=new Int32Array(N);let changed=0;
    for(let i=0;i<N;i++){let j=i*4;const d=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]));if(d>45){mask[i]=1;changed++;}}
    if(changed/N<.003||changed/N>.56)return empty;
    const comps=[],rect=(x,y,r,d)=>({x:x/w,y:y/h,w:(r-x+1)/w,h:(d-y+1)/h});
    for(let i=0;i<N;i++){if(!mask[i]||visited[i])continue;let start=0,end=1,x0=w,y0=h,x1=0,y1=0,delta=0;queue[0]=i;visited[i]=1;
      while(start<end){const z=queue[start++],x=z%w,y=Math.floor(z/w),j=z*4;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);delta+=(b[j]+b[j+1]+b[j+2]-a[j]-a[j+1]-a[j+2])/3;
        for(const k of [x>0?z-1:-1,x<w-1?z+1:-1,y>0?z-w:-1,y<h-1?z+w:-1])if(k>=0&&mask[k]&&!visited[k]){visited[k]=1;queue[end++]=k;}}
      if(end>=12)comps.push({n:end,x0,y0,x1,y1,delta:delta/end,r:rect(x0,y0,x1,y1)});
    }
    // Large changed cells may be disconnected by input table grid lines.
    // Keep their actual common area, not the whole viewport, and require
    // a broad lower region with independently visible repeated row edges.
    const controlSized=c=>c.r.w*before.sourceW>=14&&c.r.w*before.sourceW<=220&&c.r.h*before.sourceH>=14&&c.r.h*before.sourceH<=65;
    const broad=comps.filter(c=>c.n/N>=.003&&(c.r.w>=.065||c.r.h>=.10)&&!controlSized(c));
    if(!broad.length)return {...empty,comparable:true};
    const minX=Math.min(...broad.map(q=>q.x0)),maxX=Math.max(...broad.map(q=>q.x1)),minY=Math.min(...broad.map(q=>q.y0)),maxY=Math.max(...broad.map(q=>q.y1)),region=rect(minX,minY,maxX,maxY);
    if(region.w<.35||region.h<.09||broad.reduce((n,c)=>n+c.n,0)/N<.035)return {...empty,comparable:true};
    const lum=(d,i)=>(d[i*4]+d[i*4+1]+d[i*4+2])/3;
    function bands(d){let out=0,last=-5;for(let y=Math.max(1,minY);y<=Math.min(h-1,maxY);y++){let hits=0;for(let x=minX;x<=maxX;x++)if(Math.abs(lum(d,y*w+x)-lum(d,(y-1)*w+x))>20)hits++;
      if(hits/(maxX-minX+1)>.53){if(y-last>=4)out++;last=y;}}return out;}
    const prior=bands(a),following=bands(b),kind=following>=prior+2?'rows-added':prior>=following+2?'rows-removed':null;
    if(!kind)return {...empty,comparable:true};
    const controls=comps.filter(c=>{const rw=c.r.w*before.sourceW,rh=c.r.h*before.sourceH;return c.y1<minY-3&&rw>=14&&rw<=220&&rh>=14&&rh<=65&&c.n/((c.x1-c.x0+1)*(c.y1-c.y0+1))>=.60&&Math.abs(c.delta)>=65&&c.n/N<.025;});
    // Competing changed controls cannot be resolved from still images.
    const control=controls.length===1?{rect:controls[0].r,activated:controls[0].delta<0}:null;
    // The stable heading boundary just above changed rows gives the result
    // a meaningful complete table frame and a usable nearby label area.
    // Preserve the exact changed region separately; do not guess a header.
    let top=minY;for(let y=Math.max(1,minY-Math.floor(h*.18));y<minY-5;y++){let aa=0,bb=0;for(let x=minX;x<=maxX;x++){if(Math.abs(lum(a,y*w+x)-lum(a,(y-1)*w+x))>20)aa++;if(Math.abs(lum(b,y*w+x)-lum(b,(y-1)*w+x))>20)bb++;}if(aa/(maxX-minX+1)>.70&&bb/(maxX-minX+1)>.70){top=y;break;}}
    return {...empty,comparable:true,control,result:{rect:region,contextRect:rect(minX,top,maxX,maxY),kind,beforeBands:prior,afterBands:following}};
  }
  function validVisualTransition(t,sha){return t?.version===transitionVersion&&t.imageSHA===sha&&validSHA(t.previousSHA)&&t.previousSHA!==sha&&typeof t.comparable==='boolean'&&(t.control===null||validRect(t.control?.rect)&&typeof t.control.activated==='boolean')&&(t.result===null||validRect(t.result?.rect)&&(t.result.contextRect===undefined||validRect(t.result.contextRect))&&['rows-added','rows-removed'].includes(t.result.kind)&&Number.isInteger(t.result.beforeBands)&&Number.isInteger(t.result.afterBands)&&t.result.beforeBands>=0&&t.result.afterBands>=0);}
  function getVisualTransition(step,previous){const t=step?.visualTransition;return previous&&t?.previousSHA===previous.sha&&validVisualTransition(t,step.sha)?copy(t):null;}
  function saveVisualTransition(step,t){if(!validVisualTransition(t,step.sha))throw Error('畫面比較來源不符');step.visualTransition=copy(t);return t;}
  function suggestVisualTransitionDrafts({step,previous,next,incoming,outgoing}={}){
    const rows=s=>s?.ocrReading?.imageSHA===s?.sha&&Array.isArray(s.ocrReading.candidates)?s.ocrReading.candidates.filter(r=>short(r.text)&&validRect(r.rect)&&r.confidence>=.65):[],valid=(t,from,to)=>from&&to&&t?.previousSHA===from.sha&&validVisualTransition(t,to.sha)&&t.comparable&&t.result&&sameViewportAnchors(from,to);
    const inResult=valid(incoming,previous,step)?incoming.result:null,outResult=valid(outgoing,step,next)?outgoing.result:null,items=[];
    function add(kind,r,text,key,label=text,extra={}){items.push({imageSHA:step.sha,key:[step.sha,'visual',key,r.x,r.y,r.w,r.h].join(':'),kind,rect:copy(r),text,label,evidence:'state-change',reason:'連續同一畫面中的可見狀態差異；操作仍是待核對草稿。',requiresReview:true,...extra});}
    if(inResult){const kind=inResult.kind;let text=kind==='rows-removed'?'查看篩選結果：資料列減少':incoming.control?'查看取消篩選後重新顯示的資料表':'查看載入後顯示的資料表';add('status',inResult.contextRect||inResult.rect,text,'result-'+incoming.previousSHA);}
    if(outResult&&outgoing.control){
      const q=outgoing.control.rect,overlap=r=>overlaps(r.rect,q)&&r.rect.w<=q.w*1.15&&r.rect.h<=q.h*1.5;
      const norm=t=>t.replace(/\s+/gu,''),labels=rows(step).filter(overlap).map(r=>norm(r.text)).filter(t=>/^[\p{Script=Han}]{2,12}$/u.test(t));
      const other=rows(next).filter(overlap).map(r=>norm(r.text)),known=labels.find(t=>other.includes(t)),verb=outgoing.control.activated?'按下':'再次按下';
      const description=known?'「'+known+'」':'框選的選項',text=verb+description+'，'+(outgoing.control.activated?'篩選下方資料':'取消篩選、重新顯示資料')+(known?'':'（請核對選項名稱）');
      add('control',q,text,'toggle-'+next.sha,known||description,{physicalControl:true});
    }else if(outResult?.kind==='rows-added'&&!outgoing.control){
      const r=rows(step).find(x=>/(?:拖曳|選擇|上傳|匯入|選取)/u.test(x.text)&&/\.(?:xlsx|xls|csv|pdf|docx|txt|png|jpg|jpeg|json)\b/iu.test(x.text)&&x.rect.y+x.rect.h<outResult.rect.y);
      if(r){const ext=r.text.match(/\.(?:xlsx|xls|csv|pdf|docx|txt|png|jpg|jpeg|json)\b/iu)[0];add('control',r.rect,'選擇要匯入的 '+ext+' 檔案，載入後顯示資料表','file-'+next.sha,r.text,{physicalControl:true});}
    }
    return {imageSHA:step?.sha,candidates:items};
  }
  // Native-style selection indicators are tiny. Inspect only local OCR
  // reading bands at source resolution, then prove the inactive outline plus
  // the changed colored centre. Page-wide changed-pixel percentage is not a
  // prerequisite. A radio swap requires one selected and one deselected
  // indicator of the same size in the same visible group. No business action
  // or operation success follows from a selected setting alone.
  const selectionVersion='local-selection-v1';
  function selectionBands(before,after){
    if(!sameViewportAnchors(before,after))return [];
    if(!before||!after||before.w!==after.w||before.h!==after.h||before.w<80||before.h<80||before.w>2400||before.h>2400||before.ocrReading?.imageSHA!==before.sha||after.ocrReading?.imageSHA!==after.sha)return [];
    const source=s=>Array.isArray(s.ocrReading.candidates)?s.ocrReading.candidates.filter(r=>validRect(r.rect)&&short(r.text)&&r.rect.h*s.h>=7&&r.rect.h*s.h<=65&&r.rect.w*s.w>=16):[];
    const a=source(before),b=source(after),ys=[];
    for(const r of a){const y=Math.round(r.rect.y*before.h),h=Math.ceil(r.rect.h*before.h);if(b.some(z=>Math.abs(z.rect.y*after.h-y)<=5&&Math.abs(z.rect.h*after.h-h)<=12))ys.push([Math.max(0,y-12),Math.min(before.h,y+h+12)]);}
    ys.sort((x,y)=>x[0]-y[0]);const out=[];for(const [y,end]of ys){const q=out.at(-1);if(q&&y<=q.end&&end-q.y<=100)q.end=Math.max(q.end,end);else out.push({y,end});}
    return out.slice(0,80).map(q=>({x:0,y:q.y,w:before.w,h:q.end-q.y}));
  }
  function localSelectionBand(before,after,box,sourceW,sourceH){
    const {w,h,x:bx,y:by}=box,N=w*h;if(before.length!==N*4||after.length!==N*4||w<8||h<8||h>100||w>2400)return [];
    const sat=(d,i)=>Math.max(d[i*4],d[i*4+1],d[i*4+2])-Math.min(d[i*4],d[i*4+1],d[i*4+2]),lum=(d,i)=>(d[i*4]+d[i*4+1]+d[i*4+2])/3;
    const empty=(d,i)=>lum(d,i)>=220&&sat(d,i)<=35,filled=(d,i)=>sat(d,i)>=55&&lum(d,i)<=220;
    const diff=new Int8Array(N),seen=new Uint8Array(N),q=new Int32Array(N);
    for(let i=0;i<N;i++){if(empty(before,i)&&filled(after,i))diff[i]=1;else if(filled(before,i)&&empty(after,i))diff[i]=-1;}
    const found=[];
    for(let i=0;i<N;i++){if(!diff[i]||seen[i])continue;let first=0,end=1,x0=w,y0=h,x1=0,y1=0;const direction=diff[i];q[0]=i;seen[i]=1;
      while(first<end){const z=q[first++],x=z%w,y=Math.floor(z/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);for(const k of [x>0?z-1:-1,x<w-1?z+1:-1,y>0?z-w:-1,y<h-1?z+w:-1])if(k>=0&&diff[k]===direction&&!seen[k]){seen[k]=1;q[end++]=k;}}
      const cw=x1-x0+1,ch=y1-y0+1;if(end<12||cw<4||ch<4||cw>22||ch>22||cw/ch<.70||cw/ch>1.42||end/(cw*ch)<.52)continue;
      const cx=(x0+x1)/2,cy=(y0+y1)/2,d=direction===1?before:after,r=Math.max(cw,ch)/2+1.5;if(cx-r-2<0||cy-r-2<0||cx+r+2>=w||cy+r+2>=h)continue;
      // An actual empty outline surrounds the inactive centre. Solid icons,
      // text recoloring, arbitrary new pixels or absent outlines do not pass.
      const dark=(x,y)=>lum(d,Math.round(y)*w+Math.round(x))<220,probe=(dx,dy)=>[-1,0,1].some(k=>dark(cx+dx*(r+k),cy+dy*(r+k)));
      const axes=[[1,0],[-1,0],[0,1],[0,-1]],diagonal=[[1,1],[-1,-1],[1,-1],[-1,1]],axis=axes.filter(([x,y])=>probe(x,y)).length;
      const arc=diagonal.filter(([x,y])=>probe(x/Math.SQRT2,y/Math.SQRT2)).length,square=diagonal.filter(([x,y])=>probe(x,y)).length;
      if(axis<4||Math.max(arc,square)<3)continue;
      const kind=square>=3?'checkbox':'radio',left=Math.round(cx-r),top=Math.round(cy-r),size=Math.round(r*2+1),rect={x:(bx+left)/sourceW,y:(by+top)/sourceH,w:size/sourceW,h:size/sourceH};if(!validRect(rect))continue;
      found.push({rect,kind,selected:direction===1});
    }
    return found;
  }
  function localSelectionTransition(before,after,parts){
    const empty={version:selectionVersion,previousSHA:before?.sha,imageSHA:after?.sha,items:[]};
    if(!before||!after||!validSHA(before.sha)||!validSHA(after.sha)||before.sha===after.sha||before.w!==after.w||before.h!==after.h||!parts||typeof parts[Symbol.iterator]!=='function')return empty;
    const raw=[];for(const part of parts)for(const i of localSelectionBand(part.before,part.after,part.box,before.w,before.h)){if(!raw.some(q=>overlaps(q.rect,i.rect)&&q.selected===i.selected))raw.push(i);}
    const items=[],center=r=>({x:(r.x+r.w/2)*before.w,y:(r.y+r.h/2)*before.h,w:r.w*before.w,h:r.h*before.h});
    const radio=raw.filter(x=>x.kind==='radio'),activated=radio.filter(x=>x.selected),deactivated=radio.filter(x=>!x.selected);
    for(const chosen of activated){const a=center(chosen.rect),matches=deactivated.filter(x=>{const b=center(x.rect),dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);return dx>=20&&dx<=600&&dy<=3&&Math.abs(a.w-b.w)<=3&&Math.abs(a.h-b.h)<=3;});if(matches.length===1&&activated.length===1)items.push({...chosen,otherRect:matches[0].rect});}
    for(const t of raw.filter(x=>x.kind==='checkbox'))if(items.length<4)items.push(t);
    return {...empty,items};
  }
  const validRead=(r,sha)=>r===null||r?.imageSHA===sha&&validRect(r.region)&&Array.isArray(r.candidates)&&r.candidates.length<=120&&r.candidates.every(c=>short(c?.text)&&validRect(c.rect)&&c.rect.x>=r.region.x-.001&&c.rect.y>=r.region.y-.001&&c.rect.x+c.rect.w<=r.region.x+r.region.w+.001&&c.rect.y+c.rect.h<=r.region.y+r.region.h+.001&&(c.confidence===null||Number.isFinite(c.confidence)&&c.confidence>=0&&c.confidence<=1));
  const validSelection=(t,sha)=>t?.version===selectionVersion&&t.imageSHA===sha&&validSHA(t.previousSHA)&&t.previousSHA!==sha&&Array.isArray(t.items)&&t.items.length<=4&&t.items.every(i=>validRect(i.rect)&&['radio','checkbox'].includes(i.kind)&&typeof i.selected==='boolean'&&(i.kind!=='radio'||i.selected===true&&validRect(i.otherRect))&&(i.labelRead===undefined||validRead(i.labelRead,sha))&&(i.headingRead===undefined||validRead(i.headingRead,sha))&&(i.labelLeadRead===undefined||validRead(i.labelLeadRead,sha))&&(i.headingInsetRead===undefined||validRead(i.headingInsetRead,sha)));
  function getSelectionTransition(step,previous){const t=step?.selectionTransition;return previous&&t?.previousSHA===previous.sha&&validSelection(t,step.sha)?copy(t):null;}
  function saveSelectionTransition(step,t){if(!validSelection(t,step.sha))throw Error('選取狀態來源不符');step.selectionTransition=copy(t);return t;}
  function suggestSelectionDrafts({step,previous,next,incoming,outgoing}={}){
    const valid=(t,from,to)=>from&&to&&t?.previousSHA===from.sha&&validSelection(t,to.sha),rows=s=>s?.ocrReading?.imageSHA===s?.sha?(s.ocrReading.candidates||[]):[],norm=t=>String(t).replace(/\s+/gu,''),label=(from,to,rect)=>{
      const right=rect.x+rect.w,mid=rect.y+rect.h/2,eligible=(s)=>rows(s).filter(r=>validRect(r.rect)&&r.confidence>=.65&&r.rect.x>=right-2/s.w&&r.rect.x<=right+18/s.w&&Math.abs(r.rect.y+r.rect.h/2-mid)<=8/s.h&&r.rect.w*s.w<=180&&/^[\p{Script=Han}]{2,18}$/u.test(norm(r.text)));
      const a=eligible(from),b=eligible(to),match=a.find(q=>b.some(z=>norm(z.text)===norm(q.text)&&Math.abs(z.rect.x-q.rect.x)<=3/from.w));return match?norm(match.text):null;};
    const candidates=[];const readText=(r,sha)=>{if(!r||!validRead(r,sha))return null;const clean=t=>norm(t).replace(/^[：:，、。()（）]+|[：:，、。]+$/gu,'');const hits=r.candidates.filter(c=>c.confidence>=.68).map(c=>({...c,text:clean(c.text)})).filter(c=>/^[\p{Script=Han}][\p{Script=Han}0-9（）()、/·A-Za-z]{1,26}$/u.test(c.text));hits.sort((a,b)=>b.rect.w-a.rect.w||b.confidence-a.confidence);return hits[0]?.text||null;};
    const contextPurpose=(name,from,to,rect)=>{if(!name)return null;for(const r of rows(to)){if(r.confidence<.70||!validRect(r.rect)||r.rect.y+r.rect.h>rect.y||rect.y-r.rect.y>.08)continue;const k=norm(r.text),mark=k.indexOf('「'+name+'」');if(mark<0)continue;const match=k.slice(0,mark).match(/(?:若|當|如)([\p{Script=Han}]{2,14})$/u);if(match&&rows(from).some(v=>v.confidence>=.65&&norm(v.text).includes(match[1]+'「'+name+'」')))return match[1];}return null;};
    const add=(item,role,t,from,to)=>{const readName=readText(item.labelRead,t.imageSHA)||readText(item.labelLeadRead,t.imageSHA),heading=readText(item.headingRead,t.imageSHA)||readText(item.headingInsetRead,t.imageSHA),textName=readName||label(from,to,item.rect),purpose=contextPurpose(textName,from,to,item.rect),target=textName?'「'+textName+'」':'框選的選項',verb=item.kind==='radio'?'選取':item.selected?'勾選':'取消勾選',selected=item.kind==='radio'?'已選取':item.selected?'已勾選':'已取消勾選',text=role==='before'?(heading?'將「'+heading+'」'+(item.kind==='radio'?'設定為':verb)+target:purpose?purpose+'時'+verb+target:verb+target)+(textName?'':'（請核對名稱）'):(heading?'「'+heading+'」：':'')+(textName?target:'此選項')+selected+'（畫面設定狀態）';let rect=copy(item.rect);if(readName&&item.labelRead?.region){const r=item.labelRead.region,x=Math.min(rect.x,r.x),y=Math.min(rect.y,r.y),right=Math.max(rect.x+rect.w,r.x+r.w),bottom=Math.max(rect.y+rect.h,r.y+r.h);const candidate={x,y,w:right-x,h:bottom-y};if(validRect(candidate)&&candidate.w*step.w<=260)rect=candidate;}candidates.push({imageSHA:step.sha,key:[step.sha,'selection',role,role==='before'?t.imageSHA:t.previousSHA,item.rect.x,item.rect.y].join(':'),kind:role==='before'?'control':'status',rect,text,label:textName||target,evidence:'state-change',physicalControl:true,reason:'原圖局部可見實際選取狀態變化；沒有其他業務結果證據。',requiresReview:true});};
    if(valid(incoming,previous,step)&&incoming.items.length)for(const i of incoming.items)add(i,'after',incoming,previous,step);
    if(valid(outgoing,step,next)&&outgoing.items.length)for(const i of outgoing.items)add(i,'before',outgoing,step,next);
    return {imageSHA:step?.sha,candidates};
  }
  function selectionTextBounds(item,sourceW,sourceH,box,rgba){
    if(!validRect(item?.rect)||!box||rgba?.length!==box.w*box.h*4)return null;
    const marker=item.rect,left=Math.round(marker.x*sourceW),right=Math.round((marker.x+marker.w)*sourceW),otherLeft=item.otherRect?Math.round(item.otherRect.x*sourceW):left,top=Math.max(0,Math.round(marker.y*sourceH)-4),bottom=Math.min(sourceH,Math.round((marker.y+marker.h)*sourceH)+4);
    const ink=x=>{let n=0;for(let y=top+3;y<bottom-3;y++){const i=((y-box.y)*box.w+x-box.x)*4;if(i<0||i+2>=rgba.length)continue;const a=rgba[i],b=rgba[i+1],c=rgba[i+2];if(Math.max(a,b,c)<180&&Math.max(a,b,c)-Math.min(a,b,c)<80)n++;}return n>=1;};
    function cluster(start,end,delta,maxLead=14,maxGap=12){let first=null,last=null,gap=0;for(let x=start;delta===1?x<end:x>end;x+=delta){if(ink(x)){if(first===null&&Math.abs(x-start)>maxLead)return null;if(first===null)first=x;last=x;gap=0;}else if(first!==null&&++gap>=maxGap)break;}
      if(first===null||Math.abs(first-last)<7)return null;const x=Math.max(0,Math.min(first,last)-3),r=Math.min(sourceW,Math.max(first,last)+4);const rect={x:x/sourceW,y:top/sourceH,w:(r-x)/sourceW,h:(bottom-top)/sourceH};return validRect(rect)?rect:null;}
    const label=cluster(right+1,Math.min(sourceW,right+200),1),headMarker=Math.min(left,otherLeft),heading=cluster(headMarker-2,Math.max(0,headMarker-200),-1,32);
    const lead=label?cluster(right+1,Math.min(sourceW,right+200),1,14,6):null,labelLead=lead&&lead.w*sourceW>=16&&lead.w<label.w*.8?lead:null;
    const inset=heading?{x:heading.x+3/sourceW,y:Math.max(0,marker.y-1/sourceH),w:heading.w-6/sourceW,h:marker.h+2/sourceH}:null,headingInset=inset&&validRect(inset)?inset:null;
    return {label,heading,labelLead,headingInset};
  }
  const api={sameViewportAnchors,selectionTextBounds,selectionBands,localSelectionBand,localSelectionTransition,getSelectionTransition,saveSelectionTransition,suggestSelectionDrafts,visualTransition,getVisualTransition,saveVisualTransition,suggestVisualTransitionDrafts,isEllipse,markLineWidth,setMarkLineWidth,addEllipse,suggestActionCandidates,suggestInputCandidates,suggestStatusCandidates,suggestControlCandidates,isArrow,validPoint,arrowRect,arrowInk,addArrow,moveArrow,setArrowEndpoint,stepGroups,joinMedia,splitMedia,normalizeGroups,validTime,sortIncoming,jpegCaptureTime,clamp,uid,fresh,copy,box,move,resize,overlaps,validRect,reorder,isText,addStep,addTextStep,replaceImage,deleteStep,deleteSteps,restoreStep,addMark,labelSize,placeLabel,validate,html,styleRect,exportHTML,imageURL,uiTerms,termKey,importTerms,mergeTerms,termFor,applicableTerm,describeTarget,validateObservedCapture,addObservedCapture,validateOCR,saveOCRReading,getOCRReading,saveOCRRefinements,getOCRRefinements,dismissAutoDraft,applyAutomaticDrafts,addOCRMark};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.SopCore=api;
})(globalThis);
