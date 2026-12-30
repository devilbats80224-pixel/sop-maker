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
