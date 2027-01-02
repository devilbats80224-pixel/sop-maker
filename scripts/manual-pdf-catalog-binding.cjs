'use strict';
// Bind the actual immutable bytes emitted with the same Pages package, not
// a copied hash from a previous revision. Keep runtime digest verification.
const crypto=require('node:crypto');
const placeholder='__SOP_MANUAL_CATALOG_SHA256__',bodyScopePlaceholder='__SOP_MANUAL_BODY_SCOPE_SHA256__';
function bindManualCatalog(source,bytes,bodyScopeBytes=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','builtin-manual-procedure-body-scope-registry.json'))){
 if(typeof source!=='string'||!Buffer.isBuffer(bytes)||source.split(placeholder).length!==2||!source.includes("const pin='"+placeholder+"';"))throw Error('manual catalog pin placeholder must be unique');
 const pin=crypto.createHash('sha256').update(bytes).digest('hex');
 if(!Buffer.isBuffer(bodyScopeBytes)||source.split(bodyScopePlaceholder).length!==2)throw Error('manual body scope pin placeholder must be unique');
 const bodyPin=crypto.createHash('sha256').update(bodyScopeBytes).digest('hex');
 return source.replace(placeholder,pin).replace(bodyScopePlaceholder,bodyPin);
}
module.exports={bindManualCatalog};
