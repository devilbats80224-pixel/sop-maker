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
 assert.equal((out.match(/class="badge"/g)||[]).length,1);assert.equal((out.match(/class="label"/g)||[]).length,1);assert.match(out,/>1\. 已安全放置<\/div>/);assert.match(out,/>2\.<\/span>/);assert.match(out,/>2\. 待手動移位<\/p>/);assert.doesNotMatch(out,/class="label unsafe"/);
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
 const step={sha:a.sha,w:a.sourceW,h:a.sourceH,ocrReading:{imageSHA:a.sha,candidates:[{text:'資料表',confidence:.99,rect:{x:.1,y:.02,w:.1,h:.03}}]}},next={sha:b.sha,w:b.sourceW,h:b.sourceH,ocrReading:{imageSHA:b.sha,candidates:[]}};const p=c.suggestVisualTransitionDrafts({step,next,outgoing:t}).candidates;assert.equal(p.length,1);assert.match(p[0].text,/請核對選項名稱/);assert.doesNotMatch(p[0].text,/清除|確定已執行/);assert.equal(c.suggestVisualTransitionDrafts({step,next:{...next,sha:'c'.repeat(64)},outgoing:t}).candidates.length,0);
 const noRow=c.visualTransition(a,make('c'.repeat(64),{on:true}));assert.equal(noRow.control,null);assert.equal(noRow.result,null);
 const ambiguous=c.visualTransition(make('d'.repeat(64),{two:true}),make('e'.repeat(64),{two:true,on:true,rows:false}));assert.equal(ambiguous.control,null);assert.equal(ambiguous.result.kind,'rows-removed');assert.equal(c.visualTransition(a,{...b,sourceH:5000}).comparable,false);
});

test('actual F20 settings modal cannot become a fabricated loaded data table',()=>{
 const [before,after]=require('./fixtures/actual-modal-not-table.json').steps,t=after.visualTransition;
 assert.equal(t.previousSHA,before.sha);assert.equal(t.imageSHA,after.sha);assert.equal(t.result.kind,'rows-added');assert.equal(t.control,null);assert.equal(c.suggestVisualTransitionDrafts({step:after,previous:before,incoming:t}).candidates.length,0);
});

test('shape-specific annotation font scales independently on large images, and hidden annotation retains text without rendered badge or text',()=>{
 const d=c.fresh(),s=c.addStep(d,{...fixture(),w:2800,h:1600}).step, a=c.addMark(s,{x:.1,y:.1,w:.16,h:.1}),b=c.addEllipse(s,{x:.6,y:.4,w:.20,h:.1}),r=c.addArrow(s,{x:.2,y:.6},{x:.4,y:.7});a.text='放大標籤';b.text='不可顯示的圓框文字';r.text='不可顯示的箭頭文字';
 const before=c.labelSize(a.text,s.w,s.h,a).font;assert.ok(before>=80);assert.equal(c.setMarkFontSize(a,.052),true);assert.equal(c.labelSize(a.text,s.w,s.h,a).font,145.6);assert.notEqual(c.markFontSize(a,s.w),c.markFontSize(b,s.w));
 assert.equal(c.setAnnotationVisible(b,false),true);assert.equal(c.setAnnotationVisible(r,false),true);assert.equal(c.annotationVisible(b),false);assert.equal(c.annotationVisible(r),false);a.label={x:.35,y:.12,w:.28,h:.15,safe:true};b.label={x:.5,y:.1,w:.2,h:.1,safe:true};r.label={x:.4,y:.7,w:.2,h:.1,safe:true};const html=c.exportHTML(c.validate(d));assert.match(html,/--f:5\.2cqw/);assert.doesNotMatch(html,/不可顯示的/);assert.match(html,/box ellipse/);assert.match(html,/arrow-art/);assert.equal(c.validate(d).steps[0].marks[1].text,b.text);
 assert.ok(c.setAnnotationVisible(b,true));assert.match(c.exportHTML(d),/不可顯示的圓框文字/);assert.equal(c.setMarkFontSize(a,NaN),false);assert.throws(()=>c.validate({...d,steps:[{...s,marks:[{...a,fontSize:1}]}]}));const old={...a};delete old.fontSize;assert.ok(c.markFontSize(old,s.w)>0);assert.equal(c.annotationVisible(old),true);
});
test('default annotation chooses largest source-safe size; explicit font is never silently reduced',()=>{const d=c.fresh(),s=c.addStep(d,{...fixture(),w:2000,h:1200}).step,m=c.addMark(s,{x:.3,y:.3,w:.05,h:.04});m.text='按查詢';const safe=r=>r.w<.11;assert.ok(c.placeAnnotationLabel(m,'1 '+m.text,s.w,s.h,[m.rect],safe)?.safe);assert.ok(m.fontSize<.035&&m.fontSize>0);assert.ok(c.setMarkFontSize(m,.06));const x=c.placeAnnotationLabel(m,'1 '+m.text,s.w,s.h,[m.rect],safe);assert.notEqual(x?.safe,true);assert.equal(m.fontSize,.06);});

test('visible dictionary shows real built-ins and local terms, exact current link and scoped candidates, with bounded pages',()=>{
 const local=c.importTerms('Open = 自訂開啟\nExtra = 額外');const a=c.lexiconPage(local,'Open',0);assert.equal(a.localCount,2);assert.equal(a.builtinCount,1011+a.sopExtraCount);assert.ok(a.rows.some(x=>x.source==='Open'&&x.target==='開啟'&&x.status==='內建・未套用'));assert.ok(a.rows.some(x=>x.source==='Open'&&x.target==='自訂開啟'&&x.status==='本機・目前使用'));assert.equal(c.lexiconPage(local,'額外',0).rows[0].source,'Extra');assert.equal(c.lexiconPage([], '', 0).rows.length,12);assert.equal(c.lexiconPage([], '', 0).localCount,0);
 const approved=c.importTerms(JSON.stringify({schema:'semiconductor-terminology-v1',explicitlyApproved:{terms:[{term:'Wafer',target:'晶圓',scope:'manual only'}]}}));assert.ok(c.lexiconPage(approved,'Wafer',0).rows.some(row=>row.status==='匯入・適用範圍待核對'));assert.equal(c.termFor('Open',local).target,'自訂開啟');
});
test('rectangle, circle and arrow components can independently be removed, restored and exported while keeping text-only labels selectable',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addMark(s,{x:.1,y:.1,w:.2,h:.08}),b=c.addEllipse(s,{x:.6,y:.2,w:.2,h:.1}),r=c.addArrow(s,{x:.4,y:.55},{x:.6,y:.7});for(const [i,m] of [a,b,r].entries()){m.text='保留文字 '+i;m.label={x:.1,y:.35+i*.08,w:.3,h:.06,safe:true};assert.equal(c.setShapeVisible(m,false),true);assert.equal(c.shapeVisible(m),false);assert.equal(c.setAnnotationVisible(m,false),false,'cannot hide both components and create an invisible record');}const html=c.exportHTML(c.validate(d));assert.doesNotMatch(html,/<div class="box|<svg class="arrow-art|<span class="badge/);for(let i=0;i<3;i++)assert.match(html,new RegExp('保留文字 '+i));assert.ok(c.setShapeVisible(b,true));assert.ok(c.clearMarkAnnotation(b));const h=c.exportHTML(d);assert.match(h,/class="box ellipse"/);assert.doesNotMatch(h,/保留文字 1/);assert.equal(b.text,'');assert.equal(b.label,null);assert.equal(c.clearMarkAnnotation(a),false);assert.ok(c.setShapeVisible(a,true));assert.ok(c.setAnnotationVisible(a,false));assert.equal(a.text,'保留文字 0');assert.doesNotMatch(c.exportHTML(d),/保留文字 0/);assert.throws(()=>c.validate({...d,steps:[{...s,marks:[{...a,shapeVisible:false}]}]}));});
test('annotation reorder changes only array ordering and all displayed numbering, not the stable IDs, geometry or content',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addMark(s,{x:.1,y:.1,w:.1,h:.1}),b=c.addEllipse(s,{x:.4,y:.4,w:.2,h:.2}),r=c.addArrow(s,{x:.3,y:.6},{x:.6,y:.7});for(const [i,m] of [a,b,r].entries()){m.text='操作文字 '+i;m.label={x:.15,y:.3+i*.13,w:.3,h:.08,safe:true};}const originals=c.copy(s.marks);assert.equal(c.reorderMark(s,r.id,0),true);assert.deepEqual(s.marks,[originals[2],originals[0],originals[1]]);const html=c.exportHTML(c.validate(d));assert.match(html,/1\. 操作文字 2/);assert.match(html,/2\. 操作文字 0/);assert.match(html,/3\. 操作文字 1/);assert.equal(c.reorderMark(s,r.id,0),false);assert.equal(c.reorderMark(s,'unknown',1),false);assert.equal(c.reorderMark(s,r.id,3),false);assert.ok(c.reorderMark(s,r.id,2));assert.deepEqual(s.marks,originals);});

test('formal translator dictionary has all 1011 displayed source/target pairs, classified scopes and contextual meanings',()=>{const snapshot=require('../translator-lexicon.js'),crypto=require('node:crypto');assert.equal(snapshot.commit,'15abcb7c54a5dbc1035a5305758dfa1692a4cf56');assert.equal(snapshot.groupCount,1011);assert.equal(snapshot.rawRows,1842);assert.equal(snapshot.displayScopeRows,1818);assert.equal(crypto.createHash('sha256').update(JSON.stringify(snapshot.groups)).digest('hex'),snapshot.groupsSHA256);assert.equal(new Set(snapshot.groups.map(g=>JSON.stringify([g.source,g.target]))).size,1011);for(const p of snapshot.processes)assert.equal(snapshot.groups.filter(g=>g.processes.includes(p)).length,snapshot.processCounts[p]);const all=c.lexiconPage([],'',0);assert.equal(all.translatorCount,1011);assert.equal(all.rows.length,12);assert.equal(c.lexiconPage([],'Wafer',0,'通用').rows[0].target,'晶圓');assert.equal(c.lexiconPage([],'Chamber',0,'薄膜').rows[0].target,'腔室');assert.equal(c.termFor('Wafer').target,'晶圓');assert.equal(c.termFor('Chamber').target,'腔室');assert.ok(c.applicableTerm(c.termFor('Wafer')));assert.equal(c.termFor('chuck'),null,'different device meanings must not auto-apply');const choices=c.lexiconPage([],'chuck',0);assert.ok(choices.rows.some(q=>q.source==='chuck'&&q.target==='吸盤'));assert.ok(choices.rows.some(q=>q.source==='chuck'&&q.target==='夾盤'));const model=c.lexiconPage([],'lam 2300 exelan',0,'蝕刻');assert.ok(model.rows.some(q=>q.records.some(r=>r.context.includes('lam 2300 exelan')&&r.url&&r.pages?.length)));assert.equal(c.termFor('graphite electrode'),null,'equipment-scoped only is not generalized');assert.match(c.describeTarget({role:'button',label:'Wafer'},[]),/晶圓/);});
test('number mode is independent from both shape and annotation; unnumbered arrows do not consume auto steps',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,a=c.addMark(s,{x:.1,y:.1,w:.1,h:.1}),free=c.addArrow(s,{x:.3,y:.2},{x:.5,y:.3}),b=c.addEllipse(s,{x:.5,y:.4,w:.2,h:.1}),r=c.addArrow(s,{x:.3,y:.65},{x:.6,y:.7});for(const [i,m] of s.marks.entries()){m.text='文字 '+i;m.label={x:.13,y:.30+i*.1,w:.25,h:.06,safe:true};}assert.ok(c.setMarkNumber(free,'none'));assert.ok(c.setAnnotationVisible(free,false));assert.ok(c.setMarkNumber(b,'custom',17));assert.ok(c.setShapeVisible(r,false));assert.deepEqual(c.markNumbers(s.marks),[1,null,17,3]);assert.equal(c.annotationLabelText(s.marks,1),'');assert.equal(c.annotationLabelText(s.marks,2),'17. 文字 2');assert.ok(c.setMarkNumber(r,'none'));assert.equal(c.annotationLabelText(s.marks,3),'文字 3');assert.match(c.exportHTML(c.validate(d)),/17\. 文字 2/);assert.doesNotMatch(c.exportHTML(d),/2\. 文字 3|3\. 文字 3/);assert.ok(c.setMarkNumber(r,'auto'));assert.ok(c.reorderMark(s,r.id,0));assert.deepEqual(c.markNumbers(s.marks),[1,2,null,17]);assert.equal(c.setMarkNumber(b,'custom',0),false);assert.equal(c.setMarkNumber(b,'custom',1.5),false);assert.equal(c.setMarkNumber(b,'custom',12345),true);assert.ok(c.clearMarkAnnotation(b));assert.deepEqual(c.markNumbers(s.marks),[1,2,null,12345]);assert.match(c.exportHTML(d),/>12345\.<\/span>/);});
test('editing text-only marks cannot create a completely invisible record',()=>{const d=c.fresh(),s=c.addStep(d,fixture()).step,m=c.addMark(s,{x:.1,y:.1,w:.15,h:.08});m.text='保留原註解';assert.ok(c.setShapeVisible(m,false));assert.equal(c.setAnnotationText(m,'   '),false);assert.equal(m.text,'保留原註解');assert.throws(()=>c.validate({...d,steps:[{...s,marks:[{...m,text:''}]}]}));assert.ok(c.setAnnotationText(m,'新文字'));assert.equal(m.text,'新文字');assert.ok(c.setShapeVisible(m,true));assert.ok(c.setAnnotationText(m,''));assert.equal(m.text,'');});

test('generic OCR source registration accepts changed viewport only with independent actual geometric landmarks',()=>{
 const before={w:1000,h:800},after={w:1500,h:1000},row=(text,x,y,w,h,W,H)=>({text,confidence:.95,rect:{x:x/W,y:y/H,w:w/W,h:h/H}}),source=[row('完整來源標題',100,100,130,20,1000,800),row('搜尋文件資料',500,160,120,20,1000,800),row('確認目前結果',320,400,120,20,1000,800),row('其餘未變內容',700,550,120,20,1000,800)],target=source.map(r=>row(r.text,r.rect.x*1000+200,r.rect.y*800+40,r.rect.w*1000,r.rect.h*800,1500,1000));const registered=c.alignObservedRows(before,after,source,target);assert.ok(registered);const moved=registered.project({x:250,y:300,w:100,h:30});for(const [k,v]of Object.entries({x:450,y:340,w:100,h:30}))assert.ok(Math.abs(moved[k]-v)<.01);
 const foreign=target.map((r,i)=>({...r,rect:{...r.rect,x:r.rect.x+(i%2===0?.1:0),y:r.rect.y+(i===1?.1:0)}}));assert.equal(c.alignObservedRows(before,after,source,foreign),null,'unrelated/reflowed local geometry without three consistent landmarks remains held');
});
test('automatic label prefers a readable horizontal word group over a vertical column in the actual PDF viewer gutter',()=>{
 const C=require('../core.js'),m={rect:{x:.86527777778,y:.005,w:.05138888889,h:.03},fontSize:.035,autoFontSize:true},viewer={x:.266,y:.041,w:.458,h:.93},label=C.placeAnnotationLabel(m,'12 已調整整頁檢視',1440,1000,[m.rect],r=>r.y>=.041&&!C.overlaps(r,viewer,.002));assert.ok(label?.safe);assert.ok(label.w*1440>=label.h*1000,'actual available horizontal gutter should not become a vertical word column');assert.ok(!C.overlaps(label,viewer,.002));assert.ok(Number.isFinite(C.labelSize(m.text||"12 已調整整頁檢視",1440,1000,m,label.w).font));
});

test('automatic teaching geometry labels only own control; distant label requires a clear source connector or an anchored matching badge',()=>{
 const C=require('../core.js'),w=1000,h=500,r={x:.1,y:.1,w:.2,h:.08},other={rect:{x:.1,y:.21,w:.2,h:.08},text:'Other',label:null},m={rect:r,text:'套用欄位設定',fontSize:.02,autoFontSize:true,observed:{draft:true},label:{x:.13,y:.31,w:.18,h:.05,safe:true}};
 const before=C.teachingGeometry(m,[m,other],w,h,3);assert.equal(before.label,null);assert.ok(before.badge);assert.ok(before.badge.x>=r.x&&before.badge.y>=r.y&&before.badge.x+before.badge.w<=r.x+r.w+1e-9&&before.badge.y+before.badge.h<=r.y+r.h+1e-9);assert.ok(!C.overlaps(before.badge,other.rect));
 const connection=C.labelConnection(r,m.label,w,h);m.label.connection={a:connection.a,b:connection.b};assert.equal(C.teachingGeometry(m,[m,other],w,h,3).leader,null,'cannot cross another real control');
 const clear=C.teachingGeometry(m,[m],w,h,3);assert.ok(clear.leader&&clear.label&&clear.badge);assert.deepEqual(clear.leader,m.label.connection);assert.ok(C.teachingLeaderSVG(clear.leader,w,h).includes('註解連線'));
 m.label={x:.1,y:.184,w:.18,h:.03,safe:true};const near=C.teachingGeometry(m,[m],w,h,3);assert.ok(near.label);assert.equal(near.leader,null);assert.equal(near.badge,null);
 m.label={x:.13,y:.31,w:.18,h:.05,safe:true};m.observed.batchOriginal='user moved';assert.ok(C.teachingGeometry(m,[m,other],w,h,3).label,'manual label location is preserved');
 m.observed={source:'source-scoped-ui-function',functionGeometry:JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end})};assert.ok(C.teachingGeometry(m,[m,other],w,h,3).badge,'same retained native source geometry survives the Office registry without a draft authority flag');m.observed={draft:true};m.numberMode='none';assert.equal(C.teachingGeometry(m,[m,other],w,h,null).badge,null,'explicit non-numbering remains respected');
});

test('adjacent source controls with proved bottom exits get separated, numbered red callouts beyond the image; unknown exit stays held',()=>{
 const C=require('../core.js'),s={w:1000,h:600,marks:[.4,.5,.6].map((x,i)=>({id:'m'+i,rect:{x,y:.93,w:.095,h:.06},text:['編輯資料','欄位管理','照片管理'][i],autoFontSize:true,fontSize:.02,observed:{draft:true},label:{x,y:.8,w:.08,h:.05,safe:false,edgeCallout:{x:x+.0475,y:.99}}}))};
 const g=C.teachingCallouts(s,[1,2,3]);assert.equal(g.items.length,3);assert.deepEqual(g.items.map(v=>v.text),['1. 編輯資料','2. 欄位管理','3. 照片管理']);assert.ok(g.items.every(v=>v.a.y===.99&&v.b.y===1&&v.label.y>1));assert.ok(g.items.every((v,i)=>i===0||v.c.x>g.items[i-1].c.x));assert.match(C.teachingBandHTML(s,g),/1\. 編輯資料/);
 delete s.marks[1].label.edgeCallout;const held=C.teachingCallouts(s,[1,2,3]);assert.equal(held.items.length,3);assert.equal(held.items.find(q=>q.index===1).connected,false,'unproven exit retains named annotation but never invents a cross-control line');s.marks[1].label.edgeCallout={x:.5475,y:.99};const unnamed=C.teachingCallouts(s,[1,null,3]).items.find(q=>q.index===1);assert.ok(unnamed&&unnamed.text==='欄位管理'&&unnamed.connected,'only the number is cancelled, not the independently named source label');
});

test('neighboring controls below a wide input use separate source-blank local lanes without moving controls or touching an existing manual label',()=>{
 const C=require('../core.js'),w=1100,h=900,R=(x,y,w0,h0)=>({x:x/w,y:y/h,w:w0/w,h:h0/h}),mk=(rect,text,label)=>({rect,text,label,fontSize:.019,autoFontSize:true,observed:{draft:true}});
 const mark1=mk(R(117,322,866,48),'輸入欄位名稱',{...R(379,373,341,60),safe:true}),mark2=mk(R(117,374,88,43),'新增欄位',{...R(29,420,264,60),safe:false}),mark3=mk(R(209,375,112,41),'套用欄位設定',{...R(265,240,135,27),safe:true}),s={w,h,marks:[mark1,mark2,mark3]};
 const blank=r=>{const a=r.x*w,b=r.y*h,c=(r.x+r.w)*w,d=(r.y+r.h)*h;return (a>=320&&c<=980&&b>=371&&d<=427)||(a>=117&&c<=350&&b>=416&&d<=427);};
 assert.deepEqual(s.marks.map((m,i)=>!!C.teachingGeometry(m,s.marks,w,h,i+1).label),[true,false,false]);
 const before=C.copy(s.marks);assert.equal(C.planLocalTeachingLanes(s,s.marks,()=>false),false);assert.deepEqual(s.marks,before);assert.equal(C.planLocalTeachingLanes(s,s.marks,blank,()=>false),false,'a protected or unproved connector corridor holds even when label rectangles are blank');assert.deepEqual(s.marks,before);
 assert.ok(C.planLocalTeachingLanes(s,s.marks,blank));const after=s.marks.map((m,i)=>C.teachingGeometry(m,s.marks,w,h,i+1));assert.ok(after.every(g=>g.label));assert.equal(after[1].leader.path.length,3);assert.equal(after[2].leader.path.length,2);assert.equal(after[1].badge,null);assert.equal(after[2].badge,null);assert.deepEqual(s.marks.map(m=>m.rect),before.map(m=>m.rect));assert.ok(C.teachingLeaderSVG(after[1].leader,w,h).includes('polyline'));
 const manual={...C.copy(before[0]),autoFontSize:false};s.marks=[manual,...C.copy(before.slice(1))];assert.equal(C.planLocalTeachingLanes(s,s.marks.slice(1),blank),false);assert.deepEqual(s.marks[0],manual);
});

test('source-grounded named labels allow unrelated covered pixels, separate downward neighbors, protect required controls/photo and retain manual label',()=>{
 const C=require('../core.js'),s={w:1100,h:900,marks:[]},r=(x,y,w,h)=>({x,y,w,h}),mk=(rect,text)=>({rect,text,autoFontSize:true,fontSize:.035,observed:{draft:true},label:null}),a=mk(r(.1,.35,.79,.055),'輸入欄位名稱'),b=mk(r(.1,.42,.08,.05),'新增欄位'),c=mk(r(.19,.42,.10,.05),'套用欄位設定'),manual=mk(r(.85,.7,.05,.05),'手動編輯'),photo=r(.5,.65,.25,.25);
 manual.autoFontSize=false;manual.label={...r(.8,.78,.18,.06),safe:true};s.marks=[a,b,c,manual];const prior=JSON.stringify(manual);
 C.planRelevantTeachingLabels(s,[a,b,c],[photo],()=>false);
 for(const m of [a,b,c]){const g=C.teachingGeometry(m,s.marks,s.w,s.h,s.marks.indexOf(m)+1);assert.ok(g.label&&g.leader?.path);assert.ok(g.label.overlay);assert.ok(!C.overlaps(g.label,photo));assert.ok(!s.marks.some(v=>C.overlaps(g.label,v.rect)));}
 for(const m of [b,c]){const g=C.teachingGeometry(m,s.marks,s.w,s.h,s.marks.indexOf(m)+1);assert.ok(g.label.y>m.rect.y+m.rect.h);assert.equal(g.leader.a.y,m.rect.y+m.rect.h);}
 assert.ok(!C.overlaps(b.label,c.label));assert.equal(JSON.stringify(manual),prior);
 C.setAnnotationVisible(b,false);assert.ok(!C.annotationHasText(b));assert.ok(!C.teachingCallouts(s)?.items.some(q=>q.mark===b));
});

test('an internally invalidated untouched source mark stays source-owned, genuine user edits never resealed',()=>{
 const C=require('../core.js'),m={text:'選取資料',rect:{x:.1,y:.1,w:.2,h:.08},label:{x:.1,y:.2,w:.2,h:.08,safe:true},autoFontSize:true,observed:{source:'source-scoped-ui-state',draft:true}};
 m.observed.batchOriginal=C.teachingSnapshot(m);const old=m.observed.batchOriginal;assert.ok(C.invalidateTeachingLabel(m));assert.notEqual(m.observed.batchOriginal,old);assert.equal(m.observed.batchOriginal,C.teachingSnapshot(m));assert.ok(C.teachingGeometry(m,[m],1000,800,1).automatic);
 const edited={...m,text:'使用者修訂',label:{...m.label,safe:true},observed:{...m.observed}};const source=edited.observed.batchOriginal;assert.ok(C.invalidateTeachingLabel(edited));assert.equal(edited.observed.batchOriginal,source);assert.notEqual(source,C.teachingSnapshot(edited));assert.equal(C.teachingGeometry(edited,[edited],1000,800,1).automatic,false);
});

test('actual narrow source field geometry uses available presentation space for independent named lines, without moving source boxes or creating duplicate captions',()=>{
 const s={w:390,h:844,marks:[{text:'氣體及對應偵測器等資料',rect:{x:.08461538461538462,y:.7014218009478673,w:.8205128205128205,h:.17654028436018956},label:{x:.24,y:.65,w:.51,h:.031,safe:false}},{text:'清空查詢',rect:{x:.7974358974358975,y:.48104265402843605,w:.14358974358974358,h:.052132701421800945},label:{x:.944,y:.481,w:.049,h:.034,safe:false}},{text:'查詢管理',rect:{x:.06,y:.54,w:.88,h:.054},label:{x:.3,y:.6,w:.3,h:.03,safe:true}}].map((m,i)=>({...m,id:'source'+i,autoFontSize:true,fontSize:.035,observed:{draft:true}}))};
 const old=JSON.stringify(s),group=c.teachingCallouts(s,[2,3,4]),side=c.presentationSideCallouts(s,group,.9,.9);assert.equal(side.size,2);assert.equal(JSON.stringify(s),old);for(const [index,x]of side){assert.ok(x.connected&&x.path.length===3);const r=s.marks[index].rect,first=x.path[0],last=x.path.at(-1);assert.ok(first.x===r.x||first.x===r.x+r.w);assert.ok(first.y>=r.y&&first.y<=r.y+r.h);assert.ok(last.x===x.label.x||last.x===x.label.x+x.label.w);assert.ok(x.label.x<0||x.label.x>=1);}
 assert.ok(c.presentationSideCallouts(s,group,0,0).size===0);const html=c.teachingBandHTML(s,group,side);assert.equal((html.match(/氣體及對應偵測器等資料/g)||[]).length,1);assert.match(html,/presentation-side-lines/);assert.match(html,/presentation-side-label/);
});

test('unnumbering an automatically sourced label preserves complete named red callout and proven physical connection',()=>{
 const C=require('../core.js'),s={w:1000,h:600,marks:[.4,.5,.6].map((x,i)=>({id:'m'+i,rect:{x,y:.93,w:.095,h:.06},text:['編輯資料','欄位管理','照片管理'][i],autoFontSize:true,fontSize:.02,observed:{draft:true},label:{x,y:.8,w:.08,h:.05,safe:false,edgeCallout:{x:x+.0475,y:.99}}}))};
 const old=s.marks[1].label;assert.ok(C.setMarkNumber(s.marks[1],'none'));const nums=C.markNumbers(s.marks),g=C.teachingCallouts(s,nums);
 assert.deepEqual(nums,[1,null,2]);const label=g.items.find(v=>v.index===1);assert.ok(label,'turning off just the number must not delete the named annotation');assert.equal(label.text,'欄位管理');assert.equal(label.connected,true);assert.equal(s.marks[1].label,old);assert.match(C.teachingBandHTML(s,g),/欄位管理/);assert.equal(C.teachingGeometry(s.marks[1],s.marks,s.w,s.h,null).badge,null);
 delete s.marks[1].label.edgeCallout;const held=C.teachingCallouts(s,nums).items.find(v=>v.index===1);assert.ok(held&&held.text==='欄位管理');assert.equal(held.connected,false);assert.equal(held.needsReview,true);
});

test('exact retained desktop/mobile gas controls preserve unnumbered labels and point from the correct source box to available presentation side space',()=>{
 const C=require('../core.js'),fixture=require('./fixtures/verified-gas-named-annotation-geometry.json'),surfaces=new Set();
 assert.equal(fixture.sourceOnly,true);assert.equal(fixture.operationAuthority,false);
 for(const record of fixture.records){surfaces.add(record.surface);for(const index of record.indices){const s=C.copy(record),m=s.marks[index],geometry=C.copy({rect:m.rect,label:m.label,font:m.fontSize}),old=C.teachingCallouts(s)?.items.find(v=>v.index===index);assert.ok(old);
  assert.deepEqual(C.setMarkNumberInStep(s,m,'none'),{ok:true,reflow:false});const numbers=C.markNumbers(s.marks),g=C.teachingCallouts(s,numbers),v=g.items.find(q=>q.index===index);assert.ok(v);assert.equal(v.text,m.text);assert.equal(numbers[index],null);assert.deepEqual({rect:m.rect,label:m.label,font:m.fontSize},geometry);assert.ok(C.namedTeachingAnnotation(s,m,index,numbers,g));assert.equal(C.teachingGeometry(m,s.marks,s.w,s.h,null).badge,null);
  const available=1200/Math.min(1200,625*s.w/s.h),side=C.presentationSideCallouts(s,g,(available-1)/2,(available-1)/2);assert.ok(v.connected||side.has(index),'real retained geometry permits an unambiguous presentation connection');
  if(side.has(index)){const a=side.get(index).path[0],r=m.rect;assert.ok(Math.abs(a.x-r.x)<1e-8||Math.abs(a.x-r.x-r.w)<1e-8);assert.ok(a.y>=r.y&&a.y<=r.y+r.h);}
  assert.match(C.teachingBandHTML(s,g,side),new RegExp(m.text.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')));
 }}
 assert.ok(surfaces.has('gas-detector-desktop')&&surfaces.has('gas-detector-mobile')&&surfaces.has('gas-leak-mobile')&&surfaces.has('gas-chemical-mobile'));
});

test('custom numbering preserves user-placed annotation position and font instead of silently reflowing it',()=>{
 const C=require('../core.js'),m={rect:{x:.1,y:.1,w:.1,h:.1},label:{x:.3,y:.3,w:.07,h:.025,safe:true},text:'查詢',fontSize:.025,autoFontSize:false},s={w:1000,h:600,marks:[m]},old=C.copy(m.label);
 const result=C.setMarkNumberInStep(s,m,'custom',123456789);assert.equal(result.ok,true);assert.equal(result.reflow,false);assert.equal(result.needsReview,true);assert.deepEqual(m.label,old);assert.equal(m.fontSize,.025);assert.equal(C.annotationLabelText(s.marks,0),'123456789. 查詢');
});

test('actual desktop and mobile source overlays preserve deliberate readable labels on unrelated management controls, not protected query inputs',()=>{
 const fixture=require('./fixtures/verified-manual-overlay-geometry.json'),B=require('../batch-evidence.js');
 for(const r of fixture.records){const d=c.copy(r.doc),s=d.steps[0],m=s.marks.find(v=>v.id===r.markId),oldRect=c.copy(m.rect),oldFont=m.fontSize;assert.equal(s.sha,r.imageSHA);assert.ok(r.nonblankInkPixels>0);
  const proof=B.manualSourceProtection(d,s,c.validRect);assert.ok(proof.keys.length&&proof.regions.length);assert.ok(!proof.regions.some(v=>c.overlaps(v,r.placement)));
  const result=c.manualLabelPlacement(s,m,r.placement,{...proof,blank:()=>false});assert.equal(result.safe,true);assert.equal(result.known,true);assert.equal(m.label.overlay,true);assert.deepEqual(m.rect,oldRect);assert.equal(m.fontSize,oldFont);assert.equal(m.autoFontSize,undefined);const g=c.teachingGeometry(m,s.marks,s.w,s.h,1);assert.deepEqual(g.label,m.label);assert.equal(g.automatic,false);assert.ok(g.leader||g.badge,'manual source mark still unambiguously identifies its red box');
  const bad=c.manualLabelPlacement(s,m,{...m.rect},{...proof,blank:()=>true});assert.equal(bad.safe,false,'essential marked control cannot be covered even if pixels are white');
  d.steps[1].sha='a'.repeat(64);const stale=B.manualSourceProtection(d,s,c.validRect);assert.deepEqual(stale.keys,[]);const user=c.manualLabelPlacement(s,m,r.placement,{...stale,blank:()=>false});assert.equal(user.safe,true);assert.equal(user.known,false);assert.deepEqual(m.label.manualPlacement.sourceKeys,[]);assert.equal(m.label.localRoute,undefined,'unknown background never fabricates a source-proven line');
 }
});

test('actual gas desktop submit routes locally around enclosing protected control strip without covering it',()=>{
 const f=require('./fixtures/verified-gas-query-adjacent-leader.json'),profile=require('../ui-form-reference-index.json').profiles.find(p=>p.id==='gas-detector-desktop-keyword-dropdown'),state=profile.states.find(s=>s.rawFrames.some(v=>v.sha===f.sourceImageSHA)),s={sha:f.sourceImageSHA,w:f.w,h:f.h,marks:structuredClone(f.marks)};
 assert.ok(state);const m=s.marks.find(v=>v.text==='按「查詢」');assert.equal(m.label.safe,false);
 assert.equal(c.reflowCurrentAutomaticMarks(s,s.marks,()=>false,state.protectedRegions),true);
 for(const v of s.marks)v.observed.batchOriginal=c.teachingSnapshot(v);
 const g=c.teachingGeometry(m,s.marks,s.w,s.h,3);
 assert.ok(g.label&&g.leader?.path&&!g.badge,'full note must remain associated with actual submit, not a remote badge');
 assert.ok(state.protectedRegions.every(r=>!c.overlaps(r,g.label)));
 assert.equal(g.leader.a.x,m.rect.x,'clear side exit from actual button');
 const blocked=structuredClone(f.marks),held={...s,marks:blocked};c.reflowCurrentAutomaticMarks(held,blocked,()=>false,[...state.protectedRegions,{x:0,y:0,w:m.rect.x,h:1}]);
 const h=blocked.find(v=>v.text===m.text);assert.equal(h.label.safe,false,'actual side exit covered by foreign source cannot be routed');
});

test('actual mobile sync footer prefers a shorter source-safe native side route when available',()=>{
 const f=require('./fixtures/verified-gas-chemical-sync-connected-footer.json'),s={sha:f.sourceSHA,w:f.w,h:f.h,marks:structuredClone(f.marks),sourceFunction:structuredClone(f.sourceFunction)},group=c.teachingCallouts(s);
 const item=group.items.find(q=>q.mark.text==='測試資料夾權限入口');assert.ok(item?.connected,'actual previous layout connected the note all the way to footer');
 const side=c.presentationSideCallouts(s,group,f.availableLeft,f.availableRight).get(item.index);
 assert.ok(side?.connected&&side.side&&side.path.length,'use measured source-safe available side, not a far-away connected footer');
 const dist=path=>path.slice(1).reduce((n,p,i)=>n+Math.hypot((p.x-path[i].x)*s.w,(p.y-path[i].y)*s.h),0);
 assert.ok(dist(side.path)<dist([item.a,item.b,item.c]));
 const html=c.teachingBandHTML(s,group,new Map([[item.index,side]]));assert.match(html,/class="presentation-original-side-connector"/,'the superseded footer segment is individually identifiable for responsive visibility');
 const r=item.mark.rect,y=r.y+r.h/2;
 s.sourceFunction.protectedRegions.push({x:0,y:r.y,w:r.x,h:r.h},{x:r.x+r.w,y:r.y,w:1-r.x-r.w,h:r.h});
 assert.ok(!c.presentationSideCallouts(s,group,f.availableLeft,f.availableRight).has(item.index),'foreign occupied direct exits retain the original complete footer instead of crossing controls');
});

test('actual dense radiation source controls place readable notes near corresponding owner, not distant blank content',()=>{
 const frames=require('./fixtures/radiation-local-context-previous-placement.json'),dist=(m,s)=>c.labelConnection(m.rect,m.label,s.w,s.h).distance;
 for(const f of frames){const s=structuredClone(f.step),old=structuredClone(s.marks),essential=s.sourceFunction.placementContext.essentialRegions;assert.equal(c.reflowVerifiedSourceFunctionMarks(s,()=>false),true);const n=c.markNumbers(s.marks);for(const [i,m] of s.marks.entries()){const g=c.teachingGeometry(m,s.marks,s.w,s.h,n[i]);assert.ok(g.label,`${f.device} ${m.text} visible in local context`);assert.equal(c.teachingLabelConflicts(s,m),false,'export preserves the exact collision-free local annotation');assert.ok(essential.every(r=>!c.overlaps(r,g.label)),`${m.text} never covers a current operation owner`);assert.ok(m.label.overlay);assert.ok(!g.leader||g.leader.path?.length===2,'no unnecessary L-shaped route where a direct neighbor can read the action');}
  if(f.device==='desktop'&&f.role==='mapping'){assert.equal(s.marks[0].label.y,s.marks[1].label.y,'first row adjacent fields share actual local annotation lane');assert.equal(s.marks[2].label.y,s.marks[3].label.y,'second row uses the same local lane');assert.ok(dist(s.marks[0],s)<dist(old[0],s),'closer current source association than distant former blank region');}
  if(f.role==='mode'){if(f.device==='desktop'){const actual=require('./fixtures/radiation-export-margin-actual-local-state.json'),first=actual.marks.find(m=>m.text==='選擇月份類型');assert.ok(actual.marks.some(other=>other!==first&&c.overlaps(first.label,other.label,.002)),'former export fixed margin falsely invalidated actual source-correct local placement');assert.equal(c.teachingLabelConflicts(actual,first),false,'actual authored geometry has no collision; export must preserve this local note');const actualOverlap=structuredClone(s);actualOverlap.marks[1].label={...actualOverlap.marks[0].label};assert.equal(c.teachingLabelConflicts(actualOverlap,actualOverlap.marks[0]),true,'real label collision remains held');}if(f.device==='mobile')assert.equal(new Set(s.marks.map(m=>m.fontSize)).size,1,'same full readable font feasible at the same direct association distance');const i=s.marks.findIndex(m=>m.text==='選擇發放模式');assert.ok(dist(s.marks[i],s)<dist(old[i],s),'current mode note directly adjacent instead of down in unrelated record content');assert.equal(c.teachingGeometry(s.marks[i],s.marks,s.w,s.h,n[i]).leader,null,'obvious adjacent mode text needs no leader');}
  const edited=structuredClone(f.step),first=edited.marks[0];first.text='使用者自行改過的註解';const fixed=structuredClone(first);c.reflowVerifiedSourceFunctionMarks(edited,()=>false);assert.deepEqual(first,fixed,'user edited marks stay unchanged');const stale=structuredClone(f.step);stale.sha='a'.repeat(64);assert.equal(c.reflowVerifiedSourceFunctionMarks(stale,()=>false),false,'stale source geometry cannot be used');
 }
});

test('actual retained pair and metric source geometry automatically repairs stale native routes without changing operation ownership',()=>{
 const U=require('../ui-form-reference.js'),profiles=require('../ui-form-reference-index.json').profiles,frames=require('./fixtures/radiation-current-context-legacy-source-marks.json');
 let oldBent=false,expanded=0,pairMarks=0;
 for(const f of frames){const s=structuredClone(f.step),old=structuredClone(s.marks),p=profiles.find(p=>p.id===f.profile),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q?.placementContext);
  s.sourceFunction={source:q.source,sourceCommit:q.sourceCommit,imageSHA:s.sha,placementContext:q.placementContext,placementTargets:q.placementTargets,placementPriorCommit:q.placementPriorCommit,protectedRegions:q.protectedRegions};
  oldBent ||= old.some(m=>m.label?.localRoute?.length>2);
  assert.ok(c.reflowVerifiedSourceFunctionMarks(s,()=>false,f.pairRows),s.sha);
  for(const [i,m] of s.marks.entries()){const original=old[i],g=c.teachingGeometry(m,s.marks,s.w,s.h,i+1);assert.equal(m.id,original.id);if(m.text!==original.text){const migration=q.placementTargets.find(t=>t.text===m.text).sourceTextMigration;assert.equal(migration.priorText,original.text);assert.equal(migration.sourceFrameSHA,s.sha);assert.ok(m.text==='按「處理掃描」'||q.placementTargets.find(t=>t.text===m.text).sourceOwnerRelocation?.proof?.kind==='latest-source-result-row');}assert.ok(g.label&&!c.teachingLabelConflicts(s,m));assert.ok(!g.leader||g.leader.path?.length===2);assert.ok(!m.label.edgeCallout);
   if(m.observed.source==='source-scoped-ui-state'){pairMarks++;assert.equal(m.observed.batchPairKey,original.observed.batchPairKey);assert.equal(m.observed.sourceId,original.observed.sourceId);}
   if(JSON.stringify(m.rect)!==JSON.stringify(original.rect)){const t=q.placementTargets.find(v=>v.text===m.text),owner=t.sourceOwnerExpansion||t.sourceOwnerRelocation;assert.ok([owner.priorRect,...(owner.priorRects||[])].some(r=>JSON.stringify(r)===JSON.stringify(original.rect)));assert.deepEqual(owner.ownerRect,m.rect);expanded++;}
  }
  assert.equal(c.verifiedContextLayoutNeedsRepair(s,f.pairRows),false);
  const edited=structuredClone(f.step);edited.sourceFunction=s.sourceFunction;edited.marks[0].text='自行修改';const keep=structuredClone(edited.marks[0]);c.reflowVerifiedSourceFunctionMarks(edited,()=>false,f.pairRows);assert.deepEqual(edited.marks[0],keep);
  if(f.pairRows.length){const stale=structuredClone(f.step);stale.sourceFunction=s.sourceFunction;const prior=structuredClone(stale.marks);assert.equal(c.reflowVerifiedSourceFunctionMarks(stale,()=>false,f.pairRows.map(r=>({...r,sourceCommit:'a'.repeat(40)}))),false);assert.deepEqual(stale.marks,prior);}
 }
 assert.ok(oldBent,'actual old scan routes were bent and stale');assert.ok(pairMarks&&expanded,'both genuine paired action/result owners and source metric capsules were repaired');
});

test('exact actual newest result owner outranks inline prompt; invisible secondary totals create no red boxes',()=>{
 const U=require('../ui-form-reference.js'),profiles=require('../ui-form-reference-index.json').profiles;
 for(const device of ['desktop','mobile']){
  const relation=profiles.find(p=>p.id==='radiation-armband-'+device),visible=profiles.find(p=>p.id==='radiation-armband-'+device+'-verified-visible-functions');
  for(const t of relation.transitions.slice(0,3)){
   const a=relation.states.find(s=>s.id===t.from).rawFrames[0],state=relation.states.find(s=>s.id===t.to),b=state.rawFrames.at(-1),step=x=>({sha:x.sha,w:x.width,h:x.height}),options={knownBytes:new Set([a.sha,b.sha])},q=U.pair(relation,step(a),step(b),options),g=U.standalone(visible,step(b),options),owner=state.exactResultPresentation.find(x=>x.sourceFrameSHA===b.sha&&x.proof?.kind==='latest-source-result-row'),marks=q.marks.filter(m=>m.imageSHA===b.sha);
   assert.ok(owner&&owner.proof.latestRowOrdinal===1&&owner.proof.sourceFrameSHA===b.sha);assert.deepEqual(marks[0].rect,owner.ownerRect);assert.equal(marks[0].text,owner.text);assert.match(marks[0].instruction,/4\. 掃描紀錄/);assert.match(marks[0].instruction,/最上/);assert.notDeepEqual(marks[0].rect,t.afterMarks[0].rect,'old prompt geometry is not the current latest table result');
   assert.deepEqual(marks.map(m=>[m.text,m.rect]),g.placementTargets.map(m=>[m.text,m.rect]),'current actual result role and editor placement share same source owner');
   assert.equal(marks.length,state.exactResultPresentation.some(x=>x.sourceFrameSHA===b.sha&&x.visible===false)?1:2,'clipped actual secondary total never creates an artificial target');
   assert.equal(U.pair(relation,step(a),step(b),{knownBytes:new Set([a.sha])}),null,'unverified result frame cannot claim actual newest row');
  }
 }
 const p=profiles.find(p=>p.id==='radiation-armband-mobile-verified-visible-functions'),old=p.states.find(s=>s.rawFrames[0].sha.startsWith('c9da644b')),fresh=p.states.find(s=>s.id.startsWith('mobile-edited-code-rescan-latest-result-')),f=old.rawFrames[0],s={sha:f.sha,w:f.width,h:f.height};
 assert.equal(U.standalone(p,s,{knownBytes:new Set([f.sha])}).marks.length,2,'old original source remains independently usable without a new result view');
 const q=U.standalone(p,s,{knownBytes:new Set([f.sha,fresh.rawFrames[0].sha])});assert.deepEqual(q.marks.map(m=>m.text),['快速備註入口']);assert.equal(q.supersededKeys.length,1,'only redundant exact prompt result is superseded by current actual result');
});

test('verified current result wording alone leaves its existing source box and local annotation geometry unchanged',()=>{
 const C=c,profile=require('../ui-form-reference-index.json').profiles.find(p=>p.id==='radiation-armband-desktop-verified-visible-functions'),U=require('../ui-form-reference.js'),f=require('./fixtures/radiation-current-context-legacy-source-marks.json').find(x=>x.device==='desktop'&&x.step.sha.startsWith('89fa859c')),s=structuredClone(f.step),q=U.standalone(profile,s,{knownBytes:new Set([s.sha])});s.sourceFunction={source:q.source,sourceCommit:q.sourceCommit,imageSHA:s.sha,placementContext:q.placementContext,placementTargets:q.placementTargets,placementPriorCommit:q.placementPriorCommit,protectedRegions:q.protectedRegions};
 assert.ok(C.reflowVerifiedSourceFunctionMarks(s,()=>false,f.pairRows));const mark=s.marks.find(m=>m.text.startsWith('最新紀錄')),saved=s.marks.map(C.teachingSnapshot);const target=s.sourceFunction.placementTargets.find(t=>t.text===mark.text);target.instruction='查看最上面一筆的結果欄，核對實際發放紀錄。';assert.equal(C.verifiedContextLayoutNeedsRepair(s,f.pairRows),true);assert.equal(C.reflowVerifiedSourceFunctionMarks(s,()=>false,f.pairRows,{preserveGeometryWhenOnlyInstruction:true}),true);assert.deepEqual(s.marks.map(C.teachingSnapshot),saved,'wording update must not repaint or move already validated local source geometry');assert.equal(mark.observed.sourceInstruction,target.instruction);assert.equal(C.verifiedContextLayoutNeedsRepair(s,f.pairRows),false);
});

test('exact source table headers and all visible record data are essential semantic regions; operation result owns the complete visible row',()=>{
 const U=require('../ui-form-reference.js'),profiles=require('../ui-form-reference-index.json').profiles.filter(p=>/radiation-armband-.*-verified-visible-functions/.test(p.id));let actualRows=0,memberEdits=0;
 for(const profile of profiles)for(const state of profile.states){const f=state.rawFrames[0],s={id:'known',sha:f.sha,w:f.width,h:f.height,marks:[]},q=U.standalone(profile,s,{knownBytes:new Set([f.sha])});if(!q.placementContext?.essentialTableProofs)continue;
  s.sourceFunction={imageSHA:f.sha,source:q.source,sourceCommit:q.sourceCommit,placementContext:q.placementContext,placementTargets:q.placementTargets,protectedRegions:q.protectedRegions};
  const marks=c.applyAutomaticDrafts(s,q.marks,()=>false,{protectedRegions:q.protectedRegions});assert.equal(marks.length,q.marks.length);
  for(const m of marks){const v=q.marks.find(v=>v.key===m.observed.autoDraftKey);m.observed={...m.observed,source:'source-scoped-ui-function',sourceId:q.source,sourceCommit:q.sourceCommit,functionInstruction:v.instruction,functionOriginal:m.text,functionImageSHA:s.sha,functionGeometry:c.teachingSnapshot(m)};}
  for(const [i,m] of marks.entries()){const g=c.teachingGeometry(m,marks,s.w,s.h,i+1);assert.ok(g.label&&!c.teachingLabelConflicts(s,m)&&(!g.leader||g.leader.path?.length===2),state.id+': '+m.text);}if(q.placementTargets.some(v=>v.sourceResultProof?.kind==='source-result-row-visible-segment')){const original=structuredClone(s),plan=c.sourceRowPanelPlan(s);assert.ok(plan&&plan.crop[3]<s.h&&plan.crop[2]<=s.w,state.id+' exact actual table strip removes unrelated background');assert.deepEqual(s,original,'editable original source never replaced');const [x,y,w,h]=plan.crop;for(const t of s.sourceFunction.placementContext.essentialTableProofs)for(const box of [t.headerRect,t.rowRect])assert.ok(box.x*s.w>=x&&box.y*s.h>=y&&(box.x+box.w)*s.w<=x+w&&(box.y+box.h)*s.h<=y+h);assert.ok(c.teachingGeometry(plan.panel.marks[0],plan.panel.marks,w,h,1).label);assert.ok(!c.teachingLabelConflicts(plan.panel,plan.panel.marks[0]));const edited=structuredClone(s);edited.marks[0].text='使用者手動修改';assert.equal(c.sourceRowPanelPlan(edited),null,'manual edit remains full original view');}
  for(const t of q.placementContext.essentialTableProofs){assert.equal(t.sourceFrameSHA,f.sha);for(const r of [t.headerRect,t.rowRect]){assert.ok(q.placementContext.essentialRegions.some(v=>JSON.stringify(v)===JSON.stringify(r)));const fake={rect:{x:.05,y:.05,w:.03,h:.02},label:{...r,safe:true}};assert.ok(c.teachingLabelConflicts(s,fake),'an annotation must never cover a relevant header or row');}}
  const row=q.placementTargets.find(m=>m.sourceResultProof?.kind==='latest-source-result-row'||m.sourceResultProof?.kind==='source-result-row-visible-segment');if(row){actualRows++;assert.deepEqual(row.rect,row.sourceResultProof.sourceTableProof.rowRect);assert.match(row.sourceResultProof.monthType,/^(單|雙)月份$/);assert.ok(row.sourceResultProof.visibleColumnNames.length>0);}if(state.id.includes('edited-note')||state.id.includes('edit-code-entry')||state.id.includes('edited-code-')){if(q.placementTargets.some(m=>m.instruction?.includes('名單')||m.instruction?.includes('條碼')||m.instruction?.includes('備註')))memberEdits++;}
  assert.equal(U.standalone(profile,s,{knownBytes:new Set()}),null,'no guessed row without exact source bytes');
 }
 assert.ok(actualRows>12&&memberEdits>=6);
 const m=profiles.find(x=>x.id.includes('mobile')),base=m.states.flatMap(s=>s.functionGuide.marks).filter(x=>x.sourceResultProof?.kind==='latest-source-result-row');for(const p of base){const proof=p.sourceResultProof,segments=m.states.flatMap(s=>s.functionGuide.marks).filter(x=>x.sourceResultProof?.originalResultFrameSHA===proof.sourceFrameSHA),cols=new Set([...proof.sourceTableProof.visibleColumns,...segments.flatMap(x=>x.sourceResultProof.sourceTableProof.visibleColumns)]);assert.deepEqual([...cols].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i),'all actual mobile record columns present only across real source views');}
});

test('actual mobile mapping retains readable local word wrapping instead of a needless outside connector',()=>{
 const step=structuredClone(require('./fixtures/radiation-readable-local-mapping.json'));c.improveProjectedSourceLabels(step);
 for(const [i,m] of step.marks.entries())assert.ok(c.labelWordsFit(c.annotationLabelText(step.marks,i),step.w,c.markFontSize(m,step.w)*step.w,m.label.w));
 assert.equal(c.presentationSideCallouts(step,c.teachingCallouts(step),2,2).size,0,'extra slide whitespace does not justify moving already-readable local text away');
});

test('actual scan row distinguishes current period from selected issue/return barcode column',()=>{
 const profiles=require('../ui-form-reference-index.json').profiles.filter(p=>/radiation-armband-.*verified-visible/.test(p.id)),proofs=profiles.flatMap(p=>p.states.flatMap(s=>s.functionGuide.marks)).filter(m=>m.sourceResultProof?.kind==='latest-source-result-row');assert.equal(proofs.length,12);
 for(const m of proofs){const q=m.sourceResultProof,expected=q.mode==='發放'?q.monthType:q.monthType==='單月份'?'雙月份':'單月份';assert.equal(q.sourceBarcodeType,expected);assert.equal(q.sourceBarcodePolicy.basis,'exact-current-period-and-action-source-column');assert.match(q.sourceBarcodePolicy.sourcePolicySHA,/^[a-f0-9]{64}$/);assert.ok(m.instruction.includes('本期'+q.monthType)&&m.instruction.includes('用'+expected+'條碼'));if(q.mode==='繳回'){assert.equal(q.barcode,'LAB-D-Z91');assert.equal(expected,'雙月份');assert.ok(m.instruction.includes('繳回上期'));}else{assert.ok(q.barcode.startsWith('LAB-S-'));assert.equal(expected,'單月份');}}
});
