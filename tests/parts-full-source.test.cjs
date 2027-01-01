const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/parts-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full actual parts source roles retain exact raw edition, visible source ownership and protected real headers',()=>{
 const seen=new Set();let marks=0,headerCount=0;
 for(const d of manifest.devices){const p=profiles.find(q=>q.id===d.profile);assert.ok(p,'full exact source profile exists');assert.equal(p.sourceCommit,manifest.sourceCommit);assert.equal(p.sourceSHA,manifest.sourceAppSHA);assert.equal(p.states.length,d.framesCount);
  for(const f of d.frames){const step={sha:f.sha,w:f.w,h:f.h,marks:[]},s=p.states.find(q=>q.rawFrames.some(v=>v.sha===f.sha));assert.ok(s);assert.equal(s.captureAppHash,manifest.sourceAppSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
   const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.sourceCommit,manifest.sourceCommit);assert.equal(q.placementContext.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);
   const headers=s.sourceHeaderProof?.rects||[];assert.equal(headers.length,f.headerCount);if(headers.length){assert.equal(s.sourceHeaderProof.sourceFrameSHA,f.sha);assert.equal(s.sourceHeaderProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.ok(headers.every(r=>C.validRect(r)&&s.placementContext.essentialRegions.some(z=>JSON.stringify(z)===JSON.stringify(r))));}headerCount+=headers.length;
   assert.ok(!seen.has(f.sha),'one original source occurrence');seen.add(f.sha);marks+=q.marks.length;
  }
 }
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(headerCount>0);
});
test('actual partial arrival only teaches whole-order state; original file-type and source controls remain explicit',()=>{
 const all=profiles.filter(p=>p.id.startsWith('parts-full-')).flatMap(p=>p.states.flatMap(s=>s.functionGuide.marks));const partial=all.filter(m=>m.text==='整單尚未全部到料');assert.equal(partial.length,2);assert.ok(partial.every(m=>m.kind==='status'&&m.instruction.includes('所有列皆確認到料後')&&m.instruction.includes('已到料仍是0')));
 assert.equal(all.filter(m=>m.text==='下載 .xlsx').length,2);assert.ok(all.filter(m=>m.text==='下載 .xlsx').every(m=>m.instruction.includes('原生 Excel')));
 assert.equal(all.filter(m=>m.text==='已帶入MR').length,2);assert.ok(all.some(m=>m.text==='單價尚未填寫'&&m.instruction.includes('保留空白')));
 assert.ok(all.some(m=>m.text==='永久刪除紀錄'&&m.instruction.includes('自填')&&m.instruction.includes('不代表個人身分驗證')));
});

test('actual remaining row completion is a distinct verified whole-order result on each surface',()=>{
 for(const p of profiles.filter(p=>p.id.startsWith('parts-full-'))){const marks=p.states.flatMap(s=>s.functionGuide.marks),q=marks.filter(m=>m.text==='已到料整張訂單');assert.equal(q.length,1);assert.equal(q[0].kind,'status');assert.ok(q[0].instruction.includes('數量變為1'));assert.equal(marks.filter(m=>m.text==='最後待到料列').length,1);assert.ok(marks.some(m=>m.text==='第一列已到料')&&marks.some(m=>m.text==='第二列已到料'));}
});
test('actual nested source owners leave only independently reviewed clear source corridors, not a detached number',()=>{
 const old=require('./fixtures/parts-source-nested-owner-layout.json');let recovered=0;
 for(const original of old){const state=profiles.flatMap(p=>p.states||[]).find(v=>v.rawFrames?.some(f=>f.sha===original.sha)&&v.placementContext?.ownerExitCorridors),proofs=state.placementContext.ownerExitCorridors,owner=proofs[0].ownerText;
  const mark=s=>s.marks.find(m=>m.text===owner),geometry=s=>C.teachingGeometry(mark(s),s.marks,s.w,s.h,s.marks.indexOf(mark(s))+1);
  assert.equal(geometry(original).label,null,'actual previously detached source owner');
  const s=C.copy(original);s.sourceFunction.placementContext=state.placementContext;assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));const g=geometry(s);assert.ok(g.label&&g.leader?.path,'full named label directly connected');assert.ok(!C.teachingLabelConflicts(s,mark(s)));assert.deepEqual(mark(s).rect,mark(original).rect);assert.equal(C.verifiedContextLayoutNeedsRepair(s),false);
  const foreign=C.copy(original);foreign.sourceFunction.placementContext={...state.placementContext,ownerExitCorridors:proofs.map(p=>({...p,sourceFrameSHA:'a'.repeat(64)}))};C.reflowVerifiedSourceFunctionMarks(foreign,()=>false);assert.equal(geometry(foreign).label,null,'wrong source grants no crossing');
  const wrongOwner=C.copy(original);wrongOwner.sourceFunction.placementContext={...state.placementContext,ownerExitCorridors:proofs.map(p=>({...p,ownerText:'foreign'}))};C.reflowVerifiedSourceFunctionMarks(wrongOwner,()=>false);assert.equal(geometry(wrongOwner).label,null,'different source owner grants no crossing');recovered++;
 }assert.equal(recovered,old.length);assert.ok(recovered>0);
});
test('actual narrow mobile source labels wrap at words without losing font or owner association',()=>{
 const prior=require('./fixtures/parts-source-mobile-wrap-layout.json');let oldBroken=0;
 for(const original of prior){const s=C.copy(original),state=profiles.find(p=>p.id==='parts-full-mobile-verified-visible-functions').states.find(v=>v.rawFrames.some(f=>f.sha===s.sha));s.sourceFunction.placementContext=state.placementContext;C.reflowVerifiedSourceFunctionMarks(s,()=>false);
  for(const [i,m]of s.marks.entries()){if(!/已儲存料號|最後待到料列|第二列已到料|已新增料號|單價尚未填寫/.test(m.text))continue;
   const o=original.marks[i],text=C.annotationLabelText(s.marks,i),before=C.labelSize(text,s.w,s.h,o,o.label.w),after=C.labelSize(text,s.w,s.h,m,m.label.w);if(!C.labelWordsFit(text,s.w,before.font,before.w))oldBroken++;assert.ok(C.labelWordsFit(text,s.w,after.font,after.w));assert.ok(after.font>=before.font);assert.deepEqual(m.rect,o.rect);assert.ok(C.teachingGeometry(m,s.marks,s.w,s.h,i+1).label);assert.ok(!C.teachingLabelConflicts(s,m));
  }
 }assert.ok(oldBroken>0,'prior actual wrap split source words');
});
test('both surfaces teach the genuine conditional add-part entry and preserve reviewed visible record context',()=>{
 for(const p of profiles.filter(p=>p.id.startsWith('parts-full-'))){const added=p.states.filter(s=>s.functionGuide.marks.some(m=>m.text==='新增料件'));assert.equal(added.length,1);assert.ok(added[0].functionGuide.marks.find(m=>m.text==='新增料件').instruction.includes('查不到既有料件'));assert.ok(p.states.some(s=>s.sourceAdditionalContextProof?.kind==='current-original-visible-relevant-content'));}
});
test('actual mobile part entry uses one complete visible input before quantity and Save, not a clipped sliver',()=>{
 const p=profiles.find(p=>p.id==='parts-full-mobile-verified-visible-functions'),full=p.states.find(s=>s.rawFrames[0].sha.startsWith('7f0e917a')),prior=p.states.find(s=>s.rawFrames[0].sha.startsWith('24f9c84e'));assert.ok(full&&prior);const m=full.functionGuide.marks[0];assert.equal(m.text,'料號');assert.equal(m.rect.w*390,160);assert.deepEqual(prior.functionGuide.marks.map(m=>m.text),['數量','儲存訂單']);assert.equal(prior.functionGuide.topicGroup,full.functionGuide.topicGroup);
});
test('actual trash cards retain actor/record and other relevant controls without blocking the selected button label',()=>{
 const prior=require('./fixtures/parts-source-trash-context-layout.json');
 for(const original of prior){const s=C.copy(original),state=profiles.find(p=>p.id==='parts-full-mobile-verified-visible-functions').states.find(v=>v.rawFrames.some(f=>f.sha===s.sha));assert.ok(original.marks.some((m,i)=>!C.teachingGeometry(m,original.marks,original.w,original.h,i+1).label));s.sourceFunction.placementContext=state.placementContext;assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));for(const [i,m]of s.marks.entries()){assert.ok(C.teachingGeometry(m,s.marks,s.w,s.h,i+1).label);assert.ok(!C.teachingLabelConflicts(s,m));assert.deepEqual(m.rect,original.marks[i].rect);}}
});
test('desktop deleted part teaches restore/delete without covering the actual two source identifiers',()=>{
 const old=require('./fixtures/parts-source-desktop-trash-context-layout.json'),s=C.copy(old),state=profiles.find(p=>p.id==='parts-full-desktop-verified-visible-functions').states.find(v=>v.rawFrames.some(f=>f.sha===s.sha)),p=state.sourceAdditionalContextProof.rects[0];assert.ok(old.marks.some(m=>C.overlaps(m.label,p)));s.sourceFunction.placementContext=state.placementContext;assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));for(const [i,m]of s.marks.entries()){assert.ok(C.teachingGeometry(m,s.marks,s.w,s.h,i+1).label);assert.ok(!C.overlaps(m.label,p));assert.deepEqual(m.rect,old.marks[i].rect);}
});
test('actual four remaining visually poor result labels gain readable full size without foreign content loss',()=>{
 const prior=require('./fixtures/parts-source-material-readable-layout.json');
 for(const original of prior){const s=C.copy(original),state=profiles.flatMap(p=>p.states||[]).find(v=>v.rawFrames?.some(f=>f.sha===s.sha)&&v.captureAppHash===manifest.sourceAppSHA&&v.functionGuide);s.sourceFunction.placementContext=state.placementContext;s.sourceFunction.protectedRegions=state.protectedRegions;s.sourceFunction.placementTargets=state.functionGuide.marks;assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));
  for(const [i,m]of s.marks.entries()){const g=C.teachingGeometry(m,s.marks,s.w,s.h,i+1),t=C.annotationLabelText(s.marks,i),before=C.labelSize(t,s.w,s.h,original.marks[i],original.marks[i].label.w),after=C.labelSize(t,s.w,s.h,m,m.label.w);assert.ok(g.label&&!C.teachingLabelConflicts(s,m));assert.equal(after.wrapped,1);assert.ok(after.font>=before.font);assert.equal(m.id,original.marks[i].id);if(s.sha.startsWith('8f9abefc'))assert.deepEqual(m.rect,state.functionGuide.marks[0].rect);else assert.deepEqual(m.rect,original.marks[i].rect);}
 }
});
