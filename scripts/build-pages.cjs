const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'pages-output');
const names=['batch-evidence.js','topic-layout.js','guide-action-reference.js','guide-action-index.json','semantic-photo.js','photo-reference.js','builtin-manual-source-index.json','knowledge-reference.js','builtin-manual-knowledge-index.json','local-vlm.js','index.html','styles.css','app.js','core.js','translator-lexicon.js','office-export.js','vendor/jszip.min.js','vendor/jszip-LICENSE.markdown','vendor/JSZip-dependency-NOTICES.txt','vendor/pptxgen.min.js','vendor/pptxgenjs-LICENSE','manifest.webmanifest','icons/icon.svg','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','sop/index.html','sop/guide.css','sop/guide.json','sop/images/01-start.png','sop/images/02-chooser.png','sop/images/03-selected.png','sop/images/04-uploaded.png','sop/images/05-annotated.png','sop/images/06-insert.png','sop/images/07-sorted.png','sop/images/09-preview.png','sop/images/10-mobile-start.png','sop/images/11-mobile-edit.png','sop/images/12-pdf-result.png','sop/images/13-mobile-annotated.png','sop/images/14-auto-generated.png','sop/images/15-insert-entry.png','sop/images/16-arrow.png','sop/images/17-export-menu.png','sop/images/18-select-box.png','sop/images/19-shapes.png','sop/images/20-capture-options.png','ocr/runtime.js','ocr/frontend.js','ocr/pack.js','ocr/manifest.json','ocr/TESSERACT-NOTICE.txt','ocr/TESSDATA-LICENSE.txt'];
if(fs.existsSync(out))throw Error('pages-output already exists: use a clean build directory');
fs.mkdirSync(out);const assets={};
for(const name of names){
 const src=path.join(root,name),dst=path.join(out,name);if(!fs.lstatSync(src).isFile())throw Error('invalid source '+name);
 fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(src,dst);assets[name]=crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex');
}
fs.writeFileSync(path.join(out,'.nojekyll'),'');
fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({schema:'sop-maker-release-v1',commit:process.env.GITHUB_SHA||null,assets},null,2)+'\n');
