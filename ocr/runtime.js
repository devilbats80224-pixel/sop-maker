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
  async function recognizeRegion(image,rect,{literal=false}={}){
    const iw=image.naturalWidth,ih=image.naturalHeight;
    if(!iw||!ih||!rect||!['x','y','w','h'].every(k=>Number.isFinite(rect[k]))||rect.x<0||rect.y<0||rect.w<=0||rect.h<=0||rect.x+rect.w>1||rect.y+rect.h>1)throw Error('辨識區域超出原圖');
    const x=Math.floor(rect.x*iw),y=Math.floor(rect.y*ih),right=Math.ceil((rect.x+rect.w)*iw),bottom=Math.ceil((rect.y+rect.h)*ih),width=right-x,height=bottom-y;
    if(width<5||height<5||width>350||height>160||width*height>32000)throw Error('請選較小的文字區域');
    // Leave a white margin to remove OCR line segmentation pressure, and scale
    // from captured source pixels rather than issuing any additional capture.
    const scale=literal?3:Math.max(2,Math.min(5,Math.floor(160/height))),pad=16,c=document.createElement('canvas');
    c.width=width*scale+pad*2;c.height=height*scale+pad*2;
    const ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(image,x,y,width,height,pad,pad,width*scale,height*scale);
    const px=ctx.getImageData(0,0,c.width,c.height);if(!literal)for(let i=0;i<px.data.length;i+=4){const r=px.data[i],g=px.data[i+1],b=px.data[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);const gray=max-min>65?255:Math.round((r+g+b)/3);const v=gray<135?0:255;px.data[i]=px.data[i+1]=px.data[i+2]=v;}ctx.putImageData(px,0,0);
    regionRecognitionCount++;const w=await open();try{await w.setParameters({tessedit_pageseg_mode:7,preserve_interword_spaces:1,tessedit_char_whitelist:literal?'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._ /':''});const {data}=await w.recognize(c,undefined,{blocks:true,text:false});
      return rows(data,c).flatMap(row=>{const q=row.rect,l=Math.max(0,(q.x*c.width-pad)/scale),t=Math.max(0,(q.y*c.height-pad)/scale),r=Math.min(width,((q.x+q.w)*c.width-pad)/scale),b=Math.min(height,((q.y+q.h)*c.height-pad)/scale);return r>l&&b>t?[{text:row.text,confidence:row.confidence,rect:{x:(x+l)/iw,y:(y+t)/ih,w:(r-l)/iw,h:(b-t)/ih}}]:[];});
    }finally{if(literal)await w.setParameters({tessedit_char_whitelist:''});c.width=c.height=1;}}
  // Determine a bounded visible fill around OCR text, not a DOM control
  // identity. A title on continuous white/page background is rejected.
  function boundedControlRegion(image,rect){
    const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih||!rect)return null;
    const tx=Math.floor(rect.x*iw),ty=Math.floor(rect.y*ih),tr=Math.ceil((rect.x+rect.w)*iw),tb=Math.ceil((rect.y+rect.h)*ih);
    if(tr-tx<7||tr-tx>120||tb-ty<6||tb-ty>32)return null;
    const x=Math.max(0,tx-27),y=Math.max(0,ty-22),r=Math.min(iw,tr+27),b=Math.min(ih,tb+22),width=r-x,height=b-y;
    if(x===0||y===0||r===iw||b===ih)return null;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});ctx.drawImage(image,x,y,width,height,0,0,width,height);
    try{const data=ctx.getImageData(0,0,width,height).data,seedX=Math.round((tx+tr)/2)-x,seedY=ty-y-4;if(seedY<1)return null;
      const idx=(xx,yy)=>(yy*width+xx),s=idx(seedX,seedY)*4,color=[data[s],data[s+1],data[s+2]],match=i=>Math.max(...color.map((c,k)=>Math.abs(c-data[i*4+k])))<=11;
      if(Math.max(...color)<120)return null;
      const seen=new Uint8Array(width*height),queue=[idx(seedX,seedY)];seen[queue[0]]=1;let l=seedX,t=seedY,rr=seedX,bb=seedY;
      for(let q=0;q<queue.length;q++){const i=queue[q],xx=i%width,yy=Math.floor(i/width);l=Math.min(l,xx);t=Math.min(t,yy);rr=Math.max(rr,xx);bb=Math.max(bb,yy);if(l===0||t===0||rr===width-1||bb===height-1)return null;for(const n of [i-1,i+1,i-width,i+width])if(n>=0&&n<seen.length&&!seen[n]&&match(n)){seen[n]=1;queue.push(n);}}
      const fw=rr-l+1,fh=bb-t+1;if(fw<20||fw>175||fh<17||fh>76||queue.length<fw*fh*.55||x+l>tx-2||y+t>ty-2||x+rr<tr+1||y+bb<tb+1)return null;
      // Leave two pixels around the text/control interior and omit the
      // original border. The returned region references original pixels.
      const left=x+l+2,top=y+t+2,right=x+rr-1,bottom=y+bb-1;
      return right>left&&bottom>top?{x:left/iw,y:top/ih,w:(right-left)/iw,h:(bottom-top)/ih}:null;
    }finally{canvas.width=canvas.height=1;}}
  // A field must have two matching horizontal border runs and both
  // vertical sides. Work on one thin source band; never use a guessed box
  // or a full-image OCR pass. Rounded corners are recovered from the
  // matching vertical sides rather than expanding beyond the real border.
  function boundedFieldRegion(image,rect){
    const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih||!rect)return null;
    const tx=Math.floor(rect.x*iw),ty=Math.floor(rect.y*ih),tr=Math.ceil((rect.x+rect.w)*iw),tb=Math.ceil((rect.y+rect.h)*ih);
    if(tr-tx<7||tr-tx>160||tb-ty<6||tb-ty>36)return null;
    const y=Math.max(0,ty-35),bottom=Math.min(ih,tb+35),height=bottom-y,canvas=document.createElement('canvas');canvas.width=iw;canvas.height=height;const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});ctx.drawImage(image,0,y,iw,height,0,0,iw,height);
    try{const data=ctx.getImageData(0,0,iw,height).data,pixel=(x,v)=>{const i=(v*iw+x)*4;return [data[i],data[i+1],data[i+2]];},dist=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i]))),cx=Math.round((tx+tr)/2),runs=[];
      for(let v=1;v<height-1;v++){if(v+y>=ty-2&&v+y<=tb+1)continue;const col=pixel(cx,v);if(Math.min(...col)<120||Math.max(...col)-Math.min(...col)>80||dist(col,pixel(cx,v-1))<13||dist(col,pixel(cx,v+1))<13)continue;
        let l=cx,r=cx;while(l>0&&dist(col,pixel(l-1,v))<=9)l--;while(r<iw-1&&dist(col,pixel(r+1,v))<=9)r++;
        if(l===0||r===iw-1||r-l+1<Math.max(28,tr-tx+5)||r-l+1>iw*.91)continue;runs.push({v,l,r,col});}
      const matches=[];for(const top of runs.filter(z=>z.v+y<ty))for(const bot of runs.filter(z=>z.v+y>=tb)){
        const fh=bot.v-top.v+1;if(fh<18||fh>82||Math.abs(top.l-bot.l)>3||Math.abs(top.r-bot.r)>3||dist(top.col,bot.col)>11)continue;
        const side=(lo,hi)=>{let best=null;for(let x=Math.max(1,lo);x<=Math.min(iw-2,hi);x++){let n=0,total=0;for(let v=top.v+4;v<=bot.v-4;v++){total++;if(dist(top.col,pixel(x,v))<=12)n++;}if(total&&n/total>=.5&&(!best||n>best.n))best={x,n};}return best?.x??null;};
        const l=side(Math.min(top.l,bot.l)-24,Math.max(top.l,bot.l)+3),r=side(Math.min(top.r,bot.r)-3,Math.max(top.r,bot.r)+24);
        if(l===null||r===null||l>tx-2||r<tr+1||r-l+1>iw*.92||r-l+1<30)continue;
        matches.push({left:l,top:top.v+y,right:r+1,bottom:bot.v+y+1,area:(r-l+1)*fh});}
      matches.sort((a,b)=>a.area-b.area);const m=matches[0];return m?{x:m.left/iw,y:m.top/ih,w:(m.right-m.left)/iw,h:(m.bottom-m.top)/ih}:null;
    }finally{canvas.width=canvas.height=1;}}
  // Saturated filled buttons can have a gradient, so an exact solid-fill
  // test is insufficient. Connected chromatic pixels delineate the actual
  // compact button, and whitespace/background titles cannot satisfy it.
  function boundedButtonOutline(image,rect){
    const field=boundedFieldRegion(image,rect);if(field)return field;
    const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih||!rect)return null;
    const tx=Math.floor(rect.x*iw),ty=Math.floor(rect.y*ih),tr=Math.ceil((rect.x+rect.w)*iw),tb=Math.ceil((rect.y+rect.h)*ih);
    if(tr-tx<7||tr-tx>120||tb-ty<6||tb-ty>32)return null;
    const x=Math.max(0,tx-35),y=Math.max(0,ty-27),r=Math.min(iw,tr+35),b=Math.min(ih,tb+27),width=r-x,height=b-y,canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});ctx.drawImage(image,x,y,width,height,0,0,width,height);
    try{const data=ctx.getImageData(0,0,width,height).data,match=i=>{const rgb=[data[i*4],data[i*4+1],data[i*4+2]];return Math.max(...rgb)-Math.min(...rgb)>=45&&Math.min(...rgb)<210;},sx=Math.round((tx+tr)/2)-x,sy=ty-y-4,seed=sy*width+sx;
      if(sy<1||!match(seed))return null;const seen=new Uint8Array(width*height),queue=[seed];seen[seed]=1;let l=sx,t=sy,rr=sx,bb=sy;
      for(let q=0;q<queue.length;q++){const i=queue[q],xx=i%width,yy=Math.floor(i/width);l=Math.min(l,xx);t=Math.min(t,yy);rr=Math.max(rr,xx);bb=Math.max(bb,yy);if(l===0||t===0||rr===width-1||bb===height-1)return null;for(const n of [i-1,i+1,i-width,i+width])if(n>=0&&n<seen.length&&!seen[n]&&match(n)){seen[n]=1;queue.push(n);}}
      const fw=rr-l+1,fh=bb-t+1;if(fw<20||fw>190||fh<17||fh>82||queue.length<fw*fh*.5||x+l>tx-2||y+t>ty-2||x+rr<tr+1||y+bb<tb+1)return null;
      return {x:(x+l)/iw,y:(y+t)/ih,w:fw/iw,h:fh/ih};
    }finally{canvas.width=canvas.height=1;}}
  // Limited candidate crops only; never rescan the full source or infer an
  // action from a high-confidence unknown token. The caller stores refinements
  // beside existing same-source OCR, not in place of it.
  async function refineControls(image,imageSHA,priorRows,{completed=[],selected=[]}={}){
    if(!/^[a-f0-9]{64}$/u.test(imageSHA??'')||!Array.isArray(priorRows))return [];
    const iw=image.naturalWidth,ih=image.naturalHeight;if(!iw||!ih)return [];
    const done=new Set(completed),picked=new Set(selected),regions=[];const labels=new Set([...(globalThis.SopCore?.uiTerms??[]).flatMap(t=>[t.source,t.target]),'反查','搜尋','查詢','返回','完成','停止','重試','清除'].map(t=>String(t).replace(/\s+/gu,'').toLowerCase()));
    for(const [index,row] of priorRows.entries()){
      const q=row?.rect,t=String(row?.text??'').trim();if(!q||!['x','y','w','h'].every(k=>Number.isFinite(q[k]))||q.x<0||q.y<0||q.w<=0||q.h<=0||q.x+q.w>1||q.y+q.h>1||t.length<2||t.length>5)continue;
      const w=q.w*iw,h=q.h*ih;
      // Broad noise-box from a small colored button, or short Latin token in
      // a locally Han-rich screen. Real long prose/rows never enter this path.
      const noise=row.confidence<.65&&/[^\p{L}\p{N}\s]/u.test(t)&&w>=25&&w<=105&&h>=20&&h<=60;
      const mixed=/^[A-Z]{2,3}$/u.test(t)&&!['OK','ID','PM','RF','PC','UI'].includes(t)&&w>=12&&w<=65&&h>=7&&h<=25&&priorRows.some(a=>/[㐀-鿿]/u.test(a?.text??''));
      if(picked.size&&!picked.has(index))continue;
      if(!noise&&!(mixed&&picked.has(index))){
        if(!labels.has(t.replace(/\s+/gu,'').toLowerCase())||row.confidence<.65)continue;
        const region=boundedControlRegion(image,q);if(!region)continue;const key=[Math.round(region.x*iw),Math.round(region.y*ih),Math.round((region.x+region.w)*iw),Math.round((region.y+region.h)*ih)].join(':');
        if(!done.has(key)&&!regions.some(z=>z.key===key))regions.push({key,region,visualBounded:true});if(regions.length>=3)break;continue;
      }
      const inset=noise?Math.min(8,Math.floor(h*.2),Math.floor(w*.2)):-2;
      const x=Math.max(0,Math.floor(q.x*iw)+inset),y=Math.max(0,Math.floor(q.y*ih)+inset),r=Math.min(iw,Math.ceil((q.x+q.w)*iw)-inset),b=Math.min(ih,Math.ceil((q.y+q.h)*ih)-inset);
      if(r-x<5||b-y<5)continue;const key=[x,y,r,b].join(':');if(done.has(key)||regions.some(z=>z.key===key))continue;
      regions.push({key,region:{x:x/iw,y:y/ih,w:(r-x)/iw,h:(b-y)/ih}});
      if(regions.length>=3)break;
    }
    const out=[];for(const item of regions){const candidates=await recognizeRegion(image,item.region);out.push({imageSHA,key:item.key,region:item.region,candidates});}return out;
  }
  // Short noisy fields within an independently identified new result row.
  // This reads only the small damaged label, never the entire result or page.
  async function refineResultLabels(image,imageSHA,priorRows,statusCandidates,{completed=[],literal=false}={}){
    if(!/^[a-f0-9]{64}$/u.test(imageSHA??'')||!Array.isArray(priorRows)||!Array.isArray(statusCandidates))return [];
    const iw=image.naturalWidth,ih=image.naturalHeight,done=new Set(completed),out=[];
    for(const status of statusCandidates){if(status?.kind!=='status'||status.evidence!=='state-change'||!status.key?.startsWith(imageSHA+':')||!status.rect)continue;
      for(const row of priorRows){const q=row?.rect,t=String(row?.text??'').trim();if(!q||!(row.confidence<.65)||!(/[A-Z]{2,}[^\p{L}\p{N}\s]/u.test(t)||literal&&/^[:：]?[A-Z0-9\s-]{2,15}$/u.test(t))||t.length>20||q.w*iw<30||q.w*iw>180||q.h*ih<7||q.h*ih>45)continue;
        const s=status.rect;if(q.x<s.x||q.y<s.y||q.x+q.w>s.x+s.w||q.y+q.h>s.y+s.h)continue;
        const x=Math.max(0,Math.floor(q.x*iw)-5),y=Math.max(0,Math.floor(q.y*ih)-5),r=Math.min(iw,Math.ceil((q.x+q.w)*iw)+5),b=Math.min(ih,Math.ceil((q.y+q.h)*ih)+5),key=[x,y,r,b].join(':');if(done.has(key)||out.some(z=>z.key===key))continue;
        const region={x:x/iw,y:y/ih,w:(r-x)/iw,h:(b-y)/ih},candidates=await recognizeRegion(image,region,{literal});out.push({imageSHA,key,region,candidates});if(out.length>=2)return out;
      }
    }
    return out;
  }
  async function close(){closed=true;epoch++;const old=worker,url=workerURL;worker=null;workerURL=null;if(old){try{await old.terminate();}catch{}}if(url)URL.revokeObjectURL(url);}
  window.addEventListener('pagehide',close);window.addEventListener('pageshow',event=>{if(event.persisted)closed=false;});
  window.SopOfflineOCR=Object.freeze({recognize,recognizeRegion,refineControls,refineResultLabels,boundedControlRegion,boundedFieldRegion,boundedButtonOutline,close,status:()=>cacheState,recipe:'tesseract-mixed-8f283cf7-ui-threshold-v1',metrics:()=>({recognitions:recognitionCount,regionRecognitions:regionRecognitionCount})});
})();
