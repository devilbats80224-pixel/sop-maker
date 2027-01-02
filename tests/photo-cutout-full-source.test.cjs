const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/photo-cutout-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full photo cutout source images retain exact native source, visible owner and independently protected context',()=>{
 const seen=new Set();let marks=0,protectedContexts=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,manifest.formalRuntimeSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.ok(q.marks.every((m,i)=>q.marks.filter((z,j)=>i!==j&&C.overlaps(m.rect,z.rect)).length===0));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);assert.equal(profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])})).length,1,'one exact standalone source authority');
 if(s.sourceAdditionalContextProof){assert.equal(s.sourceAdditionalContextProof.sourceFrameSHA,f.sha);assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceAdditionalContextProof.sourceReviewSHA,manifest.sourceRegionProofSHA);protectedContexts+=s.sourceAdditionalContextProof.rects.length;}
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^photo-cutout-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(protectedContexts>0);
});

test('real photo cutout separates transparent manual result from AI and same-type native download without pretending a partial brush restore is complete',()=>{
 for(const d of manifest.devices){
  const selected=d.frames.map(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId)),marks=selected.flatMap(s=>s.functionGuide.marks),find=t=>marks.filter(m=>m.text===t);
  for(const t of ['選擇背景照片','選擇前景照片','點要去除的背景','核對去背結果','放大預覽','確認預覽倍率','匯出 PNG','匯出 JPG','已匯出 PNG','重新開啟下載圖片','AI 主體點選','核對本機 AI 就緒','AI 主體分割完成','AI 塗抹／畫線','AI 畫線分割完成','擦除','還原','擦除實際效果','還原實際效果','筆刷大小','主體寬度','主體高度','水平位置','垂直位置','旋轉','不透明度','定位主體','回到全圖','拖曳主體','拖曳主體控制點','自動融入背景','更亮／更暗','更暖／更冷','融合＋／－','還原融入前','已還原融入前','邊緣羽化','去色邊','主體模糊','亮度','對比','飽和度','色溫','陰影濃度','陰影模糊','陰影水平偏移','陰影垂直偏移','光包覆／擴散','全圖顆粒','進階調整後匯出 JPG','恢復完整遮罩','還原調整參數','全部重設','背景已清空','前景已清空'])assert.equal(find(t).length,1,d.surface+' '+t);
  assert.match(find('確認預覽倍率')[0].instruction,/輸出尺寸沒有跟著放大/);assert.match(find('重新開啟下載圖片')[0].instruction,/720×480.*無編輯控制點/);assert.match(find('AI 主體點選')[0].instruction,/本機 AI.*首次/);assert.match(find('還原實際效果')[0].instruction,/已部分補回.*不把部分還原當成完整/);assert.match(find('進階調整後匯出 JPG')[0].instruction,/320×210.*淡圈/);
  assert.ok(!marks.some(m=>/https?:\/\/|上傳照片至雲端/.test(m.text+' '+m.instruction)));assert.deepEqual(d.topics,['01-import','02-manual','03-preview','04-export','05-ai','06-brush','07-transform','08-blend',...(d.surface.endsWith('mobile')?['09-edge','09-colour','09-shadow','09-output']:['09-effects']),'10-reset']);
 }
});
test('older exact photo source pairs remain available and no current source owner duplicates previous photo source authority',()=>{
 const old=profiles.find(p=>p.id==='photo-manual-cutout-public-desktop');assert.equal(old.transitions.length,7);assert.equal(old.states.length,8);
 for(const f of manifest.devices.flatMap(d=>d.frames))assert.equal(profiles.flatMap(p=>(p.states||[]).filter(s=>(s.rawFrames||[]).some(r=>r.sha===f.sha))).length,1);
});
test('actual prior Photo native owner migrations protect relevant mode and whole brush subject without touching other verified marks or combining distinct dense mobile functions',()=>{
 const cases=require('./fixtures/photo-cutout-visual-corrections.json');assert.equal(cases.length,16);let relocated=0,layoutRepairs=0;
 for(const c of cases){
  const step=C.copy(c.step),p=profiles.find(p=>p.id.startsWith('photo-cutout-full-'+c.lane+'-')&&p.states.some(s=>s.rawFrames[0].sha===step.sha)),q=U.standalone(p,step,{knownBytes:new Set([step.sha])});assert.ok(q);assert.equal(q.source,step.sourceFunction.source);assert.deepEqual(q.placementContext,c.current.sourceFunction.placementContext);assert.deepEqual(q.placementTargets,c.current.sourceFunction.placementTargets);assert.equal(q.topicGroup,c.current.sourceFunction.topicGroup);
  step.sourceFunction={...step.sourceFunction,title:q.title,topicGroup:q.topicGroup,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets};
  assert.equal(C.verifiedContextLayoutNeedsRepair(step),c.needs,c.source);
  if(c.needs){assert.ok(C.reflowVerifiedSourceFunctionMarks(step,()=>false,[],{preserveGeometryWhenOnlyInstruction:!c.ctxChanged}));layoutRepairs++;}
  assert.deepEqual(step.marks,c.current.marks);assert.ok(step.marks.every(m=>!C.teachingLabelConflicts(step,m)));
  for(const [i,m]of step.marks.entries()){const before=c.step.marks[i],t=q.placementTargets.find(v=>v.text===m.text);assert.equal(m.id,before.id);if(JSON.stringify(m.rect)!==JSON.stringify(before.rect)){assert.equal(t.sourceOwnerRelocation.sourceFrameSHA,step.sha);assert.deepEqual(t.sourceOwnerRelocation.priorRect,before.rect);assert.deepEqual(t.sourceOwnerRelocation.ownerRect,m.rect);assert.match(t.sourceOwnerRelocation.proof.sourceCropSHA,/^[a-f0-9]{64}$/);relocated++;}}
 }
 assert.equal(relocated,8);assert.equal(layoutRepairs,11);
 const mobile=cases.filter(c=>c.lane==='mobile'&&c.topicChanged),groups=mobile.map(c=>c.current.sourceFunction.topicGroup);assert.equal(groups.filter(x=>x.endsWith('09-colour')).length,1);assert.equal(groups.filter(x=>x.endsWith('09-edge')).length,1);assert.equal(groups.filter(x=>x.endsWith('09-shadow')).length,3);assert.equal(groups.filter(x=>x.endsWith('09-output')).length,1);
 const color=mobile.find(c=>c.current.sourceFunction.topicGroup.endsWith('09-colour')),labels=color.current.marks.map(v=>v.text);assert.deepEqual(labels,['亮度','對比','飽和度','色溫']);assert.deepEqual(color.current.marks,color.step.marks,'whole current color source is distinct section, not duplicate or weakened mark');
});
