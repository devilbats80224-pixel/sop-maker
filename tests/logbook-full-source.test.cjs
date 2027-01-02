const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../core.js'),U=require('../ui-form-reference.js'),{profiles}=require('../ui-form-reference-index.json'),manifest=require('./fixtures/logbook-full-source-metadata.json');const H=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('full machine-logbook sources bind unique actual frame, surface, owner, receipt and provenance',()=>{
 const seen=new Set();let marks=0;
 for(const d of manifest.devices){const actual=[];for(const f of d.frames){const p=profiles.find(q=>q.id===f.profile),s=p.states.find(q=>q.id===f.stateId),step={sha:f.sha,w:f.w,h:f.h,marks:[]};assert.equal(p.formalSourceCommit,manifest.formalSourceCommit);assert.equal(p.sourceCommit,f.sourceCommit);assert.equal(p.sourceSHA,f.sourceSHA);assert.equal(s.sourceReceiptSHA,f.sourceReceiptSHA);assert.equal(s.sourceProvenance,f.sourceProvenance);assert.equal(s.functionGuide.topicGroup,f.topicGroup);assert.equal(H(s.functionGuide.marks),f.marksSHA);assert.equal(H(s.placementContext.essentialRegions),f.essentialSHA);
 const q=U.standalone(p,step,{knownBytes:new Set([f.sha])});assert.ok(q);assert.equal(q.marks.length,f.marks);assert.ok(q.marks.every(m=>C.validRect(m.rect)&&q.placementContext.essentialRegions.some(r=>JSON.stringify(r)===JSON.stringify(m.rect))));assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);assert.equal(U.standalone(p,{...step,sha:'a'.repeat(64)},{knownBytes:new Set(['a'.repeat(64)])}),null);assert.equal(U.standalone(p,{...step,w:f.w+1},{knownBytes:new Set([f.sha])}),null);const hits=profiles.filter(v=>U.standalone(v,step,{knownBytes:new Set([f.sha])}));assert.equal(hits.length,1,'one exact standalone source authority per raw frame');
 assert.ok(!seen.has(f.sha));seen.add(f.sha);marks+=q.marks.length;actual.push(f.topicGroup);
 if(['current-local-demo','public-anonymous-current'].includes(f.sourceProvenance))assert.equal(f.sourceCommit,manifest.formalSourceCommit);else assert.notEqual(f.sourceCommit,manifest.formalSourceCommit,'retain actual prior synthetic shared capture provenance; do not pretend live recapture');
 }assert.deepEqual([...new Set(actual)].map(t=>t.replace(/^logbook-(desktop|mobile)-/,'')),d.topics);assert.equal(d.frames.length,d.framesCount);}
 assert.equal(seen.size,manifest.devices.reduce((n,d)=>n+d.framesCount,0));assert.equal(marks,manifest.devices.reduce((n,d)=>n+d.marksCount,0));
});
test('both full logbook surfaces teach actual fields, source result and distinct shared rights without duplicated operations',()=>{
 for(const lane of ['desktop','mobile']){const p=profiles.filter(p=>p.id.startsWith('machine-logbook-full-'+lane+'-')),marks=p.flatMap(p=>p.states.flatMap(s=>s.functionGuide.marks)),M=t=>marks.filter(m=>m.text===t);for(const t of ['貼上原邀請連結','使用連結進入','記一筆','Tool ID','新增 Chamber','事件類型','班別','事件日期及時間','新增 Action','移除多餘 Action','第二筆料號','耗材名稱','儲存紀錄','月份摺疊','機型摺疊','輸入關鍵字','日期方式','起始／結束日期','篩選條件','查詢結果','取消編輯','儲存更正','變更紀錄','更正前版本','補驗證／交接','加到紀錄','真實結果狀態','已追加交接','還原原紀錄','永久刪除（慎用）','已還原原紀錄','已永久刪除','唯讀紀錄','對象或用途','權限','有效時間','產生邀請連結','停用指定邀請'])assert.equal(M(t).length,1,lane+' '+t);
 assert.ok(M('事件日期及時間')[0].instruction.includes('登錄時間另保留'));assert.ok(M('輸入關鍵字')[0].instruction.includes('抽氣速度偏慢'));assert.ok(M('永久刪除（慎用）')[0].instruction.includes('第二次取消仍保留'));assert.ok(M('有效時間')[0].instruction.includes('不限期仍可單獨停用'));assert.ok(M('產生邀請連結')[0].instruction.includes('不能公開截圖'));assert.ok(!marks.some(m=>/https?:\/\/|#invite=/.test(m.text+m.instruction)));
 }
});
test('actual previously projected source labels preserve filter headers, selected record and invitation identity',()=>{
 const cases=require('./fixtures/logbook-protected-source-reflow.json');assert.equal(cases.length,5);
 for(const fixture of cases){const s=C.copy(fixture.source),p=profiles.find(p=>p.id.startsWith('machine-logbook-full-')&&p.states?.some(v=>v.rawFrames[0].sha===s.sha)),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);const old=s.marks.map(m=>[m.id,m.rect]);
 s.sourceFunction={...s.sourceFunction,protectedRegions:q.protectedRegions.filter(C.validRect),placementContext:q.placementContext,placementTargets:q.placementTargets};
 assert.deepEqual(s.marks.filter(m=>C.teachingLabelConflicts(s,m)).map(m=>m.text),fixture.oldConflicts,'previous native geometry obscured actual source context');assert.ok(C.verifiedContextLayoutNeedsRepair(s));assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false));assert.deepEqual(s.marks.map(m=>[m.id,m.rect]),old);assert.ok(s.marks.every(m=>!C.teachingLabelConflicts(s,m)));
 const sides=[...C.presentationSideCallouts(s,C.teachingCallouts(s),1.5,1.5)].map(([,v])=>v);assert.deepEqual(sides.map(v=>v.text),fixture.side);for(const v of sides){assert.equal(v.path[0].y,v.mark.rect.y+v.mark.rect.h/2);assert.equal(v.path[0].x,v.path[1].x===0?v.mark.rect.x:v.mark.rect.x+v.mark.rect.w);assert.ok(v.font>=v.mark.fontSize);}
 assert.ok(q.marks.every(m=>s.marks.some(v=>v.text===m.text&&v.observed.functionInstruction===m.instruction)));
 }
});

test('corrected source-context marks export as editable native shapes over unpainted synthetic media',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');
 // Geometry is the retained current source-owned metadata. The bitmap below is
 // intentionally invented; never publish or pretend to reproduce the raw source.
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=';
 const sha=crypto.createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex');
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 for(const fixture of require('./fixtures/logbook-protected-source-reflow.json')){
  const s=C.copy(fixture.source),p=profiles.find(p=>p.id.startsWith('machine-logbook-full-')&&p.states?.some(v=>v.rawFrames[0].sha===s.sha)),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q);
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
