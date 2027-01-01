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
  await page.locator('#files').setInputFiles({name:'source-reference.pdf',mimeType:'application/pdf',buffer:pdf()});
  await page.waitForFunction(()=>document.querySelector('#note').value.includes('REFERENCE ONLY')&&document.querySelector('#shot').naturalWidth>0);
  assert.match(await page.locator('#note').inputValue(),/未核對的 PDF 原文參考/);
  assert.equal(await page.locator('#shot').evaluate(x=>x.naturalWidth),400);assert.equal(await page.locator('#mark-list .mark-row').count(),0);
  assert.equal(await page.locator('#ocr-all').isVisible(),false);assert.deepEqual(outside,[]);assert.ok(requests.some(u=>u.includes('pdf.worker.min.mjs')));
  await page.locator('#note').fill('可編輯的原始頁面');await page.locator('#manual-appendix').check();const downloaded=page.waitForEvent('download');await page.locator('#export-format').selectOption('html');await page.locator('#export').click();const d=await downloaded;const html=await fs.promises.readFile(await d.path(),'utf8');assert.match(html,/可編輯的原始頁面/);assert.match(html,/data:image\/png/);
 }finally{await browser.close();}}}finally{server.close();}
 console.log('actual Chromium + WebKit local PDF import, original page, editable note, lazy reader, export and zero outside requests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
