// Use the source translator's exact existing literal policy, not a new
// regexp or all-uppercase/English heuristic. Outputs only scoped hashes.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('explicit source project and private output required');
const {printedLiteralPolicy}=await import(pathToFileURL(path.join(root,'src/printed-literal-policy.mjs')));
const sha=s=>createHash('sha256').update(s).digest('hex');
const bytes=await readFile(path.join(root,'src/public-draft-result-pack.json')),pack=JSON.parse(bytes),pins=[];
for(const d of pack)for(const [i,b] of d.body.entries()){
 const n=d.nativeSkeleton[i],nativeLines=n.units.map(u=>u.orig||u.text);
 for(const [j,s] of b.lines.entries()){
  if(s!==b.result[j])continue;
  const ord=nativeLines.indexOf(s),r=printedLiteralPolicy(s,{maintenanceContext:true,documentDigest:d.rawSHA,sourcePage:i+1,sourceOrdinal:ord,nativePageLines:nativeLines,nativePageUnits:n.units,nativePageRotation:n.view.rotation,nativePageView:n.view});
  if(r.approved&&r.preserve)pins.push({edition:d.rawSHA,page:i+1,sourceSHA:sha(s),role:r.role});
 }
}
await writeFile(output,JSON.stringify({schema:'exact-existing-printed-literal-policy-v1',packSHA:sha(bytes),pins}),{flag:'wx',mode:0o600});
