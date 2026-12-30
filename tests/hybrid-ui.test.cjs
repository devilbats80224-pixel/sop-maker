const test=require('node:test'),assert=require('node:assert/strict'),V=require('../local-vlm.js');
const A='a'.repeat(64),B='b'.repeat(64),r={x:.1,y:.2,w:.25,h:.08},result={x:.1,y:.5,w:.7,h:.1};
const anchors=['資料管理','匯出文件','查詢結果'].map((text,i)=>({text,confidence:.98,rect:{x:.5,y:.08+i*.15,w:.18,h:.04}}));
const frame=(sha,rows)=>({sha,w:1000,h:800,ocrReading:{imageSHA:sha,candidates:rows}});
const a=frame(A,[...anchors,{text:'輸入名稱',rect:r,confidence:.99}]),b=frame(B,[...anchors,{text:'ABC123',rect:r,confidence:.99}]);
const option=(kind,sha,rect,key,extras={})=>({kind,imageSHA:sha,key,rect,text:key,evidence:'state-change',physicalControl:true,...extras});
const make=(a,b,p)=>V.makeOptions(a,b,p);
const plane=(sha,region)=>{const w=100,h=80,rgba=new Uint8Array(w*h*4).fill(255);if(region)for(let y=Math.floor(region.y*h);y<Math.ceil((region.y+region.h)*h);y++)for(let x=Math.floor(region.x*w);x<Math.ceil((region.x+region.w)*w);x++)rgba.fill(0,(y*w+x)*4,(y*w+x)*4+3);return {sha,w,h,sourceW:1000,sourceH:800,rgba};};
test('unique real bounded input with exact moved text and local pixel change is UI evidence, not VLM',()=>{const options=make(a,b,[option('input',A,r,'輸入 ABC123')]);assert.equal(V.verifiedUIRoute({before:a,after:b,options,left:plane(A),right:plane(B,r)}).kind,'verified-ui');});
test('same-size photographs, unchanged pixels, stale SHA, competing controls and unproven result stay VLM',()=>{const options=make(a,b,[option('input',A,r,'輸入 ABC123')]);for(const data of [{before:a,after:b,options,left:plane(A),right:plane(B)},{before:a,after:b,options,left:plane(B),right:plane(A,r)},{before:frame(A,[]),after:frame(B,[]),options,left:plane(A),right:plane(B,r)},{before:a,after:b,options:[...options,...options],left:plane(A),right:plane(B,r)}])assert.equal(V.verifiedUIRoute(data).kind,'vlm');});
test('localized new physical result and one distinct control yield a reviewable UI transition; OCR fluctuations alone never count',()=>{const options=make(a,b,[option('control',A,r,'按查詢'),option('status',B,result,'新結果',{observedText:'ABC123 結果資料'})]);assert.equal(V.verifiedUIRoute({before:a,after:b,options,left:plane(A),right:plane(B,result)}).kind,'verified-ui');assert.equal(V.verifiedUIRoute({before:a,after:b,options,left:plane(A),right:plane(B,r)}).kind,'vlm');});
test('same equipment model and edition approved terminology only; unreviewed or foreign evidence never becomes instruction',()=>{
 const r={sourceSHA:A,page:1,sourceText:'Chamber',targetText:'腔室',scope:{model:'Tool A',edition:'2025'},verification:'reviewed'};
 assert.deepEqual(V.lookupApprovedRelations([r,{...r,verification:'draft'},{...r,scope:{model:'Tool B',edition:'2025'}}],{model:'Tool A',edition:'2025',terms:['Chamber']}),[r]);assert.deepEqual(V.lookupApprovedRelations([r],{model:'Tool A',edition:'2026',terms:['Chamber']}),[]);assert.deepEqual(V.lookupApprovedRelations([r],{terms:['Chamber']}),[]);
});
test('already filled generic field uses stable neighboring label and new literal, not a fixed application name',()=>{
 const label={text:'報告編號',confidence:.99,rect:{x:.02,y:.20,w:.06,h:.03}},old={text:'ABC123',confidence:.99,rect:{x:.12,y:.22,w:.12,h:.03}},next={text:'XYZ456',confidence:.99,rect:{x:.12,y:.22,w:.12,h:.03}};
 const a=frame(A,[...anchors,label,old]),b=frame(B,[...anchors,label,next]);const a1=V.verifiedPairFieldEdit(a,b,()=>r);assert.equal(a1.length,1);assert.match(a1[0].text,/報告編號.*XYZ456/);assert.equal(V.verifiedPairFieldEdit(a,b,()=>null).length,0);assert.equal(V.verifiedPairFieldEdit(a,frame(B,[...anchors,next]),()=>r).length,0);
});
test('noisy merged text is repaired from two bounded original regions; an out-of-region claim or uncertain literal cannot be accepted',()=>{
 const plan={field:r,label:{x:.02,y:.20,w:.06,h:.03},value:{x:.12,y:.22,w:.12,h:.03},key:A+':field-repair'};
 const label=[{text:'報告編號',confidence:.95,rect:plan.label}],value=[{text:'XYZ456',confidence:.92,rect:plan.value}];
 const accepted=V.admitFieldEditRepair(a,b,plan,label,value);assert.equal(accepted.text,'將報告編號欄位設為 XYZ456（後一張畫面顯示此值）');
 assert.equal(V.admitFieldEditRepair(a,b,plan,label,[{...value[0],rect:{x:.8,y:.8,w:.1,h:.1}}]),null);assert.equal(V.admitFieldEditRepair(a,b,plan,label,[{...value[0],confidence:.51}]),null);
});
