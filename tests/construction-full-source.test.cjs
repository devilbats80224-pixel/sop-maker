const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/construction-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full construction source images retain exact native source, visible owner and independently protected context',()=>{
 const seen=new Set();let marks=0,protectedContexts=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,manifest.formalRuntimeSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.ok(q.marks.every((m,i)=>q.marks.filter((z,j)=>i!==j&&C.overlaps(m.rect,z.rect)).length===0));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);assert.equal(profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])})).length,1,'one exact standalone source authority');
 if(s.sourceAdditionalContextProof){assert.equal(s.sourceAdditionalContextProof.sourceFrameSHA,f.sha);assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceAdditionalContextProof.sourceReviewSHA,manifest.sourceRegionProofSHA);protectedContexts+=s.sourceAdditionalContextProof.rects.length;}
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^construction-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(protectedContexts>0);
});
test('actual construction source separates daily six-step flow and optional tools without inventing source or claiming automatic transmission',()=>{
 for(const d of manifest.devices){
  const selected=d.frames.map(f=>profiles.find(p=>p.id===f.profile).states.find(s=>s.id===f.stateId)),marks=selected.flatMap(s=>s.functionGuide.marks),find=t=>marks.filter(m=>m.text===t);
  for(const t of ['選擇來源報表','核對匯入的工項','待檢查','高風險篩選','簽到篩選','Site 篩選','夜間施工','消防中斷／火警隔離','批次確認Site','核對舊與新 Site','選擇原因','確認並記憶','核對已確認 Site','匯出 Site 規則','匯入 Site 規則','核對覆寫數量','展開 Site 統計','核對施工件數','下載完整 XLSX','下載篩選 XLSX','複製 ISEP～消防中斷','合併新報表','核對合併結果','選擇欄位','套用順序','欄位對應','套用欄位對應','新增篩選按鈕','人員 Site 對應','課別 Site 對應','許可類別編號','復原'])assert.equal(find(t).length,1,d.surface+' '+t);
  assert.match(find('匯入 Site 規則')[0].instruction,/覆蓋本機.*不是合併/);assert.match(find('下載完整 XLSX')[0].instruction,/不受篩選影響/);assert.match(find('下載篩選 XLSX')[0].instruction,/L1 僅一筆/);assert.match(find('複製 ISEP～消防中斷')[0].instruction,/不含表頭/);
  assert.match(find('合併新報表')[0].instruction,/日常.*主流程/);assert.ok(!marks.some(m=>/https?:\/\/|真實工號/.test(m.text+' '+m.instruction)));
  if(d.surface==='construction-desktop')for(const t of ['複製實際整理列','選原公版舊資料列','清除原資料與底色','插入對應空白資料列','貼入已整理工項','複檢實際公版統計'])assert.equal(find(t).length,1);
  else {assert.match(find('下載完整 XLSX')[0].instruction,/交回電腦/);assert.equal(find('貼入已整理工項').length,0);assert.match(find('複製 ISEP～消防中斷')[0].instruction,/不會自動傳送/);}
 }
});
test('old exact current desktop paired source states retain their original pair transitions and single source authority now provides actual standalone teaching',()=>{
 const p=profiles.find(q=>q.id==='construction-report-organizer-desktop-public');assert.equal(p.transitions.length,7);assert.deepEqual(p.states.filter(s=>s.functionGuide).map(s=>s.id),['pending','edited-not-saved','review-ready']);
 for(const s of p.states.filter(s=>s.functionGuide)){const f=s.rawFrames[0],q=U.standalone(p,{sha:f.sha,w:f.width,h:f.height},{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.source,p.id+'/'+s.id);assert.ok(p.transitions.some(t=>t.to===s.id||t.from===s.id));}
});

test('current desktop/mobile dense construction source functions generate editable native labels and raw unpainted synthetic media',async()=>{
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
