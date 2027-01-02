'use strict';
// Bind the actual immutable bytes emitted with the same Pages package, not
// a copied hash from a previous revision. Keep runtime digest verification.
const crypto=require('node:crypto');
const placeholder='__SOP_MANUAL_CATALOG_SHA256__';
function bindManualCatalog(source,bytes){
 if(typeof source!=='string'||!Buffer.isBuffer(bytes)||source.split(placeholder).length!==2||!source.includes("const pin='"+placeholder+"';"))throw Error('manual catalog pin placeholder must be unique');
 const pin=crypto.createHash('sha256').update(bytes).digest('hex');
 return source.replace(placeholder,pin);
}
module.exports={bindManualCatalog};
