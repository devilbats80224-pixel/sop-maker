const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/sop-maker-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full SOP Maker source images retain exact native source, visible owner and independently protected context',()=>{
 const seen=new Set();let marks=0,protectedContexts=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,f.sourceSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.ok(q.marks.every((m,i)=>q.marks.filter((z,j)=>i!==j&&C.overlaps(m.rect,z.rect)).length===0));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);assert.equal(profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])})).length,1,'one exact standalone source authority');
 if(s.sourceAdditionalContextProof){assert.equal(s.sourceAdditionalContextProof.sourceFrameSHA,f.sha);assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceAdditionalContextProof.sourceReviewSHA,manifest.sourceRegionProofSHA);protectedContexts+=s.sourceAdditionalContextProof.rects.length;}
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^sop-maker-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(protectedContexts>0);
});

test('current device guides cover real capture, editable marks, verified source learning, native formats and local backup without invented AI operation',()=>{
 for(const d of manifest.devices){const ss=d.frames.map(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId)),marks=ss.flatMap(s=>s.functionGuide.marks),find=t=>marks.filter(m=>m.text===t);
 for(const t of ['批次加入素材','自動產生 SOP 草稿','查看原圖','各別輸入註解','圓框','箭頭','線條粗細','文字大小','編號方式','個別顯示','自動移位','選擇候選','合併所選','拆分圖片步驟','拖曳步驟','插入圖片','插入文字','還原步驟','未核對 PDF 僅供參考','完整來源版','匯出 PowerPoint','匯出 Word','匯回修訂 SOP','確認套用並記住','確認並記住','本機個人案例','內建共用知識','下載完整 JSON','匯入 JSON','查閱實際詞義','確認本機能力','選取螢幕／視窗']) assert.equal(find(t).length,1,d.surface+' '+t);
 assert.match(find('未核對 PDF 僅供參考')[0].instruction,/不當成已確認操作/);assert.match(find('確認本機能力')[0].instruction,/未合格不自動下載/);
 const cropped=ss.filter(s=>s.sourceCropProof);assert.equal(cropped.length,d.surface.endsWith('desktop')?5:6);
 for(const state of cropped){const f=d.frames.find(x=>x.stateId===state.id);assert.deepEqual(state.sourceCropProof,f.sourceCropProof);assert.equal(state.sourceCropProof.derivedSHA,f.sha);assert.equal(state.sourceCropProof.sourceReceiptSHA,state.sourceReceiptSHA);assert.notEqual(state.sourceCropProof.originalSHA,state.sourceCropProof.derivedSHA);}
 }
});

test('retained current actual corrections clear source-owned local geometry without replacement or guessed foreign roles',()=>{
 const cases=require('./fixtures/sop-maker-full-visual-corrections.json');assert.ok(cases.length>0);
 const oldHeld=cases.find(q=>q.lane==='mobile'&&q.id==='ocr-result');assert.ok(oldHeld);assert.equal(C.teachingGeometry(oldHeld.before.marks[1],oldHeld.before.marks,oldHeld.before.w,oldHeld.before.h,2).label,null);
 for(const c of cases){assert.equal(c.before.sha,c.after.sha);const step=c.after,hit=profiles.map(p=>U.standalone(p,step,{knownBytes:new Set([step.sha])})).filter(Boolean);assert.equal(hit.length,1);assert.equal(hit[0].placementContext.sourceReceiptSHA,c.sourceReceiptSHA);
 assert.deepEqual(c.before.marks.map(m=>[m.id,m.text,m.rect]),step.marks.map(m=>[m.id,m.text,m.rect]));
 for(const [i,m] of step.marks.entries()){assert.ok(hit[0].marks.some(v=>v.key===m.observed.autoDraftKey&&v.text===m.text&&JSON.stringify(v.rect)===JSON.stringify(m.rect)));assert.ok(C.teachingGeometry(m,step.marks,step.w,step.h,i+1).label,c.id+' '+m.text);assert.equal(C.teachingLabelConflicts(step,m),false);assert.equal(m.observed.functionGeometry,C.teachingSnapshot(m));}
 }
 const source=manifest.devices.find(d=>d.surface.endsWith('mobile'));assert.equal(source.frames.filter(f=>f.sourceProvenance==='formal-current-browser').length,25);assert.ok(source.frames.some(f=>f.sha!==oldHeld.sha&&f.sourceReceiptSHA!==oldHeld.sourceReceiptSHA));
});

test('three actual knowledge and backup panels retain relevant explanation and avoid distant crossed controls',()=>{
 const cases=require('./fixtures/sop-maker-final-three-corrections.json');assert.equal(cases.length,3);
 for(const c of cases){const step=c.after,hit=profiles.map(p=>U.standalone(p,step,{knownBytes:new Set([step.sha])})).filter(Boolean);assert.equal(hit.length,1);assert.deepEqual(step.sourceFunction.placementContext,hit[0].placementContext);assert.deepEqual(c.before.marks.map(m=>[m.id,m.text,m.rect]),step.marks.map(m=>[m.id,m.text,m.rect]));
 assert.ok(step.marks.every((m,i)=>C.teachingGeometry(m,step.marks,step.w,step.h,i+1).label&&!C.teachingLabelConflicts(step,m)));
 if(step.marks.some(m=>m.text==='內建共用知識')){
  const m=step.marks.find(m=>m.text==='內建共用知識');assert.ok(![...C.presentationSideCallouts(step,C.teachingCallouts(step),1,1).values()].some(v=>v.mark===m));
  assert.ok([...C.presentationSideCallouts(c.before,C.teachingCallouts(c.before),1,1).values()].some(v=>v.mark.text===m.text),'old real side leader selected');
 }else{const old={...c.before,sourceFunction:step.sourceFunction};assert.ok(old.marks.some(m=>C.teachingLabelConflicts(old,m)),'old real note covered backup explanation');}
 }
});
