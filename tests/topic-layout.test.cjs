const {test}=require('node:test'),assert=require('node:assert/strict');const T=require('../topic-layout.js');
const image=(id,w=1280,h=800)=>({id,sha:id,w,h,title:id,marks:[]});
const pair=(a,b,source,status='guide-reference',action='開啟選取視窗',result='顯示可選文件')=>({key:a.id+'>'+b.id,beforeId:a.id,afterId:b.id,source,status,kind:status==='held'?'generic':'guide',basis:source,action,result});
test('groups true compatible contiguous evidence, preserves uncertain separate',()=>{
 const a=image('a'),b=image('b'),c=image('c'),d=image('d'),e=image('e');const doc={steps:[a,b,c,d,e],batchReview:[pair(a,b,'same-site'),pair(b,c,'same-site'),pair(c,d,'','held','','無可確認結果'),pair(d,e,'different-site')]};
 const topics=T.draftTopics(doc);assert.equal(topics.length,3);assert.deepEqual(topics[0].imageIds,['a','b','c']);assert.equal(topics[0].steps.length,2);assert.equal(topics[1].status,'review');assert.deepEqual(topics[1].imageIds,['c','d']);assert.equal(topics[1].steps[0].action,'');assert.deepEqual(topics[2].imageIds,['d','e']);
});
test('unknown physical pair remains distinct, no procedure invented',()=>{
 const a=image('a'),b=image('b');const topics=T.draftTopics({steps:[a,b],batchReview:[pair(a,b,'exact-manual','photo-reference','使用指定工具','僅方法參考')]});
 assert.equal(topics[0].status,'reference');assert.match(topics[0].steps[0].result,/非現場動作/);assert.equal(topics[0].steps[0].action,'使用指定工具');
});
test('edits survive regeneration only for identical source and adjacency',()=>{
 const a=image('a'),b=image('b'),doc={steps:[a,b],batchReview:[pair(a,b,'x')]};let t=T.draftTopics(doc);t[0].title='自己修正標題';t[0].edited=true;
 assert.equal(T.draftTopics({...doc,topicDrafts:t})[0].title,'自己修正標題');doc.batchReview[0].basis='changed';assert.notEqual(T.draftTopics({...doc,topicDrafts:t})[0].title,'自己修正標題');
});
test('real supplied font measurement splits dense images and wrapped long instructions without omitting or renumbering',()=>{
 const images=[image('a'),image('b'),image('c'),image('d')];const topic={title:'同一流程',imageIds:images.map(s=>s.id),steps:[{number:1,action:'非常長的操作文字'.repeat(25),result:'保留所有條件',imageIds:['a','b']},{number:2,action:'完成第二段操作',result:'顯示結果',imageIds:['c','d']}]};
 const measure=(text,width)=>Math.ceil(Array.from(text).length/(width/10))*18;
 const pages=T.planPages(topic,images,{width:1180,height:780,measure});
 assert.deepEqual([...new Set(pages.flatMap(p=>p.images.map(x=>x.id)))],['a','b','c','d']);assert.deepEqual([...new Set(pages.flatMap(p=>p.steps.map(x=>x.number)))],[1,2]);assert.ok(pages.every(p=>!p.overflow&&p.images.every(x=>x.width>0&&x.height>0)));assert.ok(pages.flatMap(p=>p.steps).some(x=>x.action===topic.steps[0].action));
});
test('annotation numbering is derived from stable mark identity and current row order, not copied text',()=>{
 const a=image('a');a.marks=[{id:'first',text:'原動作',rect:{x:.1,y:.1,w:.1,h:.1}},{id:'second',text:'原結果',rect:{x:.2,y:.2,w:.1,h:.1}},{id:'hidden',text:'不顯示文字',rect:{x:.3,y:.3,w:.1,h:.1},annotationVisible:false}];
 const topic={key:'x',imageIds:['a'],steps:[]},doc={steps:[a]},first=T.topicMedia(topic,doc)[0].marks;
 const geometry=Object.fromEntries(first.map(m=>[m.id,[m.text,m.rect]]));assert.deepEqual(first.map(m=>[m.id,m.topicNumber]),[['first',1],['second',2],['hidden',null]]);
 a.marks=[a.marks[1],a.marks[0],a.marks[2]];const next=T.topicMedia(topic,doc)[0].marks;
 assert.deepEqual(next.map(m=>[m.id,m.topicNumber]),[['second',1],['first',2],['hidden',null]]);
 assert.deepEqual(Object.fromEntries(next.map(m=>[m.id,[m.text,m.rect]])),geometry);
 const pages=T.exportPlan(topic,doc,{measure:(t,w)=>Math.ceil(t.length/(w/10))*18});assert.deepEqual(pages.flatMap(p=>p.steps).filter(x=>x.number>0).map(x=>[x.number,x.action]),[[1,'原結果'],[2,'原動作']]);
});

test('topic layout uses canonical auto, duplicate custom and no number with stable IDs',()=>{
 const a=image('a'),b=image('b');a.marks=[{id:'auto',text:'第一控制'},{id:'manual',numberMode:'custom',customNumber:7,text:'手動標號'},{id:'plain',numberMode:'none',text:'單純說明'},{id:'arrow',kind:'arrow',numberMode:'none',annotationVisible:false,text:''}];b.marks=[{id:'same-num',numberMode:'custom',customNumber:7,text:'另一功能'}];
 const topic={key:'x',imageIds:['a','b'],steps:[]},doc={steps:[a,b]},media=T.topicMedia(topic,doc);
 assert.deepEqual(media.flatMap(s=>s.marks.map(m=>[m.topicMarkId,m.topicNumber])),[['a:auto',1],['a:manual',7],['a:plain',null],['a:arrow',null],['b:same-num',7]]);
 const pages=T.exportPlan(topic,doc,{width:1200,height:700,measure:t=>20});const rows=pages.flatMap(p=>p.steps).filter(r=>r.markId);
 assert.deepEqual(new Set(rows.map(r=>r.markId)),new Set(['a:auto','a:manual','a:plain','b:same-num']));
 assert.equal(rows.find(r=>r.markId==='a:plain').number,null);
 assert.ok(pages.flatMap(p=>p.media).some(m=>m.step.marks.some(x=>x.id==='arrow'&&x.topicNumber===null)));
});

test('untrusted stored or externally supplied stale projection fields never become exported numbering',()=>{
 const C=require('../core.js'),m={id:'one',numberMode:'auto',text:'原文',topicNumber:'invalid stale field',rect:{x:.1,y:.1,w:.1,h:.1},label:null};
 const a={...image('a'),data:'data:image/png;base64,AA==',kind:'image',note:'',marks:[m]};
 globalThis.SopTopicLayout=T;try{const html=C.exportHTML({title:'手冊',steps:[a]});assert.doesNotMatch(html,/invalid stale field/);assert.match(html,/>1\.<\/span>/);assert.equal(T.projectionNumber(m),undefined);const projected=T.topicMedia({imageIds:['a'],steps:[]},{steps:[a]})[0].marks[0];assert.equal(T.projectionNumber(projected),1);}finally{delete globalThis.SopTopicLayout;}
});

test('edited stale mark and manual note survive topic splitting/export with uncertainty, not duplicate auto text',()=>{
 const a=image('a'),b=image('b'),c=image('c');a.marks=[{id:'manual-stale',text:'使用者保留編輯',observed:{batchPairKey:'old:a>b',contextStale:true}}];a.note='原手填補充\n已知來源';a.batchSourceNotes=[{key:'new',segment:'\n已知來源'}];a.batchEditedStale=true;
 const doc={steps:[b,a,c],batchReview:[pair(b,a,'one'),pair(a,c,'two')]},topics=T.draftTopics(doc),rows=topics.flatMap(t=>T.exportPlan(t,doc,{width:1200,height:700,measure:()=>20}).flatMap(p=>p.steps));
 const retained=rows.filter(r=>r.action==='使用者保留編輯');assert.ok(retained.length>=1);assert.ok(retained.some(r=>r.result.includes('原圖片順序已變更')));assert.equal(topics.filter(t=>T.topicMedia(t,doc).some(s=>s.marks.some(m=>m.id==='manual-stale'))).length,1);
 assert.ok(rows.some(r=>r.action==='原手填補充'&&r.result.includes('請核對')));assert.ok(rows.every(r=>!r.action.includes('已知來源')));
});
test('single original photo comparison is exported as one source-reference explanation, not dropped or numbered as a manual action',()=>{const a=image('comparison',640,480);a.sha='a'.repeat(64);a.title='操作畫面';a.note='原廠同圖比較；不代表現場已執行';a.batchSourceNotes=[{key:JSON.stringify(['photo-observation',a.id,a.sha]),segment:a.note}];const doc={steps:[a],batchReview:[]},topics=T.draftTopics(doc);assert.equal(topics.length,1);assert.equal(topics[0].status,'reference');assert.equal(topics[0].title,'原廠照片比較');const pages=T.exportPlan(topics[0],doc,{width:1100,height:750,measure:()=>20}),rows=pages.flatMap(p=>p.steps);assert.equal(rows.filter(r=>r.rowId==='observation:'+a.id).length,1);assert.equal(rows.find(r=>r.rowId==='observation:'+a.id).number,null);assert.ok(rows.some(r=>r.action===a.note&&!r.result));});
test('source observation restrictions stay unnumbered in the dedicated model-bound page explanation',()=>{const a=image('constraint',640,480);a.sha='d'.repeat(64);a.title='操作畫面';a.note='原廠單張照片用途與限制參考（僅限 AMAT Producer）：300 mil，禁止刷洗凸起外緣，不能用於其他機型。';a.batchSourceNotes=[{key:JSON.stringify(['photo-observation',a.id,a.sha]),segment:a.note}];const doc={steps:[a],batchReview:[]},topic=T.draftTopics(doc)[0],rows=T.exportPlan(topic,doc,{width:1100,height:750,measure:()=>20}).flatMap(p=>p.steps);assert.equal(topic.title,'原廠照片用途與限制');assert.equal(topic.status,'reference');assert.equal(rows.filter(r=>r.action===a.note).length,1);assert.equal(rows.find(r=>r.action===a.note).number,null);});
test('actual observed result explanation belongs to its own screenshot without repeating the action',()=>{
 const a=image('a'),b=image('b'),key='a>b',mark=(id,text,role)=>{const m={id,text,rect:{x:.1,y:.1,w:.1,h:.1},label:{x:.25,y:.1,w:.1,h:.1},observed:{source:'source-scoped-ui-state',batchPairKey:key,topicRole:role}};m.observed.batchOriginal=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});return m;};a.marks=[mark('click','適合整頁','control')];b.marks=[mark('result','已調整整頁檢視','status')];const doc={steps:[a,b],batchReview:[pair(a,b,'known-source','evidence-draft','按適合整頁調整同一份文件。','同一份 PDF 整頁範圍完整位於畫面中。')]};const topic=T.draftTopics(doc)[0],plan=T.exportPlan(topic,doc,{width:1120,height:800,measure:()=>20}),rows=plan.flatMap(x=>x.steps);assert.equal(rows.find(r=>r.markId==='a:click').action,'按適合整頁調整同一份文件。');assert.equal(rows.find(r=>r.markId==='a:click').result,'');assert.equal(rows.find(r=>r.markId==='b:result').result,'同一份 PDF 整頁範圍完整位於畫面中。');assert.equal(rows.filter(r=>r.result.includes('整頁範圍')).length,1);
 b.marks[0].text='使用者編輯結果';const edited=T.exportPlan(topic,doc,{width:1120,height:800,measure:()=>20}).flatMap(x=>x.steps);assert.ok(edited.some(r=>r.markId==='b:result'&&r.action==='使用者編輯結果'));assert.ok(edited.some(r=>r.markId==='a:click'&&r.result.includes('整頁範圍')));
});
test('same source result mark and result sentence do not repeat the same actual fact, unrelated event remains distinct',()=>{
 const a=image('a'),b=image('b'),c=image('c'),make=(id,text,role,key)=>{const m={id,text,rect:{x:.1,y:.1,w:.1,h:.1},label:{x:.25,y:.1,w:.1,h:.1},observed:{source:'source-scoped-ui-state',batchPairKey:key,topicRole:role}};m.observed.batchOriginal=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});return m;};
 a.marks=[make('submit','按查詢','control','a>b')];b.marks=[make('nh3','NH3：查無資料','status','a>b'),make('ch4','CH4：查詢結果','status','a>b')];c.marks=[make('again','NH3：查無資料','status','b>c')];const doc={steps:[a,b,c],batchReview:[pair(a,b,'source','evidence-draft','按查詢','NH3：查無資料；CH4：顯示氣體'),pair(b,c,'source','evidence-draft','再查詢','NH3：查無資料')]},topic=T.draftTopics(doc)[0],rows=T.exportPlan(topic,doc,{width:1120,height:800,measure:()=>20}).flatMap(x=>x.steps),first=rows.find(r=>r.markId==='b:nh3'),later=rows.find(r=>r.markId==='c:again');assert.equal(first.action,'NH3：查無資料');assert.equal(first.result,'CH4：顯示氣體');assert.equal(later.action,'NH3：查無資料');assert.equal(later.result,'');assert.equal(rows.filter(r=>r.action==='NH3：查無資料').length,2,'distinct actual source events remain separate');
});

test('round-trip image topics reserve a picture with its actual associated notes, including continuation',()=>{
 const a=image('a',1360,960),b=image('b',1360,960),c=image('c',1360,960),key='a>b';
 const mark=(id,text,role,pairKey)=>({id,text,rect:{x:.1,y:.1,w:.1,h:.1},observed:{source:'source-scoped-ui-state',topicRole:role,batchPairKey:pairKey}});
 a.marks=[mark('start','新增訂單','control',key)];
 b.marks=[mark('state','新單資料輸入區','status',key),mark('save','儲存訂單','control','b>c'),mark('total','核對本單合計','status','b>c')];
 c.marks=[mark('result','新訂單已列出','status','b>c')];
 const doc={steps:[a,b,c],batchReview:[pair(a,b,'same','evidence-draft','按新增訂單並輸入機型與料號。','新單編輯畫面開啟，顯示品名、單價及預設機台。'),pair(b,c,'same','evidence-draft','核對小計與本單合計後儲存。','新增訂單顯示在清單，本單合計一致。')]};
 const topic=T.draftTopics(doc)[0],measure=(t,w)=>Math.max(1,Math.ceil(Array.from(t).length/(w/19)))*28;
 const pages=T.exportPlan(topic,doc,{width:1200,height:625,measure,separateEvidence:true});
 assert.ok(pages.every(p=>p.media.length&&p.steps.length&&p.steps.some(r=>r.imageIds.some(id=>p.media.some(m=>m.id===id)))),'no artificial text-only or unrelated image page');

 assert.deepEqual(new Set(pages.flatMap(p=>p.media.map(m=>m.id))),new Set(['a','b','c']));
 assert.ok(pages.every(p=>!p.overflow));
 const long=structuredClone(doc);long.steps[1].note='完整保留每一項操作條件與原始識別資料。'.repeat(200);const lp=T.exportPlan(T.draftTopics(long)[0],long,{width:1200,height:625,measure,separateEvidence:true});
 assert.ok(lp.every(p=>p.media.length&&p.steps.length&&!p.overflow));
 assert.equal(lp.flatMap(p=>p.steps).filter(r=>r.rowId==='manual-note:b').map(r=>r.action).join(''),long.steps[1].note);
 assert.ok(lp.filter(p=>p.steps.some(r=>r.rowId==='manual-note:b')).every(p=>p.media.some(m=>m.id==='b')),'each continuation retains the correct source');
});
test('joint planner combines short small images naturally and keeps genuine text-only content usable',()=>{
 const images=['a','b','c'].map(id=>image(id,300,115)),topic={key:'small',title:'相鄰小圖',imageIds:images.map(s=>s.id),steps:images.map((s,i)=>({number:i+1,action:'本圖說明',result:'',imageIds:[s.id]}))};
 const pages=T.planPages(topic,images,{width:1100,height:780,measure:()=>22});assert.equal(pages.length,1);assert.equal(pages[0].images.length,3);assert.equal(pages[0].steps.length,3);
 const text={key:'text',title:'純文字作者筆記',imageIds:[],steps:[{number:1,action:'本段本就是文字',result:'',imageIds:[]}]};assert.deepEqual(T.planPages(text,[],{width:1100,height:780,measure:()=>22}).flatMap(p=>p.steps.map(s=>s.action)),['本段本就是文字']);
});
test('same-source form preparation microstates and reset blank frame remain raw evidence but do not become redundant SOP pages',()=>{
 const images=['blank','first','filled','shown','reset'].map(x=>image(x)),[a,b,c,d,e]=images;
 const make=(x,id,text,role,k)=>{const m={id,text,rect:{x:.1,y:.1,w:.1,h:.1},label:{x:.3,y:.1,w:.25,h:.1,safe:true},observed:{source:'source-scoped-ui-state',batchPairKey:k,topicRole:role}};m.observed.batchOriginal=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});x.marks.push(m);return m;};
 const spec=(a,b,kind,keep,action,result,presentation)=>({...pair(a,b,'known-form','evidence-draft',action,result),presentation:{schema:'source-presentation-v1',group:'query',kind,keep,...presentation}});
 const k1=a.id+'>'+b.id,k2=b.id+'>'+c.id,k3=c.id+'>'+d.id,k4=d.id+'>'+e.id;
 make(a,'input1','輸入 A','input',k1);make(b,'status1','A 已輸入','status',k1);
 make(b,'input2','輸入 B','input',k2);make(c,'status2','B 已輸入','status',k2);
 make(c,'submit','按查詢','control',k3);make(d,'result','B 查詢結果','status',k3);
 make(d,'clear','清空查詢','control',k4);make(e,'cleared','B 已清空','status',k4);
 const doc={steps:images,batchReview:[spec(a,b,'preparation','after','輸入 A','結果尚未變更',{action:'輸入氣體名稱',result:''}),spec(b,c,'preparation','after','輸入 B','結果尚未變更',{action:'輸入氣體名稱',result:''}),spec(c,d,'execution','both','按查詢','顯示對應設備'),spec(d,e,'reset','before','按清空查詢','欄位恢復',{result:'',omitStatus:true})]};
 const raw=JSON.stringify(doc),topic=T.draftTopics(doc)[0],pages=T.exportPlan(topic,doc,{width:1120,height:800,measure:()=>20}),media=pages.flatMap(p=>p.media),rows=pages.flatMap(p=>p.steps);
 assert.deepEqual(media.map(x=>x.id),['filled','shown']);assert.ok(rows.some(r=>r.action==='輸入氣體名稱'));assert.ok(rows.some(r=>r.action==='按查詢'));assert.ok(rows.some(r=>r.action==='按清空查詢'));assert.ok(rows.every(r=>!/尚未變更|已輸入|已清空|欄位恢復/.test(r.action+r.result)));assert.equal(JSON.stringify(doc),raw);assert.equal(topic.imageIds.length,5);
 // Unknown/incomplete source and deliberate user edits must not be hidden.
 const incomplete={...doc,batchReview:doc.batchReview.slice(0,2)},partial=T.draftTopics(incomplete)[0];assert.deepEqual(T.compactSOPTopic(partial,incomplete).imageIds,partial.imageIds);
 b.marks[0].text='使用者自行修改';assert.deepEqual(T.compactSOPTopic(topic,doc).imageIds,topic.imageIds);
});
test('previous topic boundary with no new owned mark is displayed once; distinct marks and user notes remain',()=>{
 const a=image('a'),b=image('b'),c=image('c');const current={key:'next',status:'evidence',title:'預覽結果',imageIds:['b','c'],firstImageIds:['c'],steps:[{number:1,action:'進入預覽',result:'顯示預覽',imageIds:['b','c'],evidence:'b>c'}]};
 c.marks=[{id:'result',text:'預覽畫面',observed:{batchPairKey:'b>c'}}];const doc={steps:[a,b,c]};
 const pages=T.exportPlan(current,doc,{width:1120,height:800,measure:()=>20});assert.deepEqual(pages.flatMap(p=>p.media.map(x=>x.id)),['c']);assert.ok(pages.flatMap(p=>p.steps).some(r=>r.action.includes('預覽')||r.result.includes('預覽')));
 b.marks=[{id:'distinct',text:'本主題獨有控制',observed:{batchPairKey:'b>c'}}];assert.deepEqual(T.exportPlan(current,doc,{width:1120,height:800,measure:()=>20}).flatMap(p=>p.media.map(x=>x.id)),['b','c']);
 b.marks=[];b.note='自訂備註';assert.deepEqual(T.omitRepeatedTopicBoundary(current,T.topicMedia(current,doc)).map(x=>x.id),['b','c']);
});
test('related tall screenshots share measured horizontal space without shrinking any image or separating its notes',()=>{
 const shots=['a','b','c'].map(id=>image(id,430,932)),topic={key:'related-mobile',title:'選擇與確認',imageIds:shots.map(s=>s.id),steps:shots.map((s,i)=>({number:i+1,action:'核對目前畫面 '+i,result:'',imageIds:[s.id]}))},measure=(t,w)=>Math.max(1,Math.ceil(Array.from(t).length*19/w))*27,opts={width:1200,height:625,measure};
 const solo=shots.map((s,i)=>T.planPages({...topic,imageIds:[s.id],steps:[topic.steps[i]]},[s],opts)[0].images[0]),pages=T.planPages(topic,shots,opts);
 assert.equal(pages.length,1);assert.equal(pages[0].columns.length,3);assert.deepEqual(pages[0].images.map(x=>[x.width,x.height]),solo.map(x=>[x.width,x.height]));
 assert.ok(pages[0].columns.every((c,i)=>c.steps.length===1&&c.steps[0].imageIds[0]===shots[i].id&&c.media[0].id===shots[i].id&&(i===0||c.x>pages[0].columns[i-1].x+pages[0].columns[i-1].width)));
 assert.ok(!pages[0].overflow);const narrow=T.planPages(topic,shots,{...opts,width:500});assert.ok(narrow.length>1);assert.deepEqual(narrow.flatMap(p=>p.images.map(x=>x.id)),topic.imageIds);
 const wide=shots.map(s=>({...s,w:1440,h:960}));assert.ok(T.planPages(topic,wide,opts).length>1,'wide source images remain separate rather than inventing a smaller scale');
 const long={...topic,steps:topic.steps.map((s,i)=>({...s,action:i===1?'完整保留原始操作說明。'.repeat(200):s.action}))};assert.ok(T.planPages(long,shots,opts).length>1,'long associated instruction remains with its own original screenshot');
});

test('optional visible source functions explain when to use controls, independent from the short annotation label',()=>{
 const a=image('a'),b=image('b'),key='a>b';const mark=(id,text,role,instruction)=>{const m={id,text,rect:{x:.1,y:.1,w:.1,h:.1},label:{x:.3,y:.1,w:.2,h:.1,safe:true},observed:{source:'source-scoped-ui-state',batchPairKey:key,topicRole:role,...(instruction?{sourceInstruction:instruction,sourceInstructionOriginal:text}:{})}};m.observed.batchOriginal=JSON.stringify({text:m.text,rect:m.rect,label:m.label,lineWidth:m.lineWidth,fontSize:m.fontSize,annotationVisible:m.annotationVisible,kind:m.kind,start:m.start,end:m.end});return m;};
 a.marks=[mark('submit','查詢','input')];b.marks=[mark('result','查詢結果','status'),mark('clear','清空查詢','control','需要重新查詢時，可清空目前輸入及結果。')];const doc={steps:[a,b],batchReview:[pair(a,b,'source','evidence-draft','按查詢','顯示對應資料')]},t=T.draftTopics(doc)[0],pages=T.exportPlan(t,doc,{measure:()=>20});assert.ok(pages.flatMap(p=>p.steps).some(r=>r.action==='需要重新查詢時，可清空目前輸入及結果。'));assert.ok(pages.flatMap(p=>p.media).flatMap(m=>m.step.marks).some(m=>m.text==='清空查詢'));b.marks[1].text='自訂清除說明';assert.ok(T.exportPlan(t,doc,{measure:()=>20}).flatMap(p=>p.steps).some(r=>r.action==='自訂清除說明'));
});
test('dense distinct control explanations use a measured same-image continuation, with larger source geometry and no lost or repeated marks',()=>{
 const photo=image('dense',430,932);photo.marks=Array.from({length:7},(_,i)=>({id:'mark'+i,topicMarkId:'dense:mark'+i,kind:'rect',text:'實際控制'+i,rect:{x:.1,y:.08+i*.1,w:.3,h:.04}}));
 const notes=['拖曳排序把手，調整各欄位在畫面的排列。','依用途設定該欄位為文字輸入或勾選。','按欄位背景色控制，選擇顏色或不使用背景色。','刪除不再使用的欄位前，先核對資料與備份。','輸入想新增的欄位名稱。','按新增欄位加入設定草稿。','確認欄位安排後按套用欄位設定，儲存變更。'];
 const topic={key:'dense',title:'新增及調整欄位',imageIds:[photo.id],steps:notes.map((action,i)=>({number:i+1,action,result:'',markId:photo.marks[i].topicMarkId,imageIds:[photo.id]}))},measure=(t,w)=>Math.max(1,Math.ceil(Array.from(t).length*19/(w-24)))*27.55;
 const pages=T.planPages(topic,[photo],{width:1200,height:625,measure});assert.ok(pages.every(p=>p.images.some(im=>im.id===photo.id&&im.height>0&&im.width>0)&&!p.overflow));assert.deepEqual(pages.flatMap(p=>p.steps.map(x=>x.action)),notes);assert.deepEqual(pages.flatMap(p=>p.steps.map(x=>x.markId)),photo.marks.map(x=>x.topicMarkId));
});
test('adjacent verified standalone function screens group by declared source identity rather than similar titles',()=>{
 const make=(id,group,commit='c'.repeat(40))=>{const s=image(id,390,830),sha=id.repeat(64).slice(0,64),source='profile/'+id,title='新增及儲存資料';s.sha=sha;s.title=title;s.sourceFunction={source,sourceCommit:commit,title,imageSHA:sha,...(group?{topicGroup:group}:{})};s.marks=[{id:id+'1',text:'可見控制',observed:{source:'source-scoped-ui-function',sourceId:source,sourceCommit:commit,functionImageSHA:sha,functionOriginal:'可見控制',functionInstruction:'目前可見功能'}}];return s;};
 const a=make('a','edit'),b=make('b','edit'),c=make('c','other'),d=make('d','edit','d'.repeat(40)),e=make('e',null);let doc={steps:[a,b,c,d,e],batchReview:[]};assert.deepEqual(T.draftTopics(doc).map(t=>t.imageIds),[['a','b'],['c'],['d'],['e']]);assert.equal(doc.batchReview.length,0);
 b.marks[0].text='使用者修改';assert.deepEqual(T.draftTopics(doc).map(t=>t.imageIds),[['a'],['b'],['c'],['d'],['e']]);
});

test('actual horizontal views of one source record share one measured panel page with a common scale',()=>{
 const C=require('../core.js'),U=require('../ui-form-reference.js'),profile=require('../ui-form-reference-index.json').profiles.find(p=>p.id==='radiation-armband-mobile-verified-visible-functions'),frames=profile.states.filter(s=>s.id.startsWith('mobile-record-again-row-visible-')),base=profile.states.find(s=>s.id.startsWith('mobile-record-again-08378912b4')),knownBytes=new Set([base,...frames].map(s=>s.rawFrames[0].sha));
 const make=f=>{const a=f.rawFrames[0],s={id:a.sha,sha:a.sha,w:a.width,h:a.height,title:f.functionGuide.title,kind:'image',marks:[],note:''},q=U.standalone(profile,s,{knownBytes});s.sourceFunction={imageSHA:s.sha,title:q.title,source:q.source,sourceCommit:q.sourceCommit,topicGroup:q.topicGroup,protectedRegions:q.protectedRegions,placementContext:q.placementContext,placementTargets:q.placementTargets};const marks=C.applyAutomaticDrafts(s,q.marks,()=>false,{protectedRegions:q.protectedRegions});for(const m of marks){const v=q.marks.find(x=>x.key===m.observed.autoDraftKey);m.observed={...m.observed,source:'source-scoped-ui-function',sourceId:q.source,sourceCommit:q.sourceCommit,functionInstruction:v.instruction,functionOriginal:m.text,functionImageSHA:s.sha,functionGeometry:C.teachingSnapshot(m)};}const plan=C.sourceRowPanelPlan(s);if(plan)s.sourceRowPanel={sourceSHA:s.sha,panel:plan.panel,data:'source pixel data projection'};return s;};
 const doc={steps:[make(base),...frames.map(make)],batchReview:[]},topics=T.draftTopics(doc);assert.equal(topics.length,1);const pages=T.exportPlan(topics[0],doc,{width:1200,height:625,measure:(text,w)=>Math.ceil(Array.from(text).length*19/w)*28});const groupPages=pages.filter(p=>p.media.some(m=>m.step.sourceFunction?.essentialPanelSource)),count=groupPages.flatMap(p=>p.media).filter(m=>m.step.sourceFunction?.essentialPanelSource);assert.equal(groupPages.length,1,'all measured same-record strips fit one actual panel page');assert.equal(count.length,frames.length);assert.equal(new Set(count.map(m=>m.scale)).size,1,'same actual source scale for related strips');assert.ok(count.every(m=>m.width<=1200&&m.height<=625));assert.equal(pages.flatMap(p=>p.media).filter(m=>m.id===base.rawFrames[0].sha&&m.step.marks.some(v=>v.text.startsWith('最新紀錄'))).length,1,'one full genuine result context; other source summary marks remain independently visible');
});

test('CI accepts valid source-scoped annotation geometry on nonblank content and alternative native figure layouts, rejects missing/clipped/covering geometry',()=>{
 const {guideAnnotation,nativePictureLayout}=require('./layout-acceptance.cjs'),g=require('../sop/guide.json'),img=g.images[0],source=img.annotations[0];
 for(const i of g.images)for(const a of i.annotations)guideAnnotation(i,a);
 const deliberatelyNonblank={...source,blankInkRatio:.8,font:12};assert.doesNotThrow(()=>guideAnnotation(img,deliberatelyNonblank));assert.throws(()=>guideAnnotation(img,{...source,text:''}),/annotation text/);assert.throws(()=>guideAnnotation(img,{...source,label:[0,0,img.width+1,20]}),/outside/);
 const pic=(x,y,w,h)=>`<p:pic><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></p:pic>`;const a=pic(10,10,200,300),b=pic(10,330,250,150);assert.doesNotThrow(()=>nativePictureLayout([a+b],1000,800),'valid vertical arrangement');assert.doesNotThrow(()=>nativePictureLayout([a,b],1000,800),'valid separate pages');assert.doesNotThrow(()=>nativePictureLayout([a+pic(230,10,350,250)],1000,800),'valid horizontal arrangement');assert.throws(()=>nativePictureLayout([a+pic(100,30,200,300)],1000,800),/cover each other/);assert.throws(()=>nativePictureLayout([pic(900,600,200,300)],1000,800),/clipped/);
});

test('native Word figure relationships are verified independently of how many pages an associated screenshot occupies',async()=>{const Zip=require('../vendor/jszip.min.js'),{nativeWordPictures}=require('./layout-acceptance.cjs'),zip=new Zip();zip.file('word/_rels/document.xml.rels','<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>');zip.file('word/media/image1.png',new Uint8Array([137,80,78,71]));const x='<a:blip r:embed="rId1"/>';await nativeWordPictures(zip,x);await nativeWordPictures(zip,x+x);await assert.rejects(nativeWordPictures(zip,'<a:blip r:embed="missing"/>'),/relationship is missing/);});

test('dense guide two actual source images preserve separate source context and every long associated description',()=>{
 const receipt=require('./fixtures/gas-known-guide-public/context-mobile.json'),frames=[receipt.records.find(x=>x.state==='field-create'),receipt.records.find(x=>x.state==='main-start')],steps=frames.map((f,i)=>image('layout-'+i,f.width,f.height)),rows=frames[0].marks.map((m,i)=>({number:i+1,action:m.control+'：'+('測試長說明，在有限版面必須自然延續，且保留對應原圖。'.repeat(12)),result:'保留說明 '+m.control,imageIds:[steps[0].id]})),topic={key:'geometry-only',title:'密集控制版面測試',imageIds:steps.map(s=>s.id),steps:rows},pages=T.planPages(topic,steps,{width:1200,height:620,measure:(t,w)=>Math.ceil(t.length*19/w)*28}),{associatedSourcePages}=require('./layout-acceptance.cjs');
 assert.equal(pages.every(p=>!p.overflow&&p.images.some(m=>m.id===steps[0].id)&&p.steps.length),false,'former CI falsely rejects this legitimate second source context');associatedSourcePages(pages,topic.imageIds,rows);
 const wrong=structuredClone(pages),first=wrong.find(p=>p.steps.some(r=>r.rowId==='row:0'));first.steps.find(r=>r.rowId==='row:0').imageIds=[steps[1].id];assert.throws(()=>associatedSourcePages(wrong,topic.imageIds,rows),/own source image/);const missing=structuredClone(pages);missing.find(p=>p.steps.some(r=>r.rowId==='row:0')).steps.find(r=>r.rowId==='row:0').action='';assert.throws(()=>associatedSourcePages(missing,topic.imageIds,rows));const clipped=structuredClone(pages);clipped[0].overflow=true;assert.throws(()=>associatedSourcePages(clipped,topic.imageIds,rows),/overflow/);
});
