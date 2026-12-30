const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../pages-output'),read=n=>fs.readFileSync(path.join(root,n));
test('deployable package is local-only exact allowlist with correct install metadata and icons',()=>{
 const release=JSON.parse(read('release.json')),html=read('index.html').toString(),m=JSON.parse(read('manifest.webmanifest'));
 assert.equal(release.schema,'sop-maker-release-v1');assert.equal(m.scope,'./');assert.equal(m.start_url,'./');assert.equal(m.display,'standalone');assert.match(html,/rel="manifest" href="manifest.webmanifest"/);assert.match(html,/rel="apple-touch-icon" sizes="180x180" href="icons\/icon-180.png"/);
 for(const [size,name] of [[180,'icons/icon-180.png'],[192,'icons/icon-192.png'],[512,'icons/icon-512.png']]){const b=read(name);assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);}
 assert.deepEqual(m.icons.map(i=>i.src),['icons/icon-192.png','icons/icon-512.png']);
 const actual=fs.readdirSync(root,{recursive:true}).filter(n=>fs.statSync(path.join(root,n)).isFile()).sort();
 assert.deepEqual(actual,[...Object.keys(release.assets),'.nojekyll','release.json'].sort());
 assert.equal(Object.keys(release.assets).length,36);const ocr=JSON.parse(read('ocr/manifest.json'));assert.equal(ocr.frontendSHA,release.assets['ocr/frontend.js']);assert.equal(ocr.packSHA,release.assets['ocr/pack.js']);assert.match(html,/src="ocr\/runtime.js"/);
 assert.equal(m.icons.find(i=>i.sizes==='512x512').purpose,'any maskable');
 for(const [name,hash] of Object.entries(release.assets))assert.equal(crypto.createHash('sha256').update(read(name)).digest('hex'),hash);
});

test('independent guide contains each genuine annotated image and no unlisted dependencies',()=>{
 const h=read('sop/index.html').toString(),guide=JSON.parse(read('sop/guide.json'));
 assert.equal(guide.schema,'sop-maker-guide-v1');assert.equal(guide.images.length,12);assert.equal(guide.actualNativeSelected,true);assert.equal(guide.actualExportHTML,true);assert.equal(guide.actualBrowserPDF,true);
 for(const img of guide.images){assert.match(img.originalSHA,/^[a-f0-9]{64}$/);assert.equal(crypto.createHash('sha256').update(read('sop/images/'+img.file)).digest('hex'),img.annotatedSHA);assert.ok(h.includes('images/'+img.file));assert.ok(img.annotations.length);for(const a of img.annotations){assert.ok(a.text.length>=2);assert.equal(a.box.length,4);assert.equal(a.label.length,4);assert.ok(a.font>=12);}}
 assert.equal(h.match(/<figure\b/g).length,12);assert.doesNotMatch(h,/<script|https?:\/\//);assert.match(h,/href="\.\.\/"/);
});
