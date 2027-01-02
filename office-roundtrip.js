(function(root){
 'use strict';
 const schema='sop-office-roundtrip-v1',part='customXml/itemSopRoundtrip.xml',ns='urn:sop-maker:roundtrip:v1',relationship='http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml';
 const stableDigest=typeof module==='object'&&module.exports?require('./photo-reference.js').digestText:root.SopPhotoReference?.digestText;
 const types=new Set(['media','document-title','step-title','step-note','topic-title','topic-row','mark-label','mark-shape','mark-badge','text-fragment']);
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
 const clone=x=>JSON.parse(JSON.stringify(x)),encode=x=>new TextEncoder().encode(x),decode=x=>new TextDecoder().decode(x);
 const bytes64=x=>{let text='';for(let i=0;i<x.length;i+=8192)text+=String.fromCharCode(...x.subarray(i,i+8192));return btoa(text);};
 const from64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
 async function digest(raw){const value=await crypto.subtle.digest('SHA-256',typeof raw==='string'?encode(raw):raw);return [...new Uint8Array(value)].map(x=>x.toString(16).padStart(2,'0')).join('');}
 // Native presentation may show one confirmed source crop under several
 // actions. The reversible Office manifest stores the bytes exactly once
 // and binds each distinct visible occurrence to its own editable text
 // owner; ordinary editor/backup duplicate validation stays unchanged.
 function sharedSourceBinding(doc,step,projected=false){
  const m=step.sourceManual,v=projected?step.sourceVisualReference:m?.visualReference;
  const owner=doc.steps.find(s=>s.id===v?.procedureStepId),asset=doc.steps.find(s=>s.id===v?.assetStepId),a=asset?.sourceManual,o=owner?.sourceManual,eq=(x,y)=>!!x&&!!y&&['x','y','w','h'].every(k=>Number.isFinite(x[k])&&x[k]===y[k]);
  if(!v||v.assetStepId===step.id||v.procedureStepId===step.id||asset?.sourceVisualReference||a?.visualReference||m?.kind!=='procedure-photo'||m.sourceOnly!==true||m.operationAuthority!==false||a?.kind!=='procedure-photo'||a.sourceOnly!==true||a.operationAuthority!==false||o?.kind!=='procedure'||o.sourceOnly!==true||o.operationAuthority!==false||!owner.groupId||o.sourceSHA!==m.sourceSHA||m.procedureStepId!==owner.id||o.number!==m.number||(m.ownerSourceSHA!==null&&o.ownerSourceSHA!==m.ownerSourceSHA)||a.sourceSHA!==m.sourceSHA||a.page!==m.page||a.originalPageSHA!==m.originalPageSHA||a.imageSHA!==m.imageSHA||asset.sha!==m.imageSHA||!hex(asset.sha)||asset.kind==='text'||typeof asset.data!=='string'||asset.w!==v.width||asset.h!==v.height||!eq(a.pixelRect,m.pixelRect)||!Array.isArray(step.marks)||step.marks.length)throw Error('回匯共用原圖來源不符');
  if(projected&& (step.kind!=='image'||step.sha!==asset.sha||step.data!==asset.data||step.w!==asset.w||step.h!==asset.h||step.groupId!==owner.groupId))throw Error('回匯共用原圖投影不符');
  if(!projected&&(step.kind!=='text'||step.sha||step.data||step.groupId))throw Error('回匯共用原圖須為獨立文字連結');
  const canonicalOwner=a.procedureStepId&&doc.steps.find(s=>s.id===a.procedureStepId);
  if(a.procedureStepId){const k=canonicalOwner?.sourceManual;if(k?.kind!=='procedure'||k.sourceSHA!==a.sourceSHA||k.number!==a.number||k.sourceOnly!==true||k.operationAuthority!==false||(a.ownerSourceSHA!==null&&a.ownerSourceSHA!==k.ownerSourceSHA)||!canonicalOwner.groupId||canonicalOwner.groupId!==asset.groupId)throw Error('回匯原圖主要操作來源不符');}
  return {owner,asset,v,canonicalOwner};
 }
 const sourceFields=['sourceSHA','sourceId','page','pageCount','kind','number','ownerSourceSHA','originalPageSHA','imageSHA','pixelRect','procedureStepId','procedureHeld','sourceOnly','operationAuthority','automaticStore'];
 const sourceMeta=s=>({...Object.fromEntries(sourceFields.filter(k=>s.sourceManual[k]!==undefined).map(k=>[k,clone(s.sourceManual[k])])),originalNote:s.note});
 const sourceImageSHA=s=>s?.sha||(s?.sourceManual?.visualReference?s.sourceManual.imageSHA:null);
 function sourceDocument(doc){
  // A round-trip export contains only the authored, visible SOP and its
  // original media. Never embed deleted items, personal dictionaries, case
  // history, OCR caches, credentials or other stored documents.
  const bindings=new Map(),related=new Set();
  for(const s of doc.steps){if(!s.sourceVisualReference&&!s.sourceManual?.visualReference)continue;const b=sharedSourceBinding(doc,s,!!s.sourceVisualReference);bindings.set(s.id,b);related.add(b.owner.id);related.add(b.asset.id);if(b.canonicalOwner)related.add(b.canonicalOwner.id);}
  const steps=doc.steps.map(s=>{
   const base={id:s.id,kind:'text',title:s.title,note:s.note,marks:[]},binding=bindings.get(s.id);
   if(binding)return {...base,sourceManual:{...sourceMeta(s),visualReference:clone(binding.v)}};
   if(s.kind==='text')return base;
   const marks=(s.marks||[]).map(m=>{const out={};for(const k of ['id','kind','rect','text','label','lineWidth','fontSize','autoFontSize','annotationVisible','shapeVisible','numberMode','customNumber','start','end'])if(m[k]!==undefined)out[k]=clone(m[k]);if(m.observed){const observed={};for(const k of ['batchPairKey','topicRole','source','sourceId','sourceCommit','sourceReceiptSHA'])if(typeof m.observed[k]==='string')observed[k]=m.observed[k];
    // Only teaching metadata already visible in this export can survive. An
    // edited/hidden older instruction must not leak back through the registry.
    if(m.annotationVisible!==false&&m.observed.source==='source-scoped-ui-function'&&m.observed.functionImageSHA===s.sha&&m.observed.functionOriginal===m.text&&typeof m.observed.functionInstruction==='string')for(const k of ['functionInstruction','functionOriginal','functionImageSHA'])observed[k]=m.observed[k];
    const visibleOriginal=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});if(m.annotationVisible!==false&&observed.functionImageSHA===s.sha&&m.observed.functionGeometry===visibleOriginal)observed.functionGeometry=visibleOriginal;
    if(m.annotationVisible!==false&&m.observed.source==='source-scoped-ui-state'&&m.observed.batchOriginal===visibleOriginal){observed.batchOriginal=visibleOriginal;if(m.observed.sourceInstructionOriginal===m.text&&typeof m.observed.sourceInstruction==='string'){observed.sourceInstruction=m.observed.sourceInstruction;observed.sourceInstructionOriginal=m.text;}}
    out.observed=observed;}if(m.annotationVisible===false){out.text='';out.label=null;}return out;});
   return {id:s.id,kind:'image',title:s.title,note:s.note,marks,sha:s.sha,data:s.data,w:s.w,h:s.h,...(related.has(s.id)?{sourceManual:sourceMeta(s)}:{}),...(s.groupId?{groupId:s.groupId}:{}),...(typeof s.sourceTopicId==='string'&&s.sourceTopicId?{sourceTopicId:s.sourceTopicId}:{}),...(s.sourceFunction?.imageSHA===s.sha&&['source','sourceCommit','title'].every(k=>typeof s.sourceFunction[k]==='string')?{sourceFunction:Object.fromEntries(['source','sourceCommit','title','imageSHA',...(typeof s.sourceFunction.topicGroup==='string'&&/^[a-z0-9-]{1,64}$/.test(s.sourceFunction.topicGroup)?['topicGroup']:[])].map(k=>[k,s.sourceFunction[k]]))}:{}),...(Array.isArray(s.batchSourceNotes)?{batchSourceNotes:clone(s.batchSourceNotes.filter(n=>typeof n?.key==='string'&&typeof n.segment==='string'&&s.note.includes(n.segment)))}:{})};
  });
  const out={version:1,title:doc.title,steps,trash:[]};if(Array.isArray(doc.batchReview))out.batchReview=doc.batchReview.map(r=>({...Object.fromEntries(['key','basis','kind','beforeId','afterId','status','action','result','source','sourceCommit','topicTitle','knowledge'].filter(k=>r[k]!==undefined).map(k=>[k,k==='status'&&r[k]==='memory-confirmed'?'evidence-draft':clone(r[k])])),...(r.presentation?.schema==='source-presentation-v1'?{presentation:Object.fromEntries(['schema','kind','group','keep','action','result','omitStatus'].filter(k=>typeof r.presentation[k]==='string'||typeof r.presentation[k]==='boolean').map(k=>[k,r.presentation[k]]))}:{})}));if(Array.isArray(doc.topicDrafts))out.topicDrafts=clone(doc.topicDrafts);return out;
 }
 function createRegistry(doc,format,{id=crypto.randomUUID().replaceAll('-','').slice(0,16)}={}){
  if(!['pptx','docx','html'].includes(format)||!/[a-z0-9]{6,32}/u.test(id))throw Error('回匯格式或識別碼不正確');
  const manifest={schema,format,exportId:id,sourceDoc:sourceDocument(doc),refs:{}};
  const repeats=new Map();return {ref(kind,meta={}){if(!types.has(kind))throw Error('不支援的回匯物件類型');const identity=Object.fromEntries(['stepId','markId','topicKey','rowEvidence','imageSHA','imageIds','baseline','value','geometry','label','lineWidth','fontSize','mediaRef'].filter(k=>meta[k]!==undefined).map(k=>[k,meta[k]])),fingerprint=stableDigest?stableDigest(JSON.stringify([kind,identity])).slice(0,24):Object.keys(manifest.refs).length.toString(36),count=(repeats.get(fingerprint)||0)+1;repeats.set(fingerprint,count);const name='SOPRT_'+id+'_'+fingerprint+'_'+count;manifest.refs[name]={...clone(meta),kind};return name;},snapshot:()=>clone(manifest)};
 }
 const safeXML=s=>{if(typeof s!=='string'||/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Office XML 含不可使用的宣告');return s;};
 function parseXML(text){safeXML(text);if(typeof DOMParser!=='function')throw Error('需在瀏覽器解析 Office XML');const d=new DOMParser().parseFromString(text,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Office XML 格式不完整');return d;}
 const all=(n,name)=>Array.from(n?.getElementsByTagNameNS('*',name)||[]),first=(n,name)=>all(n,name)[0]||null,attr=(n,name)=>n?.getAttribute(name)||'';
 function replaceClose(xml,tag,addition){safeXML(xml);const ending=new RegExp('</(?:[\\w.-]+:)?'+tag+'\\s*>\\s*$','u');if(!ending.test(xml))throw Error('Office 封裝關聯格式不正確');return xml.replace(ending,match=>addition+match);}
 async function pack(value,registry,Zip){
  const manifest=registry.snapshot();if(!['pptx','docx'].includes(manifest.format))throw Error('不屬於 Office 封裝');
  const zip=await Zip.loadAsync(value),relPath=manifest.format==='pptx'?'ppt/_rels/presentation.xml.rels':'word/_rels/document.xml.rels',r=zip.file(relPath),types=zip.file('[Content_Types].xml');if(!r||!types||zip.file(part))throw Error('Office 封裝無法加入回匯來源');
  const json=JSON.stringify(manifest),sha=await digest(json),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sop:roundtrip xmlns:sop="'+ns+'" sha="'+sha+'">'+bytes64(encode(json))+'</sop:roundtrip>';
  zip.file(part,xml);const props='customXml/itemPropsSopRoundtrip.xml',itemId=crypto.randomUUID().toUpperCase();
  zip.file(props,'<?xml version="1.0" encoding="UTF-8"?><ds:datastoreItem xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml" ds:itemID="{'+itemId+'}"><ds:schemaRefs><ds:schemaRef ds:uri="'+ns+'"/></ds:schemaRefs></ds:datastoreItem>');
  zip.file('customXml/_rels/itemSopRoundtrip.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps" Target="itemPropsSopRoundtrip.xml"/></Relationships>');
  const rels=await r.async('string'),id='rIdSopRoundtrip';if(rels.includes('Id="'+id+'"'))throw Error('Office 回匯來源識別衝突');
  zip.file(relPath,replaceClose(rels,'Relationships','<Relationship Id="'+id+'" Type="'+relationship+'" Target="../'+part+'"/>'));
  const c=await types.async('string');if(!c.includes('/'+part))zip.file('[Content_Types].xml',replaceClose(c,'Types','<Override PartName="/'+part+'" ContentType="application/xml"/><Override PartName="/'+props+'" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>'));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
 }
 async function readManifest(zip,format,validateDoc){
  const matching=[];for(const name of Object.keys(zip.files).filter(n=>/^customXml\/[^/]+\.xml$/u.test(n)&&!n.includes('itemProps'))){const file=zip.file(name);if(!file)continue;const text=await file.async('string');if(text.includes(ns))matching.push({name,raw:safeXML(text)});}
  if(!matching.length)return null;if(matching.length!==1)throw Error('存在多份回匯來源；不可自動選擇');const {name:partName,raw}=matching[0];
  const relPath=format==='pptx'?'ppt/_rels/presentation.xml.rels':'word/_rels/document.xml.rels',rel=zip.file(relPath);if(!rel)throw Error('回匯來源關聯遺失');
  const relText=safeXML(await rel.async('string'));
  if(typeof DOMParser==='function'){const base=format==='pptx'?'ppt/presentation.xml':'word/document.xml',xml=parseXML(relText);if(!all(xml,'Relationship').some(r=>attr(r,'Type')===relationship&&attr(r,'TargetMode')!=='External'&&resolveTarget(base,attr(r,'Target'))===partName))throw Error('回匯來源關聯遺失');}
  else if(!relText.includes(relationship)||!relText.includes('../'+partName))throw Error('回匯來源關聯遺失');
  let sha,payload;
  if(typeof DOMParser==='function'){const d=parseXML(raw),e=d.documentElement;if(e.localName!=='roundtrip'||e.namespaceURI!==ns||e.children.length)throw Error('回匯來源格式不符');sha=attr(e,'sha');payload=e.textContent.trim();}
  else {const m=raw.match(/<sop:roundtrip xmlns:sop="urn:sop-maker:roundtrip:v1" sha="([a-f0-9]{64})">([A-Za-z0-9+/=]+)<\/sop:roundtrip>\s*$/u);if(!m)throw Error('回匯來源格式不符');[,sha,payload]=m;}
  const json=decode(from64(payload));if(!hex(sha)||await digest(json)!==sha)throw Error('回匯來源校驗失敗');
  const manifest=JSON.parse(json);if(manifest.schema!==schema||manifest.format!==format||!/[a-z0-9]{6,32}/u.test(manifest.exportId)||!manifest.refs||typeof manifest.refs!=='object'||Array.isArray(manifest.refs))throw Error('回匯來源格式不符');
  const doc=validateDoc?validateDoc(manifest.sourceDoc):manifest.sourceDoc;if(!Array.isArray(doc.steps))throw Error('回匯原稿格式不符');
  for(const s of doc.steps){if(s.sourceManual?.visualReference)sharedSourceBinding(doc,s);if(s.kind==='text')continue;if(!hex(s.sha)||typeof s.data!=='string'||!/^data:image\/(png|jpeg|webp);base64,/u.test(s.data)||await digest(from64(s.data.split(',')[1]))!==s.sha)throw Error('回匯原圖校驗不一致');}
  for(const [key,r] of Object.entries(manifest.refs)){if(!key.startsWith('SOPRT_'+manifest.exportId+'_')||!types.has(r?.kind)||r.stepId&&!doc.steps.some(s=>s.id===r.stepId))throw Error('回匯物件來源不符');if(r.imageSHA&&!doc.steps.some(s=>s.id===r.stepId&&sourceImageSHA(s)===r.imageSHA))throw Error('回匯圖片來源不符');if(r.emittedSHA&&!hex(r.emittedSHA))throw Error('回匯圖片版本不符');}
  return {...manifest,sourceDoc:doc};
 }
 function relativeRect(shape,media){
  if(!shape||!media||![shape.x,shape.y,shape.w,shape.h,media.x,media.y,media.w,media.h].every(Number.isFinite)||media.w<=0||media.h<=0||shape.w<=0||shape.h<=0)return null;
  const r={x:(shape.x-media.x)/media.w,y:(shape.y-media.y)/media.h,w:shape.w/media.w,h:shape.h/media.h};
  if(r.x<-.00001||r.y<-.00001||r.x+r.w>1.00001||r.y+r.h>1.00001)return null;
  return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Math.round(Math.max(0,v)*1e6)/1e6]));
 }
 function splitRow(meta,text){
  text=String(text).trim();const baseline=String(meta.baseline||''),action=String(meta.action||''),result=String(meta.result||''),prefix=action&&baseline.includes(action)?baseline.slice(0,baseline.indexOf(action)):'';
  if(prefix&&text.startsWith(prefix))text=text.slice(prefix.length).trim();else text=text.replace(/^\d+[.．、]\s*/u,'');
  if(!result)return text?{action:text,result:''}:null;
  const suffix='；'+result;if(text.endsWith(suffix)&&text.length>suffix.length)return {action:text.slice(0,-suffix.length),result};
  const start=action+'；';if(text.startsWith(start)&&text.length>start.length)return {action,result:text.slice(start.length)};
  const p=text.split('；');return p.length===2&&p.every(x=>x.trim())?{action:p[0].trim(),result:p[1].trim()}:null;
 }
 function resolveTarget(base,target){
  if(!target||/[:\\?#%]/u.test(target))return null;const parts=target.startsWith('/')?[]:base.split('/').slice(0,-1);
  for(const p of target.split('/')){if(!p||p==='.')continue;if(p==='..'){if(!parts.length)return null;parts.pop();}else parts.push(p);}return parts.join('/');
 }
 async function relationships(zip,base){
  const slash=base.lastIndexOf('/'),rp=base.slice(0,slash+1)+'_rels/'+base.slice(slash+1)+'.rels',entry=zip.file(rp);if(!entry)return new Map();
  const xml=parseXML(await entry.async('string'));return new Map(all(xml,'Relationship').filter(r=>attr(r,'TargetMode')!=='External').map(r=>[attr(r,'Id'),resolveTarget(base,attr(r,'Target'))]));
 }
 const embed=n=>n?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')||n?.getAttribute('r:embed')||'';
 const relationID=n=>n?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||n?.getAttribute('r:id')||'';
 function readText(node){
  const paragraph=p=>Array.from(p?.getElementsByTagNameNS('*','*')||[]).filter(x=>x.localName==='t'||x.localName==='br').map(x=>x.localName==='br'?'\n':x.textContent).join('');const ps=all(node,'p');if(!ps.length)return paragraph(node);return ps.map(paragraph).join('\n');
 }
 function transform(node){const x=first(node,'xfrm'),off=first(x,'off'),ext=first(x,'ext');if(!off||!ext)return null;const o={x:Number(attr(off,'x')),y:Number(attr(off,'y')),w:Number(attr(ext,'cx')),h:Number(attr(ext,'cy')),flipH:['1','true'].includes(attr(x,'flipH')),flipV:['1','true'].includes(attr(x,'flipV'))};return ['x','y','w','h'].every(k=>Number.isFinite(o[k]))?o:null;}
 async function imageFact(zip,rels,node,memo){const record=rels.get(embed(first(node,'blip')));if(!record||!record.startsWith('ppt/media/')&&!record.startsWith('word/media/'))return null;const entry=zip.file(record);if(!entry)return null;if(!memo.has(record))memo.set(record,entry.async('uint8array').then(digest));return memo.get(record);}
 async function extractPptx(zip){
  const file=zip.file('ppt/presentation.xml');if(!file)throw Error('PowerPoint 內容不存在');const slides=all(parseXML(await file.async('string')),'sldId'),rels=await relationships(zip,'ppt/presentation.xml'),objects=[],memo=new Map();
  for(const [i,slide] of slides.entries()){
   const path=rels.get(relationID(slide));if(!path?.startsWith('ppt/slides/')||!zip.file(path))throw Error('PowerPoint 投影片關聯不完整');
   const doc=parseXML(await zip.file(path).async('string')),map=await relationships(zip,path),tree=first(doc,'spTree'),page=i+1;
   for(const [order,n] of [...all(tree,'pic'),...all(tree,'sp')].entries()){
    const name=attr(first(n,'cNvPr'),'name'),geometry=transform(n),grouped=n.parentNode!==tree;
    if(n.localName==='pic'){objects.push({name,page,order,kind:'media',imageSHA:await imageFact(zip,map,n,memo),geometry,grouped,cropped:!!first(n,'srcRect')&&['l','t','r','b'].some(k=>Number(attr(first(n,'srcRect'),k))!==0)});}
    else {const stroke=Number(attr(first(n,'ln'),'w'))||null,sz=Number(attr(first(n,'rPr'),'sz'))||null;objects.push({name,page,order,kind:'shape',text:readText(n),geometry,grouped,shape:attr(first(n,'prstGeom'),'prst'),stroke,fontSize:sz});}
   }
  }return objects;
 }
 async function extractDocx(zip){
  const file=zip.file('word/document.xml');if(!file)throw Error('Word 內容不存在');const doc=parseXML(await file.async('string')),rels=await relationships(zip,'word/document.xml'),objects=[],memo=new Map();
  for(const [order,s] of all(doc,'sdt').entries()){const name=attr(first(first(s,'sdtPr'),'tag'),'w:val')||first(first(s,'sdtPr'),'tag')?.getAttributeNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main','val')||'';objects.push({name,kind:'text',text:readText(first(s,'sdtContent')),page:null,order});}
  for(const [order,d] of all(doc,'drawing').entries()){const name=attr(first(d,'docPr'),'name');objects.push({name,kind:'media',imageSHA:await imageFact(zip,rels,d,memo),page:null,order,geometry:null});}
  // Preserve ordinary paragraphs as unbound candidates, but never treat
  // unsupported Word floating shapes as verified image-relative geometry.
  for(const p of all(doc,'p'))if(!p.parentElement?.closest?.('sdtContent')&&readText(p).trim()&&!all(p,'drawing').length)objects.push({name:'',kind:'text',text:readText(p),page:null});
  return objects;
 }
 function geometryChange(meta,o,media){
  if(!o.geometry||!media.geometry||o.grouped||media.grouped||media.cropped||o.page!==media.page)return null;
  if(meta.markKind==='arrow'){
   const a={x:o.geometry.x+(o.geometry.flipH?o.geometry.w:0),y:o.geometry.y+(o.geometry.flipV?o.geometry.h:0)},b={x:o.geometry.x+(o.geometry.flipH?0:o.geometry.w),y:o.geometry.y+(o.geometry.flipV?0:o.geometry.h)},p=x=>({x:Math.round((x.x-media.geometry.x)/media.geometry.w*1e6)/1e6,y:Math.round((x.y-media.geometry.y)/media.geometry.h*1e6)/1e6}),start=p(a),end=p(b);
   if(![start.x,start.y,end.x,end.y].every(v=>v>=0&&v<=1)||start.x===end.x&&start.y===end.y)return null;return {start,end};
  }
  if(meta.markKind==='ellipse'&&o.shape!=='ellipse'||meta.markKind==='box'&&o.shape!=='rect')return null;
  const rect=relativeRect(o.geometry,media.geometry);return rect?{rect}:null;
 }
 function nearlySame(a,b){if(typeof a==='number'&&typeof b==='number')return Math.abs(a-b)<1e-5;if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;const keys=new Set([...Object.keys(a),...Object.keys(b)]);return [...keys].every(k=>nearlySame(a[k],b[k]));}
 function rawText(meta,text){
  if(meta.value===undefined)return text;
  const value=String(meta.value),baseline=String(meta.baseline||'');if(!value)return text;
  const i=baseline.indexOf(value);if(i<0||baseline.indexOf(value,i+value.length)>=0)return null;
  const prefix=baseline.slice(0,i),suffix=baseline.slice(i+value.length);if(!text.startsWith(prefix)||!text.endsWith(suffix)||text.length<prefix.length+suffix.length)return null;
  return text.slice(prefix.length,suffix?text.length-suffix.length:undefined);
 }
 function diffObjects(manifest,objects){
  if(!manifest)return {status:'unbound',changes:[],held:objects.filter(o=>o.text||o.kind==='media').map(o=>({reason:'缺少回匯識別，不能推定原稿／位置',...o})),unchanged:0,verifiedMedia:[]};
  const indexed=new Map();for(const o of objects){if(!indexed.has(o.name))indexed.set(o.name,[]);indexed.get(o.name).push(o);}
  const one=name=>indexed.get(name)?.length===1?indexed.get(name)[0]:null,proof=new Map(),verifiedSteps=new Set(),changes=[],held=[];let unchanged=0;
  for(const [name,meta] of Object.entries(manifest.refs)){if(meta.kind!=='media')continue;const o=one(name);if(o?.kind==='media'&&!o.grouped&&o.imageSHA===(meta.emittedSHA||meta.imageSHA)){proof.set(name,o);verifiedSteps.add(meta.stepId);unchanged++;}else held.push({name,kind:'media',meta,reason:'圖片已更換、重編碼、刪除或重複識別；未能確認原圖'});}
  function source(meta){if(meta.mediaRef&&!proof.has(meta.mediaRef))return false;const ids=meta.imageIds||[meta.stepId].filter(Boolean),required=ids.filter(id=>manifest.sourceDoc.steps.some(s=>s.id===id&&sourceImageSHA(s)));return required.every(id=>verifiedSteps.has(id));}
  const add=(name,meta,before,after,kind=meta.kind)=>changes.push({name,kind,meta,before,after,authority:'verified-source-revision'});
  for(const [name,meta] of Object.entries(manifest.refs)){
   if(meta.kind==='media')continue;const o=one(name);if(!o){held.push({name,kind:meta.kind,meta,reason:'原物件缺失或有重複識別；不自動刪除原內容'});continue;}
   if(!source(meta)){held.push({name,kind:meta.kind,meta,reason:'本次來源圖片無法確認'});continue;}
   if(meta.kind==='mark-shape'){
    const m=proof.get(meta.mediaRef),relative=m&&geometryChange(meta,o,m);if(!relative){held.push({name,kind:meta.kind,meta,reason:'圖形與原圖位置對應無法確認'});continue;}
    const before=meta.geometry||{},after={...relative};if(o.stroke&&m.geometry?.w){const ratio=o.stroke/m.geometry.w;if(ratio>=.001&&ratio<=.010&&Number.isFinite(meta.lineWidth))after.lineWidth=Math.round(ratio*1e6)/1e6;}
    if(meta.lineWidth!==undefined){before.lineWidth=meta.lineWidth;if(after.lineWidth===undefined||Number.isFinite(meta.renderedLineWidth)&&nearlySame(after.lineWidth,meta.renderedLineWidth))after.lineWidth=meta.lineWidth;}
    if(!nearlySame(before,after))add(name,meta,before,after);else unchanged++;continue;
   }
   let text=String(o.text||'').trim();const baseline=String(meta.baseline||'').trim();
   if(meta.kind==='mark-label'){
    const mp=proof.get(meta.mediaRef),prior=String(meta.value||''),prefix=baseline.endsWith(prior)?baseline.slice(0,baseline.length-prior.length):'',oldNumber=prefix.match(/^(\d+)\s+$/u),newNumber=text.match(/^(\d+)\s+/u);
    let revised=text;if(prefix&&text.startsWith(prefix))revised=text.slice(prefix.length);
    else if(oldNumber){const nn=newNumber?Number(newNumber[1]):null;if(nn!==null&&(!Number.isSafeInteger(nn)||nn<1)){held.push({name,kind:meta.kind,meta,text,reason:'圖內編號格式不正確'});continue;}if(nn!==Number(oldNumber[1]))add(name+'#number',meta,Number(oldNumber[1]),nn,'mark-number');revised=newNumber?text.slice(newNumber[0].length):text;}
    else if(prefix){held.push({name,kind:meta.kind,meta,text,reason:'圖旁文字格式變更；需核對'});continue;}
    if(revised!==prior)add(name,meta,prior,revised);else unchanged++;
    if(meta.label&&mp?.cropped&&o.geometry){held.push({name:name+'#label-layout',kind:'mark-label-layout',meta,reason:'PowerPoint 原圖已裁切，無法對應原圖文字位置；文字可另行確認'});}
    else if(meta.label&&mp?.geometry&&o.geometry&&!o.grouped&&!mp.grouped&&o.page===mp.page){
     const label=relativeRect(o.geometry,mp.geometry),before={label:meta.label};if(label){const after={label:{...label,safe:false}};if(Number.isFinite(meta.fontSize)){before.fontSize=meta.fontSize;const ratio=o.fontSize?o.fontSize/100*12700/mp.geometry.w:meta.fontSize;after.fontSize=Number.isFinite(meta.renderedFontSize)&&nearlySame(ratio,meta.renderedFontSize)?meta.fontSize:ratio>=.005&&ratio<=.08?Math.round(ratio*1e6)/1e6:meta.fontSize;}
      const oldRect={x:meta.label.x,y:meta.label.y,w:meta.label.w,h:meta.label.h};if(!nearlySame(oldRect,label)||before.fontSize!==undefined&&!nearlySame(before.fontSize,after.fontSize))add(name+'#label-layout',meta,before,after,'mark-label-layout');
     }else held.push({name:name+'#label-layout',kind:'mark-label-layout',meta,reason:'圖旁文字移到原圖外側，未確認可套入原圖的位置；文字可另行確認'});
    }
   }else if(meta.kind==='mark-badge'){
    if(text===baseline){unchanged++;continue;}const parsed=v=>/^\d+\.?$/u.test(v)?Number(v.replace(/\.$/u,'')):null,n=parsed(text),prior=parsed(baseline);if(n!==null&&Number.isSafeInteger(n)&&n>=1&&prior!==null){if(n===prior)unchanged++;else add(name,meta,prior,n,'mark-number');}else held.push({name,kind:meta.kind,meta,text,reason:'圖內編號格式不正確'});
   }else{
    if(text===baseline){unchanged++;continue;}
    if(meta.kind==='topic-row'){const parsed=splitRow(meta,text);if(!parsed){held.push({name,kind:meta.kind,meta,text,reason:'操作及結果分界變更；需確認兩欄，不自動猜測'});continue;}add(name,meta,{action:meta.action,result:meta.result},parsed);}
    else if(meta.kind==='text-fragment'){held.push({name,kind:meta.kind,meta,text,reason:'跨頁文字片段改變，需核對完整操作與結果'});}else{const value=rawText(meta,text);if(value===null){held.push({name,kind:meta.kind,meta,text,reason:'標題或內容格式分界已變更，需核對原文'});continue;}add(name,meta,meta.value??baseline,value);}
   }
  }
  // Step order is a document revision, not proof of a physical action.
  // Only unique, source-proven native row identities may establish order.
  const position=(x,y)=>(x.page??0)-(y.page??0)||(x.page!==null&&x.geometry&&y.geometry?(x.geometry.y-y.geometry.y||x.geometry.x-y.geometry.x):0)||(x.order??0)-(y.order??0);
  for(const t of manifest.sourceDoc.topicDrafts||[]){
   const expected=(t.steps||[]).map(x=>x.evidence).filter(Boolean);if(expected.length<2||new Set(expected).size!==expected.length)continue;
   const entries=Object.entries(manifest.refs).filter(([,m])=>m.kind==='topic-row'&&m.topicKey===t.key&&expected.includes(m.rowEvidence));
   if(entries.length!==expected.length||new Set(entries.map(([,m])=>m.rowEvidence)).size!==expected.length)continue;
   const facts=entries.map(([name,meta])=>({meta,object:one(name)}));if(facts.some(x=>!x.object||!source(x.meta)||!Number.isFinite(x.object.order)))continue;
   const actual=facts.sort((x,y)=>position(x.object,y.object)).map(x=>x.meta.rowEvidence);
   if(actual.some((k,i)=>k!==expected[i]))add('topic-order:'+t.key,{kind:'topic-order',topicKey:t.key},expected,actual,'topic-order');
  }
  const imageSteps=manifest.sourceDoc.steps.filter(s=>s.kind!=='text'),ordered=[];
  if(imageSteps.length===manifest.sourceDoc.steps.length&&imageSteps.length>1){
   for(const s of imageSteps){const refs=Object.entries(manifest.refs).filter(([,m])=>m.kind==='media'&&m.stepId===s.id),items=refs.map(([name])=>proof.get(name)).filter(Boolean);if(items.length!==1||refs.length!==1)break;ordered.push({id:s.id,object:items[0]});}
   if(ordered.length===imageSteps.length&&ordered.every(x=>Number.isFinite(x.object.order))&&(manifest.format==='docx'||new Set(ordered.map(x=>x.object.page)).size===ordered.length)){
    const before=imageSteps.map(s=>s.id),after=ordered.sort((x,y)=>position(x.object,y.object)).map(x=>x.id);if(after.some((k,i)=>k!==before[i]))add('document-order',{kind:'document-order'},before,after,'document-order');
   }
  }
  for(const o of objects)if(!manifest.refs[o.name]&&(o.text||o.kind==='media'))held.push({reason:'新增或無回匯識別物件，僅列為候選',...o});
  // The same original item can occur on separate continuation pages. If
  // the edited values disagree, keep both as unresolved rather than choose.
  const byTarget=new Map();for(const c of changes){const m=c.meta,k=JSON.stringify([c.kind,m.stepId,m.markId,m.topicKey,m.rowEvidence]);if(!byTarget.has(k))byTarget.set(k,[]);byTarget.get(k).push(c);}
  const accepted=[];for(const list of byTarget.values()){if(list.some(c=>JSON.stringify(c.after)!==JSON.stringify(list[0].after))){for(const c of list)held.push({...c,reason:'相同原物件的多處修訂內容衝突'});}else accepted.push(list[0]);}
  return {status:'review',manifest,changes:accepted,held,unchanged,verifiedMedia:[...verifiedSteps]};
 }
 async function inspect(value,format,Zip,validateDoc){
  const zip=await Zip.loadAsync(value),manifest=await readManifest(zip,format,validateDoc),objects=format==='pptx'?await extractPptx(zip):format==='docx'?await extractDocx(zip):[];return {...diffObjects(manifest,objects),objects,revisionSHA:await digest(value)};
 }
 function assistOriginal(unbound,manifest){
  if(unbound?.status!=='unbound'||!Array.isArray(unbound.objects)||!manifest?.refs)throw Error('沒有可核對的原SOP來源');
  const prefix='SOPRT_'+manifest.exportId+'_';if(!unbound.objects.some(o=>typeof o.name==='string'&&o.name.startsWith(prefix)&&manifest.refs[o.name]))throw Error('指定原SOP與修訂檔物件識別不符');
  return {...diffObjects(manifest,unbound.objects),objects:unbound.objects,revisionSHA:unbound.revisionSHA,assistedOriginal:true};
 }
 function applyReviewed(review,names,confirmed){
  if(confirmed!==true||review?.status!=='review')throw Error('須明確確認修訂內容');
  const original=review.manifest.sourceDoc,doc={...original,steps:original.steps.map(s=>({...s,marks:clone(s.marks)})),trash:clone(original.trash||[]),...(original.batchReview?{batchReview:clone(original.batchReview)}:{}),...(original.topicDrafts?{topicDrafts:clone(original.topicDrafts)}:{})},wanted=new Set(names),changes=review.changes.filter(c=>wanted.has(c.name));if(changes.length!==wanted.size)throw Error('未核對的修改不可自動套用');
  for(const c of changes){const m=c.meta,s=doc.steps.find(x=>x.id===m.stepId),t=doc.topicDrafts?.find(x=>x.key===m.topicKey),mark=s?.marks.find(x=>x.id===m.markId);
   if(c.kind==='document-title')doc.title=c.after;
   else if(c.kind==='topic-order'&&t){const by=new Map(t.steps.map(x=>[x.evidence,x]));t.steps=c.after.map((id,i)=>({...by.get(id),number:i+1}));t.edited=true;}
   else if(c.kind==='document-order'){const by=new Map(doc.steps.map(x=>[x.id,x]));doc.steps=c.after.map(id=>by.get(id));}
   else if(c.kind==='step-title'&&s)s.title=c.after;
   else if(c.kind==='step-note'&&s){const segments=(s.batchSourceNotes||[]).filter(n=>typeof n.segment==='string'&&s.note.includes(n.segment));s.note=c.after+segments.map(n=>n.segment).join('');}
   else if(c.kind==='topic-title'&&t){t.title=c.after;t.edited=true;}
   else if(c.kind==='topic-row'&&t){const step=t.steps.find(x=>x.evidence===m.rowEvidence);if(!step)throw Error('原主題步驟不存在');Object.assign(step,c.after);t.edited=true;}
   else if(c.kind==='mark-label'&&mark){mark.text=c.after;if(!mark.text.trim()){if(mark.shapeVisible===false)s.marks=s.marks.filter(x=>x!==mark);else{mark.annotationVisible=false;mark.label=null;}}}
   else if(c.kind==='mark-number'&&mark){if(c.after===null){mark.numberMode='none';delete mark.customNumber;}else{mark.numberMode='custom';mark.customNumber=c.after;}}
   else if(c.kind==='mark-label-layout'&&mark){mark.label=c.after.label;if(c.after.fontSize!==undefined){mark.fontSize=c.after.fontSize;mark.autoFontSize=false;}}
   else if(c.kind==='mark-shape'&&mark){Object.assign(mark,c.after);if(c.after.start&&c.after.end){const a=c.after.start,b=c.after.end,w=Math.max(Math.abs(a.x-b.x),1/s.w),h=Math.max(Math.abs(a.y-b.y),1/s.h);mark.rect={x:Math.min(Math.min(a.x,b.x),1-w),y:Math.min(Math.min(a.y,b.y),1-h),w,h};}}
   else throw Error('修訂對應的原始物件不存在');
  }
  return doc;
 }
 function caseDrafts(review,revised,selectedNames){
  const selected=new Set(selectedNames),affected=new Set(),steps=new Map(revised.steps.map(s=>[s.id,s])),verified=new Set(review.verifiedMedia||[]);
  for(const c of review.changes.filter(x=>selected.has(x.name)&&['topic-row','mark-label'].includes(x.kind))){const m=c.meta;if(m.rowEvidence)affected.add(m.rowEvidence);if(m.markId&&m.stepId){const mark=steps.get(m.stepId)?.marks.find(x=>x.id===m.markId);if(mark?.observed?.batchPairKey)affected.add(mark.observed.batchPairKey);}}
  const rows=revised.batchReview||[],topics=revised.topicDrafts||[],out=[];
  for(const key of affected){const row=rows.find(r=>r.key===key);if(!row)continue;const a=steps.get(row.beforeId),b=steps.get(row.afterId),at=revised.steps.indexOf(a);if(!a||!b||a.kind==='text'||b.kind==='text'||revised.steps[at+1]!==b||!verified.has(a.id)||!verified.has(b.id))continue;
   const edited=topics.flatMap(t=>t.steps||[]).find(x=>x.evidence===key),action=edited?.action||row.action,result=edited?.result||row.result;if(!action?.trim()||!result?.trim()||!['evidence-draft','guide-reference','memory-confirmed'].includes(row.status))continue;
   out.push({key,basis:row.basis,kind:row.kind,before:a,after:b,action,result,source:row.source||'',sourceCommit:row.sourceCommit||null});
  }
  return out;
 }
 function pendingCases(review,revised,selectedNames){
  const chosen=new Set(selectedNames),verified=new Set(review.verifiedMedia||[]),ready=new Set(caseDrafts(review,revised,selectedNames).map(x=>x.key)),out=new Map();
  for(const c of review.changes.filter(x=>chosen.has(x.name)&&['topic-row','step-note','mark-label'].includes(x.kind))){
   const m=c.meta;
   if(m.rowEvidence&&!ready.has(m.rowEvidence)){
    const row=revised.batchReview?.find(r=>r.key===m.rowEvidence),a=revised.steps.find(s=>s.id===row?.beforeId),b=revised.steps.find(s=>s.id===row?.afterId);
    if(a&&b&&verified.has(a.id)&&verified.has(b.id)&&revised.steps[revised.steps.indexOf(a)+1]===b)out.set(row.key,{key:row.key,before:a,after:b,action:c.after?.action||row.action||'',result:'',reason:'原稿只提供原廠方法或待確認說明，請確認本次實際結果'});
   }else if(m.stepId&&!m.rowEvidence&&['step-note','mark-label'].includes(c.kind)){
    const a=revised.steps.find(s=>s.id===m.stepId),i=revised.steps.indexOf(a),b=revised.steps[i+1];if(!a||!b||!verified.has(a.id)||!verified.has(b.id)||a.kind==='text'||b.kind==='text')continue;
    const key=JSON.stringify([a.id,a.sha,b.id,b.sha]);if(ready.has(key))continue;
    out.set(key,{key,before:a,after:b,action:String(c.after||''),result:'',reason:'文字修訂可對照原圖；需確認這是否為操作／用途及後一張實際結果'});
   }
  }return [...out.values()];
 }
 const api={schema,part,createRegistry,pack,readManifest,relativeRect,splitRow,digest,parseXML,sourceDocument,extractPptx,extractDocx,diffObjects,inspect,assistOriginal,applyReviewed,caseDrafts,pendingCases};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOfficeRoundtrip=api;
})(globalThis);
