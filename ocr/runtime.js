/* On-demand local OCR. No image ever appears in a network request. */
(() => {
  'use strict';
  const selfBase = new URL('.',document.currentScript.src);
  const expected=Object.freeze({'frontend.js':'000c27d9cd0def655f77b36c72a389c0ab13793aa31cb4d7aab56d09c0afbc7e','pack.js':'8f283cf7dd76509fe51cf8365c83c695d3ce1cbbaa6d1567ff364238fd365fb0'});
  const cacheName='sop-maker-offline-ocr-v1';
  const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  const decode=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  let recognitionCount=0,regionRecognitionCount=0,opening=null,worker=null,workerURL=null,cacheState='未啟動',closed=false,epoch=0;
  function script(src){return new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=()=>{e.remove();ok();};e.onerror=()=>{e.remove();no(Error('本機 OCR 資源讀取失敗'));};document.head.append(e);});}
  async function loadVerified(name){
    const url=new URL(name,selfBase);
    // For direct file:// no network or persistent network cache is needed. Both
    // files are shipped next to the application, exact release hashes checked in CI.
    if(url.protocol==='file:'){await script(url.href);cacheState='使用本機檔案';return;}
    let cache=null,bytes=null;
    try{cache=await caches.open(cacheName);const old=await cache.match(url.href);if(old){const raw=await old.arrayBuffer();if(await digest(raw)===expected[name])bytes=raw;else await cache.delete(url.href);}}catch{cache=null;}
    if(!bytes){const r=await fetch(url.href,{cache:'force-cache',credentials:'same-origin',redirect:'error'});if(!r.ok)throw Error('首次本機辨識資源尚未下載完成');bytes=await r.arrayBuffer();if(await digest(bytes)!==expected[name])throw Error('OCR資源校驗不符');
      if(cache)try{await cache.put(url.href,new Response(bytes,{headers:{'content-type':'application/javascript'}}));cacheState='OCR資源已儲存在本機';}catch{cacheState='暫存於此分頁';}
    }else cacheState='使用已儲存本機OCR資源';
    const blob=URL.createObjectURL(new Blob([bytes],{type:'application/javascript'}));try{await script(blob);}finally{URL.revokeObjectURL(blob);}
  }
  async function unzip(name){const v=globalThis.SopOcrAssets?.[name];if(!v)throw Error('OCR資源不完整');return new Response(new Blob([decode(v)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}
  async function open(){
    if(closed)throw Error('辨識已停止');if(worker)return worker;if(opening)return opening;const owner=epoch;
    opening=(async()=>{
      await loadVerified('frontend.js');await loadVerified('pack.js');
      if(!globalThis.Tesseract?.createWorker||!globalThis.SopOcrAssets)throw Error('本機OCR資源未載入');
      const root='https://sop-maker-ocr.invalid/resources';
      // Worker-level network is fail-closed: only exact in-memory language assets.
      const assets={};for(const lang of ['eng','chi_tra'])assets[root+'/'+lang+'.traineddata.gz']=globalThis.SopOcrAssets[lang+'.gz'];
      const loader=`Object.defineProperty(globalThis,'fetch',{value:async function(raw){const key=typeof raw==='string'?raw:raw?.url??String(raw);const a=${JSON.stringify(assets)}[key];if(!a)throw new Error('外部OCR資源已封鎖');return new Response(Uint8Array.from(atob(a),c=>c.charCodeAt(0)),{status:200});},writable:false,configurable:false});\n`;
      const url=URL.createObjectURL(new Blob([loader,await unzip('core.js.gz'),'\n',await unzip('worker.js.gz')],{type:'application/javascript'}));
      try{const candidate=await globalThis.Tesseract.createWorker(['eng','chi_tra'],1,{workerPath:url,workerBlobURL:false,langPath:root,cacheMethod:'none'});if(closed||epoch!==owner){await candidate.terminate();throw Error('辨識已停止');}worker=candidate;workerURL=url;return worker;}
      catch(err){URL.revokeObjectURL(url);throw err;}
    })();
    try{return await opening;}finally{opening=null;}
  }
  function snapshot(image){const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih)throw Error('原始截圖尚未讀取');const scale=Math.min(1,2500/Math.max(iw,ih)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(iw*scale));c.height=Math.max(1,Math.round(ih*scale));const ctx=c.getContext('2d',{alpha:false,willReadFrequently:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);return c;}
  function rows(data,c){
    const output=[],seen=new Set();
    for(const block of data.blocks??[])for(const paragraph of block.paragraphs??[])for(const line of paragraph.lines??[]){
      for(const row of [line,...(line.words??[])]){
        const text=String(row.text??'').replace(/\s+/gu,' ').trim(),box=row.bbox;if(!text||!box||text.length>200)continue;
        // A single isolated glyph is easily mistaken for decoration. Keep it only
        // as part of a recognized line, never promote a low-quality word alone.
        if(row!==line&&Array.from(text).length<2)continue;
        const x=Math.max(0,Math.min(c.width,box.x0)),y=Math.max(0,Math.min(c.height,box.y0)),right=Math.max(0,Math.min(c.width,box.x1)),bottom=Math.max(0,Math.min(c.height,box.y1));if(right<=x||bottom<=y)continue;
        const k=[text,x,y,right,bottom].join('|');if(seen.has(k))continue;seen.add(k);
        const confidence=Number.isFinite(row.confidence)?Math.max(0,Math.min(1,row.confidence/100)):null;
        if(confidence!==null&&confidence<.20)continue;
        output.push({text,confidence,rect:{x:x/c.width,y:y/c.height,w:(right-x)/c.width,h:(bottom-y)/c.height}});
      }
    }
    return output.sort((a,b)=>a.rect.y-b.rect.y||a.rect.x-b.rect.x).slice(0,3000);
  }
  async function recognize(image){recognitionCount++;const c=snapshot(image),w=await open();try{await w.setParameters({tessedit_pageseg_mode:11,preserve_interword_spaces:1});const {data}=await w.recognize(c,undefined,{blocks:true,text:false});const a=rows(data,c);if(a.some(v=>/[a-z]{3}/i.test(v.text)))return a;// UI button boundaries and pale fill can make text disappear from the page segmentation. The secondary reading uses the same coordinates but suppresses pale backgrounds without touching the original image.
      const ctx=c.getContext('2d'),raw=ctx.getImageData(0,0,c.width,c.height);for(let i=0;i<raw.data.length;i+=4){const min=Math.min(raw.data[i],raw.data[i+1],raw.data[i+2]),max=Math.max(raw.data[i],raw.data[i+1],raw.data[i+2]),v=max<120||min<85?0:255;raw.data[i]=raw.data[i+1]=raw.data[i+2]=v;}ctx.putImageData(raw,0,0);
      await w.setParameters({tessedit_pageseg_mode:11,preserve_interword_spaces:1});const second=await w.recognize(c,undefined,{blocks:true,text:false});const b=rows(second.data,c);for(const r of b)if(!a.some(v=>v.text===r.text&&Math.abs(v.rect.x-r.rect.x)<.02&&Math.abs(v.rect.y-r.rect.y)<.02))a.push(r);return a.sort((x,y)=>x.rect.y-y.rect.y||x.rect.x-y.rect.x);}finally{c.width=c.height=1;}}
  // Explicit small region refinement. The caller supplies a bounded rectangle
  // anchored in the exact source image; no guessed control type or text.
  async function recognizeRegion(image,rect){
    const iw=image.naturalWidth,ih=image.naturalHeight;
    if(!iw||!ih||!rect||!['x','y','w','h'].every(k=>Number.isFinite(rect[k]))||rect.x<0||rect.y<0||rect.w<=0||rect.h<=0||rect.x+rect.w>1||rect.y+rect.h>1)throw Error('辨識區域超出原圖');
    const x=Math.floor(rect.x*iw),y=Math.floor(rect.y*ih),right=Math.ceil((rect.x+rect.w)*iw),bottom=Math.ceil((rect.y+rect.h)*ih),width=right-x,height=bottom-y;
    if(width<5||height<5||width>350||height>160||width*height>32000)throw Error('請選較小的文字區域');
    // Leave a white margin to remove OCR line segmentation pressure, and scale
    // from captured source pixels rather than issuing any additional capture.
    const scale=Math.max(2,Math.min(5,Math.floor(160/height))),pad=16,c=document.createElement('canvas');
    c.width=width*scale+pad*2;c.height=height*scale+pad*2;
    const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(image,x,y,width,height,pad,pad,width*scale,height*scale);
    const px=ctx.getImageData(0,0,c.width,c.height);for(let i=0;i<px.data.length;i+=4){const r=px.data[i],g=px.data[i+1],b=px.data[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);const gray=max-min>65?255:Math.round((r+g+b)/3);const v=gray<135?0:255;px.data[i]=px.data[i+1]=px.data[i+2]=v;}ctx.putImageData(px,0,0);
    regionRecognitionCount++;const w=await open();try{await w.setParameters({tessedit_pageseg_mode:7,preserve_interword_spaces:1});const {data}=await w.recognize(c,undefined,{blocks:true,text:false});
      return rows(data,c).flatMap(row=>{const q=row.rect,l=Math.max(0,(q.x*c.width-pad)/scale),t=Math.max(0,(q.y*c.height-pad)/scale),r=Math.min(width,((q.x+q.w)*c.width-pad)/scale),b=Math.min(height,((q.y+q.h)*c.height-pad)/scale);return r>l&&b>t?[{text:row.text,confidence:row.confidence,rect:{x:(x+l)/iw,y:(y+t)/ih,w:(r-l)/iw,h:(b-t)/ih}}]:[];});
    }finally{c.width=c.height=1;}}
  // Limited candidate crops only; never rescan the full source or infer an
  // action from a high-confidence unknown token. The caller stores refinements
  // beside existing same-source OCR, not in place of it.
  async function refineControls(image,imageSHA,priorRows,{completed=[],selected=[]}={}){
    if(!/^[a-f0-9]{64}$/u.test(imageSHA??'')||!Array.isArray(priorRows))return [];
    const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih)return [];
    const done=new Set(completed),picked=new Set(selected),regions=[];
    for(const [index,row] of priorRows.entries()){
      const q=row?.rect,t=String(row?.text??'').trim();if(!q||!['x','y','w','h'].every(k=>Number.isFinite(q[k]))||q.x<0||q.y<0||q.w<=0||q.h<=0||q.x+q.w>1||q.y+q.h>1||t.length<2||t.length>5)continue;
      const w=q.w*iw,h=q.h*ih;
      // Broad noise-box from a small colored button, or short Latin token in
      // a locally Han-rich screen. Real long prose/rows never enter this path.
      const noise=row.confidence<.65&&/[^\p{L}\p{N}\s]/u.test(t)&&w>=25&&w<=105&&h>=20&&h<=60;
      const mixed=/^[A-Z]{2,3}$/u.test(t)&&!['OK','ID','PM','RF','PC','UI'].includes(t)&&w>=12&&w<=65&&h>=7&&h<=25&&priorRows.some(a=>/[㐀-鿿]/u.test(a?.text??''));
      if(picked.size&&!picked.has(index))continue;
      if(!noise&&!(mixed&&picked.has(index)))continue;
      const inset=noise?Math.min(8,Math.floor(h*.2),Math.floor(w*.2)):-2;
      const x=Math.max(0,Math.floor(q.x*iw)+inset),y=Math.max(0,Math.floor(q.y*ih)+inset),r=Math.min(iw,Math.ceil((q.x+q.w)*iw)-inset),b=Math.min(ih,Math.ceil((q.y+q.h)*ih)-inset);
      if(r-x<5||b-y<5)continue;const key=[x,y,r,b].join(':');if(done.has(key)||regions.some(z=>z.key===key))continue;
      regions.push({key,region:{x:x/iw,y:y/ih,w:(r-x)/iw,h:(b-y)/ih}});
      if(regions.length>=3)break;
    }
    const out=[];for(const item of regions){const candidates=await recognizeRegion(image,item.region);out.push({imageSHA,key:item.key,region:item.region,candidates});}return out;
  }
  async function close(){closed=true;epoch++;const old=worker,url=workerURL;worker=null;workerURL=null;if(old){try{await old.terminate();}catch{}}if(url)URL.revokeObjectURL(url);}
  window.addEventListener('pagehide',close);window.addEventListener('pageshow',event=>{if(event.persisted)closed=false;});
  window.SopOfflineOCR=Object.freeze({recognize,recognizeRegion,refineControls,close,status:()=>cacheState,recipe:'tesseract-mixed-8f283cf7-ui-threshold-v1',metrics:()=>({recognitions:recognitionCount,regionRecognitions:regionRecognitionCount})});
})();
