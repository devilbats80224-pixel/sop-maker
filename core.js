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
  function replaceImage(doc,id,data){const s=doc.steps.find(x=>x.id===id);if(!s||isText(s))return {ok:false};if(s.sha===data.sha)return {ok:true,unchanged:true};if([...doc.steps,...doc.trash].some(a=>a.id!==id&&!isText(a)&&a.sha===data.sha))return {ok:false,duplicate:true};if(s.sourceManual){if(s.note===s.sourceManual.originalNote)s.note='原圖已替換；舊手冊來源說明不適用。';else s.note='［原圖已替換；以下舊來源內容須重新核對］\n'+s.note;s.marks=s.marks.filter(m=>m.observed?.source!=='manual-pdf-source-reference');delete s.sourceManual;}Object.assign(s,{sha:data.sha,data:data.data,w:data.w,h:data.h});if(validTime(data.sourceTime))s.sourceTime=data.sourceTime;else delete s.sourceTime;delete s.ocrReading;delete s.ocrRefinement;delete s.visualTransition;delete s.dismissedAutoDraftKeys;for(const m of s.marks){if(isArrow(m))m.rect=arrowRect(m.start,m.end,s.w,s.h);if(m.label)m.label.safe=false;}return {ok:true};}
  function deleteSteps(doc,ids){const wanted=new Set(ids),old=doc.steps.slice(),order=old.map(s=>s.id),removed=old.filter(s=>wanted.has(s.id));if(!removed.length)return false;doc.steps=old.filter(s=>!wanted.has(s.id));for(const s of removed){const i=order.indexOf(s.id);s.trashIndex=i;s.trashOrder=order.slice();doc.trash.push(s);}return true;}
  function deleteStep(doc,id){return deleteSteps(doc,[id]);}
  function restoreStep(doc,id){const i=doc.trash.findIndex(s=>s.id===id);if(i<0)return false;if(!isText(doc.trash[i])&&doc.steps.some(s=>!isText(s)&&s.sha===doc.trash[i].sha))return false;const [s]=doc.trash.splice(i,1);let at=Number.isInteger(s.trashIndex)?clamp(s.trashIndex,0,doc.steps.length):doc.steps.length;const order=Array.isArray(s.trashOrder)?s.trashOrder:[],pos=order.indexOf(id);if(pos>=0){const next=order.slice(pos+1).find(x=>doc.steps.some(v=>v.id===x)),previous=order.slice(0,pos).reverse().find(x=>doc.steps.some(v=>v.id===x));if(next)at=doc.steps.findIndex(v=>v.id===next);else if(previous)at=doc.steps.findIndex(v=>v.id===previous)+1;}if(s.groupId){const siblings=doc.steps.filter(x=>x.groupId===s.groupId);if(siblings.length){const following=order.slice(pos+1).find(x=>siblings.some(v=>v.id===x));at=following?doc.steps.findIndex(v=>v.id===following):doc.steps.indexOf(siblings.at(-1))+1;}}if(at>0&&at<doc.steps.length&&doc.steps[at-1].groupId&&doc.steps[at-1].groupId===doc.steps[at].groupId&&doc.steps[at].groupId!==s.groupId){const g=doc.steps[at].groupId;at=doc.steps.findLastIndex(x=>x.groupId===g)+1;}delete s.trashIndex;delete s.trashOrder;doc.steps.splice(at,0,s);normalizeGroups(doc);return true;}
  function addMark(step,r,verified=false){if(!validRect(r)||(!verified&&(r.w<.006||r.h<.006))||(verified&&(r.w*step.w<1||r.h*step.h<1)))return null;const m={id:uid(),rect:{...r},text:'請輸入操作說明',fontSize:.035,autoFontSize:true,label:null};step.marks.push(m);return m;}
  function reorderMark(step,id,to){if(!Array.isArray(step?.marks)||!Number.isInteger(to)||to<0||to>=step.marks.length)return false;const from=step.marks.findIndex(m=>m.id===id);if(from<0||from===to)return false;step.marks.splice(to,0,step.marks.splice(from,1)[0]);return true;}
  const isArrow=m=>m?.kind==='arrow';
  const isEllipse=m=>m?.kind==='ellipse';
  const validLineWidth=v=>Number.isFinite(v)&&v>=.001&&v<=.010;
  function markLineWidth(m){return validLineWidth(m?.lineWidth)?m.lineWidth:isArrow(m) ? .003 : .0035;}
  function setMarkLineWidth(m,v){if(!m||!validLineWidth(v))return false;m.lineWidth=v;return true;}
  const validFontSize=v=>Number.isFinite(v)&&v>=.005&&v<=.080;
  const annotationVisible=m=>m?.annotationVisible!==false;
  const shapeVisible=m=>m?.shapeVisible!==false;
  const annotationHasText=m=>annotationVisible(m)&&typeof m?.text==='string'&&!!m.text.trim();
  function setShapeVisible(m,v){if(!m||typeof v!=='boolean'||!v&&!annotationHasText(m))return false;m.shapeVisible=v;return true;}
  function setAnnotationVisible(m,v){if(!m||typeof v!=='boolean'||!v&&!shapeVisible(m))return false;m.annotationVisible=v;return true;}
  function setAnnotationText(m,text){if(!m||typeof text!=='string'||!shapeVisible(m)&&!text.trim())return false;m.text=text;return true;}
  function clearMarkAnnotation(m){if(!m||!shapeVisible(m))return false;m.text='';m.label=null;m.annotationVisible=false;return true;}
  const numberLabel=n=>n===null?'':String(n)+'.';
  const validCustomNumber=n=>Number.isSafeInteger(n)&&n>0;
  function markNumberMode(m){return ['auto','custom','none'].includes(m?.numberMode)?m.numberMode:annotationHasText(m)?'auto':'none';}
  function setMarkNumber(m,mode,value){if(!m||!['auto','custom','none'].includes(mode)||mode==='custom'&&!validCustomNumber(value))return false;m.numberMode=mode;if(mode==='custom')m.customNumber=value;return true;}
  function setMarkNumberInStep(step,m,mode,value){
    if(!step||!step.marks.includes(m))return {ok:false,reflow:false};const before=annotationLabelText(step.marks,step.marks.indexOf(m));
    if(!setMarkNumber(m,mode,value))return {ok:false,reflow:false};
    const after=annotationLabelText(step.marks,step.marks.indexOf(m)),l=m.label;
    if(!annotationHasText(m)||!l||l.safe===false||after.length<=before.length)return {ok:true,reflow:false};
    const measured=labelSize(after,step.w,step.h,m,l.w),fits=measured.fits&&measured.h<=l.h+1/step.h;return !fits&&m.autoFontSize!==true?{ok:true,reflow:false,needsReview:true}:{ok:true,reflow:!fits};
  }
  function markNumbers(marks){let at=0;return marks.map(m=>{const mode=markNumberMode(m);if(mode==='none')return null;at++;return mode==='custom'&&validCustomNumber(m.customNumber)?m.customNumber:at;});}
  // Preserve the exact imported source text and independently editable
  // numbering. Only an unchanged source-owned printed prefix for the
  // identical generated number is redundant in the rendered red label.
  function annotationPresentationText(m,n){if(!annotationHasText(m))return '';if(n===null)return m.text;let text=m.text;
    const o=m.observed;if(Number.isSafeInteger(n)&&o?.source==='manual-pdf-source-reference'&&o.printedStep===n){try{if(JSON.parse(o.manualGeometry).text===text){const prefix=new RegExp('^\\s*(?:(?:步驟|Step)\\s*)?'+n+'\\s*[:：]\\s*','iu'),rest=text.replace(prefix,'');if(rest.trim())text=rest;}}catch{}}
    return n+'. '+text;}
  function annotationLabelText(marks,index,numbers=markNumbers(marks)){return annotationPresentationText(marks[index],numbers[index]);}
  function annotationActionText(marks,index,numbers=markNumbers(marks)){return annotationPresentationText(marks[index],numbers[index]);}
  function markFontSize(m,w){return validFontSize(m?.fontSize)?m.fontSize:Math.max(15,Math.min(22,w*.016))/w;}
  function setMarkFontSize(m,v){if(!m||!validFontSize(v))return false;m.fontSize=v;delete m.autoFontSize;return true;}
  function addEllipse(step,r){const m=addMark(step,r);if(m)m.kind='ellipse';return m;}
  const validPoint=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  function arrowRect(a,b,w,h){const rect=box(a,b),mw=1/Math.max(1,w),mh=1/Math.max(1,h);rect.w=Math.max(rect.w,mw);rect.h=Math.max(rect.h,mh);rect.x=Math.min(rect.x,1-rect.w);rect.y=Math.min(rect.y,1-rect.h);return rect;}
  function arrowLength(a,b,w,h){return Math.hypot((b.x-a.x)*w,(b.y-a.y)*h);}
  function addArrow(step,a,b){if(!validPoint(a)||!validPoint(b)||arrowLength(a,b,step.w,step.h)<3)return null;const m={id:uid(),kind:'arrow',start:copy(a),end:copy(b),rect:arrowRect(a,b,step.w,step.h),text:'請輸入操作說明',fontSize:.035,autoFontSize:true,label:null};step.marks.push(m);return m;}
  function moveArrow(m,dx,dy,w,h){dx=clamp(dx,-Math.min(m.start.x,m.end.x),1-Math.max(m.start.x,m.end.x));dy=clamp(dy,-Math.min(m.start.y,m.end.y),1-Math.max(m.start.y,m.end.y));m.start={x:clamp(m.start.x+dx),y:clamp(m.start.y+dy)};m.end={x:clamp(m.end.x+dx),y:clamp(m.end.y+dy)};m.rect=arrowRect(m.start,m.end,w,h);return m;}
  function setArrowEndpoint(m,key,p,w,h){if(!['start','end'].includes(key)||!validPoint(p)||arrowLength(p,m[key==='start'?'end':'start'],w,h)<3)return false;m[key]=copy(p);m.rect=arrowRect(m.start,m.end,w,h);return true;}
  function arrowInk(m,w,h){const a={x:m.start.x*w,y:m.start.y*h},b={x:m.end.x*w,y:m.end.y*h},l=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/(l||1),uy=(b.y-a.y)/(l||1),stroke=Math.max(m.lineWidth===undefined?2:1,w*markLineWidth(m)),head=Math.min(l*.6,Math.max(10,stroke*4)),base={x:b.x-ux*head,y:b.y-uy*head};return {a,b,stroke,points:[b,{x:base.x-uy*head*.48,y:base.y+ux*head*.48},{x:base.x+uy*head*.48,y:base.y-ux*head*.48}]};}
  function arrowSVG(m,w,h){const q=arrowInk(m,w,h);return '<svg class="arrow-art" viewBox="0 0 '+w+' '+h+'" aria-label="紅色箭頭"><line x1="'+q.a.x+'" y1="'+q.a.y+'" x2="'+q.b.x+'" y2="'+q.b.y+'" stroke="#d00019" stroke-width="'+q.stroke+'" stroke-linecap="round"/><polygon points="'+q.points.map(p=>p.x+','+p.y).join(' ')+'" fill="#d00019"/></svg>';}
  function labelSize(text,w,h,mark,wrapWidth){
    const font=markFontSize(mark,w)*w,lines=String(text).split('\n'),unit=c=>/\s/u.test(c)?.5:(c.codePointAt(0)>0xffff?1.2:1),weight=l=>Array.from(l).reduce((n,c)=>n+unit(c),0);
    const max=Math.max(...lines.map(weight),3),pxWidth=Math.min(w*.92,max*font+14,Number.isFinite(wrapWidth)?wrapWidth*w:Infinity),available=Math.max(1,pxWidth-6);
    let wrapped=0;for(const line of lines){let row=0;wrapped++;for(const c of Array.from(line)){const advance=unit(c)*font;if(row+advance>available&&row>0){wrapped++;row=0;}row+=advance;}}
    const pxHeight=wrapped*font*1.35+8;return {w:pxWidth/w,h:pxHeight/h,font,wrapped,fits:pxHeight<=h*.85&&pxWidth>=font*2};
  }
  // Wrapping a readable label at natural word boundaries is not a
  // presentation defect. A side alternative is needed only when actual
  // typography shrinks or the measured local width cannot carry a word.
  function labelWordsFit(text,w,font,wrapWidth){const width=wrapWidth*w-6,allowed=width+Number.EPSILON*width;
    for(const line of String(text).split('\n')){const parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('zh-Hant',{granularity:'word'}).segment(line)]:[...line.matchAll(/[\p{L}\p{N}]+/gu)].map(x=>({index:x.index,segment:x[0],isWordLike:true})),words=parts.filter(x=>x.isWordLike);let row=0,offset=0;
      for(const c of line){const advance=(/\s/u.test(c)?.5:c.codePointAt(0)>0xffff?1.2:1)*font;if(advance>allowed)return false;if(row+advance>allowed&&row>0){if(words.some(x=>x.index<offset&&offset<x.index+x.segment.length))return false;row=0;}row+=advance;offset+=c.length;}
    }return true;}
  function readingWrapWidths(text,w,font){
    const unit=c=>/\s/u.test(c)?.5:c.codePointAt(0)>0xffff?1.2:1,width=v=>Array.from(v).reduce((n,c)=>n+unit(c)*font,0),out=[];
    for(const line of String(text).split('\n')){const words=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('zh-Hant',{granularity:'word'}).segment(line)]:[];for(const part of words){if(part.index<=0||!part.isWordLike)continue;const left=line.slice(0,part.index).trimEnd(),right=line.slice(part.index).trimStart();if(left&&right)out.push((Math.max(width(left),width(right))+14)/w);}}
    return [...new Set(out)];
  }
  function readingWrapQuality(text,w,font,width){
    const allowed=width*w-6,rows=[];for(const line of String(text).split('\n')){let row=0;for(const c of Array.from(line)){const advance=(/\s/u.test(c)?.5:c.codePointAt(0)>0xffff?1.2:1)*font;if(row+advance>allowed&&row>0){rows.push(row);row=0;}row+=advance;}rows.push(row);}
    return (labelWordsFit(text,w,font,width)?0:font)+Math.max(...rows)-Math.min(...rows);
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
  // Default size remains readable and selects the closest safe position on
  // actual blank original geometry, balancing proximity against wrapped lines;
  // larger text breaks equal readability costs.
  // Explicit user-selected sizes never shrink, and manually placed labels
  // are not automatically moved to accommodate another annotation.
  function placeAnnotationLabel(m,text,w,h,blocked,blank){const initial=markFontSize(m,w),sizes=m.autoFontSize===true?[.035,.028,.023,.019,.016,.013,Math.max(.005,Math.max(15,Math.min(22,w*.016))/w)].filter((v,i,a)=>v<=.035&&a.indexOf(v)===i).sort((a,b)=>b-a):[initial];let first=null,best=null;const gap=r=>{const x=Math.max(0,m.rect.x-r.x-r.w,r.x-m.rect.x-m.rect.w)*w,y=Math.max(0,m.rect.y-r.y-r.h,r.y-m.rect.y-m.rect.h)*h;return Math.hypot(x,y);};for(const size of sizes){const natural=labelSize(text,w,h,{fontSize:size}),widths=m.autoFontSize===true?[natural.w,m.rect.x-4/w,1-m.rect.x-m.rect.w-4/w,m.rect.w].filter((v,i,a)=>v>0&&v<=natural.w&&a.indexOf(v)===i):[natural.w];for(const width of widths){const dimensions=labelSize(text,w,h,{fontSize:size},width),label=placeLabel(m.rect,dimensions,blocked,blank);if(!first&&label)first={label,size};if(label?.safe){const distance=gap(label),readabilityCost=distance+dimensions.font*Math.max(0,dimensions.wrapped-1);if(!best||readabilityCost<best.readabilityCost-1e-7)best={label,size,distance,readabilityCost};}}}const choice=best||first;if(choice&&m.autoFontSize===true)m.fontSize=choice.size;if(choice?.label)planTeachingProof(m,choice.label,w,h,blocked,blank);return choice?.label??null;}
  // Automatic teaching labels must unambiguously belong to their own control.
  // A distant label is retained only with a source-pixel-proven connector.
  function labelConnection(r,l,w,h){
    const axis=(a,b,c,d)=>b<c?[b,c]:d<a?[a,d]:[(Math.max(a,c)+Math.min(b,d))/2,(Math.max(a,c)+Math.min(b,d))/2];
    const [ax,bx]=axis(r.x,r.x+r.w,l.x,l.x+l.w),[ay,by]=axis(r.y,r.y+r.h,l.y,l.y+l.h);
    return {a:{x:ax,y:ay},b:{x:bx,y:by},distance:Math.hypot((ax-bx)*w,(ay-by)*h)};
  }
  function connectionSamples(q,w,h){
    const n=Math.max(1,Math.ceil(q.distance/3)),out=[];
    for(let i=1;i<n;i++){const x=q.a.x+(q.b.x-q.a.x)*i/n,y=q.a.y+(q.b.y-q.a.y)*i/n;out.push({x:clamp(x-1/w,0,1-2/w),y:clamp(y-1/h,0,1-2/h),w:2/w,h:2/h});}return out;
  }
  function planTeachingProof(m,l,w,h,blocked,blank){
    if(!l||!shapeVisible(m))return;
    const q=labelConnection(m.rect,l,w,h),font=markFontSize(m,w)*w;
    if(l.safe&&q.distance>font*.7&&connectionSamples(q,w,h).every(r=>blank(r)&&!blocked.some(b=>b!==m.rect&&overlaps(b,r))))l.connection={a:q.a,b:q.b};
    // A compact badge in a genuine adjacent empty patch is preferred; if the
    // interface is packed, the fallback lies inside its own marked region.
    const bh=Math.min(.06,Math.max(13,w*.014)/h),bw=Math.min(.10,Math.max(19,w*.021)/w),r=m.rect;
    const ax=r.x+r.w/2,edge={a:{x:ax,y:r.y+r.h},b:{x:ax,y:1},distance:(1-r.y-r.h)*h};if(edge.distance>=0&&connectionSamples(edge,w,h).every(a=>blank(a)&&!blocked.some(b=>b!==r&&overlaps(a,b))))l.edgeCallout=edge.a;
    const candidates=[[r.x,r.y-bh],[r.x+r.w-bw,r.y-bh],[r.x,r.y+r.h],[r.x+r.w-bw,r.y+r.h],[r.x-bw,r.y],[r.x+r.w,r.y]];
    for(const [x,y]of candidates){const b={x,y,w:bw,h:bh};if(validRect(b)&&!blocked.some(a=>overlaps(a,b))&&!overlaps(l,b)&&blank(b)){l.badge=b;break;}}
  }
  function routeSamples(points,w,h){return points.slice(1).flatMap((b,i)=>{const a=points[i];return connectionSamples({a,b,distance:Math.hypot((a.x-b.x)*w,(a.y-b.y)*h)},w,h);});}
  function onEdge(p,r,w,h){return validPoint(p)&&p.x>=r.x-1/w&&p.x<=r.x+r.w+1/w&&p.y>=r.y-1/h&&p.y<=r.y+r.h+1/h&&(Math.min(Math.abs(p.x-r.x),Math.abs(p.x-r.x-r.w))*w<=1||Math.min(Math.abs(p.y-r.y),Math.abs(p.y-r.y-r.h))*h<=1);}
  // Source-safe local routing for two neighboring controls below a broader
  // control. The broader label moves only if it is a newly generated draft.
  // Two independent lanes end at the corresponding red label, never at
  // another control. No filename, source title or control word is required.
  function planLocalTeachingLanes(step,added,blank,lineBlank=blank){
    const w=step.w,h=step.h,marks=step.marks,nums=markNumbers(marks),auto=added.filter(m=>m.autoFontSize===true&&m.observed?.draft&&shapeVisible(m)&&annotationHasText(m)&&!isArrow(m)&&markNumberMode(m)!=='none');
    for(const left of auto)for(const right of auto){
      const l=left.rect,r=right.rect;if(l.x>=r.x||Math.abs(r.x-l.x-l.w)*w>Math.max(l.h,r.h)*h*.35||Math.min(l.y+l.h,r.y+r.h)-Math.max(l.y,r.y)<Math.min(l.h,r.h)*.7)continue;
      if(teachingGeometry(left,marks,w,h,nums[marks.indexOf(left)]).label&&teachingGeometry(right,marks,w,h,nums[marks.indexOf(right)]).label)continue;
      const above=auto.find(m=>m!==left&&m!==right&&m.rect.x<=l.x+1/w&&m.rect.x+m.rect.w>r.x+r.w&&m.rect.y+m.rect.h<=Math.min(l.y,r.y)+1/h&&Math.min(l.y,r.y)-m.rect.y-m.rect.h<=Math.max(l.h,r.h));
      if(!above)continue;const a=above.rect,rows=[left,right,above],fixed=marks.filter(m=>!rows.includes(m)&&annotationHasText(m)&&m.label?.safe).map(m=>m.label),shapes=marks.filter(shapeVisible).map(m=>m.rect);
      const x0=r.x+r.w+Math.max(8,w*.009)/w,x1=a.x+a.w-3/w,slot=(x1-x0)/3,top=Math.min(l.y,r.y),bottom=Math.max(l.y+l.h,r.y+r.h),minFont=Math.max(14,w*.013);
      if(slot<=0)continue;
      const texts=rows.map(m=>annotationLabelText(marks,marks.indexOf(m),nums)),upper=Math.min(w*.032,(bottom-top)*h*.62,...texts.map(t=>slot*w*.90/Math.max(1,Array.from(t).length)));
      for(let font=Math.floor(upper);font>=minFont;font--){
       const sizes=texts.map(t=>labelSize(t,w,h,{fontSize:font/w},slot*.96));if(sizes.some(v=>!v.fits||v.w>slot||v.wrapped>1))continue;
       for(const pad of [10,7,5,3]){
        const laneY=bottom+pad/h,upperY=top+Math.max(2,(bottom-top)*h*.14)/h,xs=rows.map((_,i)=>x0+i*slot),labels=[{x:xs[0],y:bottom+3/h-sizes[0].h*.84,w:sizes[0].w,h:sizes[0].h,safe:true},{x:xs[1],y:top+2/h,w:sizes[1].w,h:sizes[1].h,safe:true},{x:xs[2],y:a.y+a.h+3/h,w:sizes[2].w,h:sizes[2].h,safe:true}];
        if(labels.some((q,i)=>!validRect(q)||!blank(q)||[...shapes,...fixed,...labels.filter((_,j)=>j!==i)].some(b=>overlaps(q,b))))continue;
        if(laneY>=labels[0].y+labels[0].h||upperY>=labels[0].y-2/h||upperY<=labels[1].y||upperY>=labels[1].y+labels[1].h)continue;
        const leftStart={x:l.x+l.w/2,y:l.y+l.h},rightStart={x:r.x+r.w,y:upperY},paths=[[leftStart,{x:leftStart.x,y:laneY},{x:labels[0].x,y:laneY}],[rightStart,{x:labels[1].x,y:upperY}]];
        const clean=paths.every((path,i)=>routeSamples(path,w,h).every(q=>lineBlank(q,rows[i].rect)&&![...shapes.filter(b=>b!==rows[i].rect),...fixed,...labels.filter((_,j)=>j!==i)].some(b=>overlaps(q,b))));
        if(!clean)continue;
        labels[0].localRoute=paths[0];labels[1].localRoute=paths[1];for(const [i,m]of rows.entries()){m.label=labels[i];m.fontSize=font/w;}return true;
       }
      }
    }return false;
  }
  // A whole neighboring control strip may enclose the selected control.
  // Do not cross that strip or erase a neighboring control: leave the real
  // selected edge through nearby exterior space, then turn toward a label.
  // The clearance follows the rendered leader stroke, not a source size cap.
  // A continuous interior check prevents a short first elbow segment from
  // hiding inside a foreign region between the existing stroke samples.
  function routeEntersRegion(path,r){
    return path.slice(1).some((b,i)=>{
      const a=path[i];let lo=0,hi=1;
      for(const [k,extent] of [['x','w'],['y','h']]){
        const d=b[k]-a[k],min=r[k],max=min+r[extent];
        if(d===0){if(a[k]<=min||a[k]>=max)return false;continue;}
        const p=(min-a[k])/d,q=(max-a[k])/d;
        lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));if(hi<=lo)return false;
      }
      return hi>lo;
    });
  }
  // A reviewed owner may sit inside its visible row/header. Keep the entire
  // container unavailable to label fill; only a source-bound clear stroke
  // corridor may leave that exact owner. Never exempt a different container.
  const identicalRect=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>a[k]===b[k]);
  function ownerExitProof(p,m,sha,receipt){
    if(p?.kind!=='source-owner-clear-exit'||p.sourceFrameSHA!==sha||receipt&&p.sourceReceiptSHA!==receipt||!/^([a-f0-9]{64})$/u.test(p.sourceReceiptSHA||'')||!/^([a-f0-9]{64})$/u.test(p.sourceCropSHA||'')||p.ownerText!==m.text||!identicalRect(p.ownerRect,m.rect)||!validRect(p.containerRect)||!validRect(p.corridor)||!['top','bottom','left','right'].includes(p.edge))return false;
    const r=m.rect,c=p.containerRect,q=p.corridor;
    return r.x>=c.x&&r.y>=c.y&&r.x+r.w<=c.x+c.w+Number.EPSILON&&r.y+r.h<=c.y+c.h+Number.EPSILON&&!identicalRect(r,c)&&overlaps(r,q)&&overlaps(c,q);
  }
  function exitProofs(step,m){
    const c=sourcePlacementContext(step),f=step.sourceFunction;if(!c||!f.placementTargets?.some(t=>t.text===m.text&&identicalRect(t.rect,m.rect)))return [];
    return (Array.isArray(c.ownerExitCorridors)?c.ownerExitCorridors:[]).filter(p=>ownerExitProof(p,m,step.sha,c.sourceReceiptSHA)&&c.essentialRegions.some(r=>identicalRect(r,p.containerRect)));
  }
  function protectedRoutePieces(r,proofs){
    let pieces=[r];for(const p of proofs.filter(p=>identicalRect(p.containerRect,r))){const q=p.corridor;pieces=pieces.flatMap(b=>{const x=Math.max(b.x,q.x),y=Math.max(b.y,q.y),X=Math.min(b.x+b.w,q.x+q.w),Y=Math.min(b.y+b.h,q.y+q.h);if(X<=x||Y<=y)return[b];return [{x:b.x,y:b.y,w:b.w,h:y-b.y},{x:b.x,y:Y,w:b.w,h:b.y+b.h-Y},{x:b.x,y,w:x-b.x,h:Y-y},{x:X,y,w:b.x+b.w-X,h:Y-y}].filter(v=>v.w>0&&v.h>0);});}return pieces;
  }
  function blockedTeachingRoute(path,regions,w,h,proofs=[]){
    const blocked=regions.flatMap(r=>protectedRoutePieces(r,proofs));return blocked.some(r=>routeEntersRegion(path,r))||routeSamples(path,w,h).some(r=>blocked.some(q=>overlaps(r,q)));
  }
  function liveStoredExitProofs(m){
    return m.observed?.source==='source-scoped-ui-function'&&m.observed.functionGeometry===teachingSnapshot(m)&&!m.observed.contextStale?(m.label?.sourceExitProofs||[]).filter(p=>ownerExitProof(p,m,m.observed.functionImageSHA)): [];
  }
  // A line leaving a nested owner must turn only after the reviewed
  // clear corridor has exited its actual parent, not while still inside
  // the parent's protected row. This opens adjacent nonessential space.
  function ownerExitTeachingPaths(r,l,w,h,proofs){
    const paths=[],cx=r.x+r.w/2,cy=r.y+r.h/2,dx=(Math.max(1,w*.0018)/2+1)/w,dy=(Math.max(1,w*.0018)/2+1)/h;
    for(const p of proofs){const c=p.containerRect,vertical=['left','right'].includes(p.edge),a=vertical?{x:p.edge==='left'?r.x:r.x+r.w,y:cy}:{x:cx,y:p.edge==='top'?r.y:r.y+r.h},b=vertical?{x:p.edge==='left'?c.x-dx:c.x+c.w+dx,y:cy}:{x:cx,y:p.edge==='top'?c.y-dy:c.y+c.h+dy};if(!validPoint(b))continue;
      for(const end of [{x:l.x,y:clamp(b.y,l.y,l.y+l.h)},{x:l.x+l.w,y:clamp(b.y,l.y,l.y+l.h)},{x:clamp(b.x,l.x,l.x+l.w),y:l.y},{x:clamp(b.x,l.x,l.x+l.w),y:l.y+l.h}]){
        const turn=vertical?{x:b.x,y:end.y}:{x:end.x,y:b.y},path=[a,b,turn,end].filter((q,i,v)=>i===0||q.x!==v[i-1].x||q.y!==v[i-1].y);if(path.length>=2&&path.every(validPoint)&&onEdge(end,l,w,h))paths.push(path);
      }
    }return paths;
  }
  function bentTeachingPaths(r,l,w,h){
    const stroke=Math.max(1,w*.0018),dx=(stroke/2+1)/w,dy=(stroke/2+1)/h,cx=r.x+r.w/2,cy=r.y+r.h/2;
    const exits=[{a:{x:r.x,y:cy},b:{x:r.x-dx,y:cy},vertical:true},{a:{x:r.x+r.w,y:cy},b:{x:r.x+r.w+dx,y:cy},vertical:true},{a:{x:cx,y:r.y},b:{x:cx,y:r.y-dy},vertical:false},{a:{x:cx,y:r.y+r.h},b:{x:cx,y:r.y+r.h+dy},vertical:false}];
    const paths=[];
    for(const {a,b,vertical} of exits){
      if(!validPoint(b))continue;
      const ends=[{x:l.x,y:clamp(b.y,l.y,l.y+l.h)},{x:l.x+l.w,y:clamp(b.y,l.y,l.y+l.h)},{x:clamp(b.x,l.x,l.x+l.w),y:l.y},{x:clamp(b.x,l.x,l.x+l.w),y:l.y+l.h}];
      for(const c of ends){
        const turn=vertical?{x:b.x,y:c.y}:{x:c.x,y:b.y},path=[a,b,turn,c].filter((p,i,v)=>i===0||p.x!==v[i-1].x||p.y!==v[i-1].y);
        if(path.length<2||!path.every(validPoint)||!onEdge(c,l,w,h))continue;
        const distance=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot((p.x-path[i].x)*w,(p.y-path[i].y)*h),0);
        paths.push({path,distance});
      }
    }
    return paths.sort((a,b)=>a.distance-b.distance).map(p=>p.path);
  }
  // For generated annotations the evidence protects the controls/results and
  // any explicit source-owned photo, not every visible pixel in the image.
  // Place the label on irrelevant content if necessary, using a white backing
  // and a separate geometrically bound leader. Manual markings never move.
  // Exact teaching context distinguishes controls needed for this instruction
  // from the rest of the original screenshot. The latter can be covered by a
  // readable backed note. Prefer a nearby direct association to a distant
  // blank patch; find positions from actual owner/label geometry.
  function planContextTeachingLabels(step,auto,essential,blank){
    const {w,h,marks}=step,nums=effectiveExportNumbers(marks),same=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-8),shapes=marks.filter(shapeVisible).map(m=>m.rect),hard=[...shapes,...essential.filter(validRect)],fixed=marks.filter(m=>!auto.includes(m)&&annotationHasText(m)&&m.label?.safe).map(m=>m.label);
    const preferred=Math.max(...auto.map(m=>markFontSize(m,w)*w),Math.max(22,w*.026)),px=(a,b)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h),sameRow=(a,b)=>Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y),sameCol=(a,b)=>Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x),routeCross=(a,b,c,d)=>{const cross=(x,y,z)=>(y.x-x.x)*(z.y-x.y)-(y.y-x.y)*(z.x-x.x);return cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;};
    const horizontalOverlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*w,verticalOverlap=(a,b)=>Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))*h;
    const obvious=(m,l,q,font)=>{const r=m.rect,aligned=horizontalOverlap(r,l)>=Math.min(font*.55,r.w*w,l.w*w)||verticalOverlap(r,l)>=Math.min(font*.55,r.h*h,l.h*h);return aligned&&q.distance<=font*.7&&!marks.some(v=>v!==m&&shapeVisible(v)&&labelConnection(v.rect,l,w,h).distance<q.distance+font*.3&&(horizontalOverlap(v.rect,l)>0||verticalOverlap(v.rect,l)>0));};
    function candidates(m,placed,fullType=false){
      const r=m.rect,t=annotationLabelText(marks,marks.indexOf(m),nums),reserved=[...fixed,...placed.map(p=>p.label)],foreign=hard.filter(q=>!same(q,r)),exits=exitProofs(step,m),natural=labelSize(t,w,h,{fontSize:preferred/w}),gap=Math.max(2,preferred*.19),rooms=[r.x*w-gap,(1-r.x-r.w)*w-gap].filter(x=>x>0),fonts=new Set([preferred,...auto.map(v=>markFontSize(v,w)*w)]);
      // Exact side vacancy can derive a one-line font; wrapped readable text
      // remains a candidate, and shrinking is charged against readability.
      for(const room of rooms){const fitted=preferred*(room-14)/Math.max(1,natural.w*w-14);if(fitted>0&&fitted<preferred&&validFontSize(fitted/w))fonts.add(fitted);}
      const out=[],seen=new Set();
      for(const font of (fullType?[preferred]:[...fonts].sort((a,b)=>b-a))){
        const base=labelSize(t,w,h,{fontSize:font/w}),center=r.x+r.w/2,rowPeers=auto.filter(v=>v!==m&&sameRow(r,v.rect)).map(v=>v.rect.x+v.rect.w/2),laneLeft=Math.max(0,...rowPeers.filter(x=>x<center).map(x=>(x+center)/2)),laneRight=Math.min(1,...rowPeers.filter(x=>x>center).map(x=>(x+center)/2)),laneWidth=laneRight-laneLeft-gap/w,widths=[base.w,...rooms.map(x=>x/w).filter(x=>x>0&&x<base.w),...[r.w,laneWidth,...readingWrapWidths(t,w,font)].filter(x=>x>0&&x<base.w)];
        for(const ww of [...new Set(widths)]){
          const z=labelSize(t,w,h,{fontSize:font/w},ww);if(!z.fits||z.w>=1||z.h>=1)continue;const wrapQuality=readingWrapQuality(t,w,font,z.w);
          const dx=gap/w,dy=gap/h,cx=r.x+r.w/2,cy=r.y+r.h/2,xs=new Set([r.x,cx-z.w/2,r.x+r.w-z.w]),ys=new Set([r.y,cy-z.h/2,r.y+r.h-z.h]);
          for(const b of [...hard,...reserved]){xs.add(b.x-z.w-dx);xs.add(b.x+b.w+dx);ys.add(b.y-z.h-dy);ys.add(b.y+b.h+dy);}
          const top=new Set([r.y-z.h-dy]),bottom=new Set([r.y+r.h+dy]),left=new Set([r.x-z.w-dx]),right=new Set([r.x+r.w+dx]);
          for(const b of [...hard,...reserved]){if(sameCol(r,b)){if(b.y<=r.y)top.add(b.y-z.h-dy);if(b.y+b.h>=r.y+r.h)bottom.add(b.y+b.h+dy);}if(sameRow(r,b)){if(b.x<=r.x)left.add(b.x-z.w-dx);if(b.x+b.w>=r.x+r.w)right.add(b.x+b.w+dx);}}
          const raw=[];for(const x of xs)for(const y of [...top,...bottom])raw.push([x,y,'vertical']);for(const y of ys)for(const x of [...left,...right])raw.push([x,y,'horizontal']);
          if(m.label?.safe)raw.push([m.label.x,m.label.y,'existing']);
          for(const [x,y,axis] of raw){const l={x:clamp(x,0,1-z.w),y:clamp(y,0,1-z.h),w:z.w,h:z.h},id=[l.x,l.y,l.w,l.h,font].join(':');if(seen.has(id))continue;seen.add(id);if(!validRect(l)||[...hard,...reserved].some(b=>overlaps(l,b)))continue;
            const table=sourcePlacementContext(step)?.essentialTableProofs?.find(v=>same(v.rowRect,r)||r.x>=v.rowRect.x&&r.x+r.w<=v.rowRect.x+v.rowRect.w+Number.EPSILON&&r.y>=v.rowRect.y&&r.y+r.h<=v.rowRect.y+v.rowRect.h+Number.EPSILON),header=table?.headerRect,overHeader=header&&axis==='vertical'&&horizontalOverlap(r,l)>0&&l.y+l.h<=header.y+Number.EPSILON&&Math.abs(header.y-l.y-l.h-dy)<=Number.EPSILON*4;
            // A whole-record label immediately above its own visible header
            // names the outlined row below. No connecting stroke may cross
            // the header/data. This is a source-proven association, not a
            // general permission to omit a necessary connector.
            if(overHeader){const q=labelConnection(header,l,w,h),path=[q.a,q.b];if(![...foreign.filter(v=>!same(v,header)),...reserved].some(v=>routeEntersRegion(path,v))&&!placed.some(v=>v.path&&routeEntersRegion(v.path,l))){out.push({mark:m,label:{...l,safe:true,overlay:true,sourceTableHeader:{sourceFrameSHA:table.sourceFrameSHA,headerRect:header,rowRect:table.rowRect,ownerRect:r}},font,path:null,axis,cost:q.distance+(preferred-font)*2+font*(z.wrapped-1)*.55+Math.abs(l.x+l.w/2-cx)*w*.12,distance:q.distance,extraWrap:Math.max(0,z.wrapped-natural.wrapped)});}}
            const q=labelConnection(r,l,w,h),path=([ [q.a,q.b],...(exits.length?[...ownerExitTeachingPaths(r,l,w,h,exits),...bentTeachingPaths(r,l,w,h)]:[]) ]).find(p=>!blockedTeachingRoute(p,foreign,w,h,exits)&&!blockedTeachingRoute(p,reserved,w,h));if(!q.distance||!path)continue;if(placed.some(a=>a.path&&path.slice(1).some((b,i)=>a.path.slice(1).some((d,j)=>routeCross(path[i],b,a.path[j],d)))))continue;if(placed.some(a=>a.path&&(routeEntersRegion(a.path,l)||routeSamples(a.path,w,h).some(p=>overlaps(p,l)))))continue;
            const competing=auto.filter(v=>v!==m&&(axis==='vertical'&&sameRow(r,v.rect)&&v.rect.x+v.rect.w/2>=l.x&&v.rect.x+v.rect.w/2<=l.x+l.w||axis==='horizontal'&&sameCol(r,v.rect)&&v.rect.y+v.rect.h/2>=l.y&&v.rect.y+v.rect.h/2<=l.y+l.h)).length;
            const near=!exits.length&&obvious(m,l,q,font)&&!competing,align=axis==='vertical'?horizontalOverlap(r,l):verticalOverlap(r,l),shift=axis==='vertical'?Math.abs(l.x+l.w/2-cx)*w:Math.abs(l.y+l.h/2-cy)*h;
            const rowAlignment=placed.reduce((n,p)=>n+(sameRow(r,p.mark.rect)&&axis==='vertical'&&p.axis==='vertical'?Math.abs(l.y-p.label.y)*h/(1+Math.abs(r.x-p.mark.rect.x)*w/font):sameCol(r,p.mark.rect)&&axis==='horizontal'&&p.axis==='horizontal'?Math.abs(l.x-p.label.x)*w/(1+Math.abs(r.y-p.mark.rect.y)*h/font):0),0);
            // No empty-pixel reward. Route length, distinct alignment and
            // readable type govern the placement; a direct obvious neighbor
            // needs no distracting line at all.
            const relatedRow=auto.some(v=>v!==m&&sameRow(r,v.rect)),rowLaneCost=relatedRow&&axis!=='vertical'?font*.85:0;
            const routeDistance=path.slice(1).reduce((sum,p,i)=>sum+px(path[i],p),0),cost=routeDistance+(preferred-font)*2+font*(z.wrapped-1)*.55+shift*.12+(align?0:font*.25)+rowAlignment*.75+rowLaneCost+(near?0:font*.12)+competing*font+wrapQuality;
            out.push({mark:m,label:{...l,safe:true,overlay:true,...(exits.length?{sourceExitProofs:exits}:{})},font,path:near?null:path,axis,cost,distance:routeDistance,extraWrap:Math.max(0,z.wrapped-natural.wrapped)});
          }
        }
      }
      return out.sort((a,b)=>fullType?(a.extraWrap-b.extraWrap||a.cost-b.cost):(a.cost-b.cost||b.font-a.font));
    }
    const ordered=[...auto].sort((a,b)=>a.rect.y-b.rect.y||a.rect.x-b.rect.x),orders=[ordered,[...ordered].reverse(),[...ordered].sort((a,b)=>a.rect.x-b.rect.x||a.rect.y-b.rect.y)];let best=null;
    const atBest=(fullType=false)=>{let found=null;for(const order of orders){const placed=[];for(const m of order){const q=candidates(m,placed,fullType)[0];if(!q)break;placed.push(q);}if(placed.length!==auto.length)continue;const cost=placed.reduce((n,p)=>n+p.cost,0),distance=placed.reduce((n,p)=>n+p.distance,0),extraWrap=placed.reduce((n,p)=>n+p.extraWrap,0);if(!found||(fullType&&(extraWrap<found.extraWrap||extraWrap===found.extraWrap&&cost<found.cost))||!fullType&&cost<found.cost)found={placed,cost,distance,extraWrap};}return found;};
    // Readability precedes distance. Exhaust the actual full-size source
    // layout first; a nearby but microscopic or one-glyph-wide label is
    // not a clearer association. No fixed font floors or width caps added.
    const full=atBest(true);
    // A bottom/top row of genuine controls can fan towards a single wider
    // adjacent text lane. Solve the lane jointly (ordered labels, exact
    // independent source routes), rather than greedily taking the first
    // owner's width and leaving its siblings one-glyph strips.
    function jointRow(){
      const sorted=[...auto].sort((a,b)=>a.rect.x-b.rect.x);if(sorted.length<2||!sorted.every(m=>sameRow(m.rect,sorted[0].rect)))return null;
      const gap=Math.max(2,preferred*.19),gapX=gap/w,gapY=gap/h,sizes=sorted.map(m=>labelSize(annotationLabelText(marks,marks.indexOf(m),nums),w,h,{fontSize:preferred/w})),total=sizes.reduce((n,z)=>n+z.w,0)+gapX*(sizes.length-1);
      if(total>1||sizes.some(z=>!z.fits))return null;
      const center=(Math.min(...sorted.map(m=>m.rect.x))+Math.max(...sorted.map(m=>m.rect.x+m.rect.w)))/2,top=Math.min(...sorted.map(m=>m.rect.y)),bottom=Math.max(...sorted.map(m=>m.rect.y+m.rect.h));let result=null;
      for(const below of [false,true])for(const clearance of [gapY,gapY+preferred/h,gapY+Math.max(...sizes.map(z=>z.h))]){let x=clamp(center-total/2,0,1-total);const placed=[];for(const [i,m]of sorted.entries()){const z=sizes[i],l={x,y:below?bottom+clearance:top-clearance-z.h,w:z.w,h:z.h};x+=z.w+gapX;if(!validRect(l)||[...hard,...fixed,...placed.map(p=>p.label)].some(b=>overlaps(l,b)))break;
       const a={x:m.rect.x+m.rect.w/2,y:below?m.rect.y+m.rect.h:m.rect.y},b={x:clamp(a.x,l.x,l.x+l.w),y:below?l.y:l.y+l.h},q={a,b,distance:px(a,b)},path=[a,b],foreign=[...hard.filter(b=>!same(b,m.rect)),...fixed,...placed.map(p=>p.label)],near=obvious(m,l,labelConnection(m.rect,l,w,h),preferred);if(!q.distance||foreign.some(b=>routeEntersRegion(path,b))||routeSamples(path,w,h).some(p=>foreign.some(b=>overlaps(p,b)))||placed.some(a=>a.path&&(routeCross(q.a,q.b,a.path[0],a.path.at(-1))||routeEntersRegion(a.path,l)||routeSamples(a.path,w,h).some(p=>overlaps(p,l)))))break;
       placed.push({mark:m,label:{...l,safe:true,overlay:true},font:preferred,path:near?null:path,cost:q.distance,distance:q.distance,extraWrap:0});
      }if(placed.length===sorted.length){const distance=placed.reduce((n,p)=>n+p.distance,0);if(!result||distance<result.distance)result={placed,distance,cost:distance,extraWrap:0};}}
      return result;
    }
    const joint=jointRow();best=joint&&(!full||joint.extraWrap<full.extraWrap||joint.extraWrap===full.extraWrap&&joint.distance<full.distance)?joint:full||atBest();
    if(!best)return false;for(const q of best.placed){q.mark.label={...q.label,...(q.path?{localRoute:q.path}:{})};q.mark.fontSize=q.font/w;}return true;
  }
  // A continuation emits only a subset of original notes. Reconsider
  // cramped automatic labels in that actual source-owned projection, not
  // the persistent editor or another slide. Preserve every original owner,
  // including the source controls not annotated on this particular slide.
  function improveProjectedSourceLabels(step){
    const ctx=sourcePlacementContext(step);if(!ctx)return false;
    const {w,h,marks}=step,numbers=effectiveExportNumbers(marks),f=step.sourceFunction,eligible=marks.filter((m,i)=>{const o=m.observed,target=f.placementTargets?.find(q=>q.text===m.text&&['x','y','w','h'].every(k=>q.rect[k]===m.rect[k]));return m.autoFontSize===true&&m.label&&target&&['source-scoped-ui-state','source-scoped-ui-function'].includes(o?.source)&&!o.contextStale&&(o.batchOriginal||o.functionGeometry)===teachingSnapshot(m)&&teachingGeometry(m,marks,w,h,numbers[i]).automatic;});
    if(!eligible.length)return false;
    const preferred=Math.max(...eligible.map(m=>markFontSize(m,w)*w),Math.max(22,w*.026)),quality=()=>eligible.reduce((a,m)=>{const text=annotationLabelText(marks,marks.indexOf(m),numbers),natural=labelSize(text,w,h,{fontSize:preferred/w}),actual=labelSize(text,w,h,m,m.label.w);return [a[0]+Math.max(0,preferred-actual.font),a[1]+Math.max(0,actual.wrapped-natural.wrapped)];},[0,0]),old=quality();if(!old.some(v=>v>0))return false;
    const snapshot=eligible.map(m=>({label:m.label,fontSize:m.fontSize,observed:m.observed}));if(!planContextTeachingLabels(step,eligible,ctx.essentialRegions,()=>false))return false;
    for(const m of eligible){const field=m.observed.source==='source-scoped-ui-state'?'batchOriginal':'functionGeometry';m.observed={...m.observed,[field]:teachingSnapshot(m)};}
    const next=quality(),better=next[0]<old[0]||next[0]===old[0]&&next[1]<old[1],valid=eligible.every(m=>teachingGeometry(m,marks,w,h,numbers[marks.indexOf(m)]).label&&!teachingLabelConflicts(step,m));
    if(!better||!valid){eligible.forEach((m,i)=>Object.assign(m,snapshot[i]));return false;}return true;
  }
  function sourcePlacementContext(step){const f=step.sourceFunction,c=f?.placementContext,same=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>a[k]===b[k]),tables=c?.essentialTableProofs;return f?.imageSHA===step.sha&&c?.kind==='current-operation'&&/^[a-f0-9]{64}$/u.test(c.sourceReceiptSHA||'')&&Array.isArray(c.essentialRegions)&&c.essentialRegions.every(validRect)&&(tables===undefined||Array.isArray(tables)&&tables.every(t=>t.kind==='source-operation-table-context'&&t.sourceFrameSHA===step.sha&&/^[a-f0-9]{64}$/u.test(t.sourceReceiptSHA||'')&&Number.isInteger(t.rowOrdinal)&&t.rowOrdinal>0&&validRect(t.headerRect)&&validRect(t.rowRect)&&t.headerRect.y<t.rowRect.y&&t.headerRect.y+t.headerRect.h<=t.rowRect.y+Number.EPSILON&&[t.headerRect,t.rowRect].every(r=>c.essentialRegions.some(v=>same(v,r)))))?c:null;}
  // Source-only presentation projection for real horizontal table views.
  // The editable document retains its original screenshot and all coordinates.
  // The crop is the union of the visible header, row and its actual annotation.
  function sourceRowPanelPlan(s){
    const ctx=sourcePlacementContext(s),f=s.sourceFunction;if(!ctx||s.note?.trim()||s.marks.length!==1)return null;const m=s.marks[0],target=f.placementTargets?.find(q=>q.sourceResultProof?.kind==='source-result-row-visible-segment'&&q.sourceResultProof.sourceFrameSHA===s.sha&&q.text===m.text&&['x','y','w','h'].every(k=>q.rect[k]===m.rect[k])),o=m.observed,g=teachingGeometry(m,s.marks,s.w,s.h,1);
    if(!target||o?.source!=='source-scoped-ui-function'||o.contextStale||o.functionImageSHA!==s.sha||o.functionGeometry!==teachingSnapshot(m)||!g.label||teachingLabelConflicts(s,m)||g.leader?.path?.length>2)return null;
    const t=target.sourceResultProof.sourceTableProof;if(!ctx.essentialTableProofs?.some(v=>JSON.stringify(v)===JSON.stringify(t)))return null;
    const stroke=markLineWidth(m)*s.w/2,rects=[...ctx.essentialRegions,m.rect,g.label,...(g.leader?.path||[]).map(p=>({x:p.x,y:p.y,w:0,h:0}))],left=Math.max(0,Math.floor(Math.min(...rects.map(r=>r.x*s.w))-stroke)),top=Math.max(0,Math.floor(Math.min(...rects.map(r=>r.y*s.h))-stroke)),right=Math.min(s.w,Math.ceil(Math.max(...rects.map(r=>(r.x+r.w)*s.w))+stroke)),bottom=Math.min(s.h,Math.ceil(Math.max(...rects.map(r=>(r.y+r.h)*s.h))+stroke)),w=right-left,h=bottom-top;
    if(w<=0||h<=0||w===s.w&&h===s.h)return null;
    const point=p=>({x:(p.x*s.w-left)/w,y:(p.y*s.h-top)/h}),rect=r=>({...r,...point(r),w:r.w*s.w/w,h:r.h*s.h/h}),table=v=>{const headerRect=rect(v.headerRect),rowRect=rect(v.rowRect);if(Math.abs(v.headerRect.y+v.headerRect.h-v.rowRect.y)<=Number.EPSILON)headerRect.h=rowRect.y-headerRect.y;return {...v,headerRect,rowRect};},sameRect=(a,b)=>['x','y','w','h'].every(k=>a[k]===b[k]),geometry=r=>{for(const v of ctx.essentialTableProofs){const projected=table(v);if(sameRect(r,v.headerRect))return projected.headerRect;if(sameRect(r,v.rowRect))return projected.rowRect;}return rect(r);},sf=copy(f);sf.essentialPanelSource={sourceFrameSHA:s.sha,sourceSize:[s.w,s.h],crop:[left,top,w,h]};sf.placementContext={...ctx,essentialRegions:ctx.essentialRegions.map(geometry),essentialTableProofs:ctx.essentialTableProofs.map(table)};sf.protectedRegions=sf.placementContext.essentialRegions;sf.placementTargets=sf.placementTargets.map(q=>({...q,rect:rect(q.rect),...(q.sourceResultProof?.sourceTableProof?{sourceResultProof:{...q.sourceResultProof,sourceTableProof:table(q.sourceResultProof.sourceTableProof)}}:{})}));
    const label=rect(m.label);if(label.localRoute)label.localRoute=label.localRoute.map(point);if(label.connection)label.connection={...label.connection,a:point(label.connection.a),b:point(label.connection.b)};if(label.sourceTableHeader)label.sourceTableHeader={...label.sourceTableHeader,headerRect:geometry(label.sourceTableHeader.headerRect),rowRect:geometry(label.sourceTableHeader.rowRect),ownerRect:rect(label.sourceTableHeader.ownerRect)};const mark={...m,rect:rect(m.rect),label,fontSize:markFontSize(m,s.w)*s.w/w,lineWidth:markLineWidth(m)*s.w/w};mark.observed={...o,functionGeometry:teachingSnapshot(mark)};
    const panel={...s,w,h,marks:[mark],sourceFunction:sf};if(teachingLabelConflicts(panel,mark)||!teachingGeometry(mark,panel.marks,w,h,1).label)return null;delete panel.data;return {crop:[left,top,w,h],panel};
  }
  function teachingLabelConflicts(step,m){const context=sourcePlacementContext(step),pad=context?0:.002,header=m.label?.sourceTableHeader;if(header&&(!context?.essentialTableProofs?.some(t=>t.sourceFrameSHA===header.sourceFrameSHA&&['x','y','w','h'].every(k=>t.headerRect[k]===header.headerRect[k]&&t.rowRect[k]===header.rowRect[k]&&m.rect[k]===header.ownerRect?.[k]))))return true;return step.marks.some(other=>(shapeVisible(other)&&overlaps(m.label,other.rect,pad))||(m!==other&&annotationHasText(other)&&other.label?.safe&&overlaps(m.label,other.label,pad)))||!!context&&context.essentialRegions.some(r=>overlaps(m.label,r));}
  function planRelevantTeachingLabels(step,added,protectedRegions=[],blank=()=>false){
    const w=step.w,h=step.h,marks=step.marks,nums=markNumbers(marks);
    const auto=added.filter(m=>m.autoFontSize===true&&m.observed?.draft&&shapeVisible(m)&&annotationHasText(m)&&!isArrow(m));
    if(!auto.length)return false;
    const context=sourcePlacementContext(step);if(context){protectedRegions=context.essentialRegions;if(planContextTeachingLabels(step,auto,protectedRegions,blank))return true;}
    const sameRect=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-8);
    const shapes=marks.filter(shapeVisible).map(m=>m.rect),protectedRects=protectedRegions.filter(validRect),fixed=marks.filter(m=>!auto.includes(m)&&annotationHasText(m)&&m.label?.safe).map(m=>m.label),reserved=[...fixed],routes=[];
    const inRow=(a,b)=>a!==b&&Math.min(a.rect.y+a.rect.h,b.rect.y+b.rect.h)-Math.max(a.rect.y,b.rect.y)>=Math.min(a.rect.h,b.rect.h)*.5&&Math.max(0,a.rect.x-b.rect.x-b.rect.w,b.rect.x-a.rect.x-a.rect.w)*w<=Math.max(a.rect.h,b.rect.h)*h;
    const rank=m=>auto.some(v=>inRow(m,v));
    const order=[...auto].sort((a,b)=>Number(rank(b))-Number(rank(a))||a.rect.y-b.rect.y||a.rect.x-b.rect.x);
    for(const m of order){
      const r=m.rect,t=annotationLabelText(marks,marks.indexOf(m),nums),hard=[...shapes,...protectedRects],foreign=hard.filter(q=>!sameRect(q,r)),old=m.label,oldFont=markFontSize(m,w);
      const dense=rank(m),okLabel=q=>validRect(q)&&![...hard,...reserved,...routes].some(b=>overlaps(q,b,.002));
      const cleanPath=path=>routeSamples(path,w,h).every(p=>![...foreign,...reserved,...routes].some(q=>overlaps(p,q)));
      const exactSourceControls=step.sourceFunction?.imageSHA===step.sha;
      const accept=(label,font,path)=>{if(!okLabel(label)||!cleanPath(path)||(exactSourceControls&&[...foreign,...reserved,...routes].some(q=>routeEntersRegion(path,q))))return false;m.label={...label,safe:true,overlay:!blank(label),localRoute:path};m.fontSize=font/w;reserved.push(m.label);routes.push(...routeSamples(path,w,h));return true;};
      let done=false;const bent=[];
      // A cluster of neighboring controls must point downward separately.
      // Start at distinct bottom-edge anchors; choose actual free rectangles
      // and do not permit one leader to cross another or another annotation.
      for(const font of [...new Set([Math.max(22,w*.026),Math.max(18,w*.020),Math.max(16,w*.016)].map(x=>Math.min(w*.08,x)))].sort((a,b)=>b-a)){
       if(done)break;const dims=labelSize(t,w,h,{fontSize:font/w});if(!dims.fits)continue;
       const ax=r.x+r.w/2,ay=r.y+r.h,spacing=Math.max(3,font*.35)/h;
       const centers=[ax,ax+dims.w*.45,ax-dims.w*.45,ax+dims.w*.9,ax-dims.w*.9,ax+dims.w*1.35,ax-dims.w*1.35];
       const offsets=[spacing,spacing+dims.h*.65,spacing+dims.h,spacing+dims.h*1.55,spacing+dims.h*2.15];
       if(dense)for(const dy of offsets){for(const cx of centers){const label={x:clamp(cx-dims.w/2,0,1-dims.w),y:ay+dy,w:dims.w,h:dims.h},end={x:clamp(ax,label.x+1/w,label.x+label.w-1/w),y:label.y},start={x:ax,y:ay},path=[start,end];if(accept(label,font,path)){done=true;break;}}if(done)break;}
       if(done)break;
       // Existing blank, unambiguous source label remains preferred.
       if(!dense&&old?.safe&&oldFont*w>=font*.88&&labelSize(t,w,h,{fontSize:oldFont},old.w).wrapped===1&&okLabel(old)){const q=labelConnection(r,old,w,h);if(q.distance>0&&cleanPath([q.a,q.b])){done=accept({...old},oldFont*w,[q.a,q.b]);if(done)break;}}
       const candidates=[];
       for(const dy of offsets)for(const cx of centers){const x=clamp(cx-dims.w/2,0,1-dims.w);candidates.push({x,y:ay+dy,w:dims.w,h:dims.h},{x,y:r.y-dims.h-dy,w:dims.w,h:dims.h});}
       for(const dy of offsets)for(const y of [r.y,r.y+r.h/2-dims.h/2,r.y+r.h-dims.h]){const dx=dy*h/w;candidates.push({x:r.x+r.w+dx,y:clamp(y,0,1-dims.h),w:dims.w,h:dims.h},{x:r.x-dims.w-dx,y:clamp(y,0,1-dims.h),w:dims.w,h:dims.h});}
       for(const label of candidates){const q=labelConnection(r,label,w,h);if(q.distance>0&&accept(label,font,[q.a,q.b])){done=true;break;}if(okLabel(label))bent.push({label,font,distance:q.distance});}
      }
      if(!done){
        // Prefer an existing direct source-safe layout. Only then attempt a
        // nearby bent path, retaining all protected source rectangles.
        // A local note beyond another annotated control can make the two
        // controls appear related. Prefer an independently clear direct
        // side exit in that case. The existing presentation layer can
        // place the named note beside that exit using real page space.
        // This is exact intervening-control geometry, not a distance cap.
        const cy=r.y+r.h/2,sideExit=[0,1].some(x=>{
          const path=[{x:x===0?r.x:r.x+r.w,y:cy},{x,y:cy}];
          return ![...hard,...reserved,...routes].some(b=>routeEntersRegion(path,b))&&cleanPath(path);
        });
        const intervenes=l=>marks.some(v=>v!==m&&shapeVisible(v)&&(
          Math.min(r.x+r.w,v.rect.x+v.rect.w)>Math.max(r.x,v.rect.x)&&(
            r.y+r.h<=v.rect.y&&l.y>=v.rect.y+v.rect.h||
            r.y>=v.rect.y+v.rect.h&&l.y+l.h<=v.rect.y)||
          Math.min(r.y+r.h,v.rect.y+v.rect.h)>Math.max(r.y,v.rect.y)&&(
            r.x+r.w<=v.rect.x&&l.x>=v.rect.x+v.rect.w||
            r.x>=v.rect.x+v.rect.w&&l.x+l.w<=v.rect.x)
        ));
        for(const {label,font} of bent.sort((a,b)=>b.font-a.font||a.distance-b.distance)){
          if(sideExit&&intervenes(label))continue;
          for(const path of bentTeachingPaths(r,label,w,h))if(![...hard,...reserved,...routes,label].some(b=>routeEntersRegion(path,b))&&accept(label,font,path)){done=true;break;}
          if(done)break;
        }
      }
      if(!done){m.label=old?{...old,safe:false}:null;m.fontSize=oldFont;}
    }
    return true;
  }
  const teachingSnapshot=m=>JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});
  // Collision invalidation is an internal layout change, not a human edit.
  // Re-seal only a current untouched source-generated mark; never rebrand
  // a genuine edit or context-stale mark as automatically generated.
  function invalidateTeachingLabel(m){
    if(!m?.label||m.label.safe===false)return false;
    const o=m.observed,field=['source-scoped-ui-state','exact-reviewed-guide'].includes(o?.source)?'batchOriginal':o?.source==='source-scoped-ui-function'?'functionGeometry':o?.source==='manual-pdf-source-reference'?'manualGeometry':null,owned=field&&m.autoFontSize===true&&!o.contextStale&&o[field]===teachingSnapshot(m);
    m.label.safe=false;if(owned)m.observed={...o,[field]:teachingSnapshot(m)};return true;
  }
  function namedTeachingAnnotation(step,m,index,numbers=markNumbers(step.marks),group=teachingCallouts(step,numbers)){
    if(!annotationHasText(m))return null;const geometry=teachingGeometry(m,step.marks,step.w,step.h,numbers[index]),callout=group?.items.find(x=>x.index===index);
    return geometry.automatic&&(geometry.label||callout&&callout.text===annotationLabelText(step.marks,index,numbers))?{geometry,callout}:null;
  }
  // Deliberate label movement is not source recognition. Preserve the chosen
  // position/font, with a white backing on nonblank context. Actual source
  // controls and other annotations still cannot be covered. An unknown frame
  // may carry a user-positioned label, never a fabricated source match.
  function manualLabelPlacement(step,m,rect,{regions=[],keys=[],blank=()=>false,existing=false}={}){
    if(!step?.marks.includes(m)||!validRect(rect))return null;
    const known=keys.length>0&&regions.length>0,shapes=step.marks.filter(shapeVisible).map(v=>v.rect),labels=step.marks.filter(v=>v!==m&&annotationHasText(v)&&v.label).map(v=>v.label),actual=regions.filter(validRect),blocked=[...shapes,...labels,...actual],label={x:rect.x,y:rect.y,w:rect.w,h:rect.h};
    label.safe=!blocked.some(r=>overlaps(label,r));label.overlay=existing?rect.overlay===true:!blank(label);
    label.manualPlacement={imageSHA:step.sha,sourceKeys:known?[...keys]:[],userDirected:true};
    if(label.safe&&shapeVisible(m)){
      const q=labelConnection(m.rect,label,step.w,step.h),other=[...shapes.filter(r=>r!==m.rect),...labels,...actual.filter(r=>!['x','y','w','h'].every(k=>r[k]===m.rect[k]))];
      if(q.distance>markFontSize(m,step.w)*step.w*.7&&connectionSamples(q,step.w,step.h).every(r=>!other.some(b=>overlaps(r,b))&&(known||!existing&&blank(r))))label.localRoute=[q.a,q.b];
    }
    delete m.autoFontSize;m.label=label;
    return {safe:label.safe,known,overlay:label.overlay,connected:!!label.localRoute};
  }
  function teachingGeometry(m,marks,w,h,number){
    const label=m.label,original=m.observed?.batchOriginal||m.observed?.functionGeometry||m.observed?.manualGeometry,current=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end}),sourceBound=original&&original===current&&['source-scoped-ui-state','source-scoped-ui-function','manual-pdf-source-reference'].includes(m.observed?.source),automatic=!!((m.observed?.draft||sourceBound)&&m.autoFontSize===true&&shapeVisible(m)&&(!original||original===current)),text=annotationHasText(m),safe=!!(text&&label&&label.safe!==false);
    if(!automatic){
     const path=label?.manualPlacement?.userDirected&&label.localRoute,other=marks.filter(v=>v!==m&&shapeVisible(v)),leader=safe&&shapeVisible(m)&&Array.isArray(path)&&path.length>=2&&path.every(validPoint)&&onEdge(path[0],m.rect,w,h)&&onEdge(path.at(-1),label,w,h)&&routeSamples(path,w,h).every(r=>!other.some(v=>overlaps(r,v.rect)||v.label?.safe&&overlaps(r,v.label)))?{a:path[0],b:path.at(-1),path}:null;
     // Without a proven route, a distant manual label still uses its optional
     // matching number on the actual shape rather than an invented connector.
     let badge=null;if(safe&&shapeVisible(m)&&number!==null&&label?.manualPlacement&&!leader&&labelConnection(m.rect,label,w,h).distance>markFontSize(m,w)*w*.7){const bh=Math.min(m.rect.h,Math.max(16,w*.020)/h),bw=Math.min(m.rect.w,Math.max(22,w*.028,numberLabel(number).length*w*.014)/w);badge={x:m.rect.x+m.rect.w-bw,y:m.rect.y,w:bw,h:bh};}
     return {label:safe?label:null,badge,number,leader,automatic:false};
    }
    const r=m.rect,q=safe?labelConnection(r,label,w,h):null,font=markFontSize(m,w)*w,other=marks.filter(v=>v!==m&&shapeVisible(v)),span=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*w,vertical=(a,b)=>Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))*h,aligned=q&&(span(r,label)>=Math.min(font*.55,r.w*w,label.w*w)||vertical(r,label)>=Math.min(font*.55,r.h*h,label.h*h)),near=q&&aligned&&q.distance<=font*.7&&!other.some(v=>labelConnection(v.rect,label,w,h).distance<q.distance+font*.3&&(span(v.rect,label)>0||vertical(v.rect,label)>0));
    const stored=label?.connection,exact=q&&stored&&['a','b'].every(k=>validPoint(stored[k])&&Math.abs(stored[k].x-q[k].x)<1e-8&&Math.abs(stored[k].y-q[k].y)<1e-8);
    const path=label?.localRoute,local=safe&&Array.isArray(path)&&path.length>=2&&path.every(validPoint)&&onEdge(path[0],r,w,h)&&onEdge(path.at(-1),label,w,h)&&!blockedTeachingRoute(path,other.map(v=>v.rect),w,h,liveStoredExitProofs(m))&&!blockedTeachingRoute(path,other.flatMap(v=>v.label?.safe?[v.label]:[]),w,h)?{a:path[0],b:path.at(-1),path}:null,leader=local||(!near&&exact&&q.distance>font*.7&&connectionSamples(q,w,h).every(s=>!other.some(v=>overlaps(s,v.rect)||v.label?.safe&&overlaps(s,v.label)))?stored:null);
    const tableHeader=label?.sourceTableHeader,tableAdjacent=safe&&sourceBound&&tableHeader&&validRect(tableHeader.headerRect)&&validRect(tableHeader.ownerRect)&&['x','y','w','h'].every(k=>tableHeader.ownerRect[k]===r[k])&&label.y+label.h<=tableHeader.headerRect.y+Number.EPSILON&&span(tableHeader.headerRect,label)>0;
    const visible=safe&&(near||leader||tableAdjacent)?label:null;
    let badge=null;if(number!==null&&m.observed?.source!=='manual-pdf-source-reference'&&(!visible||leader&&!leader.path)){
      const saved=label?.badge;
      if(validRect(saved)&&!marks.some(v=>shapeVisible(v)&&overlaps(v.rect,saved)||v.label?.safe&&overlaps(v.label,saved)))badge=saved;
      else {const bh=Math.min(r.h,Math.max(16,w*.020)/h),bw=Math.min(r.w,Math.max(22,w*.028,numberLabel(number).length*w*.014)/w);badge={x:r.x+r.w-bw,y:r.y,w:bw,h:bh};}
    }
    return {label:visible,leader,badge,number,automatic:true};
  }
  function teachingCallouts(s,numbers=effectiveExportNumbers(s.marks)){
    const w=s.w,h=s.h,marks=s.marks,eligible=marks.map((m,i)=>({m,i,n:numbers[i],g:teachingGeometry(m,marks,w,h,numbers[i]),a:m.label?.edgeCallout})).filter(v=>v.g.automatic&&annotationHasText(v.m)&&validPoint(v.a)&&Math.abs(v.a.x-v.m.rect.x-v.m.rect.w/2)<1e-8&&Math.abs(v.a.y-v.m.rect.y-v.m.rect.h)<1e-8&&connectionSamples({a:v.a,b:{x:v.a.x,y:1},distance:(1-v.a.y)*h},w,h).every(r=>!marks.some(m=>m!==v.m&&shapeVisible(m)&&overlaps(r,m.rect))));
    eligible.sort((a,b)=>a.a.x-b.a.x);
    // Adjacent controls on the same row need separate, readable callouts.
    // Only the source-proven clear exit to the image edge may carry a line.
    const groups=[];for(const v of eligible){const last=groups.at(-1),p=last?.at(-1),r=v.m.rect,q=p?.m.rect;if(p&&Math.min(r.y+r.h,q.y+q.h)-Math.max(r.y,q.y)>=Math.min(r.h,q.h)*.5&&(r.x-q.x-q.w)*w<=Math.max(markFontSize(v.m,w),markFontSize(p.m,w))*w)last.push(v);else groups.push([v]);}
    const group=groups.filter(g=>g.length>=2).sort((a,b)=>b.length-a.length)[0]||[];
    // Complete every untouched source-generated named annotation. If the
    // protected geometry leaves no local lane, use a readable red band.
    // A real clear edge is connected; otherwise the attached number is
    // paired with the same full red text, never an isolated-number fallback.
    const remaining=marks.map((m,i)=>({m,i,n:numbers[i],g:teachingGeometry(m,marks,w,h,numbers[i]),a:m.label?.edgeCallout})).filter(v=>v.g.automatic&&annotationHasText(v.m)&&!v.g.label&&!group.some(q=>q.i===v.i));
    const selected=[...group,...remaining].sort((a,b)=>(a.a?.x??a.m.rect.x+a.m.rect.w/2)-(b.a?.x??b.m.rect.x+b.m.rect.w/2));
    if(!selected.length)return null;
    // Source-manual callouts keep the source crop unaltered; a real original
    // printed number already identifies the red box. Full verified text wraps
    // in a readable adjacent band instead of shrinking to one line.
    if(selected.every(v=>v.m.observed?.source==='manual-pdf-source-reference')){
     const font=Math.max(22,w*.028),items=[];let y=1;
     for(const v of selected.sort((a,b)=>a.i-b.i)){const text=annotationLabelText(marks,v.i,numbers),dims=labelSize(text,w,h,{fontSize:font/w},.94),rowHeight=(dims.wrapped*font*1.35+Math.max(12,font*.5))/h;items.push({mark:v.m,index:v.i,number:v.n,text,connected:false,wrap:true,label:{x:.03,y,w:.94,h:rowHeight},font:font/w});y+=rowHeight;}
     return {items,height:y-1};
    }
    const maxText=Math.max(...selected.map(v=>Array.from(annotationLabelText(marks,v.i,numbers)).length)),preferred=Math.max(22,w*.028),slots=Math.max(1,Math.floor(w/(preferred*maxText+14))),cols=Math.min(selected.length,slots),slot=1/cols,font=Math.min(preferred,slot*w*.9/maxText),rowHeight=(font*1.5+Math.max(12,font*.8))/h,rows=Math.ceil(selected.length/cols),height=rowHeight*rows;
    const items=selected.map((v,i)=>{const row=Math.floor(i/cols),column=i%cols,connected=!!(row===0&&validPoint(v.a)&&eligible.some(q=>q.i===v.i)),cx=(column+.5)*slot,cy=1+row*rowHeight+rowHeight*.40;return {mark:v.m,index:v.i,number:v.n,text:annotationLabelText(marks,v.i,numbers),connected,needsReview:v.n===null&&!connected,a:connected?v.a:null,b:connected?{x:v.a.x,y:1}:null,c:{x:cx,y:cy},label:{x:column*slot+slot*.03,y:cy,w:slot*.94,h:rowHeight*.60},font:font/w};});
    return {items,height};
  }

  // The presentation can have page space outside a narrow screenshot. Keep
  // the original screenshot and its in-image marks fixed; route remaining
  // source-bound named annotations to that space, using the actual available
  // width and distinct target edge verified against other relevant marks.
  function presentationSideCallouts(s,group,availableLeft,availableRight){
    const out=new Map(),{w,h}=s,marks=s.marks,reserved=[],routes=[],sides=[{edge:0,width:availableLeft,dir:-1},{edge:1,width:availableRight,dir:1}],items=group?.items||[],numbers=effectiveExportNumbers(marks),ctx=sourcePlacementContext(s),preferred=Math.max(...marks.filter(m=>m.autoFontSize===true).map(m=>markFontSize(m,w)*w),Math.max(22,w*.026));
    // The source editor may have a narrow valid fallback label. For actual
    // presentation whitespace choose a readable direct source-bound side
    // label if it recovers measured text capacity. Do not mutate its source.
    const alternatives=ctx?marks.flatMap((m,index)=>{const g=teachingGeometry(m,marks,w,h,numbers[index]),text=annotationLabelText(marks,index,numbers),natural=labelSize(text,w,h,{fontSize:preferred/w}),old=g.label&&labelSize(text,w,h,m,g.label.w);const o=m.observed,target=s.sourceFunction.placementTargets?.find(q=>q.text===m.text&&['x','y','w','h'].every(k=>q.rect[k]===m.rect[k])),sourceOwned=target&&!o?.contextStale&&((['source-scoped-ui-state','source-scoped-ui-function'].includes(o?.source)&&(o.batchOriginal||o.functionGeometry)===teachingSnapshot(m))||(o?.source==='exact-reviewed-guide'&&o.sourceCommit===s.sourceFunction.sourceCommit&&o.sourceReceiptSHA===ctx.sourceReceiptSHA&&o.batchOriginal===teachingSnapshot(m)));return sourceOwned&&g.automatic&&g.label&&old&&text&&!items.some(v=>v.index===index)&&(old.font<preferred||!labelWordsFit(text,w,old.font,old.w)||old.wrapped>natural.wrapped&&(g.label.x<=Number.EPSILON||1-(g.label.x+g.label.w)<=Number.EPSILON))?[{mark:m,index,text,number:numbers[index],optionalLocal:true,old,preferred,natural}]:[];}):[];
    for(const v of [...items.filter(v=>!v.connected||v.a&&v.b&&v.c),...alternatives].sort((a,b)=>a.mark.rect.y-b.mark.rect.y||a.mark.rect.x-b.mark.rect.x)){const r=v.mark.rect,others=marks.filter(m=>m!==v.mark&&shapeVisible(m)),protectedRegions=s.sourceFunction&&s.sourceFunction.imageSHA===s.sha?((sourcePlacementContext(s)?.essentialRegions||s.sourceFunction.protectedRegions)||[]).filter(p=>validRect(p)&&!['x','y','w','h'].every(k=>p[k]===r[k])):[],blocked=[...others.flatMap(m=>[m.rect,...(m.label?.safe?[m.label]:[])]),...protectedRegions],font=(v.preferred||Math.max(22,w*.028))/w,gap=Math.max(3,font*w*.35)/w;let found=false;
      for(const side of [...sides].sort((a,b)=>Math.abs(a.edge-r.x-r.w/2)-Math.abs(b.edge-r.x-r.w/2))){const room=side.width-gap;if(!(room>0))continue;const size=labelSize(v.text,w,h,{fontSize:font},room);if(!size.fits||size.w>room||!labelWordsFit(v.text,w,size.font,size.w)||v.optionalLocal&&size.font<=v.old.font&&size.wrapped>=v.old.wrapped)continue;
        const center=r.y+r.h/2,a={x:side.dir>0?r.x+r.w:r.x,y:center},b={x:side.edge,y:center};if(blockedTeachingRoute([a,b],blocked,w,h,exitProofs(s,v.mark)))continue;
        for(const cy of [center,center-size.h,center+size.h,center-2*size.h,center+2*size.h]){const ly=clamp(cy-size.h/2,0,1-size.h),label={x:side.dir>0?1+gap:-gap-size.w,y:ly,w:size.w,h:size.h},c={x:side.dir>0?label.x:label.x+label.w,y:ly+size.h/2},path=[a,b,c],exit={x:Math.min(b.x,c.x)-1/w,y:Math.min(b.y,c.y)-1/h,w:Math.abs(b.x-c.x)+2/w,h:Math.abs(b.y-c.y)+2/h};const distance=p=>p.slice(1).reduce((n,x,i)=>n+Math.hypot((x.x-p[i].x)*w,(x.y-p[i].y)*h),0);
        // A direct source-safe side can be closer than a connected footer
        // when the actual presentation has room. Do not force either side.
        if(v.connected&&distance(path)>=distance(v.path||[v.a,v.b,v.c]))continue;
        if(reserved.some(q=>overlaps(q,label)||overlaps(q,exit))||routes.some(q=>overlaps(q,label)||overlaps(q,exit)))continue;out.set(v.index,{...v,connected:true,side:true,label,font,path});reserved.push(label);routes.push(exit);found=true;break;}if(found)break;
      }
    }return out;
  }
  function teachingBandHTML(s,group=teachingCallouts(s),side=new Map()){
    side=new Map([...side].filter(([,v])=>!v.optionalLocal));if(!group)return '';const {w,h}=s,H=group.height*h;
    // Source-manual text is external to the genuine page crop. A flowing
    // label stays readable on mobile instead of scaling the text with the
    // original screenshot or clipping a fixed-height callout.
    if(group.items.every(v=>v.wrap))return '<div class="teaching-band manual-reference-band" style="width:'+w+'px;max-width:100%;box-sizing:border-box">'+group.items.map(v=>'<div class="teaching-band-label" style="position:static;padding:.4em .75em;font-size:clamp(16px,2.8cqw,28px);text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.35">'+html(v.text)+'</div>').join('')+'</div>';
    const lines=group.items.filter(v=>v.connected).map(v=>'<line'+(side.has(v.index)?' class="presentation-original-side-connector"':'')+' x1="'+v.b.x*w+'" y1="0" x2="'+v.c.x*w+'" y2="'+(v.c.y-1)*h+'" stroke="#d00019" stroke-width="'+Math.max(1,w*.0018)+'"/>').join('');
    const sideLines=[...side.values()].map(v=>'<polyline points="'+v.path.map(p=>p.x*w+','+(p.y-1)*h).join(' ')+'" stroke="#d00019" stroke-width="'+Math.max(1,w*.0018)+'" fill="none"/>').join('');
    return '<div class="teaching-band" style="width:'+w+'px;aspect-ratio:'+w+'/'+H+'"><svg viewBox="0 0 '+w+' '+H+'" class="arrow-art">'+lines+'</svg>'+(sideLines?'<svg viewBox="0 0 '+w+' '+H+'" class="arrow-art presentation-side-lines" style="display:none">'+sideLines+'</svg>':'')+group.items.map(v=>{const q=side.get(v.index),style=q?';--side-left:'+q.label.x*100+'%;--side-top:'+(q.label.y-1)/group.height*100+'%;--side-width:'+q.label.w*100+'%;--side-height:'+q.label.h/group.height*100+'%;--side-font:'+q.font*100+'cqw;--side-align:'+(q.label.x<0?'right':'left'):'';return '<div data-teaching-index="'+v.index+'"'+(v.needsReview&&!q?' title="標記位置待核對，點選註解可回到對應紅框"':'')+' class="teaching-band-label'+(q?' presentation-side-label':'')+(v.needsReview?' teaching-position-held':'')+'" style="'+styleRect({...v.label,y:(v.label.y-1)/group.height,h:v.label.h/group.height})+';font-size:'+v.font*100+'cqw'+(v.wrap?';white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.35':'')+style+'">'+html(v.text)+'</div>';}).join('')+'</div>';
  }
  function teachingLeaderSVG(q,w,h){return q?'<svg class="arrow-art teaching-leader" viewBox="0 0 '+w+' '+h+'" aria-label="註解連線"><polyline points="'+(q.path||[q.a,q.b]).map(p=>p.x*w+','+p.y*h).join(' ')+'" stroke="#d00019" stroke-width="'+Math.max(1,w*.0018)+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>':'';}
  const imageURL=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  function validate(input){if(!input||input.version!==1||typeof input.title!=='string'||!Array.isArray(input.steps)||!Array.isArray(input.trash))throw Error('不是有效的 SOP 備份');
    const ids=new Set(),hash=new Set();
    for(const s of [...input.steps,...input.trash]){if(!s||typeof s.id!=='string'||ids.has(s.id)||typeof s.title!=='string'||typeof s.note!=='string'||!Array.isArray(s.marks))throw Error('備份內有不正確的步驟');
      if(isText(s)){if(s.marks.length||s.data||s.sha)throw Error('文字步驟格式不正確');ids.add(s.id);continue;}
      if(s.sourceTopicId!==undefined&&(typeof s.sourceTopicId!=='string'||!s.sourceTopicId))throw Error('來源主題格式不正確');if(s.groupId!==undefined&&(typeof s.groupId!=='string'||!s.groupId))throw Error('圖片群組格式不正確');if((s.kind&&s.kind!=='image')||typeof s.sha!=='string'||!/^([a-f0-9]{64})$/.test(s.sha)||hash.has(s.sha)||!imageURL.test(s.data)||!Number.isInteger(s.w)||!Number.isInteger(s.h)||s.w<=0||s.h<=0)throw Error('備份內有不正確或重複的截圖');
      if(s.sourceTime!==undefined&&!validTime(s.sourceTime))throw Error('圖片時間資料不正確');if(s.visualTransition!==undefined&&!validVisualTransition(s.visualTransition,s.sha))throw Error('畫面比較備份不正確');if(s.ocrRefinement!==undefined&&!validRefinement(s.ocrRefinement,s.sha))throw Error('局部辨識備份不正確');if(s.dismissedAutoDraftKeys!==undefined&&(!Array.isArray(s.dismissedAutoDraftKeys)||s.dismissedAutoDraftKeys.some(k=>!short(k))))throw Error('已取消的草稿格式不正確');if(s.ocrReading!==undefined){const r=s.ocrReading;if(!short(r?.recipe)||r.imageSHA!==s.sha||validateOCR(r,s.sha).length!==r.candidates.length)throw Error('圖片辨識備份不正確');}ids.add(s.id);hash.add(s.sha);const markids=new Set();
      for(const m of s.marks){if(m?.kind!==undefined&&!['box','ellipse','arrow'].includes(m.kind))throw Error('標記形狀不正確');if(m?.lineWidth!==undefined&&!validLineWidth(m.lineWidth))throw Error('線條粗細不正確');if(m?.fontSize!==undefined&&!validFontSize(m.fontSize))throw Error('文字大小不正確');if(m?.autoFontSize!==undefined&&typeof m.autoFontSize!=='boolean')throw Error('自動文字大小設定不正確');if(m?.annotationVisible!==undefined&&typeof m.annotationVisible!=='boolean')throw Error('註解顯示設定不正確');if(m?.shapeVisible!==undefined&&typeof m.shapeVisible!=='boolean'||!shapeVisible(m)&&!annotationHasText(m))throw Error('圖形顯示設定不正確');if(m?.numberMode!==undefined&&!['auto','custom','none'].includes(m.numberMode)||m?.customNumber!==undefined&&!validCustomNumber(m.customNumber)||m?.numberMode==='custom'&&!validCustomNumber(m.customNumber))throw Error('註解編號不正確');if(isArrow(m)&&(!validPoint(m.start)||!validPoint(m.end)||arrowLength(m.start,m.end,s.w,s.h)<=0||!['x','y','w','h'].every(k=>Math.abs(m.rect?.[k]-arrowRect(m.start,m.end,s.w,s.h)[k])<1e-8)))throw Error('箭頭座標不正確');if(!m||typeof m.id!=='string'||markids.has(m.id)||!validRect(m.rect)||typeof m.text!=='string'||(m.label!==null&&!validRect(m.label)))throw Error('備份內有不正確的紅框');markids.add(m.id);}
    }
    const groupIds=new Set();for(const g of stepGroups(input.steps)){const id=g[0].groupId;if(id){if(groupIds.has(id)||g.some(isText))throw Error('圖片群組必須相鄰');groupIds.add(id);}}if(input.lexicon!==undefined&&(!Array.isArray(input.lexicon)||input.lexicon.some(r=>!termRow(r?.source,r?.target,r?.scope,r?.origin))))throw Error('詞庫備份格式不正確。');
    return copy(input);
  }
  const html = t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const styleRect=r=>`left:${r.x*100}%;top:${r.y*100}%;width:${r.w*100}%;height:${r.h*100}%`;
  function markHTML(m,j,marks,w,h,numbers,callout){const n=numbers[j],text=annotationLabelText(marks,j,numbers),g=teachingGeometry(m,marks,w,h,n),safe=!!g.label&&!callout,needsBadge=n!==null&&!safe&&!g.automatic;let shape='';if(shapeVisible(m)){if(isArrow(m))shape=arrowSVG(m,w,h)+(needsBadge?'<span class="badge" style="left:'+m.start.x*100+'%;top:'+m.start.y*100+'%">'+numberLabel(n)+'</span>':'');else shape='<div class="box'+(isEllipse(m)?' ellipse':'')+'" style="'+styleRect(m.rect)+(m.lineWidth!==undefined?';--stroke:max(1px,'+(markLineWidth(m)*100)+'cqw)':'')+'">'+(needsBadge?'<span class="badge">'+numberLabel(n)+'</span>':'')+'</div>';}return shape+teachingLeaderSVG(callout?.connected?{a:callout.a,b:callout.b}:callout?null:g.leader,w,h)+(g.badge&&(!callout||!callout.connected)?'<span class="badge teaching-badge" style="'+styleRect(g.badge)+';top:'+g.badge.y*100+'%;font-size:'+Math.min(g.badge.h*h/w*.72,g.badge.w/Math.max(1,numberLabel(n).length)*.83)*100+'cqw;line-height:1;text-align:center;padding:0">'+numberLabel(n)+'</span>':'')+(safe?'<div class="label" style="'+styleRect(g.label)+(g.label.overlay?';background:white':'')+';--f:'+markFontSize(m,w)*100+'cqw">'+html(text)+'</div>':'');}
  function imageMarkHTML(s,side=new Map()){const numbers=effectiveExportNumbers(s.marks),group=teachingCallouts(s,numbers);return s.marks.map((m,j)=>{const text=markHTML(m,j,s.marks,s.w,s.h,numbers,group?.items.find(v=>v.index===j));const q=side.get(j);if(!q)return text;const normal=text.replace('class="badge teaching-badge"','class="badge teaching-badge presentation-side-badge"').replace('class="arrow-art teaching-leader"','class="arrow-art teaching-leader presentation-original-side-connector"');if(!q.optionalLocal)return normal;return normal.replace('class="label"','class="label presentation-original-local-label"')+'<div class="presentation-optional-side" style="display:none">'+teachingLeaderSVG({path:q.path},s.w,s.h)+'<div class="label" style="'+styleRect(q.label)+';--f:'+q.font*100+'cqw;text-align:'+(q.label.x<0?'right':'left')+'">'+html(q.text)+'</div></div>';}).join('');}
  function presentationFigureHTML(s,availableWidth){
    const width=Math.min(s.w,availableWidth),room=Math.max(0,(availableWidth-width)/2/width),numbers=effectiveExportNumbers(s.marks),group=teachingCallouts(s,numbers),side=presentationSideCallouts(s,group,room,room),id='teaching-'+[s.id,...s.marks.map(m=>m.id),Math.ceil(width)].join('-').replace(/[^a-zA-Z0-9_-]/g,'-'),left=Math.max(0,...[...side.values()].map(v=>-v.label.x)),right=Math.max(0,...[...side.values()].map(v=>v.label.x+v.label.w-1)),threshold=Math.ceil(width*(1+2*Math.max(left,right)));
    const rules=side.size?'<style>@container teaching-layout (min-width:'+threshold+'px){ #'+id+' .presentation-side-lines{display:block!important}#'+id+' .presentation-side-badge{display:none}#'+id+' .presentation-original-side-connector{display:none}#'+id+' .presentation-original-local-label{display:none}#'+id+' .presentation-optional-side{display:block!important}#'+id+' .presentation-side-label{outline:none;left:var(--side-left)!important;top:var(--side-top)!important;width:var(--side-width)!important;height:var(--side-height)!important;font-size:var(--side-font)!important;text-align:var(--side-align);white-space:normal;align-content:center}}</style>':'';
    const plane='<div class="plane" style="width:'+width+'px"><img src="'+s.data+'" alt="'+html(s.title)+'">'+imageMarkHTML(s,side)+'</div>';
    return '<div style="container:teaching-layout / inline-size"><div id="'+id+'">'+rules+plane+teachingBandHTML(s,group,side).replace('width:'+s.w+'px','width:'+width+'px')+imageActionHTML(s)+'</div></div>';
  }
  function imageActionHTML(s){const numbers=effectiveExportNumbers(s.marks),group=teachingCallouts(s,numbers),rows=s.marks.flatMap((m,j)=>annotationHasText(m)&&!group?.items.some(v=>v.index===j)&&!teachingGeometry(m,s.marks,s.w,s.h,numbers[j]).label?['<p>'+html(annotationActionText(s.marks,j,numbers))+'</p>']:[]);return rows.length?'<div class="actions">'+rows.join('')+'</div>':'';}
  function sourceReferenceTable(step){
    const a=step?.sourceManual,t=a?.referenceTable;
    if(!['reference','materials'].includes(a?.kind)||step.note!==a.originalNote||t?.schema!=='source-reference-product-table-presentation-v1'||!t.sourceOnly||t.operationAuthority!==false||!Array.isArray(t.columns)||!t.columns.length||!t.columns.every(x=>typeof x==='string')||!Array.isArray(t.rows)||!t.rows.length||t.rows.some(r=>!['product','context'].includes(r.role)||r.cells?.length!==t.columns.length||!r.cells.every(x=>typeof x==='string'))||![t.before,t.context,t.after].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'))||typeof t.heading!=='string')return null;
    return t;
  }
  // Automatic source procedure notes retain a command as an editable fallback
  // for a hidden/missing mark. Project it once when the exact same visible
  // source mark already presents it. Do not alter stored notes or manual edits.
  function sourceProcedurePresentationNote(s){
    const note=s?.note;
    if(s?.sourceManual?.kind!=='procedure'||typeof note!=='string')return note;
    const marked=s.marks?.find(m=>annotationHasText(m)&&typeof m.text==='string'&&m.text.trim()&&m.observed?.source==='manual-pdf-source-reference'&&m.observed.manualGeometry);
    const prefix=marked&&marked.text+'\n';
    return prefix&&typeof s.sourceManual.originalNote==='string'&&s.sourceManual.originalNote.startsWith(prefix)&&note.startsWith(prefix)?note.slice(prefix.length):note;
  }
  function sourceNoteHTML(s){
    const t=sourceReferenceTable(s),paragraph=x=>'<p>'+html(x).replace(/\n/g,'<br>')+'</p>';
    if(!t){const note=sourceProcedurePresentationNote(s);return note?paragraph(note):'';}
    return t.before.map(paragraph).join('')+'<table class="source-product-table"><caption>'+html([t.heading,...t.context].join('\n')).replace(/\n/g,'<br>')+'</caption><thead><tr>'+t.columns.map(x=>'<th scope="col">'+html(x)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(r=>'<tr>'+r.cells.map(x=>'<td>'+html(x).replace(/\n/g,'<br>')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+t.after.map(paragraph).join('');
  }
  function legacyHTMLSections(steps){return stepGroups(steps).map((group,i)=>'<section><h2>'+(group[0].sourceManual?'':String(i+1)+'．')+html(group[0].title)+'</h2>'+group.map((s,k)=>isText(s)?sourceNoteHTML(s):(k?'<h3>'+html(s.title)+'</h3>':'')+'<div class="plane" style="width:'+s.w+'px"><img src="'+s.data+'" alt="'+html(s.title)+'">'+imageMarkHTML(s)+'</div>'+teachingBandHTML(s)+sourceNoteHTML(s)+imageActionHTML(s)).join('')+'</section>').join('');}
  function legacyExportHTML(doc){return '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+html(doc.title)+'</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:1100px;margin:auto;padding:20px;color:#142235}h1{font-size:1.9rem}section{margin:24px 0;break-inside:avoid-page}h2{font-size:1.2rem}.plane{position:relative;max-width:100%;margin:auto;container-type:inline-size}.plane img{width:100%;display:block;height:auto}.box,.label{position:absolute;box-sizing:border-box}.arrow-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.box{border:var(--stroke,max(2px,.35cqw)) solid #d00019}.box.ellipse{border-radius:50%}.badge{position:absolute;left:0;top:-1em;background:#d00019;color:white;border-radius:3px;padding:0 .2em;font-size:clamp(9px,1.8cqw,22px);font-weight:bold;line-height:1.15}.label{color:#c00013;font-size:var(--f);font-weight:800;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}.teaching-band{position:relative;max-width:100%;margin:auto;container-type:inline-size;background:white}.teaching-band-label{position:absolute;color:#c00013;font-weight:800;line-height:1.1;text-align:center;white-space:nowrap}.teaching-position-held{outline:1px dashed #d00019;outline-offset:2px}.label.unsafe{background:white;border:1px dashed #c00013}.hint{color:#38516c;font-size:.9rem}.actions{padding-left:1.4rem}.source-product-table{border-collapse:collapse;width:100%;margin:1em 0}.source-product-table caption{text-align:left;font-weight:700}.source-product-table th,.source-product-table td{padding:.45em .6em;border:1px solid #c5cdd5;text-align:left;vertical-align:top;overflow-wrap:anywhere}.source-product-table th{background:#f0f4f7}.source-product-table thead{display:table-header-group}.source-product-table tr{break-inside:avoid}.print{padding:10px 16px;border:1px solid #ccc;background:white;border-radius:8px}@media print{.print{display:none}body{padding:0}section{break-inside:avoid-page}}@media(max-width:600px){body{padding:10px}.plane{overflow:auto}.label{min-width:0}.actions{font-size:.95rem}}</style><h1>'+html(doc.title)+'</h1><button class="print" onclick="print()">列印／PDF</button>'+legacyHTMLSections(doc.steps)+'</html>';}
  function effectiveExportNumbers(marks){const normal=markNumbers(marks);return marks.map((m,i)=>{const n=globalThis.SopTopicLayout?.projectionNumber(m);return n===null||validCustomNumber(n)?n:normal[i];});}
  function exportHTML(doc){
    const T=globalThis.SopTopicLayout;if(!T||!doc.topicDrafts?.length)return legacyExportHTML(doc);
    const shell=legacyExportHTML({...doc,steps:[]}),mixed=doc.steps.some(s=>s.sourceManual),blocks=mixed?T.mixedExportBlocks(doc):T.draftTopics(doc).map(topic=>({kind:'topic',topic,doc})),parts=[];let i=0;
    for(const block of blocks){if(block.kind==='manual'){parts.push(legacyHTMLSections(block.steps));continue;}const {topic}=block;
     const source=topic.status==='reference'?'原廠方法參考，非現場動作證明。':topic.status==='review'?'仍需核對實際操作；未確認項目不當成指令。':'';
     const pages=T.exportPlan(topic,block.doc,{measure:T.browserMeasure});
     for(const page of pages){
      const content=(steps,media,availableWidth=1100)=>{const summary=steps.filter(x=>x.role==='summary').map(x=>'<li>'+html(x.action||'操作尚待核對')+(x.result?'；'+html(x.result):'')+'</li>').join('');
       const noteList=steps.filter(x=>x.role!=='summary').map(m=>'<li'+(m.number===null?' style="list-style:none"':' value="'+m.number+'"')+'>'+html(m.action)+(m.result?'；'+html(m.result):'')+'</li>').join('');
       const figures=media.map(({step:s})=>'<figure><figcaption>'+html(s.title)+'</figcaption>'+presentationFigureHTML(s,availableWidth)+'</figure>').join('');return (summary?'<ul>'+summary+'</ul>':'')+(noteList?'<ol class="topic-numbered">'+noteList+'</ol>':'')+'<div class="topic-images">'+figures+'</div>';};
      const columns=page.columns?.length?'<div class="topic-columns">'+page.columns.map(c=>'<div class="topic-column" style="flex:'+c.width.toFixed(3)+' 1 '+Math.ceil(c.media[0].width)+'px;min-width:min(100%,'+Math.ceil(c.media[0].width)+'px)">'+content(c.steps,c.media,c.width)+'</div>').join('')+'</div>':content(page.steps,page.media);
      parts.push('<section class="sop-topic"><h2>'+String(i+1)+'．'+html(topic.title)+(page.continuation?'（續 '+page.page+'）':'')+'</h2>'+(source&&!page.continuation?'<p class="hint">'+source+'</p>':'')+columns+'</section>');
     }
     i++;
    }
    return shell.replace('</style>','.sop-topic{break-inside:auto}.topic-images figure{margin:16px 0;break-inside:avoid}.topic-numbered{break-after:avoid;color:#111}.topic-images .plane{max-width:100%}@media(min-width:1700px){body{max-width:1600px}.topic-images{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}}.topic-columns{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}.topic-column{min-width:0;break-inside:avoid}.topic-columns .topic-images{display:block}@media print{.sop-topic{break-before:page}.topic-images{display:block}.topic-images figure{break-inside:avoid-page}}</style>').replace('</html>',parts.join('')+'</html>');
  }
  // Exact labels only. Imported domain-specific or conflicting targets never broaden by substring.
  const uiTerms = [
    ...Object.entries({'Accept':'接受','Apply':'套用','Exit':'離開','Add':'新增','Next':'下一個','New':'新增','Copy':'複製','Specify':'指定','Main Menu':'主選單','Utilities':'工具程式'}).map(([source,target])=>({source,target,scope:'exact printed UI label',origin:'translator-ui-7735b6b'})),
    ...Object.entries({'Open':'開啟','Choose File':'選擇檔案','Save':'儲存','Save As':'另存新檔','Cancel':'取消','Close':'關閉','OK':'確定','Confirm':'確認','Search':'查詢','Import':'匯入','Export':'匯出','Delete':'刪除','Edit':'編輯','Select':'選取','Browse':'瀏覽'}).map(([source,target])=>({source,target,scope:'general exact UI label',origin:'sop-general-ui'}))
  ];
  const termKey = v=>String(v??'').normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
  const short = v=>typeof v==='string'&&v.trim().length>0;
  function termRow(source,target,scope,origin){if(!short(source)||!short(target)||!short(scope)||!short(origin))return null;return {source:source.trim(),target:target.trim(),scope:scope.trim(),origin:origin.trim()};}
  function importTerms(text){
    if(typeof text!=='string')throw Error('詞庫格式不正確。');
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
  // Snapshot is derived from the actual public translator UI and independent
  // of a user's browser storage. General pairs are reading aids; equipment
  // rows and conflicts retain contextual scope, not automatic authority.
  const translatorSnapshot=typeof module!=='undefined'&&module.exports?require('./translator-lexicon.js'):g.SopTranslatorLexicon;
  const translatorGroups=translatorSnapshot?.schema==='public-translator-dictionary-v1'?translatorSnapshot.groups:[];
  const translatorBySource=new Map();for(const group of translatorGroups){const key=termKey(group.source),list=translatorBySource.get(key)??[];list.push(group);translatorBySource.set(key,list);}
  function sharedTranslatorTerm(label){if(g.SopApprovedSemanticBridge){const approved=g.SopApprovedSemanticBridge.current?.generalTerm(label,{disabledKeys:g.SopApprovedSemanticBridge.disabledKeys});return approved?{source:approved.source,target:approved.target,scope:'共用已核准原生詞義／通用',origin:'translator-public-shared'}:null;}const groups=translatorBySource.get(termKey(label))??[];if(new Set(groups.map(g=>g.target)).size!==1)return null;const pair=groups.find(g=>g.records.some(r=>r.kind==='glossary'&&r.processes.includes('通用')));return pair?{source:pair.source,target:pair.target,scope:'正式翻譯詞庫／通用',origin:'translator-public-shared'}:null;}
  const sopExtras=uiTerms.filter(r=>!translatorGroups.some(g=>termKey(g.source)===termKey(r.source)&&g.target===r.target));
  function termFor(label,rows=[]){
    const k=termKey(label);if(!k)return null;
    const manual=rows.filter(r=>r.origin==='user-selected'&&termKey(r.source)===k);
    const imported=rows.filter(r=>r.origin!=='user-selected'&&termKey(r.source)===k);
    const general=uiTerms.filter(r=>termKey(r.source)===k);
    const localShared=g.SopLocalTranslatorApproval?.current?.term(label),shared=sharedTranslatorTerm(label);
    const matched=manual.length?manual:localShared?[localShared]:general.length?general:imported.length?imported:shared?[shared]:[];
    if(matched.length){if(new Set(matched.map(r=>r.target)).size!==1)return null;return matched[0];}
    return null;
  }
  const applicableTerm=t=>!!t&&['user-selected','translator-ui-7735b6b','sop-general-ui','translator-public-shared','translator-local-shared'].includes(t.origin);
  // Read-only catalogue of the actual local and built-in pairs. Never infer
  // a term from a substring or alter the resolver's scope/override rules.
  function lexiconPage(local=[],query='',page=0,process='all'){
    const fold=v=>String(v??'').normalize('NFKC').toLowerCase(),whole=fold(query).trim(),words=whole.split(/\s+/u).filter(Boolean),matches=row=>(process==='all'||row.processes.includes(process))&&words.every(w=>fold([row.source,row.target,row.context,row.url,...row.processes].join(' ')).includes(w));
    const approved=g.SopApprovedSemanticBridge?.current,activeGroups=approved?.lexiconGroups||translatorGroups,activeExtras=uiTerms.filter(r=>!activeGroups.some(g=>termKey(g.source)===termKey(r.source)&&g.target===r.target));const sourceGroups=activeGroups.filter(pair=>pair.records.some(r=>matches({...r,source:pair.source,target:pair.target}))).map(pair=>({...pair,origin:'內建',status:'',scope:pair.summary.join('、')}));
    const linked=g.SopLocalTranslatorApproval?.current?.terms||[];const extras=[...activeExtras.map(row=>({row,origin:'內建',processes:['通用']})),...local.map(row=>({row,origin:row.origin==='user-selected'?'本機':'匯入',processes:['未分類']})),...linked.map(row=>({row,origin:'本機翻譯器',processes:['未分類']}))].filter(({row,processes})=>matches({...row,context:row.scope,processes})).map(({row,origin,processes})=>({...row,origin,rawOrigin:row.origin,processes,summary:[row.scope],records:[]}));
    const rank=r=>!whole?0:fold(r.source)===whole||fold(r.target)===whole?0:fold(r.source).startsWith(whole)||fold(r.target).startsWith(whole)?1:2;
    const all=[...sourceGroups,...extras].sort((a,b)=>rank(a)-rank(b)||a.source.localeCompare(b.source,'en')||a.target.localeCompare(b.target,'zh-Hant'));
    const pages=Math.max(1,Math.ceil(all.length/12)),index=clamp(Math.trunc(Number(page)||0),0,pages-1);
    const rows=all.slice(index*12,index*12+12).map(row=>{const active=termFor(row.source,local),same=active?.target===row.target&&(row.rawOrigin?active.origin===row.rawOrigin:true),contextOnly=(row.origin==='匯入'&&row.rawOrigin!=='user-selected')||(row.records?.length&&!row.records.some(r=>r.kind==='glossary'&&r.processes.includes('通用')));return {...row,status:row.origin+'・'+(same?applicableTerm(active)?'目前使用':'適用範圍待核對':contextOnly?'適用範圍待核對':active?'未套用':'比對待核對')};});
    return {translatorCount:activeGroups.length,builtinCount:activeGroups.length+activeExtras.length,sopExtraCount:activeExtras.length,localCount:local.length+linked.length,count:all.length,page:index,pages,rows,sourceCommit:approved?.translatorCommit??translatorSnapshot?.commit??null};
  }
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
    if(!t||t.source!=='browser-visible-control'||t.userSelected!==true||t.stable!==true||!targetRoles.has(t.role)||typeof t.label!=='string'||!validRect(t.rect)||t.rect.w*d.image.w<1||t.rect.h*d.image.h<1)throw Error('操作目標未確認或不在原圖範圍。');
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
    if(d?.schema!=='sop-ocr-candidates-v1'||d.imageSHA!==sha||!Array.isArray(d.candidates))throw Error('OCR候選與目前圖片不符。');
    return d.candidates.filter(r=>r&&short(r.text)&&validRect(r.rect)&&(r.confidence===null||Number.isFinite(r.confidence)&&r.confidence>=0&&r.confidence<=1)).map(r=>({text:r.text.trim(),rect:copy(r.rect),confidence:r.confidence}));
  }
  function saveOCRReading(step,recipe,rows){if(!step||isText(step)||!short(recipe))throw Error('辨識資料格式不正確');const rec={schema:'sop-ocr-candidates-v1',recipe,imageSHA:step.sha,candidates:rows};rec.candidates=validateOCR(rec,step.sha);step.ocrReading=rec;return rec.candidates;}
  function getOCRReading(step,recipe){const r=step?.ocrReading;if(!r||r.recipe!==recipe||r.imageSHA!==step.sha)return null;try{return validateOCR(r,step.sha);}catch{return null;}}
  const refinementVersion='local-control-v1';
  function validRefinement(record,sha){return record?.imageSHA===sha&&record.version===refinementVersion&&record.complete===true&&(record.resultContexts===undefined||Array.isArray(record.resultContexts)&&record.resultContexts.every(x=>/^[a-f0-9]{64}$/u.test(x)))&&Array.isArray(record.results)&&record.results.every(r=>r?.imageSHA===sha&&short(r.key)&&validRect(r.region)&&Array.isArray(r.candidates)&&r.candidates.every(v=>short(v?.text)&&validRect(v.rect)&&(v.confidence===null||Number.isFinite(v.confidence)&&v.confidence>=0&&v.confidence<=1)));}
  function saveOCRRefinements(step,results,{resultContexts=step.ocrRefinement?.resultContexts||[]}={}){const r={imageSHA:step.sha,version:refinementVersion,complete:true,results:copy(results),resultContexts:[...new Set(resultContexts)]};if(!validRefinement(r,step.sha))throw Error('局部辨識結果不正確');step.ocrRefinement=r;return r.results;}
  function getOCRRefinements(step){return step&&validRefinement(step.ocrRefinement,step.sha)?step.ocrRefinement.results:null;}
  function reflowCurrentAutomaticMarks(step,marks,blank,protectedRegions=[]){
    if(!step||!Array.isArray(marks)||!marks.length||marks.some(m=>!step.marks.includes(m)||m.autoFontSize!==true||!m.observed?.draft||m.observed.batchOriginal!==JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end})))return false;
    return planRelevantTeachingLabels(step,marks,protectedRegions,blank);
  }
  function reflowVerifiedSourceFunctionMarks(step,blank,verifiedPairRows=[],{preserveGeometryWhenOnlyInstruction=false,verifiedGuideOwners=[]}={}){
    const f=step.sourceFunction;if(!sourcePlacementContext(step))return false;
    const same=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-10),targets=f.placementTargets||null;
    const matches=m=>targets?.filter(q=>(q.text===m.text||q.sourceTextMigration?.sourceFrameSHA===step.sha&&q.sourceTextMigration.priorText===m.text)&&(same(q.rect,m.rect)||(q.sourceOwnerExpansion||q.sourceOwnerRelocation)?.sourceFrameSHA===step.sha&&[(q.sourceOwnerExpansion||q.sourceOwnerRelocation).priorRect,...((q.sourceOwnerExpansion||q.sourceOwnerRelocation).priorRects||[])].some(r=>same(r,m.rect))))||[];
    const pairProof=m=>m.observed.source==='source-scoped-ui-state'&&m.observed.batchOriginal===teachingSnapshot(m)&&targets&&matches(m).length===1&&verifiedPairRows.some(r=>r.key===m.observed.batchPairKey&&r.source===m.observed.sourceId&&r.sourceCommit===m.observed.sourceCommit&&(r.sourceCommit===f.sourceCommit||r.sourceCommit===f.placementPriorCommit)&&r.status==='evidence-draft'&&(r.beforeId===step.id||r.afterId===step.id)&&r.stateEvidence?.before?.method==='verified-source-frame'&&r.stateEvidence?.after?.method==='verified-source-frame');
    const functionProof=m=>m.observed.source==='source-scoped-ui-function'&&m.observed.sourceId===f.source&&m.observed.sourceCommit===f.sourceCommit&&m.observed.functionImageSHA===step.sha&&m.observed.functionOriginal===m.text&&m.observed.functionGeometry===teachingSnapshot(m)&&(!targets||matches(m).length===1);
    const guideProof=m=>m.observed.source==='exact-reviewed-guide'&&m.observed.batchOriginal===teachingSnapshot(m)&&verifiedGuideOwners.some(v=>v.markId===m.id&&v.imageSHA===step.sha&&v.key===m.observed.autoDraftKey&&v.sourceId===m.observed.sourceId&&v.sourceCommit===m.observed.sourceCommit&&v.sourceReceiptSHA===m.observed.sourceReceiptSHA&&v.pairKey===m.observed.batchPairKey&&v.text===m.text&&same(v.rect,m.rect))&&matches(m).length===1;
    const marks=step.marks.filter(m=>m.autoFontSize===true&&m.observed&&!m.observed.contextStale&&(functionProof(m)||pairProof(m)||guideProof(m)));
    if(!marks.length)return false;const before=marks.map(teachingSnapshot),instructionChanged=marks.some(m=>{const q=matches(m)[0];return q?.instruction&&(m.observed.source==='source-scoped-ui-function'&&m.observed.functionInstruction!==q.instruction||q.sourceInstructionOverride&&m.observed.source==='source-scoped-ui-state'&&m.observed.sourceInstruction!==q.instruction);});
    const geometryCurrent=()=>marks.every(m=>{const target=matches(m)[0],g=teachingGeometry(m,step.marks,step.w,step.h,step.marks.indexOf(m)+1);return target&&target.text===m.text&&same(target.rect,m.rect)&&g.label&&!teachingLabelConflicts(step,m)&&!m.label?.edgeCallout&&(!m.label?.localRoute||g.leader?.path&&!blockedTeachingRoute(g.leader.path,f.placementContext.essentialRegions.filter(r=>!same(r,m.rect)),step.w,step.h,exitProofs(step,m)));});
    const instructionOnly=preserveGeometryWhenOnlyInstruction&&instructionChanged&&geometryCurrent();
    for(const m of marks){const target=matches(m)[0];const change=target?.sourceOwnerExpansion||target?.sourceOwnerRelocation;if(change?.sourceFrameSHA===step.sha&&[change.priorRect,...(change.priorRects||[])].some(r=>same(r,m.rect)))m.rect={...target.rect};if(target?.sourceTextMigration?.sourceFrameSHA===step.sha&&target.sourceTextMigration.priorText===m.text)m.text=target.text;if(target?.instruction&&target.sourceInstructionOverride&&m.observed.source==='source-scoped-ui-state'){m.observed.sourceInstruction=target.instruction;m.observed.sourceInstructionOriginal=m.text;}if(target?.instruction&&m.observed.source==='source-scoped-ui-function'){m.observed.functionInstruction=target.instruction;m.observed.functionOriginal=m.text;}}
    // Remove prior automatic routes before finding the actual current owner.
    // A former blank-lane connector is never an authorization for this frame.
    if(!instructionOnly){for(const m of marks){delete m.label?.edgeCallout;delete m.label?.localRoute;delete m.label?.connection;}planRelevantTeachingLabels(step,marks,f.placementContext.essentialRegions,blank);}
    for(const m of marks){if(['source-scoped-ui-state','exact-reviewed-guide'].includes(m.observed.source))m.observed.batchOriginal=teachingSnapshot(m);else m.observed.functionGeometry=teachingSnapshot(m);}
    return instructionChanged||marks.some((m,i)=>teachingSnapshot(m)!==before[i]);
  }
  function verifiedContextLayoutNeedsRepair(step,verifiedPairRows=[]){
    if(!sourcePlacementContext(step))return false;const f=step.sourceFunction,targets=f.placementTargets||[],same=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-10);
    return step.marks.some((m,i)=>{if(!m.autoFontSize||m.observed?.contextStale)return false;
      const original=m.observed?.source==='source-scoped-ui-function'?m.observed.functionGeometry:m.observed?.source==='source-scoped-ui-state'&&verifiedPairRows.some(r=>r.key===m.observed.batchPairKey&&r.source===m.observed.sourceId&&r.sourceCommit===m.observed.sourceCommit)?m.observed.batchOriginal:null;
      if(!original||original!==teachingSnapshot(m))return false;const target=targets.find(q=>(q.text===m.text||q.sourceTextMigration?.sourceFrameSHA===step.sha&&q.sourceTextMigration.priorText===m.text)&&(same(q.rect,m.rect)||[(q.sourceOwnerExpansion||q.sourceOwnerRelocation)?.priorRect,...((q.sourceOwnerExpansion||q.sourceOwnerRelocation)?.priorRects||[])].some(r=>same(r,m.rect))));if(!target)return false;
      const g=teachingGeometry(m,step.marks,step.w,step.h,i+1);return target.text!==m.text||!!target.instruction&&(m.observed.source==='source-scoped-ui-function'&&m.observed.functionInstruction!==target.instruction||target.sourceInstructionOverride&&m.observed.source==='source-scoped-ui-state'&&m.observed.sourceInstruction!==target.instruction)||!same(target.rect,m.rect)||!g.label||teachingLabelConflicts(step,m)||!!m.label?.edgeCallout||!!m.label?.localRoute&&(!g.leader||!g.leader.path||blockedTeachingRoute(g.leader.path,f.placementContext.essentialRegions.filter(r=>!same(r,m.rect)),step.w,step.h,exitProofs(step,m)));
    });
  }
  function dismissAutoDraft(step,mark){const k=mark?.observed?.autoDraftKey;if(!short(k))return;step.dismissedAutoDraftKeys=[...new Set([...(step.dismissedAutoDraftKeys||[]),k])];}
  // Only source-bound control proposals from the local evidence resolver enter this path.
  // A proposal is an editable draft, not evidence of an action having been performed.
  // A verified function's source mark key has an authored ordinal, not the
  // identity of the visible owner. Registry insertion/reordering may move an
  // unedited exact owner to another ordinal. Recover the key before filtering
  // new proposals; never touch a manual, dismissed, stale or foreign owner.
  function rebindVerifiedSourceFunctionDraftKeys(step,q,beforeChange=()=>{}){
    const f=step?.sourceFunction,empty={rebound:0,sourceOrder:false},same=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>a[k]===b[k]),matches=(a,b)=>a.text===b.text&&same(a.rect,b.rect);
    if(!f||!q||typeof q.source!=='string'||f.source!==q.source||f.sourceCommit!==q.sourceCommit||f.imageSHA!==step.sha||!sourcePlacementContext(step)||!Array.isArray(f.placementTargets)||!Array.isArray(q.marks)||!q.marks.length||!Array.isArray(step.marks))return empty;
    const slash=q.source.lastIndexOf('/');if(slash<=0)return empty;
    const prefix=[step.sha,'ui-function-v1',q.source.slice(0,slash),q.source.slice(slash+1),''].join(':'),validKey=k=>typeof k==='string'&&k.startsWith(prefix)&&/^\d+$/u.test(k.slice(prefix.length));
    if(q.marks.some(t=>t.imageSHA!==step.sha||!validKey(t.key)||!validRect(t.rect))||new Set(q.marks.map(t=>t.key)).size!==q.marks.length)return empty;
    if(step.dismissedAutoDraftKeys!==undefined&&!Array.isArray(step.dismissedAutoDraftKeys))return empty;const dismissed=new Set(step.dismissedAutoDraftKeys||[]),eligible=new Map(),dismissMoves=new Map();
    // New source-owned project records retain the actual named source keys.
    // Historical projects without this receipt may use only an explicit
    // independently reviewed legacy owner for this exact original frame.
    const oldOwners=Array.isArray(f.sourceDraftOwners)?f.sourceDraftOwners.filter(v=>validKey(v?.key)&&f.placementTargets.filter(t=>matches(v,t)).length===1):[];
    for(const k of dismissed){if(!validKey(k)||step.marks.some(m=>m.observed?.autoDraftKey===k))continue;
      let prior=oldOwners.filter(v=>v.key===k);
      if(!Array.isArray(f.sourceDraftOwners))prior=(Array.isArray(q.legacyDraftKeyMigrations)?q.legacyDraftKeyMigrations:[]).filter(v=>v?.sourceFrameSHA===step.sha&&v.priorSourceReceiptSHA===f.placementContext.sourceReceiptSHA&&v.priorKey===k&&f.placementTargets.filter(t=>matches(v,t)).length===1);
      if(prior.length!==1)continue;const next=q.marks.filter(t=>matches(prior[0],t));if(next.length===1&&next[0].key!==k)dismissMoves.set(k,next[0].key);
    }
    for(const m of step.marks){const o=m.observed,old=f.placementTargets.filter(t=>matches(m,t)),next=q.marks.filter(t=>matches(m,t));if(m.autoFontSize!==true||markNumberMode(m)!=='auto'||o?.draft!==true||o.source!=='source-scoped-ui-function'||o.contextStale||o.sourceId!==q.source||o.sourceCommit!==q.sourceCommit||o.functionImageSHA!==step.sha||o.functionOriginal!==m.text||o.functionGeometry!==teachingSnapshot(m)||!validKey(o.autoDraftKey)||old.length!==1||next.length!==1||dismissed.has(o.autoDraftKey)||dismissed.has(next[0].key)&&!dismissMoves.has(next[0].key))continue;eligible.set(m,{old:old[0],next:next[0]});}
    const movers=new Map([...eligible].filter(([m,t])=>m.observed.autoDraftKey!==t.next.key));
    // Simultaneous moves may displace another key only if every old owner
    // (including a user dismissal) has independently authenticated custody.
    // A nonmoving/manual/unknown key must remain untouched.
    let changed=true;while(changed){changed=false;const destinations=[...movers.values()].map(t=>t.next.key).concat([...dismissMoves.values()]);
      const blocked=(key)=>destinations.filter(v=>v===key).length!==1||step.marks.some(m=>m.observed?.autoDraftKey===key&&!movers.has(m))||dismissed.has(key)&&!dismissMoves.has(key);
      for(const [m,t]of movers){if(blocked(t.next.key)||step.marks.filter(v=>v.observed?.autoDraftKey===m.observed.autoDraftKey).length!==1){movers.delete(m);changed=true;}}
      for(const [k,to]of dismissMoves){if(blocked(to)){dismissMoves.delete(k);changed=true;}}
    }
    if(!movers.size&&!dismissMoves.size)return empty;
    const oldOrder=f.placementTargets.filter(t=>[...eligible].some(([m])=>matches(m,t))),sourceOrder=movers.size>0&&!dismissed.size&&eligible.size===step.marks.length&&oldOrder.length===step.marks.length&&step.marks.every((m,i)=>matches(m,oldOrder[i]))&&[...eligible].every(([m,t])=>m.observed.autoDraftKey===t.next.key||movers.has(m));
    beforeChange();for(const [m,t]of movers)m.observed.autoDraftKey=t.next.key;if(dismissMoves.size)step.dismissedAutoDraftKeys=[...new Set([...dismissed].map(k=>dismissMoves.get(k)||k))];return {rebound:movers.size+dismissMoves.size,sourceOrder};
  }
  function orderReboundVerifiedSourceFunctionDrafts(step,q){const f=step?.sourceFunction,same=(a,b)=>validRect(a)&&validRect(b)&&['x','y','w','h'].every(k=>a[k]===b[k]),rank=new Map(q?.marks?.map((p,i)=>[p.key,{p,i}])||[]);
    if(!f||!q||typeof q.source!=='string'||f.source!==q.source||f.sourceCommit!==q.sourceCommit||f.imageSHA!==step.sha||!sourcePlacementContext(step)||!Array.isArray(step.marks)||step.marks.length!==rank.size)return false;
    for(const m of step.marks){const o=m.observed,t=rank.get(o?.autoDraftKey)?.p;if(!t||t.imageSHA!==step.sha||t.text!==m.text||!same(t.rect,m.rect)||m.autoFontSize!==true||markNumberMode(m)!=='auto'||o.source!=='source-scoped-ui-function'||o.draft!==true||o.contextStale||o.sourceId!==q.source||o.sourceCommit!==q.sourceCommit||o.functionImageSHA!==step.sha||o.functionOriginal!==m.text||o.functionGeometry!==teachingSnapshot(m))return false;}
    if(new Set(step.marks.map(m=>m.observed.autoDraftKey)).size!==rank.size)return false;const sorted=[...step.marks].sort((a,b)=>rank.get(a.observed.autoDraftKey).i-rank.get(b.observed.autoDraftKey).i);if(sorted.every((m,i)=>m===step.marks[i]))return false;step.marks=sorted;return true;
  }
  function applyAutomaticDrafts(step,proposals,blank,{lineBlank=blank,protectedRegions=[]}={}){const added=[];if(!step||isText(step)||!Array.isArray(proposals))return added;for(const p of proposals){if(!p||p.imageSHA!==step.sha||!short(p.key)||!short(p.text)||!validRect(p.rect)||!['visible-control','state-change','visible-photo-label','local-ocr-text'].includes(p.evidence)||!['control','photo','status','input'].includes(p.kind))continue;if(step.dismissedAutoDraftKeys?.includes(p.key)||step.marks.some(m=>m.observed?.autoDraftKey===p.key||overlaps(m.rect,p.rect)&&Math.min(m.rect.w*m.rect.h,p.rect.w*p.rect.h)/Math.max(m.rect.w*m.rect.h,p.rect.w*p.rect.h)>.75&&Math.abs(m.rect.x-p.rect.x)<.015&&Math.abs(m.rect.y-p.rect.y)<.015))continue;
    const m=addMark(step,p.rect,true);if(!m)continue;m.text=p.text.trim();m.observed={source:'ocr-candidate',label:typeof p.label==='string'?p.label:p.text,role:'other',draft:true,autoDraftKey:p.key,evidence:p.evidence,confidence:Number.isFinite(p.confidence)?p.confidence:null,topicRole:p.kind};const n=step.marks.indexOf(m)+1,blocks=[...step.marks.filter(shapeVisible).map(x=>x.rect),...step.marks.filter(x=>x.id!==m.id&&annotationHasText(x)&&x.label).map(x=>x.label)];m.label=placeAnnotationLabel(m,annotationLabelText(step.marks,n-1),step.w,step.h,blocks,blank);for(const old of step.marks)if(old!==m&&annotationVisible(old)&&old.label&&(overlaps(old.label,m.rect,.002)||(m.label&&overlaps(old.label,m.label,.002))))invalidateTeachingLabel(old);added.push(m);} // A later new shape may invalidate an otherwise safe earlier label. Reflow only newly generated unsafe annotations once, against the completed shape set; never move a user-authored prior label.
    for(const m of added.filter(q=>q.label?.safe===false)){const blockers=[...step.marks.filter(shapeVisible).map(q=>q.rect),...step.marks.filter(q=>q.id!==m.id&&annotationHasText(q)&&q.label).map(q=>q.label)],oldSize=m.fontSize,planned=placeAnnotationLabel(m,annotationLabelText(step.marks,step.marks.indexOf(m)),step.w,step.h,blockers,blank);if(planned?.safe)m.label=planned;else m.fontSize=oldSize;}
    // A cramped later control can have only one safe blank region that an
    // earlier auto-label occupied. Try the inverse placement order once while
    // keeping annotation numbering/control order unchanged. Adopt only a
    // strictly safer layout, and never move an existing/user-edited mark.
    if(added.length>1&&added.some(m=>!m.label?.safe)){
      const shapeBlocks=step.marks.filter(shapeVisible).map(m=>m.rect),fixedLabels=step.marks.filter(m=>!added.includes(m)&&annotationHasText(m)&&m.label).map(m=>m.label),placed=new Map(),reserved=[...shapeBlocks,...fixedLabels];
      for(const original of [...added].reverse()){
        const probe={...original},label=placeAnnotationLabel(probe,annotationLabelText(step.marks,step.marks.indexOf(original)),step.w,step.h,reserved,blank);
        placed.set(original,{label,fontSize:probe.fontSize});if(label?.safe)reserved.push(label);
      }
      if([...placed.values()].filter(x=>x.label?.safe).length>added.filter(m=>m.label?.safe).length)for(const m of added){const q=placed.get(m);m.label=q.label;m.fontSize=q.fontSize;}
    }
    planRelevantTeachingLabels(step,added,protectedRegions,blank);
    if(added.length&&step.title==='操作畫面'&&step.marks.length===added.length){const first=proposals.find(p=>p.key===added[0].observed.autoDraftKey),text=added[0].text.replace(/（例如[^）]*）|（請核對）/gu,'').trim();if(text)step.title=(first?.kind==='status'?'查看結果':text).slice(0,70);}return added;}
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
  // Generic OCR comparison uses independently unchanged unique text
  // landmarks. A different screenshot width is not a refusal in itself.
  // If actual geometry is not registerable, leave generic result inference
  // held; source-scoped local roles can still resolve reflowed regions.
  function alignObservedRows(a,b,one,two){
    const pixel=(r,s)=>({x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w,h:r.rect.h}),norm=t=>termKey(t).replace(/\s+/gu,''),groups=list=>{const map=new Map();for(const r of list){const k=norm(r.text);if(k.length<3||r.confidence<.75)continue;if(!map.has(k))map.set(k,[]);map.get(k).push(r);}return map;},x=groups(one),y=groups(two),links=[];
    for(const [k,v]of x){const z=y.get(k);if(v.length===1&&z?.length===1)links.push([pixel(v[0],a),pixel(z[0],b)]);}
    const mid=r=>[r.x+r.w/2,r.y+r.h/2],agree=(r,q)=>{const p=mid(r),z=mid(q),tol=Math.max(2,Math.min(r.h,q.h)/2);return Math.abs(p[0]-z[0])<=tol&&Math.abs(p[1]-z[1])<=tol&&Math.abs(r.w-q.w)<=tol*2&&Math.abs(r.h-q.h)<=tol;};
    const fit=(sx,sy,tx,ty)=>{if(!(sx>0&&sy>0))return null;const project=r=>({x:r.x*sx+tx,y:r.y*sy+ty,w:r.w*sx,h:r.h*sy}),n=links.filter(([p,q])=>agree(project(p),q)).length;return n>=3?{sx,sy,tx,ty,n,project}:null;};
    const identity=fit(1,1,0,0);if(identity)return identity;
    // Every landmark is read for proof; candidate geometry comes from
    // spatial extrema, not a cubic all-pairs scan or a line-count cap.
    const extrema=new Set();for(const score of [r=>mid(r)[0],r=>-mid(r)[0],r=>mid(r)[1],r=>-mid(r)[1],r=>mid(r)[0]+mid(r)[1],r=>-mid(r)[0]-mid(r)[1],r=>mid(r)[0]-mid(r)[1],r=>-mid(r)[0]+mid(r)[1]]){let at=-1,best=-Infinity;for(const [i,[r]]of links.entries()){const v=score(r);if(v>best){best=v;at=i;}}if(at>=0)extrema.add(at);}
    const indices=[...extrema],candidates=[];for(let i=0;i<indices.length;i++)for(let j=i+1;j<indices.length;j++){const [u,v]=links[indices[i]],[p,q]=links[indices[j]],U=mid(u),V=mid(v),P=mid(p),Q=mid(q),dx=P[0]-U[0],dy=P[1]-U[1];if(Math.abs(dx)<=Math.max(u.h,p.h)||Math.abs(dy)<=Math.max(u.h,p.h))continue;const sx=(Q[0]-V[0])/dx,sy=(Q[1]-V[1])/dy,t=fit(sx,sy,V[0]-sx*U[0],V[1]-sy*U[1]);if(t)candidates.push(t);}
    candidates.sort((p,q)=>q.n-p.n);if(!candidates.length)return null;const c=candidates[0],rivals=candidates.filter(v=>v.n===c.n&&links.some(([r])=>!agree(c.project(r),v.project(r))));return rivals.length?null:c;
  }
  function suggestStatusCandidates({step,previous,refinements=[]}={}){
    const ready=s=>s&&/^[a-f0-9]{64}$/u.test(s.sha??'')&&Number.isFinite(s.w)&&Number.isFinite(s.h)&&s.w>0&&s.h>0&&s.ocrReading?.imageSHA===s.sha&&Array.isArray(s.ocrReading.candidates);
    if(!ready(step)||!ready(previous)||step.sha===previous.sha)return {imageSHA:step?.sha,candidates:[]};
    const rows=s=>s.ocrReading.candidates.filter(r=>short(r?.text)&&validRect(r.rect)&&r.confidence>=.5);
    const a=rows(previous),b=rows(step),norm=t=>termKey(t).replace(/\s+/gu,''),registration=alignObservedRows(previous,step,a,b),at=(r,s)=>{const p={x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w,h:r.rect.h*s.h};return s===previous&&registration?registration.project(p):p;};
    if((step.w!==previous.w||step.h!==previous.h)&&!registration)return {imageSHA:step.sha,candidates:[]};const near=(p,q)=>Math.abs(p.x-q.x)<=Math.max(6,Math.min(p.h,q.h)/2)&&Math.abs(p.y-q.y)<=Math.max(6,Math.min(p.h,q.h)/2);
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
    if(!ready(step)||!ready(next)||!ready(after)||new Set([step.sha,next.sha,after.sha]).size!==3)return {imageSHA:step?.sha,candidates:[]};
    const rows=s=>s.ocrReading.candidates.filter(r=>short(r?.text)&&validRect(r.rect)&&r.confidence>=.5),a=rows(step),b=rows(next),c=rows(after),norm=t=>termKey(t).replace(/\s+/gu,''),br=alignObservedRows(next,step,b,a),cr=alignObservedRows(after,step,c,a),at=(r,s)=>{const p={x:r.rect.x*s.w,y:r.rect.y*s.h,w:r.rect.w*s.w,h:r.rect.h*s.h};return s===next&&br?br.project(p):s===after&&cr?cr.project(p):p;};if((step.w!==next.w||step.h!==next.h)&&!br||(step.w!==after.w||step.h!==after.h)&&!cr)return {imageSHA:step.sha,candidates:[]};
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
    const rows=s=>s?.ocrReading?.imageSHA===s?.sha&&Array.isArray(s.ocrReading.candidates)?s.ocrReading.candidates.filter(r=>short(r.text)&&validRect(r.rect)&&r.confidence>=.65):[],valid=(t,from,to)=>from&&to&&t?.previousSHA===from.sha&&validVisualTransition(t,to.sha)&&t.comparable&&t.result;
    // Horizontal row bands alone cannot distinguish a form/modal from a
    // data table. Require independent literal source table or file evidence
    // on both before/after relationship; otherwise leave semantics unresolved.
    const tableEvidence=(a,b)=>[...rows(a),...rows(b)].some(r=>/資料表|資料列|報表|工項|表格|\.(?:xlsx|xls|csv)\b/iu.test(r.text.replace(/(?<=[㐀-鿿])\s+(?=[㐀-鿿])/gu,'')));
    const fileEvidence=(s,region)=>rows(s).find(x=>/(?:拖曳|選擇|上傳|匯入|選取)/u.test(x.text)&&/\.(?:xlsx|xls|csv)\b/iu.test(x.text)&&x.rect.y+x.rect.h<region.rect.y);
    const inResult=valid(incoming,previous,step)&&tableEvidence(previous,step)&&(incoming.control||fileEvidence(previous,incoming.result))?incoming.result:null,outResult=valid(outgoing,step,next)&&tableEvidence(step,next)?outgoing.result:null,items=[];
    function add(kind,r,text,key,label=text,extra={}){items.push({imageSHA:step.sha,key:[step.sha,'visual',key,r.x,r.y,r.w,r.h].join(':'),kind,rect:copy(r),text,label,evidence:'state-change',reason:'連續同一畫面中的可見狀態差異；操作仍是待核對草稿。',requiresReview:true,...extra});}
    if(inResult){const kind=inResult.kind;let text=kind==='rows-removed'?'查看篩選結果：資料列減少':incoming.control?'查看取消篩選後重新顯示的資料表':'查看載入後顯示的資料表';add('status',inResult.contextRect||inResult.rect,text,'result-'+incoming.previousSHA);}
    if(outResult&&outgoing.control){
      const q=outgoing.control.rect,overlap=r=>overlaps(r.rect,q)&&r.rect.w<=q.w*1.15&&r.rect.h<=q.h*1.5;
      const norm=t=>t.replace(/\s+/gu,''),labels=rows(step).filter(overlap).map(r=>norm(r.text)).filter(t=>/^[\p{Script=Han}]{2,12}$/u.test(t));
      const other=rows(next).filter(overlap).map(r=>norm(r.text)),known=labels.find(t=>other.includes(t)),verb=outgoing.control.activated?'按下':'再次按下';
      const description=known?'「'+known+'」':'框選的選項',text=verb+description+'，'+(outgoing.control.activated?'篩選下方資料':'取消篩選、重新顯示資料')+(known?'':'（請核對選項名稱）');
      add('control',q,text,'toggle-'+next.sha,known||description,{physicalControl:true});
    }else if(outResult?.kind==='rows-added'&&!outgoing.control){
      const r=fileEvidence(step,outResult);
      if(r){const ext=r.text.match(/\.(?:xlsx|xls|csv|pdf|docx|txt|png|jpg|jpeg|json)\b/iu)[0];add('control',r.rect,'選擇要匯入的 '+ext+' 檔案，載入後顯示資料表','file-'+next.sha,r.text,{physicalControl:true});}
    }
    return {imageSHA:step?.sha,candidates:items};
  }
  const api={alignObservedRows,visualTransition,getVisualTransition,saveVisualTransition,suggestVisualTransitionDrafts,isEllipse,markLineWidth,setMarkLineWidth,markFontSize,setMarkFontSize,annotationVisible,annotationHasText,setAnnotationVisible,shapeVisible,setShapeVisible,clearMarkAnnotation,setAnnotationText,markNumberMode,setMarkNumber,markNumbers,setMarkNumberInStep,numberLabel,annotationLabelText,annotationActionText,addEllipse,suggestActionCandidates,suggestInputCandidates,suggestStatusCandidates,suggestControlCandidates,isArrow,validPoint,arrowRect,arrowInk,addArrow,moveArrow,setArrowEndpoint,stepGroups,joinMedia,splitMedia,normalizeGroups,validTime,sortIncoming,jpegCaptureTime,clamp,uid,fresh,copy,box,move,resize,overlaps,validRect,reorder,isText,addStep,addTextStep,replaceImage,deleteStep,deleteSteps,restoreStep,addMark,reorderMark,labelSize,labelWordsFit,placeLabel,placeAnnotationLabel,teachingGeometry,teachingSnapshot,invalidateTeachingLabel,namedTeachingAnnotation,planLocalTeachingLanes,planRelevantTeachingLabels,improveProjectedSourceLabels,sourceRowPanelPlan,teachingLabelConflicts,manualLabelPlacement,teachingCallouts,presentationSideCallouts,teachingBandHTML,labelConnection,teachingLeaderSVG,validate,html,styleRect,sourceReferenceTable,sourceProcedurePresentationNote,exportHTML,imageURL,uiTerms,termKey,importTerms,mergeTerms,termFor,applicableTerm,lexiconPage,describeTarget,validateObservedCapture,addObservedCapture,validateOCR,saveOCRReading,getOCRReading,saveOCRRefinements,getOCRRefinements,dismissAutoDraft,reflowCurrentAutomaticMarks,reflowVerifiedSourceFunctionMarks,verifiedContextLayoutNeedsRepair,rebindVerifiedSourceFunctionDraftKeys,orderReboundVerifiedSourceFunctionDrafts,applyAutomaticDrafts,addOCRMark};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.SopCore=api;
})(globalThis);
