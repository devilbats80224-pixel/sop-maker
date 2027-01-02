const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/sop-browser-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full SOP library source images retain exact native source, visible owner and independently protected context',()=>{
 const seen=new Set();let marks=0,protectedContexts=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,f.sourceSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.ok(q.marks.every((m,i)=>q.marks.filter((z,j)=>i!==j&&C.overlaps(m.rect,z.rect)).length===0));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);assert.equal(profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])})).length,1,'one exact standalone source authority');
 if(s.sourceAdditionalContextProof){assert.equal(s.sourceAdditionalContextProof.sourceFrameSHA,f.sha);assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceAdditionalContextProof.sourceReviewSHA,manifest.sourceRegionProofSHA);protectedContexts+=s.sourceAdditionalContextProof.rects.length;}
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^sop-browser-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(protectedContexts>0);
});
test('desktop and mobile genuine library tasks retain original navigation, read-only semantics and separate corrected Office proof',()=>{
 for(const d of manifest.devices){
  const selected=d.frames.map(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId)),marks=selected.flatMap(s=>s.functionGuide.marks),find=t=>marks.filter(m=>m.text===t);
  for(const t of ['Word 正文與段落','PowerPoint 投影片文字','Excel 工作表分頁','切換工作表','文字檔預覽','翻譯選取文字','已翻成恢復時間','已復原選取文字','加入本機內文搜尋','PDF 翻譯與另開','關閉這份預覽','我的收藏','最近開啟','清理完成','改選文件成功'])assert.equal(find(t).length,1,d.surface+' '+t);
  assert.match(find('Word 正文與段落')[0].instruction,/不是原生完整排版/);
  assert.match(find('加入本機內文搜尋')[0].instruction,/只|僅/);
  assert.match(find('已翻成恢復時間')[0].instruction,/原檔未修改/);
  assert.match(find('清理完成')[0].instruction,/原始文件仍在原處/);
  const corrected=selected.filter(s=>s.sourceProvenance==='current-office-readable-candidate');assert.equal(corrected.length,7);
  assert.ok(corrected.every(s=>s.sourceOfficeCandidateCommit===manifest.officeCandidateCommit&&s.sourceOfficeCandidateTree===manifest.officeCandidateTree));
  if(d.surface.endsWith('mobile')){assert.equal(find('確認讀取授權').length,0);assert.equal(find('確認使用上次位置').length,1);}
  else {assert.equal(find('確認讀取授權').length,1);assert.match(find('重新選取已記住的資料夾')[0].instruction,/重新選取同一資料夾/);}
 }
});
test('prior exact desktop and mobile paired sources retain their original pair transitions and one source authority',()=>{
 for(const id of ['sop-browser-current-desktop','sop-browser-mobile-shortcuts-current']){
  const p=profiles.find(q=>q.id===id);assert.equal(p.transitions.length,id.endsWith('desktop')?7:5);
  for(const s of p.states.filter(s=>s.functionGuide)){const f=s.rawFrames[0],q=U.standalone(p,{sha:f.sha,w:f.width,h:f.height},{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.source,p.id+'/'+s.id);assert.ok(p.transitions.some(t=>t.to===s.id||t.from===s.id));}
 }
});
test('current desktop/mobile dense SOP library source functions generate editable native labels and raw unpainted synthetic media',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');
 // This invented bitmap tests native editability only; real source pixels
 // were reviewed in the separate current desktop/mobile native output.
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=',sha=crypto.createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex');
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 for(const d of manifest.devices){
  const f=d.frames.find(x=>x.marks>=3),p=profiles.find(x=>x.id===f.profile),s={id:crypto.randomUUID(),kind:'image',title:'Current source context',note:'',sha:f.sha,w:f.w,h:f.h,marks:[]};
  const q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);
  s.sourceFunction={source:q.source,sourceCommit:q.sourceCommit,title:q.title,imageSHA:s.sha,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets,placementRevision:'current-operation-local-v4'};
  const marks=C.applyAutomaticDrafts(s,q.marks,()=>false,{protectedRegions:s.sourceFunction.protectedRegions,lineBlank:()=>false});assert.equal(marks.length,q.marks.length);for(const m of marks){const origin=q.marks.find(v=>v.key===m.observed.autoDraftKey);assert.ok(origin);m.observed={...m.observed,source:'source-scoped-ui-function',sourceId:q.source,sourceCommit:q.sourceCommit,functionInstruction:origin.instruction,functionOriginal:m.text,functionImageSHA:s.sha,functionGeometry:C.teachingSnapshot(m)};}
  assert.deepEqual(marks.map(m=>[m.text,m.rect]),q.marks.map(m=>[m.text,m.rect]));assert.ok(marks.every(m=>!C.teachingLabelConflicts(s,m)),'actual owner headers and fields remain protected');
  // Detach from the actual source identity for the invented image fixture;
  // the prior assertions tested genuine current owner geometry.
  const synthetic={...s,sha,data:png,sourceFunction:{...s.sourceFunction,imageSHA:sha},marks:marks.map(m=>({...m,observed:{...m.observed,functionImageSHA:sha}}))};
  const raw=await O.generate('pptx',{title:'Synthetic native geometry fixture',steps:[synthetic],trash:[]},{C,Zip,Pptx:sandbox.PptxGenJS}),z=await Zip.loadAsync(raw),slides=await Promise.all(Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(n=>z.file(n).async('string'))),xml=slides.join('');
  assert.ok(xml.includes('<p:pic>'));assert.ok((xml.match(/<a:noFill\/>/g)||[]).length>=marks.length);for(const m of marks)assert.ok(xml.includes(m.text),'native editable label missing: '+m.text);
  const media=await Promise.all(Object.keys(z.files).filter(n=>n.startsWith('ppt/media/')&&!n.endsWith('/')).map(n=>z.file(n).async('nodebuffer').then(b=>crypto.createHash('sha256').update(b).digest('hex'))));assert.ok(media.length&&media.every(h=>h===sha));
 }
});

test('retained actual SOP library correction preserves relevant PDF controls, selected phrase order and removes only repeated navigation labels',()=>{
 const cases=require('./fixtures/sop-browser-full-visual-corrections.json'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),eq=(a,b)=>['x','y','w','h'].every(k=>a[k]===b[k]);
 assert.equal(cases.length,10);
 for(const c of cases){const old=c.before,s=c.after,step={...s,marks:C.copy(s.marks)},known={knownBytes:new Set([s.sha])},q=profiles.map(p=>U.standalone(p,step,known)).filter(Boolean);assert.equal(q.length,1);assert.equal(s.sha,c.sha);assert.equal(old.sha,s.sha);assert.equal(q[0].placementContext.sourceReceiptSHA,c.sourceReceiptSHA);
  for(const m of s.marks){assert.ok(C.validRect(m.rect));assert.ok(!C.teachingLabelConflicts(s,m),c.sourceState+' '+m.text+' covers a relevant source owner');if(m.observed?.source==='source-scoped-ui-function')assert.ok(q[0].marks.some(v=>v.key===m.observed.autoDraftKey&&v.text===m.text&&eq(v.rect,m.rect)&&v.instruction===m.observed.functionInstruction));}
  for(const m of old.marks.filter(x=>x.observed?.source==='source-scoped-ui-state'))assert.ok(s.marks.some(x=>x.id===m.id&&x.text===m.text&&eq(x.rect,m.rect)),c.sourceState+' preserve exact paired owners');
  if(c.sourceState.includes('pdf-preview')||c.sourceState.includes('pdf-page-zoom')||c.sourceState.includes('pdf-fit-control')){
   const former={...old,sourceFunction:s.sourceFunction};assert.ok(old.marks.some(m=>C.teachingLabelConflicts(former,m)),c.sourceState+' expected actual old blocked control');
  }
  if(c.sourceState.includes('word-selected')){assert.deepEqual(s.marks.map(m=>m.text),['選取英文','翻譯選取文字']);assert.ok(s.marks.every((m,i)=>C.teachingGeometry(m,s.marks,s.w,s.h,i+1).label));if(c.previousDisconnected){const p=c.previousDisconnected;assert.equal(C.teachingGeometry(p.marks[0],p.marks,p.w,p.h,1).label,null);assert.deepEqual(s.marks.map(m=>[m.id,m.text,m.rect]),p.marks.map(m=>[m.id,m.text,m.rect]));}}
  if(c.sourceState.endsWith('favorites.png')||c.sourceState==='mobile-new-favorite.png'){assert.equal(old.marks.filter(m=>m.text==='我的收藏'&&m.observed.source==='source-scoped-ui-function').length,1);assert.equal(s.marks.filter(m=>m.text==='我的收藏').length,0);assert.ok(s.marks.some(m=>m.text==='收藏文件'));}
  if(c.sourceState==='desktop-individual-file.png')assert.deepEqual(s.marks.map(m=>m.text),['改選檔案（可多選）','改選文件成功']);
 }
});
