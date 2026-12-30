'use strict';
// Maintainer-side, local-only compact source index. Reads only explicitly
// listed reviewed reference image files; never opens a whole PDF or stores
// original photos in the output. Existing Playwright browser, no model.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{chromium}=require('playwright'),R=require('../photo-reference.js');
const SHA=b=>crypto.createHash('sha256').update(b).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
async function buildIndex({manifestFile,outputFile,executablePath,semanticEncoder}){
 const manifestPath=await fs.realpath(manifestFile),root=path.dirname(manifestPath),stat=await fs.stat(manifestPath);if(stat.size>8000000)throw Error('manifest limit');
 const value=JSON.parse(await fs.readFile(manifestPath,'utf8'));if(value?.schema!=='sop-photo-reference-source-v1'||!Array.isArray(value.records)||!value.records.length||value.records.length>2500)throw Error('reviewed source manifest required');
 const seen=new Map(),seenFiles=new Map(),semanticSeen=new Map();let browser,ctx;
 try{
  browser=await chromium.launch(executablePath?{executablePath}:{});ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>r.abort());const page=await ctx.newPage();await page.addScriptTag({path:path.resolve(__dirname,'../photo-reference.js')});
  const asset=async a=>{
   if(!a||typeof a.path!=='string'||path.isAbsolute(a.path)||!hex(a.assetSHA)||!Number.isInteger(a.figure)||a.figure<1||typeof a.sourceCaption!=='string')throw Error('invalid asset reference');
   const file=await fs.realpath(path.resolve(root,a.path));if(!file.startsWith(root+path.sep))throw Error('reference outside reviewed source dir');
   const stat=await fs.stat(file);if(!stat.isFile()||stat.size<8||stat.size>12*1024*1024)throw Error('invalid image size');
   let bytes=null;if(seenFiles.has(file)){if(seenFiles.get(file)!==a.assetSHA)throw Error('source image SHA mismatch');}else{bytes=await fs.readFile(file);if(SHA(bytes)!==a.assetSHA)throw Error('source image SHA mismatch');seenFiles.set(file,a.assetSHA);}let feature=seen.get(a.assetSHA);if(!feature){if(!bytes)throw Error('missing source image');const ext=path.extname(file).toLowerCase(),mime=ext==='.png'?'png':ext==='.jpg'||ext==='.jpeg'?'jpeg':ext==='.webp'?'webp':null;if(!mime)throw Error('image type');feature=await page.evaluate(async({sha,data})=>{const im=new Image();im.src=data;await im.decode();const scale=Math.min(1,640/im.naturalWidth,640/im.naturalHeight),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*scale);c.height=Math.round(im.naturalHeight*scale);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);const f=SopPhotoReference.feature({sha,w:c.width,h:c.height,rgba:ctx.getImageData(0,0,c.width,c.height).data});c.width=c.height=1;return f;},{sha:a.assetSHA,data:'data:image/'+mime+';base64,'+bytes.toString('base64')});seen.set(a.assetSHA,feature);}
   let semantic=semanticSeen.get(a.assetSHA);if(semanticEncoder&&!semantic){const [d]=await semanticEncoder.embedMany([{sha:a.assetSHA,buffer:bytes||await fs.readFile(file)}]);semantic=d;semanticSeen.set(a.assetSHA,d);}
   return {assetSHA:a.assetSHA,figure:a.figure,sourceCaption:a.sourceCaption,feature,...(semantic?{semantic}:{}),...(a.sourceLineage?{sourceLineage:a.sourceLineage}:{})};
  };
  const records=[];for(const r of value.records){if(r.verification!=='manufacturer-source-reviewed'||!hex(r.sourceSHA)||!Number.isInteger(r.page)||!Number.isInteger(r.step))throw Error('unreviewed source');records.push({...r,before:await asset(r.before),after:await asset(r.after)});}
  const bundle=R.readBundle({schema:'sop-photo-reference-v1',records,...(value.sourceIndex?{sourceIndex:value.sourceIndex}:{})});await fs.writeFile(outputFile,JSON.stringify(bundle)+'\n',{flag:'wx',mode:0o600});return {records:records.length,uniqueImages:seen.size};
 }finally{await ctx?.close();await browser?.close();}
}
if(require.main===module){const [, ,manifestFile,outputFile]=process.argv;if(!manifestFile||!outputFile){console.error('Use: node scripts/build-photo-reference-index.cjs <reviewed-source-manifest> <new-index.json>');process.exitCode=1;}else buildIndex({manifestFile,outputFile,executablePath:process.env.SOP_VISUAL_CHROME,semanticEncoder:process.env.SOP_SEMANTIC_MODEL_FILE?require('./semantic-encoder.cjs').createEncoder({modelFile:process.env.SOP_SEMANTIC_MODEL_FILE}):null}).then(r=>console.log(JSON.stringify(r))).catch(()=>{console.error('Source reference index failed; check reviewed manifest, original image SHA and output path. No automatic source approval.');process.exitCode=1;});}
module.exports={buildIndex};
