const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'pages-output');
const names=require('./public-assets.cjs'),pdf=require('./manual-pdf-runtime-pins.json'),{bindManualCatalog}=require('./manual-pdf-catalog-binding.cjs');
const catalogBytes=fs.readFileSync(path.join(root,'builtin-manual-pdf-source-drafts.json')),bodyScopeBytes=fs.readFileSync(path.join(root,'builtin-manual-procedure-body-scope-registry.json'));
if(require('../node_modules/pdfjs-dist/package.json').version!==pdf.version)throw Error('PDF reader version mismatch');
if(fs.existsSync(out))throw Error('pages-output already exists: use a clean build directory');
fs.mkdirSync(out);const assets={};
for(const name of names){
 const src=path.join(root,name),dst=path.join(out,name);if(!fs.lstatSync(src).isFile())throw Error('invalid source '+name);
 fs.mkdirSync(path.dirname(dst),{recursive:true});if(name==='manual-pdf-draft.js')fs.writeFileSync(dst,bindManualCatalog(fs.readFileSync(src,'utf8'),catalogBytes,bodyScopeBytes));else if(name==='builtin-manual-pdf-source-drafts.json')fs.writeFileSync(dst,catalogBytes);else if(name==='builtin-manual-procedure-body-scope-registry.json')fs.writeFileSync(dst,bodyScopeBytes);else fs.copyFileSync(src,dst);assets[name]=crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex');
 if(name.startsWith('node_modules/pdfjs-dist/')&&pdf.assets[name.slice('node_modules/pdfjs-dist/'.length)]!==assets[name])throw Error('PDF reader asset SHA mismatch: '+name);
}
fs.writeFileSync(path.join(out,'.nojekyll'),'');
fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({schema:'sop-maker-release-v1',commit:process.env.GITHUB_SHA||null,assets},null,2)+'\n');
