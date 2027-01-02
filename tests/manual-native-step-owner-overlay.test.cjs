const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path');
const {applyNativeStepOwners,revertNativeStepOwners,hash}=require('../scripts/apply-manual-native-step-owners.cjs');
const registry=require('../scripts/manual-pdf-native-step-owner-registry.json');
const current=require('../builtin-manual-pdf-source-drafts.json');
const M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js');
const get=(data,id,page)=>data.documents.find(d=>d.id===id).pages[page-1];
// Initial source fixture is the exact prior catalogue; after packaging the
// same regression can validate the new artifact by independently reverting it.
const original=current.referenceFigureOwnershipGroups?require('../scripts/apply-manual-presentation-geometry.cjs').revertPresentationGeometry(current):current.referenceNativeStepOwnerGroups?revertNativeStepOwners(current):current;
test('native geometry helper protects source marker identity, column and overlap',()=>{
 const r=cp.spawnSync('python3',[path.resolve(__dirname,'../scripts/test_manual_pdf_native_step_owners.py')],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},encoding:'utf8'});assert.equal(r.status,0,r.stderr);
});
test('actual Fo08, Fo33, Fo22 source groups bind physical members without changing any approved target',()=>{
 const out=applyNativeStepOwners(original,registry);
 const expected=[['foamtec-08',2,[[1,[4,7]],[2,[5,8,12]],[3,[9,10,11]]]],['foamtec-33',8,[[23,[4,5,15]],[24,[6,7]],[26,[10,11]]]],['foamtec-22',5,[[9,[4,5,14,13]],[10,[6,7,8,9,12]]]]];
 const originalGroups=get(original,'foamtec-08',2).procedures.map(g=>[g.number,g.rows]);assert.notDeepEqual(originalGroups,expected[0][2]);
 for(const [id,p,groups] of expected){const updated=get(out,id,p),old=get(original,id,p),scope=registry.scopes.find(s=>s.sourceId===id&&s.page===p);
 assert.deepEqual(updated.procedures.map(g=>[g.number,g.rows]),groups);assert.equal(updated.sourceCount,old.sourceCount);assert.equal(updated.heldCount,old.heldCount);assert.equal(updated.heldSafetyCount,old.heldSafetyCount);
 assert.ok(updated.procedures.every(g=>g.sourceNativeOwnerProofSHA===hash(scope)));
 const strip=r=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='stepOwner'&&k!=='stepOwnerSHA'));
 assert.deepEqual(updated.rows.map(strip),old.rows.map(strip));
 }
 const a=get(out,'foamtec-08',2),b=get(out,'foamtec-33',8);assert.equal(a.rows.find(r=>r.ordinal===6).stepOwner,undefined);assert.equal(a.rows.find(r=>r.ordinal===13).stepOwner,undefined);assert.equal(b.rows.find(r=>r.ordinal===12).stepOwner,undefined);
 assert.deepEqual(out.targets,original.targets);assert.deepEqual(revertNativeStepOwners(out),original);assert.equal(hash(revertNativeStepOwners(out)),hash(original));
 assert.doesNotThrow(()=>M.readCatalog(out,R.digestText));
});
test('stale edition, source and overlapping physical membership refuse exact overlay',()=>{
 let x=structuredClone(original);get(x,'foamtec-08',2).nativeSourceSHA='0'.repeat(64);assert.throws(()=>applyNativeStepOwners(x,registry),/identity changed/);
 x=structuredClone(registry);x.scopes[0].edition='0'.repeat(64);assert.throws(()=>applyNativeStepOwners(original,x),/identity changed/);
 x=structuredClone(registry);x.scopes[0].steps[1].members.push(7);assert.throws(()=>applyNativeStepOwners(original,x),/ambiguous native/);
 x=structuredClone(original);get(x,'foamtec-08',2).rows.find(r=>r.ordinal===7).sourceSHA='0'.repeat(64);assert.throws(()=>applyNativeStepOwners(x,registry),/member identity/);
});
