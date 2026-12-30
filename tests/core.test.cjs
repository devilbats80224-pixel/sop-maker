const assert=require('node:assert/strict'),test=require('node:test'),c=require('../core.js');
const fixture=(sha='a'.repeat(64))=>({sha,data:'data:image/png;base64,AAAA',w:390,h:664});
test('actual screenshots deduplicate by SHA, retain multiple actions and preserve original image bytes',()=>{
 const d=c.fresh(),a=c.addStep(d,fixture()).step,b=c.addStep(d,fixture());assert.equal(b.duplicate,true);assert.equal(a.id,b.step.id);assert.equal(d.steps.length,1);
 const marks=[c.addMark(a,{x:.1,y:.1,w:.3,h:.12}),c.addMark(a,{x:.2,y:.6,w:.4,h:.1})];assert.equal(a.marks.length,2);assert.ok(marks.every(m=>m.id));assert.equal(a.data,fixture().data);
 const q=c.addStep(d,fixture('b'.repeat(64))).step;c.reorder(d.steps,0,1);assert.equal(d.steps[0].id,q.id);assert.equal(c.deleteStep(d,a.id),true);assert.equal(d.steps.length,1);assert.equal(d.trash[0].marks.length,2);assert.equal(c.restoreStep(d,a.id),true);assert.equal(d.steps[1].id,a.id);assert.deepEqual(c.validate(d),d);
});
test('safe placement avoids marked areas and other labels; cramped image stays visibly flagged',()=>{
 const m={x:.2,y:.3,w:.3,h:.1},other={x:.1,y:.1,w:.8,h:.12},s={w:.20,h:.06};
 const p=c.placeLabel(m,s,[m,other],()=>true);assert.ok(p.safe&&c.validRect(p));assert.equal(c.overlaps(p,m),false);assert.equal(c.overlaps(p,other),false);
 const q=c.placeLabel(m,s,[m,other],()=>false);assert.equal(q.safe,false);assert.equal(c.placeLabel(m,s,[{x:0,y:0,w:1,h:1}],()=>true),null);
});
test('normalized move, resize, draw in either direction and reject malformed backup',()=>{
 assert.deepEqual(c.box({x:.8,y:.8},{x:.2,y:.3}),{x:.2,y:.3,w:.6000000000000001,h:.5});
 const r=c.move({x:.2,y:.2,w:.4,h:.4},.9,-1);assert.equal(r.x,.6);assert.equal(r.y,0);assert.ok(c.validRect(c.resize(r,.9,.8)));
 let d=c.fresh(),a=c.addStep(d,fixture()).step;c.addMark(a,{x:.1,y:.2,w:.3,h:.1});a.marks[0].label={x:.1,y:.1,w:.2,h:.05,safe:true};a.marks[0].text='<script>alert(1)</script>';d.title='<bad>';const out=c.exportHTML(d);assert.match(out,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(out,/<script>alert/);assert.match(out,/data:image\/png;base64,AAAA/);assert.match(out,/按|列印/);
 const broken=c.copy(d);broken.steps[0].data='https://example.com/private.png';assert.throws(()=>c.validate(broken));const dup=c.copy(d);dup.steps.push(c.copy(a));assert.throws(()=>c.validate(dup));
});
test('formal export has a single number per safe local label; unsafe labels never cover source',()=>{
 const d=c.fresh(),s=c.addStep(d,fixture()).step;let a=c.addMark(s,{x:.1,y:.2,w:.3,h:.1}),b=c.addMark(s,{x:.1,y:.5,w:.3,h:.1});a.text='已安全放置';a.label={x:.1,y:.1,w:.3,h:.07,safe:true};b.text='待手動移位';b.label={x:.2,y:.4,w:.3,h:.07,safe:false};const out=c.exportHTML(d);
 assert.equal((out.match(/class="badge"/g)||[]).length,1);assert.equal((out.match(/class="label"/g)||[]).length,1);assert.match(out,/>1 已安全放置<\/div>/);assert.match(out,/>2<\/span>/);assert.match(out,/>2．待手動移位<\/p>/);assert.doesNotMatch(out,/class="label unsafe"/);
});
test('long Chinese annotations account for actual wrapped height; too large stays unplaced',()=>{
 let s=c.labelSize('測'.repeat(120),1000,800);assert.ok(s.h*800>=3*s.font*1.35&&s.fits);assert.ok(s.w<=.92);
 s=c.labelSize('測'.repeat(1000),390,664);assert.equal(s.fits,false);assert.equal(c.placeLabel({x:.1,y:.1,w:.2,h:.1},s,[],()=>true),null);
});
test('insert image or explanatory text between selected steps; replace image preserves content and invalidates prior label placement',()=>{
 const d=c.fresh(),a=c.addStep(d,fixture()).step,b=c.addStep(d,fixture('b'.repeat(64))).step;
 const t=c.addTextStep(d,1);t.note='確認結果後繼續';const inserted=c.addStep(d,fixture('c'.repeat(64)),2).step;assert.deepEqual(d.steps.map(x=>x.id),[a.id,t.id,inserted.id,b.id]);
 b.title='保留原步驟';b.note='原補充文字';const m=c.addMark(b,{x:.2,y:.2,w:.3,h:.1});m.text='原操作';m.label={x:.2,y:.1,w:.3,h:.07,safe:true};
 const changed=c.replaceImage(d,b.id,{...fixture('d'.repeat(64)),w:800,h:600});assert.ok(changed.ok);assert.equal(b.title,'保留原步驟');assert.equal(b.note,'原補充文字');assert.equal(b.marks[0].text,'原操作');assert.deepEqual(b.marks[0].rect,{x:.2,y:.2,w:.3,h:.1});assert.equal(b.marks[0].label.safe,false);assert.equal(c.replaceImage(d,b.id,fixture()).duplicate,true);
 assert.equal(c.deleteStep(d,t.id),true);assert.equal(c.restoreStep(d,t.id),true);assert.deepEqual(d.steps.map(x=>x.id),[a.id,t.id,inserted.id,b.id]);assert.deepEqual(c.validate(d),d);assert.match(c.exportHTML(d),/確認結果後繼續/);
});

test('observed visible control drafts use exact existing lexicon not guesses, preserve printed label and avoid input value',()=>{
 const cap={schema:'sop-observed-capture-v1',image:{...fixture()},target:{source:'browser-visible-control',role:'button',label:'Apply',rect:{x:.1,y:.2,w:.3,h:.1},userSelected:true,stable:true}};
 const read=c.validateObservedCapture(cap);assert.equal(read.target.label,'Apply');const d=c.fresh(),a=c.addObservedCapture(d,read);assert.equal(a.step.marks[0].text,'點選「Apply（套用）」');assert.equal(a.step.marks[0].observed.label,'Apply');assert.equal(a.step.marks[0].observed.draft,true);
 assert.equal(c.addObservedCapture(d,read).duplicateMark,true);assert.equal(d.steps.length,1);assert.equal(d.steps[0].marks.length,1);
 const other=JSON.parse(JSON.stringify(cap));other.target={...other.target,role:'text-entry',label:'工號',rect:{x:.1,y:.4,w:.2,h:.1}};assert.equal(c.addObservedCapture(d,c.validateObservedCapture(other)).step.marks[1].text,'點選「工號」欄位');assert.ok(!JSON.stringify(d).includes('inputValue'));
 const invalid=JSON.parse(JSON.stringify(cap));invalid.target.stable=false;assert.throws(()=>c.validateObservedCapture(invalid));
});
test('translation glossary accepts actual public schema and exact text pairs; ambiguous or field-specific text does not become an action',()=>{
 const rows=c.importTerms(JSON.stringify({schema:'semiconductor-terminology-v1',explicitlyApproved:{terms:[{term:'Wafer',target:'晶圓',scope:'semiconductor manuals'},{term:'Chamber',target:'腔室',scope:'manual'},{term:'Chamber',target:'Chamber',scope:'fixed label'}]},existingReviewedOperational:{terms:[{term:'etch tool',target:'蝕刻設備',scope:'complete equipment phrase only'}]}}));
 assert.equal(c.termFor('Wafer',rows).target,'晶圓');assert.equal(c.termFor('Chamber',rows),null);assert.equal(c.termFor('chamber A',rows),null);
 const custom=c.importTerms('Apply = 輸入套用\n# 備註\nConfirm = 確認');assert.equal(c.termFor('Apply',custom).target,'輸入套用');assert.equal(c.describeTarget({role:'other',label:'未知'},[]),'辨識到「未知」（操作待確認）');
 assert.throws(()=>c.importTerms(JSON.stringify({schema:'paperflow-local-backup-v1',payload:'private'})));
});
test('scoped reviewed terms stay suggestions unless explicit generic or user-selected UI label',()=>{
 const rows=c.importTerms(JSON.stringify({schema:'semiconductor-terminology-v1',explicitlyApproved:{terms:[{term:'Wafer',target:'晶圓',scope:'semiconductor manuals'}]}}));
 assert.equal(c.termFor('Wafer',rows).target,'晶圓');assert.equal(c.describeTarget({role:'button',label:'Wafer'},rows),'點選「Wafer」');
 assert.equal(c.applicableTerm(c.termFor('Wafer',rows)),false);assert.equal(c.describeTarget({role:'button',label:'Apply'},rows),'點選「Apply（套用）」');
});
test('small but real verified checkbox creates an actual red box even on a wide screen',()=>{
 const d=c.fresh(),cap={schema:'sop-observed-capture-v1',image:{...fixture(),w:2560,h:1440},target:{source:'browser-visible-control',role:'checkbox',label:'Select',rect:{x:.1,y:.2,w:13/2560,h:13/1440},userSelected:true,stable:true}};
 assert.equal(c.addObservedCapture(d,cap).step.marks.length,1);assert.equal(d.steps[0].marks[0].rect.w,13/2560);
 const id=d.steps[0].id;c.deleteStep(d,id);const restored=c.addObservedCapture(d,cap);assert.equal(restored.restored,true);assert.equal(restored.duplicateMark,true);assert.equal(d.steps.length,1);
});
test('new batch chronological order is stable, missing time preserves selection and old order stays untouched',()=>{
 const d=c.fresh(), f=(i,time)=>({sha:String(i).padStart(64,'0'),data:'data:image/png;base64,AA==',w:10,h:10,sourceTime:time});
 c.addStep(d,f(1,{ms:1700000000000,kind:'file'}));c.addStep(d,f(2,{ms:1600000000000,kind:'file'}));
 const before=d.steps.map(s=>s.id), rows=[f(3,{ms:1720000000000,kind:'file'}),f(4,{ms:1710000000000,kind:'exif'}),f(5,{ms:1710000000000,kind:'file'})];
 assert.deepEqual(c.sortIncoming(rows).map(x=>x.sha),[rows[1].sha,rows[2].sha,rows[0].sha]);
 assert.deepEqual(c.sortIncoming([rows[0],f(6,null),rows[1]]).map(x=>x.sha),[rows[0].sha,f(6,null).sha,rows[1].sha]);
 const old=d.steps.slice(); for(const x of c.sortIncoming(rows))c.addStep(d,x);
 assert.deepEqual(d.steps.slice(0,2).map(s=>s.id),before);assert.equal(d.steps[2].sourceTime.kind,'exif');assert.deepEqual(c.validate(d).steps,d.steps);
});
test('JPEG EXIF original date with explicit timezone is read without modifying source; invalid bytes held',()=>{
 const b=Buffer.alloc(128),base=12;b.writeUInt16BE(0xffd8,0);b.writeUInt16BE(0xffe1,2);b.writeUInt16BE(122,4);b.write('Exif\0\0',6,'ascii');b.write('II',base,'ascii');b.writeUInt16LE(42,base+2);b.writeUInt32LE(8,base+4);
 b.writeUInt16LE(1,base+8);b.writeUInt16LE(0x8769,base+10);b.writeUInt16LE(4,base+12);b.writeUInt32LE(1,base+14);b.writeUInt32LE(26,base+18);
 b.writeUInt16LE(2,base+26);b.writeUInt16LE(0x9003,base+28);b.writeUInt16LE(2,base+30);b.writeUInt32LE(20,base+32);b.writeUInt32LE(58,base+36);
 b.writeUInt16LE(0x9011,base+40);b.writeUInt16LE(2,base+42);b.writeUInt32LE(7,base+44);b.writeUInt32LE(78,base+48);
 b.write('2024:04:05 13:25:00\0',base+58);b.write('+08:00\0',base+78);const a=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),before=Buffer.from(b);assert.deepEqual(c.jpegCaptureTime(a),{ms:Date.UTC(2024,3,5,5,25),kind:'exif'});assert.deepEqual(b,before);assert.equal(c.jpegCaptureTime(a.slice(0,30)),null);
});
test('multiple images form a single moveable step while source bytes and notes remain individually editable',()=>{const d=c.fresh(),a=c.addStep(d,fixture('a'.repeat(64))).step,b=c.addStep(d,fixture('b'.repeat(64))).step,e=c.addStep(d,fixture('c'.repeat(64))).step;a.note='first';e.note='third';c.addMark(e,{x:.1,y:.1,w:.2,h:.2});assert.ok(c.joinMedia(d,[a.id,e.id]));assert.deepEqual(d.steps.map(s=>s.id),[a.id,e.id,b.id]);assert.equal(c.stepGroups(d.steps).length,2);assert.ok(c.reorder(d.steps,0,2));assert.deepEqual(d.steps.map(s=>s.id),[b.id,a.id,e.id]);assert.equal(c.stepGroups(d.steps)[1].length,2);assert.ok(c.exportHTML(d).includes('third'));assert.equal((c.exportHTML(d).match(/<section>/g)||[]).length,2);assert.ok(c.splitMedia(d,e.id));assert.equal(c.stepGroups(d.steps).length,3);assert.equal(e.note,'third');assert.equal(e.marks.length,1);});
test('bulk delete metadata restores any selected subset in either restore order without swapping instructions',()=>{for(const order of [[0,1,2,3],[3,1,2,0]]){const d=c.fresh(),steps=['a','b','c','d'].map(v=>c.addStep(d,fixture(v.repeat(64))).step);c.deleteSteps(d,steps.map(s=>s.id));for(const i of order)c.restoreStep(d,steps[i].id);assert.deepEqual(d.steps.map(s=>s.id),steps.map(s=>s.id));}});
test('local OCR reading cache is exact SHA/recipe, survives portable backup and invalidates on replaced source',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step;const r=[{text:'Apply',rect:{x:.1,y:.1,w:.1,h:.1},confidence:.9}];c.saveOCRReading(s,'local-v1',r);assert.deepEqual(c.getOCRReading(c.validate(d).steps[0],'local-v1'),r);assert.equal(c.getOCRReading(s,'different'),null);assert.equal(c.replaceImage(d,s.id,fixture('b'.repeat(64))).ok,true);assert.equal(c.getOCRReading(s,'local-v1'),null);});
test('grouped reimport and arbitrary restoration preserve original group order and a valid backup',()=>{const d=c.fresh(),a=c.addStep(d,fixture('a'.repeat(64))).step,b=c.addStep(d,fixture('b'.repeat(64))).step,e=c.addStep(d,fixture('c'.repeat(64))).step;c.joinMedia(d,[a.id,b.id]);c.deleteStep(d,a.id);const r=c.addStep(d,fixture('a'.repeat(64)));assert.equal(r.restored,true);assert.deepEqual(d.steps.map(s=>s.id),[a.id,b.id,e.id]);assert.equal(c.validate(d).steps[0].groupId,c.validate(d).steps[1].groupId);c.deleteSteps(d,[a.id,b.id]);c.restoreStep(d,b.id);c.restoreStep(d,a.id);assert.deepEqual(d.steps.map(s=>s.id),[a.id,b.id,e.id]);assert.equal(c.stepGroups(c.validate(d).steps).length,2);});
test('editable arrows keep original normalized endpoints, direction, horizontal line geometry and portable export',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step;const a=c.addArrow(s,{x:.2,y:.4},{x:.75,y:.4});assert.ok(a&&c.isArrow(a));assert.equal(a.start.x,.2);assert.equal(a.end.x,.75);assert.ok(a.rect.h>0);c.moveArrow(a,-.9,.9,s.w,s.h);assert.equal(a.start.x,0);assert.equal(a.end.y,1);c.setArrowEndpoint(a,'end',{x:.1,y:.1},s.w,s.h);assert.equal(a.end.y,.1);assert.deepEqual(c.validate(d).steps[0].marks[0].start,a.start);const rendered=c.exportHTML(d);assert.match(rendered,/class="arrow-art"/);assert.match(rendered,/<polygon/);assert.ok(rendered.includes(s.data));assert.equal(c.addArrow(s,{x:.2,y:.2},{x:.2,y:.2}),null);const bad=c.copy(d);bad.steps[0].marks[0].end.x=2;assert.throws(()=>c.validate(bad));});

test('arrow endpoints survive actual source dimension replacement without invalid backup',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addArrow(s,{x:.1,y:.2},{x:.8,y:.2});const oldStart=c.copy(a.start),oldEnd=c.copy(a.end);c.replaceImage(d,s.id,{...fixture('e'.repeat(64)),w:1400,h:220});assert.deepEqual(a.start,oldStart);assert.deepEqual(a.end,oldEnd);assert.equal(a.rect.h,1/220);assert.equal(c.validate(d).steps.length,1);});
test('automatic draft suggestions use exact source SHA and confirmed visible control, never overwrite human edits or duplicate on reuse',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step;const r={x:.3,y:.35,w:.12,h:.06},p={imageSHA:s.sha,key:'source-ui-control-1',rect:r,text:'點選「Apply」',evidence:'visible-control',kind:'control',confidence:.95};assert.equal(c.applyAutomaticDrafts(s,[{...p,imageSHA:'b'.repeat(64)},{...p,key:'unknown',evidence:'unknown'}],()=>true).length,0);const a=c.applyAutomaticDrafts(s,[p],()=>true)[0];assert.ok(a&&a.observed.draft);assert.equal(a.text,p.text);assert.equal(a.observed.autoDraftKey,p.key);a.text='我修改過的文字';assert.equal(c.applyAutomaticDrafts(s,[p],()=>true).length,0);assert.equal(a.text,'我修改過的文字');assert.equal(c.validate(d).steps[0].marks.length,1);});

test('small local OCR candidates are same-source, exact labels only, and never imply an operation',()=>{
 const sha='a'.repeat(64),rect={x:.10,y:.42,w:.02,h:.012},region={x:.09,y:.40,w:.05,h:.05};
 const refinements=[{imageSHA:sha,region,candidates:[{text:'查 詢',confidence:.93,rect},{text:'RE',confidence:.99,rect},{text:'查詢 管理 已內座公開預設資料',confidence:.99,rect},{text:'反但',confidence:.99,rect},{text:'關閉',confidence:.91,rect:{...rect,x:.3}},{text:'反查',confidence:.49,rect}]},{imageSHA:'b'.repeat(64),region,candidates:[{text:'反查',confidence:.99,rect}]}];
 const result=c.suggestControlCandidates({imageSHA:sha,width:1265,height:924,refinements});
 assert.equal(result.imageSHA,sha);assert.equal(result.candidates.length,1);assert.equal(result.candidates[0].text,'查 詢');assert.equal(result.candidates[0].requiresReview,true);assert.equal(result.candidates[0].evidence,'local-ocr-text');
});
test('persisted local crop candidates are same-source, validated and dismissed drafts stay dismissed',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,r={x:.2,y:.2,w:.2,h:.1};const v=[{imageSHA:s.sha,key:'1:2:3:4',region:r,candidates:[{text:'查詢',rect:r,confidence:.93}]}];assert.deepEqual(c.saveOCRRefinements(s,v),v);assert.deepEqual(c.getOCRRefinements(c.validate(d).steps[0]),v);const p={imageSHA:s.sha,key:'k',rect:r,text:'點選查詢',evidence:'local-ocr-text',kind:'control',confidence:.9};const m=c.applyAutomaticDrafts(s,[p],()=>true)[0];c.dismissAutoDraft(s,m);s.marks=[];assert.equal(c.applyAutomaticDrafts(s,[p],()=>true).length,0);c.replaceImage(d,s.id,fixture('f'.repeat(64)));assert.equal(c.getOCRRefinements(s),null);assert.equal(s.dismissedAutoDraftKeys,undefined);});

test('adjacent screenshot result suggestion requires stable geometry and new content, never names a click or copies a number',()=>{
 const make=(sha,h,rows)=>({sha,w:1000,h,ocrReading:{imageSHA:sha,candidates:rows.map(([text,x,y,w,ht,confidence=.9])=>({text,confidence,rect:{x:x/1000,y:y/h,w:w/1000,h:ht/h}}))}});
 const anchors=[['資料管理',10,10,80,16],['公開資訊',10,35,80,16],['查詢條件',10,60,80,16]];
 const previous=make('a'.repeat(64),700,[...anchors,['A123-456',15,100,75,15],['既有結果：A123-456',20,150,300,18]]);
 const current=make('b'.repeat(64),800,[...anchors,['A123-456',15,100,75,15],['既有 結果Ａ：A123-456',20,150,300,18],['新資料內容與檢查資料：A123-456',20,240,300,18]]);
 const s=c.suggestStatusCandidates({step:current,previous});assert.equal(s.candidates.length,1);assert.equal(s.candidates[0].rect.y,240/800);assert.equal(s.candidates[0].kind,'status');assert.equal(s.candidates[0].evidence,'state-change');assert.equal(s.candidates[0].requiresReview,true);assert.ok(!/A123|點選|按下/u.test(s.candidates[0].text));assert.equal(c.suggestStatusCandidates({step:{...current,ocrReading:{...current.ocrReading,imageSHA:'c'.repeat(64)}},previous}).candidates.length,0);assert.equal(c.suggestStatusCandidates({step:current,previous:make('d'.repeat(64),700,[['A123-456',15,100,75,15]])}).candidates.length,0);
});

test('placeholder plus same-location literal and following result supports input instruction; unrelated frame cannot',()=>{
 const make=(sha,h,rows)=>({sha,w:1000,h,ocrReading:{imageSHA:sha,candidates:rows.map(([text,x,y,w,ht,confidence=.9])=>({text,confidence,rect:{x:x/1000,y:y/h,w:w/1000,h:ht/h}}))}});
 const anchors=[['資料管理',10,10,80,16],['公開資訊',10,35,80,16],['查詢條件',10,60,80,16]];
 const first=make('1'.repeat(64),700,[...anchors,['輸入',15,100,30,15]]);
 const second=make('2'.repeat(64),700,[...anchors,['A123-456',15,100,70,15]]);
 const third=make('3'.repeat(64),800,[...anchors,['A123-456',15,100,70,15],['項目：A123-456 名稱：設備 未確認資料',20,240,350,20]]);
 const inp=c.suggestInputCandidates({step:first,next:second,after:third});assert.equal(inp.candidates.length,1);assert.equal(inp.candidates[0].text,'輸入要查詢的項目（例如 A123-456）');
 assert.equal(c.suggestInputCandidates({step:first,next:second,after:make('4'.repeat(64),800,anchors)}).candidates.length,0);
 const region={x:.10,y:.17,w:.05,h:.05},rect={x:.11,y:.18,w:.02,h:.02},refinements=[{imageSHA:second.sha,region,candidates:[{text:'查詢',confidence:.93,rect}]}];
 assert.equal(c.suggestActionCandidates({step:second,next:third,refinements}).candidates[0].text,'按「查詢」');
 assert.equal(c.suggestActionCandidates({step:second,next:first,refinements}).candidates.length,0);
});

test('ellipse geometry and independent line width survive backup, resize, replacement and HTML export',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addEllipse(s,{x:.1,y:.2,w:.3,h:.12}),b=c.addMark(s,{x:.5,y:.2,w:.2,h:.1}),r=c.addArrow(s,{x:.1,y:.4},{x:.6,y:.5});assert.ok(c.isEllipse(a));assert.equal(c.markLineWidth(b),.0035);assert.equal(c.markLineWidth(r),.003);assert.ok(c.setMarkLineWidth(a,.008));assert.ok(c.setMarkLineWidth(r,.009));assert.equal(c.setMarkLineWidth(b,2),false);a.rect=c.resize(a.rect,.45,.4);const before=c.copy(a);c.replaceImage(d,s.id,{...fixture('b'.repeat(64)),w:1000,h:500});assert.deepEqual(a.rect,before.rect);assert.equal(c.validate(d).steps[0].marks[0].lineWidth,.008);assert.equal(c.markLineWidth(b),.0035);assert.equal(c.arrowInk(r,s.w,s.h).stroke,9);const html=c.exportHTML(d);assert.match(html,/class="box ellipse"/);assert.match(html,/--stroke:max\(1px,0\.8cqw\)/);assert.match(html,/stroke-width="9"/);const bad=c.copy(d);bad.steps[0].marks[0].lineWidth=100;assert.throws(()=>c.validate(bad));});

test('visual transition requires a bounded changed control and distinct row-region evidence, exact SHA and no guessed label',()=>{
 const w=320,h=250,make=(sha,{on=false,rows=true,two=false}={})=>{const rgba=new Uint8ClampedArray(w*h*4);rgba.fill(255);const fill=(x,y,r,d,v)=>{for(let yy=y;yy<d;yy++)for(let xx=x;xx<r;xx++){const i=(yy*w+xx)*4;rgba[i]=rgba[i+1]=rgba[i+2]=v;}};fill(25,35,48,52,on?12:245);if(two)fill(68,35,91,52,on?12:245);fill(15,100,305,245,rows?230:122);if(rows)for(let y=140;y<245;y+=20)fill(15,y,305,y+2,20);return {sha,w,h,sourceW:w*2,sourceH:h*2,rgba};};
 const a=make('a'.repeat(64)),b=make('b'.repeat(64),{on:true,rows:false}),t=c.visualTransition(a,b);assert.equal(t.result.kind,'rows-removed');assert.equal(t.control.activated,true);assert.deepEqual(t.control.rect,{x:25/w,y:35/h,w:23/w,h:17/h});
 const step={sha:a.sha,w:a.sourceW,h:a.sourceH,ocrReading:{imageSHA:a.sha,candidates:[]}},next={sha:b.sha,w:b.sourceW,h:b.sourceH,ocrReading:{imageSHA:b.sha,candidates:[]}};const p=c.suggestVisualTransitionDrafts({step,next,outgoing:t}).candidates;assert.equal(p.length,1);assert.match(p[0].text,/請核對選項名稱/);assert.doesNotMatch(p[0].text,/清除|確定已執行/);assert.equal(c.suggestVisualTransitionDrafts({step,next:{...next,sha:'c'.repeat(64)},outgoing:t}).candidates.length,0);
 const noRow=c.visualTransition(a,make('c'.repeat(64),{on:true}));assert.equal(noRow.control,null);assert.equal(noRow.result,null);
 const ambiguous=c.visualTransition(make('d'.repeat(64),{two:true}),make('e'.repeat(64),{two:true,on:true,rows:false}));assert.equal(ambiguous.control,null);assert.equal(ambiguous.result.kind,'rows-removed');assert.equal(c.visualTransition(a,{...b,sourceH:5000}).comparable,false);
});
test('shape-specific annotation font scales independently on large images, and hidden annotation retains text without rendered badge or text',()=>{
 const d=c.fresh(),s=c.addStep(d,{...fixture(),w:2800,h:1600}).step, a=c.addMark(s,{x:.1,y:.1,w:.16,h:.1}),b=c.addEllipse(s,{x:.6,y:.4,w:.20,h:.1}),r=c.addArrow(s,{x:.2,y:.6},{x:.4,y:.7});a.text='放大標籤';b.text='不可顯示的圓框文字';r.text='不可顯示的箭頭文字';
 const before=c.labelSize(a.text,s.w,s.h,a).font;assert.ok(before>=80);assert.equal(c.setMarkFontSize(a,.052),true);assert.equal(c.labelSize(a.text,s.w,s.h,a).font,145.6);assert.notEqual(c.markFontSize(a,s.w),c.markFontSize(b,s.w));
 assert.equal(c.setAnnotationVisible(b,false),true);assert.equal(c.setAnnotationVisible(r,false),true);assert.equal(c.annotationVisible(b),false);assert.equal(c.annotationVisible(r),false);a.label={x:.35,y:.12,w:.28,h:.15,safe:true};b.label={x:.5,y:.1,w:.2,h:.1,safe:true};r.label={x:.4,y:.7,w:.2,h:.1,safe:true};const html=c.exportHTML(c.validate(d));assert.match(html,/--f:5\.2cqw/);assert.doesNotMatch(html,/不可顯示的/);assert.match(html,/box ellipse/);assert.match(html,/arrow-art/);assert.equal(c.validate(d).steps[0].marks[1].text,b.text);
 assert.ok(c.setAnnotationVisible(b,true));assert.match(c.exportHTML(d),/不可顯示的圓框文字/);assert.equal(c.setMarkFontSize(a,NaN),false);assert.throws(()=>c.validate({...d,steps:[{...s,marks:[{...a,fontSize:1}]}]}));const old={...a};delete old.fontSize;assert.ok(c.markFontSize(old,s.w)>0);assert.equal(c.annotationVisible(old),true);
});
test('default annotation chooses largest source-safe size; explicit font is never silently reduced',()=>{const d=c.fresh(),s=c.addStep(d,{...fixture(),w:2000,h:1200}).step,m=c.addMark(s,{x:.3,y:.3,w:.05,h:.04});m.text='按查詢';const safe=r=>r.w<.11;assert.ok(c.placeAnnotationLabel(m,'1 '+m.text,s.w,s.h,[m.rect],safe)?.safe);assert.ok(m.fontSize<.035&&m.fontSize>=.005);assert.ok(c.setMarkFontSize(m,.06));const x=c.placeAnnotationLabel(m,'1 '+m.text,s.w,s.h,[m.rect],safe);assert.notEqual(x?.safe,true);assert.equal(m.fontSize,.06);});

test('visible dictionary shows real built-ins and local terms, exact current link and scoped candidates, with bounded pages',()=>{
 const local=c.importTerms('Open = 自訂開啟\nExtra = 額外');const a=c.lexiconPage(local,'Open',0);assert.equal(a.localCount,2);assert.equal(a.builtinCount,c.uiTerms.length);assert.ok(a.rows.some(x=>x.source==='Open'&&x.target==='開啟'&&x.status==='內建・未套用'));assert.ok(a.rows.some(x=>x.source==='Open'&&x.target==='自訂開啟'&&x.status==='本機・目前使用'));assert.equal(c.lexiconPage(local,'額外',0).rows[0].source,'Extra');assert.equal(c.lexiconPage([], '', 0).rows.length,12);assert.equal(c.lexiconPage([], '', 0).localCount,0);
 const approved=c.importTerms(JSON.stringify({schema:'semiconductor-terminology-v1',explicitlyApproved:{terms:[{term:'Wafer',target:'晶圓',scope:'manual only'}]}}));assert.equal(c.lexiconPage(approved,'Wafer',0).rows[0].status,'匯入・適用範圍待核對');assert.equal(c.termFor('Open',local).target,'自訂開啟');
});
test('rectangle, circle and arrow components can independently be removed, restored and exported while keeping text-only labels selectable',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addMark(s,{x:.1,y:.1,w:.2,h:.08}),b=c.addEllipse(s,{x:.6,y:.2,w:.2,h:.1}),r=c.addArrow(s,{x:.4,y:.55},{x:.6,y:.7});for(const [i,m] of [a,b,r].entries()){m.text='保留文字 '+i;m.label={x:.1,y:.35+i*.08,w:.3,h:.06,safe:true};assert.equal(c.setShapeVisible(m,false),true);assert.equal(c.shapeVisible(m),false);assert.equal(c.setAnnotationVisible(m,false),false,'cannot hide both components and create an invisible record');}const html=c.exportHTML(c.validate(d));assert.doesNotMatch(html,/<div class="box|<svg class="arrow-art|<span class="badge/);for(let i=0;i<3;i++)assert.match(html,new RegExp('保留文字 '+i));assert.ok(c.setShapeVisible(b,true));assert.ok(c.clearMarkAnnotation(b));const h=c.exportHTML(d);assert.match(h,/class="box ellipse"/);assert.doesNotMatch(h,/保留文字 1/);assert.equal(b.text,'');assert.equal(b.label,null);assert.equal(c.clearMarkAnnotation(a),false);assert.ok(c.setShapeVisible(a,true));assert.ok(c.setAnnotationVisible(a,false));assert.equal(a.text,'保留文字 0');assert.doesNotMatch(c.exportHTML(d),/保留文字 0/);assert.throws(()=>c.validate({...d,steps:[{...s,marks:[{...a,shapeVisible:false}]}]}));});
test('annotation reorder changes only array ordering and all displayed numbering, not the stable IDs, geometry or content',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addMark(s,{x:.1,y:.1,w:.1,h:.1}),b=c.addEllipse(s,{x:.4,y:.4,w:.2,h:.2}),r=c.addArrow(s,{x:.3,y:.6},{x:.6,y:.7});for(const [i,m] of [a,b,r].entries()){m.text='操作文字 '+i;m.label={x:.15,y:.3+i*.13,w:.3,h:.08,safe:true};}const originals=c.copy(s.marks);assert.equal(c.reorderMark(s,r.id,0),true);assert.deepEqual(s.marks,[originals[2],originals[0],originals[1]]);const html=c.exportHTML(c.validate(d));assert.match(html,/1 操作文字 2/);assert.match(html,/2 操作文字 0/);assert.match(html,/3 操作文字 1/);assert.equal(c.reorderMark(s,r.id,0),false);assert.equal(c.reorderMark(s,'unknown',1),false);assert.equal(c.reorderMark(s,r.id,3),false);assert.ok(c.reorderMark(s,r.id,2));assert.deepEqual(s.marks,originals);});
