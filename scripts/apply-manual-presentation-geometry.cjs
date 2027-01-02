// Source-only presentation overlay. No OCR, rendering, translation or new operation authority.
const fs=require('node:fs'),{applyNativeStepOwners,revertNativeStepOwners,hash}=require('./apply-manual-native-step-owners.cjs');
const figure=require('../manual-figure-source-registry.js'),cross=require('../manual-cross-page-figure-source-registry.js');
function applyPresentationGeometry(base,native,figures,crossFigures,procedureContext){
 const out=applyNativeStepOwners(base,native);
 const matched=new Set(),matchedCross=new Set(),matchedExplicit=new Set();
 for(const d of out.documents){
  for(const p of d.pages){
   const scope=figure.project(figures,d,p,hash);
   for(const g of [...scope.groups,...scope.held])matched.add(g.evidenceSHA);
  }
  const shared=cross.resolve(crossFigures,d,hash);for(const g of shared)matchedCross.add(g.evidenceSHA);for(const g of cross.resolveActionOwners(crossFigures,d,hash,shared))matchedExplicit.add(g.evidenceSHA);
 }
 if(matched.size!==figures.groups.length||matchedCross.size!==crossFigures.groups.length||matchedExplicit.size!==(crossFigures.actionOwners?.length||0))throw Error('exact figure source scope changed');
 out.referenceFigureOwnershipGroups={schema:'manual-source-figure-overlay-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,previousCanonicalSHA:hash(out),figureRegistrySHA:hash(figures),crossRegistrySHA:hash(crossFigures),figures,crossFigures,...(procedureContext?{procedureContext,procedureContextSHA:hash(procedureContext)}:{})};
 return out;
}
function revertPresentationGeometry(input){
 const out=input.currentNormalSaveQualifiedSourceOverlay?require('./apply-manual-current-normal-save-source.cjs').revert(input):structuredClone(input);
 for(const k of ['referencePostAuthoredContext','referenceAlternateAuthoredStepAdmission','referenceAuthoredFigureExtension','referenceAuthoredStepAdmission']){const v=out[k];if(v===undefined)continue;delete out[k];if(k==='referencePostAuthoredContext'){if(hash(v)!=='919434f5e2f59148453bba310199005fcf337c99e28b1437669e3d9e71fb1040')throw Error('post authored context predecessor mismatch');}else if(k==='referenceAuthoredFigureExtension'){const {evidenceSHA,...body}=v;if(hash(body)!==evidenceSHA)throw Error('authored figure predecessor mismatch');}else if(hash(out)!==v.catalogSHA)throw Error('authored predecessor mismatch');}
 const p=out.referenceFigureOwnershipGroups;
 if(!p)throw Error('missing source figure overlay');
 delete out.referenceFigureOwnershipGroups;
 if(hash(out)!==p.previousCanonicalSHA)throw Error('source figure predecessor mismatch');
 return revertNativeStepOwners(out);
}
module.exports={applyPresentationGeometry,revertPresentationGeometry};
if(require.main===module){
 const [src,native,figures,cross,out,context]=process.argv.slice(2);
 if(!src||!native||!figures||!cross||!out||out===src)throw Error('usage source native figures cross output');
 const read=p=>JSON.parse(fs.readFileSync(p));const base=read(src),result=applyPresentationGeometry(base,read(native),read(figures),read(cross),context?read(context):undefined);if(hash(revertPresentationGeometry(result))!==hash(base))throw Error('source roundtrip changed');fs.writeFileSync(out,JSON.stringify(result)+'\n',{flag:'wx'});console.log(JSON.stringify({prior:hash(base),current:hash(result),figure:result.referenceFigureOwnershipGroups.figureRegistrySHA,cross:result.referenceFigureOwnershipGroups.crossRegistrySHA}));
}
