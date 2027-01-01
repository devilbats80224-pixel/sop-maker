// Local PDF source reference import. Known originals use exact byte identity
// and independently accepted, current page relationships. A source manual
// is never evidence that a field operation actually occurred.
(function(root){
 'use strict';
 const pin='096353a0a24d45eedc5c2bdebfdfce8af9b753b509908467e7ed24a5c9d6dc13';
 const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),enc=new TextEncoder();
 function readCatalog(data,digest){
  if(data?.schema!=='manual-pdf-source-draft-v1'||data.operationAuthority!==false||data.automaticStore!==false||!hex(data.ledgerSHA)||!Array.isArray(data.documents)||!data.targets||typeof digest!=='function')throw Error('手冊來源索引格式不符');
  const target=new Map(Object.entries(data.targets));for(const [key,value] of target){if(!hex(key)||typeof value!=='string'||digest(value)!==key)throw Error('手冊譯文指紋不符');}
  const docs=new Map();for(const d of data.documents){
   if(!hex(d.sourceSHA)||docs.has(d.sourceSHA)||!Number.isSafeInteger(d.bytes)||d.bytes<1||typeof d.id!=='string'||!Array.isArray(d.pages)||!d.pages.length)throw Error('手冊來源身分不符');
   for(const [i,p] of d.pages.entries()){
    if(p.page!==i+1||!hex(p.nativeSourceSHA)||!Number.isSafeInteger(p.heldCount)||p.heldCount<0||!Array.isArray(p.rows)||p.sourceCount!==p.rows.length+p.heldCount||typeof p.sourceGeometryBound!=='boolean'||!Array.isArray(p.view)||p.view.length!==3||!p.view.every(Number.isFinite)||p.view[0]<=0||p.view[1]<=0||![0,90,180,270].includes(p.view[2]))throw Error('手冊來源頁不符');
    let prev=-1;for(const r of p.rows){
     if(!Number.isSafeInteger(r.ordinal)||r.ordinal<=prev||r.ordinal>=p.sourceCount||!hex(r.sourceSHA)||!target.has(r.targetSHA)||!hex(r.evidenceSHA)||!['accepted-page-association','accepted-printed-literal','accepted-page-source-target'].includes(r.route)||r.route==='accepted-printed-literal'&&r.sourceSHA!==r.targetSHA||r.conceptRoles!==undefined&&(!Array.isArray(r.conceptRoles)||r.conceptRoles.some(k=>!['operation','purpose','condition','result'].includes(k)))||r.stepOwner!==undefined&&!Number.isSafeInteger(r.stepOwner))throw Error('手冊來源關聯不符');prev=r.ordinal;
     if(r.step!==undefined&&(!p.sourceGeometryBound||!Number.isSafeInteger(r.step)||r.step<0||!Array.isArray(r.rect)||r.rect.length!==4||!r.rect.every(Number.isFinite)||r.rect[0]<0||r.rect[1]<0||r.rect[2]<=0||r.rect[3]<=0||r.rect[0]+r.rect[2]>1||r.rect[1]+r.rect[3]>1))throw Error('手冊步驟原文位置不符');
    }
   }
   docs.set(d.sourceSHA,d);
  }
  return {lookup:(sourceSHA,bytes,pageCount)=>{const d=docs.get(sourceSHA);return d&&d.bytes===bytes&&d.pages.length===pageCount?d:null;},page:(doc,p)=>{const raw=doc?.pages[p-1];if(!raw)return null;return {...raw,rows:raw.rows.map(r=>({...r,translation:target.get(r.targetSHA)}))};}};
 }
 // The imported original page is kept unmodified. Notes from exact approved
 // source pairs follow original member order. Every missing member is visible.
 function pageDraft(p,known,nativeText=''){
  if(!known)return {title:'原始文件第 '+p+' 頁（未建立來源關聯）',note:'未核對的 PDF 原文參考，不是已驗證的操作指令。\n'+nativeText,marks:[],held:true};
  const lines=[];let held=0;
  const flush=()=>{if(held){lines.push('［'+held+' 個原文項目尚無一致核對譯文，請對照原圖］');held=0;}};
  for(let i=0,j=0;i<known.sourceCount;i++){
   const row=known.rows[j];if(row?.ordinal===i){flush();if(row.step!==undefined)lines.push('【原文步驟 '+row.step+'】');lines.push(row.translation);j++;}else held++;
  }flush();
  const marks=known.rows.filter(r=>r.step!==undefined&&r.rect).map(r=>{
   // Only complete verified same-numbered source members can describe
   // this actual source heading. Never infer from a neighboring image.
   let detail=r;if(/^(?:步驟|Step)\s*\d+[a-z]?\s*[:：.]?$/iu.test(r.translation.trim())){
    for(let i=r.ordinal+1;i<known.sourceCount;i++){
     const q=known.rows.find(x=>x.ordinal===i);if(!q||q.step!==undefined||q.stepOwner!==r.step)break;
     if(!q.caption&&q.conceptRoles?.includes('operation')){detail=q;break;}
    }
   }
   return {rect:{x:r.rect[0],y:r.rect[1],w:r.rect[2],h:r.rect[3]},text:detail.translation,step:r.step,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,detailSourceSHA:detail.sourceSHA,detailTargetSHA:detail.targetSHA};
  });
  const role=marks.length?'原文已編號步驟':known.rows.some(r=>r.conceptRoles?.includes('operation'))?'未編號操作相關原文':'背景、規格及原文參考';
  return {title:'原廠／公開手冊第 '+p+' 頁 · '+role+(known.heldCount?'（部分待核對）':''),note:'原始手冊內容參考（非現場操作／完成證明）\n'+lines.join('\n'),marks,held:known.heldCount>0};

 }
 let catalogPromise,readerPromise;
 async function catalog(){
  if(!catalogPromise)catalogPromise=(async()=>{const response=await fetch('builtin-manual-pdf-source-drafts.json');if(!response.ok)throw Error('來源索引無法讀取');const bytes=await response.arrayBuffer();if(await sha(bytes)!==pin)throw Error('手冊來源索引指紋不符');return readCatalog(JSON.parse(new TextDecoder().decode(bytes)),root.SopPhotoReference.digestText);})().catch(e=>{catalogPromise=null;throw e;});
  return catalogPromise;
 }
 async function reader(){
  if(!readerPromise)readerPromise=import('./node_modules/pdfjs-dist/legacy/build/pdf.min.mjs').then(m=>{if(m.version!=='6.5.438')throw Error('PDF 閱讀元件版本不符');m.GlobalWorkerOptions.workerSrc=new URL('./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',document.baseURI).href;return m;}).catch(e=>{readerPromise=null;throw e;});
  return readerPromise;
 }
 async function open(file,{pdf=reader,catalogue=catalog,render,progress=()=>{}}={}){
  const buf=await file.arrayBuffer(),sourceBytes=buf.byteLength,sourceSHA=await sha(buf),lib=await pdf(),base=new URL('./node_modules/pdfjs-dist/',typeof document!=='undefined'?document.baseURI:'file:///').href;
  const loading=lib.getDocument({data:new Uint8Array(buf),cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/',iccUrl:base+'iccs/',isEvalSupported:false,enableXfa:false,stopAtErrors:true});
  let source;try{
   source=await loading.promise;let ref=null,lookup=null;try{lookup=await catalogue();ref=lookup.lookup(sourceSHA,sourceBytes,source.numPages);}catch{/* source stays unknown */}
   const pages=[];for(let n=1;n<=source.numPages;n++){
    const page=await source.getPage(n),known=ref?lookup.page(ref,n):null;
    try{
     const original=await render(page,n),text=known?'':(await page.getTextContent()).items.map(x=>x.str||'').join('\n');
     const sourceView=page.getViewport({scale:1}),geometryCurrent=!!known&&known.sourceGeometryBound&&Math.abs(known.view[0]-sourceView.width)<.001&&Math.abs(known.view[1]-sourceView.height)<.001&&known.view[2]===sourceView.rotation;
     const draft=pageDraft(n,known,text);if(ref)draft.title=ref.id+' · '+draft.title;if(known&&!geometryCurrent&&draft.marks.length){draft.marks=[];draft.note+='\n［原文標記位置未核對；已保留原圖及來源譯文］';draft.held=true;}
     pages.push({...original,...draft,sourceManual:{schema:'sop-manual-page-reference-v1',sourceSHA,page:n,pageCount:source.numPages,sourceId:ref?.id||null,imageSHA:original.sha,held:draft.held,sourceOnly:true,operationAuthority:false,automaticStore:false}});
     progress(n,source.numPages);
    }finally{page.cleanup?.();}
   }
   return {sourceSHA,sourceId:ref?.id||null,pages,operationAuthority:false,automaticStore:false};
  }finally{await loading.destroy();}
 }
 async function renderPage(page){
  const view=page.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
  try{await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport:view}).promise;
   const blob=await new Promise((yes,no)=>canvas.toBlob(b=>b?yes(b):no(Error('PDF 頁面無法輸出')),'image/png'));
   return {sha:await sha(await blob.arrayBuffer()),data:await new Promise((yes,no)=>{const fr=new FileReader();fr.onload=()=>yes(fr.result);fr.onerror=()=>no(fr.error);fr.readAsDataURL(blob);}),w:canvas.width,h:canvas.height};
  }finally{canvas.width=canvas.height=1;}
 }
 function addToDocument(doc,draft,C,index=doc.steps.length){
  const added=[];for(const page of draft.pages){
   const existing=doc.steps.find(s=>!C.isText(s)&&s.sha===page.sha);
   if(existing&&existing.sourceManual?.sourceSHA===page.sourceManual.sourceSHA&&existing.sourceManual?.page===page.sourceManual.page)continue;
   if(existing){const s=C.addTextStep(doc,index++);s.title=page.title;s.note=page.note+'\n原圖與其他已加入頁面完全相同；原圖已保留於 '+existing.title+'。';added.push(s);continue;}
   const {step,duplicate}=C.addStep(doc,page,index++);if(duplicate)continue;
   step.title=page.title;step.note=page.note;step.sourceManual={...page.sourceManual,originalNote:page.note};
   for(const row of page.marks){const m=C.addMark(step,row.rect,true);if(!m)continue;m.text=row.text;if(row.step>0){m.numberMode='custom';m.customNumber=row.step;}else m.numberMode='none';m.observed={source:'manual-pdf-source-reference',imageSHA:step.sha,sourceSHA:row.sourceSHA,targetSHA:row.targetSHA,detailSourceSHA:row.detailSourceSHA,detailTargetSHA:row.detailTargetSHA};}
   added.push(step);
  }
  return added;
 }
 const api={readCatalog,pageDraft,open,renderPage,addToDocument,sha};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopManualPdfDraft=api;
})(globalThis);
