/* Pure packaging overlay over exact independently reviewed source geometry.
 * No PDF/OCR/model access, no target/operation authority changes. */
const fs=require('node:fs'),crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const fail=m=>{throw Error(m)};
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=1.00000001&&r[1]+r[3]<=1.00000001;
const union=rects=>{const x=Math.min(...rects.map(r=>r[0])),y=Math.min(...rects.map(r=>r[1])),right=Math.max(...rects.map(r=>r[0]+r[2])),bottom=Math.max(...rects.map(r=>r[1]+r[3]));return [x,y,right-x,bottom-y]};
function applyNativeStepOwners(input,registry){
 if(input.schema!=='manual-pdf-source-draft-v1'||input.operationAuthority!==false||input.automaticStore!==false||input.referenceNativeStepOwnerGroups)fail('source catalogue not eligible for one-time overlay');
 if(registry.schema!=='exact-native-source-step-owner-bands-v1'||registry.sourceOnly!==true||registry.operationAuthority!==false||!Array.isArray(registry.scopes)||!registry.scopes.length)fail('invalid reviewed owner registry');
 const result=structuredClone(input),receipts=[],seen=new Set();
 for(const s of registry.scopes){
  const key=s.sourceId+':'+s.page;
  if(seen.has(key)||!hex(s.edition)||!hex(s.nativeSourceSHA)||!hex(s.nativeGeometrySHA))fail('duplicate or invalid native owner scope');seen.add(key);
  const d=result.documents.find(x=>x.id===s.sourceId&&x.sourceSHA===s.edition),p=d?.pages[s.page-1];
  if(!p||p.page!==s.page||p.nativeSourceSHA!==s.nativeSourceSHA||!p.sourceGeometryBound)fail('closed current native source identity changed');
  if(s.nativeRows.length!==p.sourceCount||s.nativeRows.some((r,i)=>r.ordinal!==i||!hex(r.sourceSHA)||!validRect(r.rect)))fail('native source roster incomplete');
  const source=s.nativeRows,bySHA=new Map(),byOrdinal=new Map(p.rows.map(r=>[r.ordinal,r]));
  for(const r of source){if(!bySHA.has(r.sourceSHA))bySHA.set(r.sourceSHA,[]);bySHA.get(r.sourceSHA).push(r.ordinal)}
  // Actual audited current three scopes share exact source/body ordinals.
  // Reject future changed or linked source topology rather than guess.
  for(const r of p.rows)if(source[r.ordinal]?.sourceSHA!==r.sourceSHA||bySHA.get(r.sourceSHA)?.length!==1||r.sourceGroup||r.crossPageSourceGroup||r.route==='accepted-linked-source-member')fail('approved source member identity/topology changed');
  if(s.steps.length!==p.sourceSteps.length||s.steps.some((st,i)=>st.number!==p.sourceSteps[i].number||st.sourceSHA!==p.sourceSteps[i].sourceSHA||p.sourceSteps[i].role!=='indexed-source-step'||source[st.ordinal]?.sourceSHA!==st.sourceSHA||st.members[0]!==st.ordinal||new Set(st.members).size!==st.members.length))fail('authored current step anchors changed');
  const owners=new Map();for(const st of s.steps)for(const i of st.members){if(!source[i]||owners.has(i))fail('ambiguous native member owner');owners.set(i,st)}
  const priorRows=structuredClone(p.rows),priorProcedures=structuredClone(p.procedures),prevByOwner=new Map(priorProcedures.map(g=>[g.ownerSourceSHA,g]));
  for(const r of p.rows){const st=owners.get(r.ordinal);delete r.stepOwner;delete r.stepOwnerSHA;if(st){r.stepOwner=st.number;r.stepOwnerSHA=st.sourceSHA}}
  const proofSHA=hash(s),groups=[];
  for(const st of s.steps){
   const selected=st.members.map(i=>byOrdinal.get(i)).filter(Boolean),marker=selected[0];
   if(!marker||marker.step!==st.number||marker.sourceSHA!==st.sourceSHA||marker.stepRole!=='indexed-source-step')continue;
   // A native binding alone is not a new operation: require previously
   // approved operation source role. Caption/section never qualifies.
   if(!selected.some(r=>r.ordinal!==marker.ordinal&&!r.caption&&r.conceptRoles?.includes('operation')))continue;
   const old=prevByOwner.get(st.sourceSHA),photos=old?.photos||[];
   // Preserve only the existing already-approved photo pair in the same
   // unchanged group; if an older own member has moved, source photo helper
   // must establish its current association (never retain by proximity).
   const keptPhotos=photos.length&&old.rows.every(i=>owners.get(i)===st)?photos:[];
   groups.push({...old,number:st.number,sourceRole:'indexed-source-step',ownerSourceSHA:st.sourceSHA,rows:selected.map(r=>r.ordinal),heldCount:st.members.length-selected.length,rect:union(st.members.map(i=>source[i].rect)),photos:keptPhotos,sourceNativeOwnerProofSHA:proofSHA});
  }
  p.procedures=groups;
  receipts.push({sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,nativeGeometrySHA:s.nativeGeometrySHA,sourceNativeOwnerProofSHA:proofSHA,priorRows,priorProcedures,priorSourceCount:p.sourceCount,priorHeldCount:p.heldCount,priorHeldSafetyCount:p.heldSafetyCount,groups:groups.map(g=>({number:g.number,ownerSourceSHA:g.ownerSourceSHA,rows:g.rows,rect:g.rect,heldCount:g.heldCount})),sourceOnly:true,operationAuthority:false});
 }
 result.referenceNativeStepOwnerGroups={schema:'manual-native-source-owner-overlay-v1',previousCanonicalSHA:hash(input),registrySHA:hash(registry),sourceOnly:true,operationAuthority:false,automaticStore:false,scopes:receipts};
 return result;
}
function revertNativeStepOwners(output){
 const copy=structuredClone(output),receipt=copy.referenceNativeStepOwnerGroups;if(!receipt)fail('no native source owner overlay');
 delete copy.referenceNativeStepOwnerGroups;
 for(const s of receipt.scopes){const p=copy.documents.find(d=>d.id===s.sourceId&&d.sourceSHA===s.edition)?.pages[s.page-1];if(!p||p.nativeSourceSHA!==s.nativeSourceSHA||p.sourceCount!==s.priorSourceCount||p.heldCount!==s.priorHeldCount||p.heldSafetyCount!==s.priorHeldSafetyCount)fail('output authority changed');p.rows=s.priorRows;p.procedures=s.priorProcedures;}
 if(hash(copy)!==receipt.previousCanonicalSHA)fail('previous catalogue canonical hash mismatch');return copy;
}
module.exports={applyNativeStepOwners,revertNativeStepOwners,hash};
if(require.main===module){const [input,registry,output]=process.argv.slice(2);if(!input||!registry||!output||input===output)fail('usage: input registry output (distinct)');const src=JSON.parse(fs.readFileSync(input)),reg=JSON.parse(fs.readFileSync(registry)),r=applyNativeStepOwners(src,reg);revertNativeStepOwners(r);fs.writeFileSync(output,JSON.stringify(r)+'\n',{flag:'wx'});console.log(JSON.stringify({beforeCanonicalSHA:hash(src),afterCanonicalSHA:hash(r),registrySHA:r.referenceNativeStepOwnerGroups.registrySHA,scopes:r.referenceNativeStepOwnerGroups.scopes.map(s=>({id:s.sourceId,page:s.page,proofSHA:s.sourceNativeOwnerProofSHA,before:s.priorProcedures.map(x=>[x.number,x.rows]),after:s.groups.map(x=>[x.number,x.rows])}))}));}
