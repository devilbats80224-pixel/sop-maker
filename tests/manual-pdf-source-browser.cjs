const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../pages-output'),allow=new Set(require('../scripts/public-assets.cjs'));
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{const n=(req.url.split('?')[0].slice(1)||'index.html');if(!allow.has(n))return res.writeHead(404).end();res.writeHead(200,{'content-type':MIME[path.extname(n)]||'application/octet-stream'}).end(fs.readFileSync(path.join(root,n)));});
// Invented, source-free PDF, no real source, dependency or generated fixture file.
function pdf(){
 const stream='BT /F1 18 Tf 15 90 Td (REFERENCE ONLY) Tj ET';const obj=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream'];
 let out='%PDF-1.4\n',offset=[0];obj.forEach((v,i)=>{offset.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+v+'\nendobj\n';});const xref=Buffer.byteLength(out);out+='xref\n0 '+offset.length+'\n0000000000 65535 f \n'+offset.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(out);
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 try{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{
  const page=await browser.newPage({acceptDownloads:true}),requests=[],outside=[];await page.route('**/*',route=>{const u=route.request().url();requests.push(u);if(!u.startsWith(url)&&!u.startsWith('data:')&&!u.startsWith('blob:')){outside.push(u);return route.abort();}return route.continue();});await page.goto(url);await page.waitForFunction(()=>document.querySelector('#save-status').textContent.includes('本機'));
  assert.equal(requests.some(u=>u.includes('pdfjs-dist/')),false,'PDF library not necessary before PDF input');
  // Exact shipped catalogue via the SAME default loader used by real open().
  // Do not upload a private manual or add a fictitious approved source.
  const shipped=JSON.parse(fs.readFileSync(path.join(root,'builtin-manual-pdf-source-drafts.json'))),fo11=shipped.documents.find(d=>d.id==='foamtec-11');
  const current=await page.evaluate(async({sourceSHA,bytes,pages})=>{
   const M=globalThis.SopManualPdfDraft,cat=await M.loadCatalog(),known=cat.lookup(sourceSHA,bytes,pages);
   return {id:known?.id,target:cat.page(known,1).rows.find(r=>r.ordinal===29)?.translation,foreign:cat.lookup('f'.repeat(64),bytes,pages),wrongBytes:cat.lookup(sourceSHA,bytes+1,pages)};
  },{sourceSHA:fo11.sourceSHA,bytes:fo11.bytes,pages:fo11.pages.length});
  assert.deepEqual(current,{id:'foamtec-11',target:'HT1700 及 HT1701',foreign:null,wrongBytes:null});
  assert.equal(shipped.documents.length,51);assert.equal(shipped.documents.reduce((n,d)=>n+d.pages.length,0),384);
  assert.ok(requests.some(u=>u.endsWith('builtin-manual-pdf-source-drafts.json')));
  // Actual native output from the exact shipped Fo11 source table, without
  // publishing any source PDF. Quantity/SKU/description must share their own
  // native row; no fixed slide count, and the original footer follows all rows.
  const productProof=await page.evaluate(async({sourceSHA,bytes,pages})=>{
   const M=globalThis.SopManualPdfDraft,C=globalThis.SopCore,cat=await M.loadCatalog(),known=cat.lookup(sourceSHA,bytes,pages),draft=M.pageDraft(1,cat.page(known,1)),table=draft.referenceTable;
   const doc=C.fresh();doc.title='原文用品參考驗證';const step=C.addTextStep(doc);step.title='已核對原廠用品';step.note=draft.note;step.sourceManual={kind:'reference',sourceSHA,originalNote:draft.note,referenceTable:table,sourceOnly:true,operationAuthority:false};
   const norm=x=>x.normalize('NFKC').replace(/\s+/gu,''),strip=x=>[...x.matchAll(/<(?:a|w):t(?:\s[^>]*)?>([\s\S]*?)<\/(?:a|w):t>/g)].map(m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join('');
   const pptx=await globalThis.SopOffice.generate('pptx',doc,{roundtrip:false}),zip=await JSZip.loadAsync(pptx),names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),slides=await Promise.all(names.map(n=>zip.file(n).async('string'))),rows=[];
   for(let i=0;i<table.rows.length;i++){
    const expected=table.rows[i].cells.map(norm),marker='Source BOM row '+(i+1)+' ',owners=slides.map((x,k)=>({k,shapes:[...x.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]).filter(v=>v.includes(marker))})).filter(x=>x.shapes.length);
    rows.push(owners.length===1&&owners[0].shapes.length===expected.length&&expected.every((v,j)=>norm(strip(owners[0].shapes[j]))===v)?owners[0].k:-1);
   }
   const footer=slides.findIndex(x=>strip(x).includes('本文件僅供參考')&&strip(x).includes('Scotch')&&strip(x).includes('商標')),headerSlides=[...new Set(rows)].filter(n=>n>=0).every(n=>['數量','料號','品名'].every(v=>strip(slides[n]).includes(v)));
   const docx=await globalThis.SopOffice.generate('docx',doc,{roundtrip:false}),z=await JSZip.loadAsync(docx),word=await z.file('word/document.xml').async('string'),wordRows=[...word.matchAll(/<w:tr>[\s\S]*?<\/w:tr>/g)].map(m=>m[0]);const wordExact=table.rows.every(r=>wordRows.some(w=>r.cells.every(c=>norm(strip(w)).includes(norm(c)))&&(w.match(/<w:tc>/g)||[]).length===3));
   const html=C.exportHTML(doc);return {rows,footer,headerSlides,wordExact,wordRepeatingHeader:word.includes('<w:tblHeader/>'),htmlExact:html.includes('<table class="source-product-table">')&&html.includes('<td>HT1700 及 HT1701</td><td>無塵泡棉清潔棉棒（UltraSOLV® Swab）</td>')};
  },{sourceSHA:fo11.sourceSHA,bytes:fo11.bytes,pages:fo11.pages.length});
  assert.equal(productProof.rows.length,5);assert.ok(productProof.rows.every(x=>x>=0),JSON.stringify(productProof));assert.ok(productProof.footer>=Math.max(...productProof.rows));assert.equal(productProof.headerSlides,true);assert.equal(productProof.wordExact,true);assert.equal(productProof.wordRepeatingHeader,true);assert.equal(productProof.htmlExact,true);


  await page.locator('#files').setInputFiles({name:'source-reference.pdf',mimeType:'application/pdf',buffer:pdf()});
  await page.waitForFunction(()=>document.querySelector('#note').value.includes('REFERENCE ONLY')&&document.querySelector('#shot').naturalWidth>0);
  assert.match(await page.locator('#note').inputValue(),/未核對的 PDF 原文參考/);
  assert.equal(await page.locator('#shot').evaluate(x=>x.naturalWidth),400);assert.equal(await page.locator('#mark-list .mark-row').count(),0);
  assert.equal(await page.locator('#ocr-all').isVisible(),false);assert.deepEqual(outside,[]);assert.ok(requests.some(u=>u.includes('pdf.worker.min.mjs')));
  // Presentation-only invented source group uses the genuinely rendered
  // synthetic PDF image. No semantic operation authority or corpus entry.
  const office=await page.evaluate(async()=>{
   const C=globalThis.SopCore,doc=C.fresh(),im=document.querySelector('#shot'),data=im.src,bytes=await (await fetch(data)).arrayBuffer(),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   const first=C.addStep(doc,{data,sha,w:im.naturalWidth,h:im.naturalHeight}).step;first.title='原文步驟 7（測試）';first.note='保留原始條件；不得推定現場已執行。';first.groupId='source-presentation-test';first.sourceManual={kind:'procedure',sourceSHA:sha,number:7,operationAuthority:false,automaticStore:false};
   const mark=C.addMark(first,{x:.05,y:.05,w:.7,h:.25},true);mark.text='測試完整原文說明';mark.numberMode='custom';mark.customNumber=7;mark.observed={source:'manual-pdf-source-reference',manualGeometry:C.teachingSnapshot(mark)};
   const cv=document.createElement('canvas');cv.width=cv.height=100;cv.getContext('2d').drawImage(im,0,0,100,100,0,0,100,100);const crop=cv.toDataURL('image/png'),b=await (await fetch(crop)).arrayBuffer(),h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
   const second=C.addStep(doc,{data:crop,sha:h,w:100,h:100}).step;second.groupId=first.groupId;second.title='來源圖（測試）';second.note='原始圖片區域參考。';second.sourceManual={kind:'procedure-photo',sourceSHA:sha,number:7,operationAuthority:false,automaticStore:false};
   const output=await globalThis.SopOffice.generate('pptx',doc,{roundtrip:false}),zip=await globalThis.JSZip.loadAsync(output),names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)),xml=await zip.file('ppt/slides/slide2.xml').async('string');
   // Each exact editable text shape can span several explicitly measured
   // native lines. Rejoin that shape's own text runs, not arbitrary slides.
   const shapes=Array.from(xml.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g),m=>Array.from(m[1].matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g),v=>v[1]).join(''));
   const T=globalThis.SopTopicLayout,mixed=C.fresh();
   for(const color of ['#c00000','#004000']){const c=document.createElement('canvas');c.width=320;c.height=240;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,320,240);const data=c.toDataURL(),raw=await (await fetch(data)).arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');C.addStep(mixed,{data,sha:hash,w:320,h:240});}
   const [siteBefore,siteAfter]=mixed.steps;mixed.batchReview=[{key:'synthetic-pair',beforeId:siteBefore.id,afterId:siteAfter.id,source:'invented-source',status:'evidence-draft',basis:'synthetic',action:'原始操作',result:'原始結果'}];
   const topic=T.draftTopics(mixed)[0];topic.edited=true;topic.title='使用者修訂主題';topic.steps[0].action='使用者修訂動作';topic.steps[0].result='使用者修訂結果';mixed.topicDrafts=[topic];mixed.steps.push(...doc.steps);
   const expected=[topic.title,topic.steps[0].action,topic.steps[0].result,'測試完整原文說明',first.note],contains=text=>expected.every(v=>text.includes(v)),mixedProof={html:contains(C.exportHTML(mixed))};
   for(const format of ['pptx','docx','md']){const bytes=await globalThis.SopOffice.generate(format,mixed,{roundtrip:false}),z=await globalThis.JSZip.loadAsync(bytes),files=Object.keys(z.files).filter(n=>format==='pptx'?/^ppt\/slides\/slide\d+\.xml$/.test(n):n===(format==='docx'?'word/document.xml':'SOP.md')),content=(await Promise.all(files.map(n=>z.file(n).async('string')))).join('').replace(/<[^>]+>/gu,'');mixedProof[format]=contains(content);}
   return {slides:names.length,pictures:(xml.match(/<p:pic>/g)||[]).length,mark:shapes.some(x=>x.includes('測試完整原文說明')),condition:shapes.some(x=>x.includes(first.note)),photo:shapes.some(x=>x.includes('來源圖（測試）')),mixedProof};
  });
  assert.deepEqual(office,{slides:2,pictures:2,mark:true,condition:true,photo:true,mixedProof:{html:true,pptx:true,docx:true,md:true}});
  await page.locator('#note').fill('可編輯的原始頁面');await page.locator('#manual-appendix').check();const downloaded=page.waitForEvent('download');await page.locator('#export-format').selectOption('html');await page.locator('#export').click();const d=await downloaded;const html=await fs.promises.readFile(await d.path(),'utf8');assert.match(html,/可編輯的原始頁面/);assert.match(html,/data:image\/png/);
 }finally{await browser.close();}}}finally{server.close();}
 console.log('actual Chromium + WebKit local PDF import, original page, editable note, lazy reader, export and zero outside requests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
