'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),A=require('node:assert/strict');
const H=x=>crypto.createHash('sha256').update(x).digest('hex'),J=JSON.stringify;
const pin='6ca50fd8469fe5b4b2bbd0734c49ea44fdc8d433acd9c920d31c5d549fcc0811';
function apply(input,overlay,overlaySHA){
 A.equal(overlaySHA,pin);A.equal(overlay.schema,'manual-early-archive-exact-source-overlay-v1');A.equal(overlay.sourceOnly,true);A.equal(overlay.operationAuthority,false);A.equal(overlay.automaticStore,false);
 if(input.earlyArchiveQualifiedReferenceOverlay){A.equal(input.earlyArchiveQualifiedReferenceOverlay.overlaySHA,overlaySHA,'different prior overlay requires exact migration');return input;}
 const out=structuredClone(input),before=H(J(input)),targetsAdded=[],scopes=[];
 function target(h,t){A.equal(H(t),h);if(Object.hasOwn(out.targets,h))A.equal(out.targets[h],t);else{out.targets[h]=t;targetsAdded.push(h);}}
 for(const [h,t] of Object.entries(overlay.targets))target(h,t);
 for(const s of overlay.scopes){
  const d=out.documents.find(x=>x.id===s.sourceId&&x.sourceSHA===s.edition),p=d?.pages[s.page-1];A.ok(p);A.equal(p.nativeSourceSHA,s.nativeSourceSHA);A.equal(p.sourceCount,s.sourceCount);A.equal(p.rows.length+p.heldCount,p.sourceCount);
  const oldHeld=p.heldCount,oldSafety=p.heldSafetyCount,added=[],already=[];
  for(const r of s.addedRows){
   A.equal(r.step,undefined);A.equal(r.conceptRoles,undefined);A.ok(out.targets[r.targetSHA]);const prior=p.rows.find(x=>x.ordinal===r.ordinal);
   if(prior){for(const k of ['sourceSHA','targetSHA','evidenceSHA','route','linkedOwnerOrdinal','linkedSourceGroupSHA'])A.equal(prior[k],r[k],'existing exact owner differs');A.deepEqual(prior.sourceGroup,r.sourceGroup);already.push(r.ordinal);continue;}
   p.rows.push(structuredClone(r));added.push(r.ordinal);
  }
  // Never rewrite source operation metadata or assume every printed number is
  // an independent actionable step. Exact owner candidates go to separate
  // authored procedure projection with actual native geometry.
  p.rows.sort((a,b)=>a.ordinal-b.ordinal);p.heldCount-=added.length;A.equal(p.rows.length+p.heldCount,p.sourceCount);A.ok(p.heldCount>=p.heldSafetyCount);
  for(const g of s.sourceGroups.filter(x=>x.memberOrdinals.length>1)){const rows=g.memberOrdinals.map(n=>p.rows.find(r=>r.ordinal===n));A.ok(rows.every(Boolean));A.deepEqual(rows[0].sourceGroup.memberOrdinals,g.memberOrdinals);A.ok(rows.every(r=>r.targetSHA===g.approvedTargetSHA));A.ok(rows.slice(1).every(r=>r.route==='accepted-linked-source-member'&&r.linkedOwnerOrdinal===g.ownerOrdinal&&r.linkedSourceGroupSHA===g.sourceGroupSHA));}
  const {addedRows,...proof}=s;
  scopes.push({...proof,priorHeldCount:oldHeld,priorHeldSafetyCount:oldSafety,verifiedOrdinals:s.addedOrdinals,addedOrdinals:added,alreadyExactOrdinals:already,addedRows:addedRows.filter(r=>added.includes(r.ordinal))});
 }
 for(const g of overlay.graphicReferences){const d=out.documents.find(x=>x.id===g.sourceId&&x.sourceSHA===g.edition);A.ok(d?.pages[g.page-1]);A.equal(g.sourceOnly,true);A.equal(g.operationAuthority,false);A.equal(g.automaticStore,false);A.ok(out.targets[g.targetSHA]);A.ok(/^[a-f0-9]{64}$/.test(g.sourceAssetSHA)&&/^[a-f0-9]{64}$/.test(g.sourceAssetCropSHA));}
 A.equal(new Set(overlay.graphicReferences.map(x=>[x.edition,x.page,x.ordinal].join(':'))).size,overlay.graphicReferences.length);
 out.earlyArchiveQualifiedReferenceOverlay={schema:'manual-early-archive-exact-source-applied-v1',overlaySHA,previousCanonicalSHA:before,qualifiedLedgerSHA:overlay.qualifiedLedgerSHA,sourceCandidateSHA:overlay.sourceCandidateSHA,sourceAssociationSHA:overlay.sourceAssociationSHA,sourceOnly:true,operationAuthority:false,automaticStore:false,scopes,graphicReferences:overlay.graphicReferences,addedTargetSHAs:targetsAdded};
 return out;
}
function revert(out){const v=out.earlyArchiveQualifiedReferenceOverlay;A.ok(v);const c=structuredClone(out);delete c.earlyArchiveQualifiedReferenceOverlay;
 for(const s of v.scopes){const p=c.documents.find(d=>d.id===s.sourceId&&d.sourceSHA===s.edition).pages[s.page-1];p.rows=p.rows.filter(r=>!s.addedOrdinals.includes(r.ordinal));p.heldCount=s.priorHeldCount;p.heldSafetyCount=s.priorHeldSafetyCount;}
 for(const h of v.addedTargetSHAs)delete c.targets[h];A.equal(H(J(c)),v.previousCanonicalSHA,'exact prior catalogue must be preserved; revert after stripping later overlay layers');return c;}
if(require.main===module){const [W,file]=process.argv.slice(2),oRaw=fs.readFileSync(file),o=JSON.parse(oRaw),f=path.join(W,'builtin-manual-pdf-source-drafts.json'),k=path.join(W,'builtin-manual-knowledge-index.json'),input=JSON.parse(fs.readFileSync(f)),knowledge=JSON.parse(fs.readFileSync(k)),newCatalog=apply(input,o,H(oRaw));if(newCatalog===input){console.log('already exact overlay, no writes');process.exit(0);}A.deepEqual(revert(newCatalog),input);const data=J(newCatalog)+'\n';knowledge.manualDraftCompatibility.referencePackSHA=H(data);fs.writeFileSync(f,data);fs.writeFileSync(k,J(knowledge)+'\n');console.log(J({catalogSHA:H(data),bodyAdded:newCatalog.earlyArchiveQualifiedReferenceOverlay.scopes.reduce((n,s)=>n+s.addedOrdinals.length,0),graphicReferences:newCatalog.earlyArchiveQualifiedReferenceOverlay.graphicReferences.length,previousCanonicalSHA:newCatalog.earlyArchiveQualifiedReferenceOverlay.previousCanonicalSHA}));}
module.exports={apply,revert,pin};
