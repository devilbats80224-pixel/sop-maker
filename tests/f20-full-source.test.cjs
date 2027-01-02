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
