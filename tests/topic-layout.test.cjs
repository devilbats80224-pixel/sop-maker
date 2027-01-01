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
 const pages=T.planPages(topic,images,{width:1180,height:780,minimumScale:.52,measure});
 assert.ok(pages.length>=2);assert.deepEqual([...new Set(pages.flatMap(p=>p.images.map(x=>x.id)))],['a','b','c','d']);assert.deepEqual([...new Set(pages.flatMap(p=>p.steps.map(x=>x.number)))],[1,2]);assert.ok(pages.every(p=>p.images.every(x=>x.scale>=.52)));assert.ok(pages.flatMap(p=>p.steps).some(x=>x.action===topic.steps[0].action));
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
 globalThis.SopTopicLayout=T;try{const html=C.exportHTML({title:'手冊',steps:[a]});assert.doesNotMatch(html,/invalid stale field/);assert.match(html,/>1<\/span>/);assert.equal(T.projectionNumber(m),undefined);const projected=T.topicMedia({imageIds:['a'],steps:[]},{steps:[a]})[0].marks[0];assert.equal(T.projectionNumber(projected),1);}finally{delete globalThis.SopTopicLayout;}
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
