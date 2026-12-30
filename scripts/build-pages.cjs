const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'pages-output');
const names=['index.html','styles.css','app.js','core.js','manifest.webmanifest','icons/icon.svg','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','ocr/runtime.js','ocr/frontend.js','ocr/pack.js','ocr/manifest.json','ocr/TESSERACT-NOTICE.txt','ocr/TESSDATA-LICENSE.txt'];
if(fs.existsSync(out))throw Error('pages-output already exists: use a clean build directory');
fs.mkdirSync(out);const assets={};
for(const name of names){
 const src=path.join(root,name),dst=path.join(out,name);if(!fs.lstatSync(src).isFile())throw Error('invalid source '+name);
 fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(src,dst);assets[name]=crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex');
}
fs.writeFileSync(path.join(out,'.nojekyll'),'');
fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({schema:'sop-maker-release-v1',commit:process.env.GITHUB_SHA||null,assets},null,2)+'\n');
