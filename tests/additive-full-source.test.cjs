const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/additive-full-source-metadata.json');
const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full additive source images retain exact native source, visible owner and independently protected context',()=>{
 const seen=new Set();let marks=0,protectedContexts=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,manifest.formalRuntimeSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.ok(q.marks.every((m,i)=>q.marks.filter((z,j)=>i!==j&&C.overlaps(m.rect,z.rect)).length===0));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);assert.equal(profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])})).length,1,'one exact standalone source authority');
 if(s.sourceAdditionalContextProof){assert.equal(s.sourceAdditionalContextProof.sourceFrameSHA,f.sha);assert.equal(s.sourceAdditionalContextProof.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceAdditionalContextProof.sourceReviewSHA,manifest.sourceRegionProofSHA);protectedContexts+=s.sourceAdditionalContextProof.rects.length;}
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^additive-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));assert.ok(protectedContexts>0);
});
test('desktop/mobile actual additive instructions distinguish real source roles, historical records and data types without guessing chemical operations',()=>{
 for(const lane of ['desktop','mobile']){
 const p=profiles.filter(v=>v.id.startsWith('additive-full-'+lane+'-')),marks=p.flatMap(v=>v.states.flatMap(s=>s.functionGuide.marks)),find=t=>marks.filter(m=>m.text===t);
 for(const t of ['載入預設主檔','主檔已補入','待確認的瓶位','新增機台','自訂機型','欄位設定來源','核對兩表預覽','添加劑名稱','適用機台','種類與水位單位','關聯添加劑品名','Loc 位置','儲存變更','新增水位紀錄','巡檢日期','儲存本機台水位','修正必填紅框','新增加酸紀錄','日期時間','批號','到期日','新增批次','儲存本機台加酸','核對加酸班別與紀錄','查看照片','更正班別','日期快捷','進階起訖日期','複製今日交接','複製完整交接','貼上交接字串','貼上完整字串','解析交接字串','核對後確認匯入','核對新舊紀錄','匯出 Excel 報表','備份全部資料','匯入備份','還原主檔','永久刪除（慎用）','本機重置（慎用）'])assert.ok(find(t).length>=1,lane+' '+t);
 assert.ok(find(lane==='mobile'?'JSON 合併完成':'核對已合併').length===1);assert.ok(find('待確認的瓶位')[0].instruction.includes('不從瓶號推定'));assert.ok(find(lane==='mobile'?'JSON 合併完成':'核對已合併').length===1);assert.ok(find('待確認的瓶位')[0].instruction.includes('ECI'));assert.ok(find('關聯添加劑品名')[0].instruction.includes('不能當作現場答案'));assert.ok(find('修正必填紅框')[0].instruction.includes('並非已儲存'));assert.ok(find('儲存本機台加酸')[0].instruction.includes('未建立紀錄')||find('儲存本機台加酸')[0].instruction.includes('不是已儲存結果'));assert.ok(find('複製完整交接')[0].instruction.includes('不含照片'));assert.ok(find('匯出 Excel 報表')[0].instruction.includes('完整集合'));assert.ok(find('備份全部資料')[0].instruction.includes('含圖片'));assert.ok(find('核對後確認匯入')[0].instruction.includes('保留舊資料'));assert.ok(find('本機重置（慎用）')[0].instruction.includes('此圖未執行重置'));assert.ok(!marks.some(v=>/https?:\/\/|ADDLOG-V1:[A-Za-z0-9_-]{20}/.test(v.text+' '+v.instruction)));
 }
});
test('current desktop recycle sequence restores the existing original row and distinguishes the destructive action',()=>{
 const p=profiles.find(v=>v.id==='additive-full-desktop-raw-desktop-recycle');
 assert.ok(p);const states=p.states.map(s=>s.functionGuide.marks);
 assert.deepEqual(states.map(ms=>ms.map(m=>m.text)),[['編輯此列','刪除此列'],['回收區'],['還原原紀錄','永久刪除（慎用）'],['核對還原結果']]);
 assert.ok(states[0][1].instruction.includes('系統確認視窗'));
 assert.ok(states[1][0].instruction.includes('未永久刪除'));
 assert.ok(states[2][0].instruction.includes('紀錄類型及日期'));
 assert.ok(states[3][0].instruction.includes('原 47% 合成測試值'));
 assert.ok(states[3][0].instruction.includes('並非重建原列'));
 assert.equal(new Set(p.states.map(s=>s.rawFrames[0].sha)).size,4);
 assert.ok(p.states.every(s=>s.sourceAdditionalContextProof?.sourceFrameSHA===s.rawFrames[0].sha));
});
test('actual prior native labels preserve type fields, restored table headers and master recycle identity',()=>{
 const cases=require('./fixtures/additive-protected-source-reflow.json');assert.equal(cases.length,4);
 for(const fixture of cases){const s=C.copy(fixture.source),p=profiles.find(p=>p.id.startsWith('additive-full-')&&p.states?.some(v=>v.rawFrames[0].sha===s.sha)),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);const old=s.marks.map(m=>[m.id,m.rect]);
 s.sourceFunction={...s.sourceFunction,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets};
 assert.deepEqual(s.marks.filter(m=>C.teachingLabelConflicts(s,m)).map(m=>m.text),fixture.oldConflicts,'previous native geometry obscured actual source context');assert.ok(C.verifiedContextLayoutNeedsRepair(s));assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));assert.deepEqual(s.marks.map(m=>[m.id,m.rect]),old);assert.ok(s.marks.every(m=>!C.teachingLabelConflicts(s,m)));
 const sides=[...C.presentationSideCallouts(s,C.teachingCallouts(s),1.5,1.5)].map(([,v])=>v);assert.deepEqual(sides.map(v=>v.text),fixture.side);for(const v of sides){assert.equal(v.path[0].y,v.mark.rect.y+v.mark.rect.h/2);assert.equal(v.path[0].x,v.path[1].x===0?v.mark.rect.x:v.mark.rect.x+v.mark.rect.w);assert.ok(v.font>=v.mark.fontSize);}
 assert.ok(q.marks.every(m=>s.marks.some(v=>v.text===m.text&&v.observed.functionInstruction===m.instruction)));
 }
});
test('real mobile two-column placement uses the concise original control name at full readable side font, not the tiny vertical prior long label',()=>{
 const fixture=require('./fixtures/additive-protected-source-reflow.json').find(c=>c.source.sha==='18bd3b5b91ebfa2afaab6481746b41035039dcea64728af47fd46cc8b14ca332');
 const s=C.copy(fixture.source),p=profiles.find(p=>p.id.startsWith('additive-full-mobile-')&&p.states.some(v=>v.rawFrames[0].sha===s.sha)),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);
 const source=q.placementTargets.find(m=>m.text==='類型');assert.equal(source.sourceTextMigration.priorText,'主機台／ECI');assert.equal(source.sourceTextMigration.sourceFrameSHA,s.sha);assert.ok(source.instruction.includes('主機台或 ECI'));const before=s.marks.map(m=>[m.id,m.rect]);s.sourceFunction={...s.sourceFunction,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets};
 assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));assert.deepEqual(s.marks.map(m=>[m.id,m.rect]),before);
 // Actual exported slide4 previous picture and native column dimensions in inches.
 const w=2.879,left=(8.619-7.266)/w,right=(7.266+5.584-8.619-w)/w,side=C.presentationSideCallouts(s,C.teachingCallouts(s),left,right);
 const type=side.get(2),model=side.get(1);assert.ok(type&&model);assert.equal(type.font,model.font);assert.equal(type.path[0].x,s.marks[2].rect.x);assert.equal(type.path[0].y,s.marks[2].rect.y+s.marks[2].rect.h/2);assert.ok(s.marks.every(m=>!C.teachingLabelConflicts(s,m)));
});

test('corrected additive source-context marks export as editable native shapes over unpainted synthetic media',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');
 // Geometry is the retained current source-owned metadata. The bitmap below is
 // intentionally invented; never publish or pretend to reproduce the raw source.
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=';
 const sha=crypto.createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex');
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 for(const fixture of require('./fixtures/additive-protected-source-reflow.json')){
  const s=C.copy(fixture.source),p=profiles.find(p=>p.id.startsWith('additive-full-')&&p.states?.some(v=>v.rawFrames[0].sha===s.sha)),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);
  s.sourceFunction={...s.sourceFunction,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets};
  assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));assert.ok(s.marks.every(m=>!C.teachingLabelConflicts(s,m)));
  const labels=s.marks.map((m,i)=>C.annotationLabelText(s.marks,i,C.markNumbers(s.marks)));
  const doc={title:'Synthetic native geometry fixture',steps:[{...s,id:crypto.randomUUID(),kind:'image',title:'Source context',note:'',sha,data:png,marks:s.marks.map(m=>({...m,kind:'rect'}))}],trash:[]};
  const raw=await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS}),z=await Zip.loadAsync(raw);
  const slides=await Promise.all(Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(n=>z.file(n).async('string'))),xml=slides.join('');
  assert.ok(xml.includes('<p:pic>'));assert.ok((xml.match(/<a:noFill\/>/g)||[]).length>=s.marks.length);
  for(const label of labels){const text=label.replace(/^\d+\.\s*/,'');assert.ok(text&&xml.includes(text),'native editable label missing: '+text);}
  const media=await Promise.all(Object.keys(z.files).filter(n=>n.startsWith('ppt/media/')&&!n.endsWith('/')).map(n=>z.file(n).async('nodebuffer').then(b=>crypto.createHash('sha256').update(b).digest('hex'))));assert.ok(media.length&&media.every(h=>h===sha),'raw synthetic media must remain unchanged');
 }
});
