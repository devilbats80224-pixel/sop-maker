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
  const add=byMark('最後儲存套用');assert.ok(add.functionGuide.marks.some(m=>m.text==='新增分頁'));assert.match(add.functionGuide.marks.find(m=>m.text==='最後儲存套用').instruction,/完成所有分頁.*才按儲存套用/);
  const upload=byMark('核對已上傳檔名');assert.match(upload.functionGuide.marks.find(m=>m.text==='核對已上傳檔名').instruction,/儲存套用/);
  const inspected=byMark('按內嵌檢查');assert.deepEqual(inspected.functionGuide.marks.map(m=>m.text),['按內嵌檢查','核對內嵌檢查提示']);
  const iframe=byMark('確認可見的分頁資料');assert.ok(iframe.sourceAdditionalContextProof?.rects.length);
  const group=states.filter(s=>s.functionGuide.topicGroup.endsWith('06-cancel-delete'));assert.equal(new Set(group.map(s=>s.functionGuide.title)).size,1,'same verified operation group, no accidental title-based extra chapter');
 }
 const p=profiles.find(p=>p.id==='f20-local-config-public-desktop');assert.deepEqual(p.transitions[0].afterMarks.map(m=>m.text),['匯出設定','匯入設定 JSON']);
 for(const v of manifest.sourceSemanticSupplements){assert.match(v.visibleSourceCropSHA,/^[a-f0-9]{64}$/);const s=profiles.flatMap(p=>p.states||[]).find(s=>s.rawFrames?.some(r=>r.sha===v.sourceFrameSHA));assert.equal(s.sourceReceiptSHA,v.sourceReceiptSHA);assert.ok(s.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(v.rect)));}
});
