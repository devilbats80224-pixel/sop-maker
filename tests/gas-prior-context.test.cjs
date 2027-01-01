const assert=require('node:assert/strict'),test=require('node:test'),C=require('../core.js'),U=require('../ui-form-reference.js'),profiles=require('../ui-form-reference-index.json').profiles,frames=require('./fixtures/gas-prior-context-actual-marks.json');
const scope=/^gas-(?:detector-(?:desktop|mobile)-(?:verified-visible-functions|keyword-dropdown)|chemical-(?:desktop|mobile)-verified-visible-functions)$/u;
test('exact retained gas source only equips current typed owner contexts and preserves all source targets',()=>{
 const relevant=profiles.filter(p=>scope.test(p.id));assert.equal(relevant.length,6);
 for(const p of relevant)for(const s of p.states){
  const f=s.rawFrames[0],q=U.standalone(p,{sha:f.sha,w:f.width,h:f.height},{knownBytes:new Set([f.sha])});
  assert.ok(q?.placementContext,p.id+'/'+s.id);assert.equal(q.placementContext.sourceReceiptSHA,s.sourceReceiptSHA);assert.ok(q.placementContext.essentialRegions.every(C.validRect));
  assert.deepEqual(q.placementTargets.map(x=>[x.text,x.rect]),s.functionGuide.marks.map(x=>[x.text,x.rect]));
  for(const m of q.placementTargets)assert.ok(q.placementContext.essentialRegions.some(x=>JSON.stringify(x)===JSON.stringify(m.rect)),'authentic owner coverage');
  assert.equal(U.standalone(p,{sha:f.sha,w:f.width,h:f.height},{knownBytes:new Set()}),null,'unverified source bytes held');
  assert.equal(U.standalone(p,{sha:'a'.repeat(64),w:f.width,h:f.height},{knownBytes:new Set(['a'.repeat(64)])}),null,'foreign source held');
  if(p.id.endsWith('keyword-dropdown')){const tr=p.transitions[0],marks=s.id===tr.from?tr.beforeMarks:tr.afterMarks;assert.deepEqual(q.placementTargets.map(x=>[x.text,x.rect]),marks.map(x=>[x.text,x.rect]));}
 }
});
test('actual retained gas source marks reflow without semantic or identity mutation',()=>{
 for(const f of frames){
  const s=structuredClone(f.step),old=structuredClone(s.marks),p=profiles.find(p=>p.id===f.profile),q=U.standalone(p,s,{knownBytes:new Set([s.sha])});assert.ok(q?.placementContext,f.profile+'/'+f.state);
  s.sourceFunction={source:q.source,sourceCommit:q.sourceCommit,imageSHA:s.sha,placementContext:q.placementContext,placementTargets:q.placementTargets,protectedRegions:q.protectedRegions};
  assert.equal(C.reflowVerifiedSourceFunctionMarks(s,()=>false,f.pairRows),true);
  const numbers=C.markNumbers(s.marks);
  for(const [i,m] of s.marks.entries()){
   assert.equal(m.id,old[i].id);assert.equal(m.text,old[i].text);assert.deepEqual(m.rect,old[i].rect);assert.equal(m.observed.sourceId,old[i].observed.sourceId);
   const g=C.teachingGeometry(m,s.marks,s.w,s.h,numbers[i]);assert.ok(g.label&&!C.teachingLabelConflicts(s,m),f.profile+'/'+f.state+' '+m.text);assert.ok(!g.leader||g.leader.path?.length===2);assert.ok(!m.label.edgeCallout);
  }
  const edited=structuredClone(f.step);edited.sourceFunction=s.sourceFunction;edited.marks[0].text='使用者自行更正的註解';const keep=structuredClone(edited.marks[0]);C.reflowVerifiedSourceFunctionMarks(edited,()=>false,f.pairRows);assert.deepEqual(edited.marks[0],keep);
  if(f.pairRows.length){const stale=structuredClone(f.step);stale.sourceFunction=s.sourceFunction;assert.equal(C.reflowVerifiedSourceFunctionMarks(stale,()=>false,f.pairRows.map(r=>({...r,sourceCommit:'a'.repeat(40)}))),false);assert.deepEqual(stale.marks,f.step.marks);}
 }
});

test('three actual restored-source results are exact status owners, not evidence of real gas or workplace operations',()=>{
 const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),receiptPath=path.join(__dirname,'fixtures/gas-current-restore-source-metadata.json'),receiptBytes=fs.readFileSync(receiptPath),receipt=JSON.parse(receiptBytes),receiptSHA=crypto.createHash('sha256').update(receiptBytes).digest('hex');
 assert.equal(receipt.syntheticOnly,true);assert.equal(receipt.physicalOperationAuthority,false);assert.equal(receipt.externalRequests,0);
 for(const f of receipt.frames){
  const p=profiles.find(p=>p.id===f.profile),s=p.states.find(s=>s.id===f.state);assert.ok(s);assert.equal(s.sourceReceiptSHA,receiptSHA);assert.equal(p.sourceSHA,f.sourceSHA);
  const step={sha:f.rawFrameSHA,w:f.width,h:f.height},q=U.standalone(p,step,{knownBytes:new Set([step.sha])});assert.deepEqual(q.marks.map(x=>[x.text,x.rect,x.kind]),[[f.mark.text,f.mark.rect,'status']]);assert.deepEqual(q.placementContext.essentialRegions,f.essentialRegions);
  assert.match(q.marks[0].instruction,/隔離/u);assert.equal(U.standalone(p,step,{knownBytes:new Set()}),null);
  if(f.profile.includes('detector')){assert.equal(f.details.nativeChooserEvent,true);assert.equal(f.details.filenameBound,true);assert.equal(f.details.nativePickerScreenshotAvailable,false);assert.match(q.marks[0].instruction,/不是真實氣體偵測資料/u);}
  else{assert.equal(f.details.sameSyntheticEmployeeCount,4);assert.equal(f.details.sameSyntheticOrderCount,1);assert.match(q.marks[0].instruction,/未覆蓋任何正式資料/u);}
 }
});

test('exact retained synthetic gas controls recover natural typography in actual continuation or available side room',()=>{
 const dense=require('./fixtures/gas-readable-current-synthetic-layout.json');
 for(const f of dense)for(const [partIndex,part] of f.parts.entries()){
  const s=structuredClone(f.step);s.marks=s.marks.filter((m,i)=>part.includes(i));
  const original=structuredClone(s),old=s.marks.map(m=>({font:m.fontSize*s.w,width:m.label.w*s.w})),preferred=Math.max(...old.map(m=>m.font),Math.max(22,s.w*.026));
  C.improveProjectedSourceLabels?.(s);
  const p=f.nativeProjection[partIndex],side=C.presentationSideCallouts(s,C.teachingCallouts(s),(p.xEMU-p.columnLeftEMU)/p.widthEMU,(p.columnRightEMU-p.xEMU-p.widthEMU)/p.widthEMU),numbers=C.markNumbers(s.marks);
  s.marks.forEach((m,i)=>{
   assert.deepEqual(m.rect,original.marks[i].rect);assert.equal(m.text,original.marks[i].text);assert.equal(m.id,original.marks[i].id);
   const text=C.annotationLabelText(s.marks,i,numbers),g=C.teachingGeometry(m,s.marks,s.w,s.h,numbers[i]),projected=side.get(i),actual=projected?C.labelSize(text,s.w,s.h,{fontSize:projected.font},projected.label.w):C.labelSize(text,s.w,s.h,m,g.label?.w),natural=C.labelSize(text,s.w,s.h,{fontSize:preferred/s.w});
   assert.ok(actual.font>=preferred-Number.EPSILON*preferred, f.surface+'/'+m.text+' retains actual preferred type');
   assert.ok(actual.wrapped<=natural.wrapped||C.labelWordsFit(text,s.w,actual.font,actual.w),f.surface+'/'+m.text+' readable natural words, not a one-glyph strip or forced one-line label');
   if(projected){assert.equal(projected.optionalLocal,true);assert.ok(projected.path[0].y>=m.rect.y&&projected.path[0].y<=m.rect.y+m.rect.h);assert.ok(projected.path[0].x===m.rect.x||projected.path[0].x===m.rect.x+m.rect.w);assert.equal(projected.path.at(-1).x,projected.label.x<0?projected.label.x+projected.label.w:projected.label.x);assert.ok(projected.label.x>=1||projected.label.x+projected.label.w<=0);}
   else{assert.ok(g.label&&!C.teachingLabelConflicts(s,m));assert.ok(!g.leader||g.leader.path.length===2);}
  });
  const noRoom=C.presentationSideCallouts(s,C.teachingCallouts(s),0,0);assert.equal(noRoom.size,0);
  const foreign=structuredClone(s);foreign.sha='f'.repeat(64);assert.equal(C.presentationSideCallouts(foreign,null,2,2).size,0);assert.equal(C.improveProjectedSourceLabels?.(foreign)??false,false);
  const edited=structuredClone(original);edited.marks[0].text='使用者自行改字';const before=structuredClone(edited.marks[0]);C.improveProjectedSourceLabels?.(edited);assert.deepEqual(edited.marks[0],before);assert.equal(C.presentationSideCallouts(edited,null,2,2).has(0),false);
 }
});
