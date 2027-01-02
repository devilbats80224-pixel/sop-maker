const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/f20-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('current F20 desktop and mobile exact source UI roles register each original once, including existing actual backup frames',()=>{
 const seen=new Set();let count=0;
 for(const d of manifest.devices){
  const actual=[];
  for(const f of d.frames){
   const p=profiles.find(x=>x.id===f.profile);assert.ok(p);const s=p.states.find(x=>x.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};
   assert.equal(p.sourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceSHA,manifest.formalRuntimeSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
   const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));
   assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'f'.repeat(64)},{knownBytes:new Set(['f'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:step.w+1},{knownBytes:new Set([f.sha])}),null);
   assert.equal(profiles.flatMap(p=>p.states||[]).filter(s=>(s.rawFrames||[]).some(v=>v.sha===f.sha)).length,1);
   assert.ok(!seen.has(f.sha));seen.add(f.sha);count+=q.marks.length;actual.push(f.topicGroup);
  }
  assert.deepEqual([...new Set(actual)].map(v=>v.replace(/^f20-(desktop|mobile)-/,'')),d.topics);
 }
 assert.equal(count,manifest.devices.reduce((n,d)=>n+d.marksCount,0));
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));
 const prior=profiles.find(p=>p.id==='f20-local-config-public-desktop');
 assert.deepEqual(prior.transitions.map(t=>[t.from,t.to]),[['existing-loaded','settings-backup'],['settings-backup','imported-staged'],['imported-staged','saved-visible'],['saved-visible','reload-readback']]);assert.equal(prior.states.length,5);assert.ok(prior.states.every(s=>s.functionGuide));
});
test('current role corrections mark visible content and actual third tab, never covered heading or clipped input',()=>{
 for(const v of manifest.visualOwnerCorrections){
  assert.match(v.sourceCropSHA,/^[0-9a-f]{64}$/);const s=profiles.flatMap(p=>p.states||[]).find(s=>s.rawFrames?.some(r=>r.sha===v.frameSHA));assert.ok(s);
  assert.ok(!s.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(v.oldRect)));
  assert.ok(s.functionGuide.marks.some(m=>m.text===v.newText&&JSON.stringify(m.rect)===JSON.stringify(v.newRect)));
 }
 for(const d of manifest.devices){
  const find=t=>d.frames.flatMap(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId).functionGuide.marks).filter(m=>m.text===t);
  assert.equal(find('確認可見的分頁資料').length,1);assert.match(find('確認可見的分頁資料')[0].instruction,/提示不代表顯示失敗/);
  assert.equal(find('核對內嵌檢查提示').length,1);assert.match(find('核對內嵌檢查提示')[0].instruction,/不代表遠端連線成功/);
  assert.match(find('取消本次編輯')[0].instruction,/保留原已儲存/);assert.match(find('核對待套用預設標題')[0].instruction,/仍未取代/);
  assert.match(find('儲存套用預設')[0].instruction,/確定才儲存/);
  assert.match(find('清除上傳')[0].instruction,/不會刪除整個分頁/);
  assert.match(find('刪除指定分頁')[0].instruction,/合成 iframe/);
  assert.ok(find('上傳 HTML').length===1&&find('核對已上傳檔名').length===1&&find('在新分頁開啟').length===1);
 }
});
test('actual current whole settings lifecycle teaches backup before import, final Save after configuring and preserves the real embed control and result',()=>{
 for(const d of manifest.devices){
  const states=d.frames.map(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId));
  const byMark=t=>states.find(s=>s.functionGuide.marks.some(m=>m.text===t));
  const backup=byMark('匯出設定');assert.deepEqual(backup.functionGuide.marks.map(m=>m.text),['匯出設定','匯入設定 JSON']);
  const add=byMark('儲存套用位置');assert.ok(add.functionGuide.marks.some(m=>m.text==='新增分頁'));assert.match(add.functionGuide.marks.find(m=>m.text==='儲存套用位置').instruction,/繼續完成後面的分頁名稱與來源設定.*才按/);const saveOwner=add.functionGuide.marks.find(m=>m.text==='儲存套用位置');assert.equal(saveOwner.sourceTextMigration.priorText,'最後儲存套用');assert.equal(saveOwner.sourceTextMigration.sourceFrameSHA,add.rawFrames[0].sha);
  const upload=byMark('核對已上傳檔名');assert.match(upload.functionGuide.marks.find(m=>m.text==='核對已上傳檔名').instruction,/儲存套用/);
  const inspected=byMark('按內嵌檢查');assert.deepEqual(inspected.functionGuide.marks.map(m=>m.text),['按內嵌檢查','核對內嵌檢查提示']);
  const iframe=byMark('確認可見的分頁資料');assert.ok(iframe.sourceAdditionalContextProof?.rects.length);
  const group=states.filter(s=>s.functionGuide.topicGroup.endsWith('06-cancel-delete'));assert.equal(new Set(group.map(s=>s.functionGuide.title)).size,1,'same verified operation group, no accidental title-based extra chapter');
 }
 const p=profiles.find(p=>p.id==='f20-local-config-public-desktop');assert.deepEqual(p.transitions[0].afterMarks.map(m=>m.text),['匯出設定','匯入設定 JSON']);
 for(const v of manifest.sourceSemanticSupplements){assert.match(v.visibleSourceCropSHA,/^[a-f0-9]{64}$/);const s=profiles.flatMap(p=>p.states||[]).find(s=>s.rawFrames?.some(r=>r.sha===v.sourceFrameSHA));assert.equal(s.sourceReceiptSHA,v.sourceReceiptSHA);assert.ok(s.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(v.rect)));}
});
test('retained actual F20 prior automatic owner ordinal migrates before fresh filter, teaches actual button before result without another OCR or manual overwrite',()=>{
 const cases=require('./fixtures/f20-retained-source-key-migration.json');
 for(const c of cases){
  const old=C.copy(c.step),p=profiles.find(p=>p.states?.some(s=>s.rawFrames?.some(f=>f.sha===old.sha))),q=U.standalone(p,old,{knownBytes:new Set([old.sha])});assert.ok(q);
  const mark=old.marks[0],before=C.teachingSnapshot(mark),priorKey=mark.observed.autoDraftKey,desired=q.marks.find(t=>t.text===mark.text);
  assert.equal(priorKey,q.marks[0].key,'real old emitted result key masks new verified control');
  assert.notEqual(priorKey,desired.key);
  const oldFresh=q.marks.filter(t=>!old.marks.some(m=>m.observed.autoDraftKey===t.key));assert.deepEqual(oldFresh.map(m=>m.text),['核對內嵌檢查提示']);assert.equal(C.applyAutomaticDrafts(C.copy(old),oldFresh,()=>false).length,0,'old implementation never admits the genuine new action');
  let backed=0;const migrated=C.rebindVerifiedSourceFunctionDraftKeys(old,q,()=>backed++);assert.deepEqual(migrated,{rebound:1,sourceOrder:true});assert.equal(backed,1);assert.equal(mark.observed.autoDraftKey,desired.key);assert.equal(C.teachingSnapshot(mark),before);
  const fresh=q.marks.filter(t=>!old.marks.some(m=>m.observed.autoDraftKey===t.key));assert.deepEqual(fresh.map(m=>m.text),['按內嵌檢查']);
  old.sourceFunction={...old.sourceFunction,placementContext:q.placementContext,placementTargets:q.placementTargets,protectedRegions:q.protectedRegions};C.reflowVerifiedSourceFunctionMarks(old,()=>false);
  const added=C.applyAutomaticDrafts(old,fresh,()=>false,{protectedRegions:q.protectedRegions,lineBlank:()=>false});assert.equal(added.length,1);const action=added[0];action.observed={...action.observed,source:'source-scoped-ui-function',sourceId:q.source,sourceCommit:q.sourceCommit,functionInstruction:fresh[0].instruction,functionOriginal:action.text,functionImageSHA:old.sha,functionGeometry:C.teachingSnapshot(action)};
  assert.ok(C.orderReboundVerifiedSourceFunctionDrafts(old,q));C.reflowVerifiedSourceFunctionMarks(old,()=>false);assert.deepEqual(old.marks.map(m=>m.text),['按內嵌檢查','核對內嵌檢查提示']);assert.equal(old.marks[1].id,mark.id);assert.ok(old.marks.every(m=>!C.teachingLabelConflicts(old,m)));
  // Editing visible source/geometry/number is a user action, not authoring migration.
  for(const alter of [
   s=>s.marks[0].text='個人備註',
   s=>s.marks[0].rect.x+=.01,
   s=>s.marks[0].fontSize*=1.2,
   s=>{s.marks[0].numberMode='custom';s.marks[0].customNumber=7;},
   s=>s.marks[0].observed.contextStale=true,
   s=>s.marks[0].observed.sourceId='foreign/source',
   s=>s.marks[0].observed.sourceCommit='foreign',
   s=>s.sourceFunction.imageSHA='0'.repeat(64),
   s=>s.dismissedAutoDraftKeys=[desired.key],
   s=>s.marks.push({...C.copy(s.marks[0]),id:'another-manual-owner',text:'個人標記',observed:{autoDraftKey:desired.key}}),
  ]){const s=C.copy(c.step);alter(s);const snapshot=JSON.stringify(s);assert.deepEqual(C.rebindVerifiedSourceFunctionDraftKeys(s,q),{rebound:0,sourceOrder:false});assert.equal(JSON.stringify(s),snapshot);}
  const bad=C.copy(q);bad.marks=[...bad.marks,{...bad.marks[1],key:bad.marks[0].key+'1'}];const s=C.copy(c.step);assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(s,bad).rebound,0,'ambiguous current owner is held');
 }
});
test('the actual embed check source URL is relevant alongside its button and result, not an available annotation background',()=>{
 const proof=manifest.sourceSemanticSupplements.filter(x=>x.text==='目前輸入的網址（本次內嵌檢查依據）');assert.equal(proof.length,manifest.devices.length);
 for(const v of proof){const s=profiles.flatMap(p=>p.states||[]).find(s=>s.rawFrames?.some(r=>r.sha===v.sourceFrameSHA));assert.ok(s.sourceAdditionalContextProof.rects.some(r=>JSON.stringify(r)===JSON.stringify(v.rect)));assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,v.sourceReceiptSHA);assert.match(v.visibleSourceCropSHA,/^[0-9a-f]{64}$/);}
});
test('a genuine user-dismissed old source owner stays dismissed, while unrelated newly verified control is not lost',()=>{
 const cases=require('./fixtures/f20-retained-source-key-migration.json');
 for(const c of cases){
  const old=C.copy(c.step),p=profiles.find(p=>p.states?.some(s=>s.rawFrames?.some(f=>f.sha===old.sha))),q=U.standalone(p,old,{knownBytes:new Set([old.sha])}),before=old.marks[0];
  const oldKey=before.observed.autoDraftKey,newKey=q.marks.find(m=>m.text===before.text).key;assert.notEqual(oldKey,newKey);assert.equal(q.legacyDraftKeyMigrations.length,1);
  C.dismissAutoDraft(old,before);old.marks=[];assert.deepEqual(old.dismissedAutoDraftKeys,[oldKey]);
  const beforeFresh=q.marks.filter(m=>!old.dismissedAutoDraftKeys.includes(m.key));assert.deepEqual(beforeFresh.map(m=>m.text),['核對內嵌檢查提示'],'old exact ordinal would resurrect dismissed result and hide new action');
  let history=0;assert.deepEqual(C.rebindVerifiedSourceFunctionDraftKeys(old,q,()=>history++),{rebound:1,sourceOrder:false});assert.equal(history,1);assert.deepEqual(old.dismissedAutoDraftKeys,[newKey]);
  const fresh=q.marks.filter(t=>!old.dismissedAutoDraftKeys.includes(t.key));assert.deepEqual(fresh.map(m=>m.text),['按內嵌檢查']);assert.equal(C.applyAutomaticDrafts(old,fresh,()=>false).length,1);assert.deepEqual(old.marks.map(m=>m.text),['按內嵌檢查']);
  // Current persisted source owners work for future revisions independently
  // of this particular F20 legacy proof.
  const future=C.copy(c.step);future.sourceFunction.sourceDraftOwners=[{key:oldKey,text:before.text,rect:before.rect}];C.dismissAutoDraft(future,future.marks[0]);future.marks=[];
  const current=C.copy(q);delete current.legacyDraftKeyMigrations;assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(future,current).rebound,1);assert.deepEqual(future.dismissedAutoDraftKeys,[newKey]);
  // No reconstruction of an unkeyed historical dismissal without proof.
  const negative=C.copy(c.step);C.dismissAutoDraft(negative,negative.marks[0]);negative.marks=[];const unknown=C.copy(q);delete unknown.legacyDraftKeyMigrations;assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(negative,unknown).rebound,0);assert.deepEqual(negative.dismissedAutoDraftKeys,[oldKey]);
  const invalid=C.copy(q);invalid.legacyDraftKeyMigrations[0].priorSourceReceiptSHA='0'.repeat(64);assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(negative,invalid).rebound,0);assert.deepEqual(negative.dismissedAutoDraftKeys,[oldKey]);
  const collision=C.copy(negative);collision.marks=[{...C.copy(before),id:'manual-current-owner',text:'自訂標記',observed:{source:'manual',autoDraftKey:newKey}}];const unchanged=JSON.stringify(collision);assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(collision,q).rebound,0);assert.equal(JSON.stringify(collision),unchanged);
  negative.dismissedAutoDraftKeys.push('foreign-key');assert.equal(C.rebindVerifiedSourceFunctionDraftKeys(negative,q).rebound,1);assert.deepEqual(negative.dismissedAutoDraftKeys,[newKey,'foreign-key']);
 }
});
