const test=require('node:test'),assert=require('node:assert/strict'),C=require('../core.js'),G=require('../guide-action-reference.js'),R=require('../photo-reference.js'),M=require('../operation-memory.js');
const hash=n=>n.toString(16).padStart(64,'0'),rect={x:.1,y:.1,w:.2,h:.2};
test('local lexicon and backup retain every valid term beyond former text/row bounds',()=>{
 const lines=Array.from({length:100001},(_,i)=>'Technical source label '+i+' = 核准技術名稱'+i).join('\n');
 assert.ok(lines.length>4000000);const terms=C.importTerms(lines);assert.equal(terms.length,100001);
 const d=C.fresh();d.lexicon=terms;assert.deepEqual(C.validate(d).lexicon,terms);
 const long='source '.repeat(40).trim();assert.equal(C.importTerms(long+' = 正確')[0].source,long);
 assert.throws(()=>C.validate({...d,lexicon:[{source:'',target:'正確',scope:'yes',origin:'user'}]}));
});
test('exact guide imports retain 2501 records and actual large current frame/long labels',()=>{
 const rec=i=>({sourceId:'verified',sourceCommit:'a'.repeat(40),guideSHA:hash(1),receiptSHA:hash(2),step:i+1,sourceAction:'操作'.repeat(500),observedResult:'正確結果',verification:'existing-guide-actual-source-reviewed',
 before:{rawSHA:hash(10000+i*2),width:16001,height:200,caption:'原圖',marks:[{kind:'control',text:'控制'.repeat(90),pixelRect:[15990,0,10,3]}]},after:{rawSHA:hash(10001+i*2),width:16001,height:200,caption:'結果',marks:[]}});
 const data={schema:'sop-exact-guide-action-reference-v1',records:Array.from({length:2501},(_,i)=>rec(i))};assert.deepEqual(G.read(data),data);
 assert.throws(()=>G.read({...data,records:[rec(0),rec(0)]}));const bad=rec(0);bad.before.marks[0].pixelRect=[16001,0,1,2];assert.throws(()=>G.read({...data,records:[bad]}));
});
test('source metadata admits large inventories with exact source-only roles and rejects false page counts',()=>{
 const page=i=>({page:i+1,nativeMemberCount:0,nativeSourceSHA:hash(5),steps:[],captions:[],assetStatus:'not-in-retained-inventory',assets:[]});
 const doc=i=>({sourceId:'source-'+i,sourceSHA:hash(i+1),sourceBytes:2147483649,pageCount:i===0?5001:1,sourceCaptureSHA:hash(400),pages:Array.from({length:i===0?5001:1},(_,j)=>page(j))});
 const idx={schema:'sop-manual-source-metadata-v1',sourceOnly:true,semanticAuthority:false,paintAuthority:false,docs:Array.from({length:251},(_,i)=>doc(i))};
 const value={schema:'sop-photo-reference-v1',records:[],sourceIndex:idx};assert.deepEqual(R.readBundle(value),value);
 assert.throws(()=>R.readBundle({...value,sourceIndex:{...idx,docs:[{...doc(1),pageCount:2}]}}));
});
test('memory preserves long confirmed content and all exact source evidence without weakening confirmation',()=>{
 const store=new Map(),m=M.open({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}),draft={source:{kind:'user',id:'x'.repeat(161),version:'1',evidence:Array.from({length:21},(_,i)=>hash(i+1))},before:{sha:hash(30),width:1,height:1},after:{sha:hash(31),width:1,height:1},action:'動'.repeat(100001),result:'完成'};
 assert.throws(()=>m.confirm(draft));const q=m.confirm(draft,{confirmed:true});assert.equal(q.action,draft.action);assert.deepEqual(q.source.evidence,draft.source.evidence);assert.equal(m.lookup(draft).status,'confirmed');
});
test('backup and OCR do not lose valid current evidence or dismissed keys due to counts',()=>{
 const d=C.fresh(),s=C.addStep(d,{sha:hash(1),data:'data:image/png;base64,AAAA',w:390,h:664}).step;s.dismissedAutoDraftKeys=Array.from({length:1001},(_,i)=>'key-'+i);const candidates=Array.from({length:5001},(_,i)=>({text:'row '+i,rect,confidence:.9}));C.saveOCRReading(s,'recipe',candidates);assert.equal(s.ocrReading.candidates.length,5001);assert.deepEqual(C.validate(d),d);
});
test('actual UI reference import accepts valid JSON over former 8MB and still rejects invalid schema',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),src=fs.readFileSync(require.resolve('../app.js'),'utf8'),begin=src.indexOf("$('photo-reference-file').onchange="),end=src.indexOf(";$('ai-host-connect')",begin),handler={};
 assert.ok(begin>=0&&end>begin);
 const doc={},messages=[],ctx={$:()=>handler,R,doc,cancelLocalVLM(){},historyPush(){},changed(){},toast:t=>messages.push(t)};
 vm.runInNewContext(src.slice(begin,end),ctx);
 const data={schema:'sop-photo-reference-v1',records:[],sourceIndex:{schema:'sop-manual-source-metadata-v1',sourceOnly:true,semanticAuthority:false,paintAuthority:false,docs:[{sourceId:'large source',sourceSHA:hash(1),sourceCaptureSHA:hash(2),sourceBytes:1,pageCount:1,pages:[{page:1,nativeMemberCount:0,nativeSourceSHA:hash(3),steps:[],captions:[],assetStatus:'not-in-retained-inventory',assets:[]}]}]}};
 const content=JSON.stringify(data)+' '.repeat(8000001);
 await handler.onchange({target:{files:[{size:Buffer.byteLength(content),text:async()=>content}]}});
 assert.deepEqual(JSON.parse(JSON.stringify(doc.photoReferences)),data);assert.match(messages.at(-1),/已匯入/);
 await handler.onchange({target:{files:[{size:2,text:async()=>'{}'}]}});assert.match(messages.at(-1),/格式/);assert.deepEqual(JSON.parse(JSON.stringify(doc.photoReferences)),data);
});
test('source-only photo inventory and local references retain all records beyond old independent limits',()=>{
 const asset=i=>({operatorIndex:i,ref:null,width:1,height:1,box:null,decodedRGBASHA:hash(i+1)});
 const page={page:1,nativeMemberCount:0,nativeSourceSHA:hash(1),steps:[],captions:[],assetStatus:'source-inventory-only',sourceInventorySHA:hash(2),assets:Array.from({length:60001},(_,i)=>asset(i))};
 const value={schema:'sop-photo-reference-v1',records:[],sourceIndex:{schema:'sop-manual-source-metadata-v1',sourceOnly:true,semanticAuthority:false,paintAuthority:false,docs:[{sourceId:'multi asset',sourceSHA:hash(3),sourceCaptureSHA:hash(4),sourceBytes:1,pageCount:1,pages:[page]}]}};
 assert.equal(R.readBundle(value).sourceIndex.docs[0].pages[0].assets.length,60001);
 const feature={recipe:'sop-photo-feature-v1',dhash:'0'.repeat(32),hist:[10000,...Array(63).fill(0)],grid:Array(48).fill(0),aspect:1000,dark:10000,mean:0},photo=(n,figure)=>({assetSHA:hash(n),figure,sourceCaption:'original photo',feature:{...feature,assetSHA:hash(n)}});
 const records=Array.from({length:2501},(_,i)=>({sourceId:'verified manual',sourceSHA:hash(5),page:i+1,step:1,verification:'manufacturer-source-reviewed',sourceAction:'source instruction',suggestedActionZh:'正確',translationVerification:'reviewed',before:photo(1,1),after:photo(2,2)}));
 assert.equal(R.readBundle({schema:value.schema,records}).records.length,2501);assert.throws(()=>R.readBundle({schema:value.schema,records:[records[0],records[0]]}));
});
