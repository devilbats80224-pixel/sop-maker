const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),Zip=require('../vendor/jszip.min.js'),C=require('../core.js'),R=require('../office-roundtrip.js');
const bytes=fs.readFileSync('tests/fixtures/hybrid-unseen-public/before.png'),hash=crypto.createHash('sha256').update(bytes).digest('hex');
const image={id:'actual-step',kind:'image',title:'原始畫面',note:'',marks:[],sha:hash,w:bytes.readUInt32BE(16),h:bytes.readUInt32BE(20),data:'data:image/png;base64,'+bytes.toString('base64')};
const doc={version:1,title:'公開原始測試',steps:[image],trash:[]};
test('export manifest binds native object identities to original material and is inert in standard Office package',async()=>{
 const r=R.createRegistry(doc,'pptx',{id:'abc123'}),pic=r.ref('media',{stepId:image.id,imageSHA:hash,emittedSHA:hash}),label=r.ref('step-title',{stepId:image.id,baseline:'原始畫面'});
 assert.notEqual(pic,label);assert.match(pic,/^SOPRT_abc123_/);assert.equal(r.snapshot().sourceDoc.steps[0].sha,hash);
 const z=new Zip();z.file('[Content_Types].xml','<Types></Types>');z.file('ppt/_rels/presentation.xml.rels','<Relationships></Relationships>');
 const packed=await R.pack(await z.generateAsync({type:'uint8array'}),r,Zip);const out=await Zip.loadAsync(packed),rels=await out.file('ppt/_rels/presentation.xml.rels').async('string');
 assert.match(rels,/relationships\/customXml/);assert.match(rels,/itemSopRoundtrip/);
 const manifest=await R.readManifest(out,'pptx',C.validate);assert.equal(manifest.refs[pic].imageSHA,hash);assert.equal(manifest.sourceDoc.steps[0].data,image.data);
});
test('invalid source hash and metadata integrity are refused; legacy file is not silently treated as confirmed',async()=>{
 const r=R.createRegistry({...doc,steps:[{...image,sha:'b'.repeat(64)}]},'docx',{id:'abc123'}),z=new Zip();
 z.file('[Content_Types].xml','<Types></Types>');z.file('word/_rels/document.xml.rels','<Relationships></Relationships>');
 const out=await Zip.loadAsync(await R.pack(await z.generateAsync({type:'uint8array'}),r,Zip));await assert.rejects(R.readManifest(out,'docx',C.validate),/原圖/);
 out.file('customXml/itemSopRoundtrip.xml',(await out.file('customXml/itemSopRoundtrip.xml').async('string')).replace(/sha="[a-f0-9]{64}"/,'sha="'+'1'.repeat(64)+'"'));await assert.rejects(R.readManifest(out,'docx',C.validate),/校驗/);
 const blank=new Zip();assert.equal(await R.readManifest(blank,'docx',C.validate),null);
});
test('separate action and result revisions only when evidence supports split; geometry uses relative coordinates not pixel identity',()=>{
 assert.deepEqual(R.splitRow({action:'按查詢',result:'顯示資料',baseline:'1. 按查詢；顯示資料'},'1. 選擇查詢；顯示資料'),{action:'選擇查詢',result:'顯示資料'});
 assert.deepEqual(R.splitRow({action:'按查詢',result:'顯示資料',baseline:'按查詢；顯示資料'},'按查詢；顯示 HNO3'),{action:'按查詢',result:'顯示 HNO3'});
 assert.equal(R.splitRow({action:'按查詢',result:'顯示資料',baseline:'按查詢；顯示資料'},'新操作；補充；新結果'),null);
 assert.deepEqual(R.relativeRect({x:110,y:220,w:30,h:40},{x:100,y:200,w:100,h:100}),{x:.1,y:.2,w:.3,h:.4});assert.equal(R.relativeRect({x:80,y:200,w:30,h:40},{x:100,y:200,w:100,h:100}),null);
});
test('unbound or changed source image cannot silently turn revised text or shape into an authoritative result',()=>{
 const d={...doc,steps:[{...image,marks:[{id:'m1',text:'原文',rect:{x:.1,y:.2,w:.3,h:.4},label:null}]}]},r=R.createRegistry(d,'pptx',{id:'abc123'}),media=r.ref('media',{stepId:image.id,imageSHA:hash,emittedSHA:hash}),shape=r.ref('mark-shape',{stepId:image.id,markId:'m1',mediaRef:media,geometry:{rect:{x:.1,y:.2,w:.3,h:.4}},markKind:'box'}),label=r.ref('mark-label',{stepId:image.id,markId:'m1',mediaRef:media,value:'原文',baseline:'1. 原文'});
 const facts=[{name:media,page:1,kind:'media',imageSHA:hash,geometry:{x:100,y:200,w:100,h:100}},{name:shape,page:1,kind:'shape',shape:'rect',geometry:{x:120,y:220,w:30,h:40},text:''},{name:label,page:1,kind:'shape',text:'1. 新文'}];
 const review=R.diffObjects(r.snapshot(),facts);assert.equal(review.changes.length,2);assert.equal(review.held.length,0);
 assert.throws(()=>R.applyReviewed(review,[shape,label],false),/確認/);const revised=R.applyReviewed(review,[shape,label],true);assert.equal(revised.steps[0].marks[0].text,'新文');assert.equal(revised.steps[0].marks[0].rect.x,.2);assert.equal(d.steps[0].marks[0].text,'原文');
 const wrong=R.diffObjects(r.snapshot(),[{...facts[0],imageSHA:'f'.repeat(64)},...facts.slice(1)]);assert.equal(wrong.changes.length,0);assert.equal(wrong.held.length,3);
 const unknown=R.diffObjects(null,facts);assert.equal(unknown.status,'unbound');assert.equal(unknown.changes.length,0);
});
test('private export registry does not embed deleted originals, personal glossary, hidden annotation text or unrelated case history',()=>{
 const d={...doc,trash:[{...image,id:'private-trash'}],lexicon:[{secret:'PRIVATE TERM'}],operationMemory:{secret:'PRIVATE HISTORY'},steps:[{...image,ocrReading:{secret:'PRIVATE OCR'},marks:[{id:'a',text:'HIDDEN',annotationVisible:false,rect:{x:.1,y:.1,w:.1,h:.1},label:null}]}]};
 const text=JSON.stringify(R.createRegistry(d,'docx',{id:'abc123'}).snapshot());assert.doesNotMatch(text,/PRIVATE|HIDDEN|private-trash/);
});
test('whole revised document yields only selected operation cases with exact two ordered original media, not unverified reference-only photos',()=>{
 const nextBytes=fs.readFileSync('tests/fixtures/hybrid-unseen-public/after.png'),second={...image,id:'next',sha:crypto.createHash('sha256').update(nextBytes).digest('hex'),w:nextBytes.readUInt32BE(16),h:nextBytes.readUInt32BE(20),data:'data:image/png;base64,'+nextBytes.toString('base64')},key='case',topic={key:'topic',title:'主題',steps:[{evidence:key,action:'原動作',result:'原結果'}]},row={key,kind:'generic',basis:'generic-v2:end',beforeId:image.id,afterId:second.id,status:'evidence-draft',action:'原動作',result:'原結果'},d={...doc,steps:[image,second],batchReview:[row],topicDrafts:[topic]};
 const r=R.createRegistry(d,'pptx',{id:'abc123'}),p1=r.ref('media',{stepId:image.id,imageSHA:image.sha}),p2=r.ref('media',{stepId:second.id,imageSHA:second.sha}),text=r.ref('topic-row',{topicKey:'topic',rowEvidence:key,baseline:'原動作；原結果',action:'原動作',result:'原結果',imageIds:[image.id,second.id]});
 const facts=[{name:p1,kind:'media',imageSHA:image.sha},{name:p2,kind:'media',imageSHA:second.sha},{name:text,kind:'shape',text:'修訂動作；原結果'}];
 const review=R.diffObjects(r.snapshot(),facts),edited=R.applyReviewed(review,[text],true),drafts=R.caseDrafts(review,edited,[text]);assert.equal(drafts.length,1);assert.equal(drafts[0].action,'修訂動作');assert.equal(drafts[0].result,'原結果');
 assert.deepEqual(R.caseDrafts({...review,verifiedMedia:[image.id]},edited,[text]),[]);
});
test('revised explanatory notes or manufacturer references are held for user result confirmation rather than invented as an operation',()=>{
 const nextBytes=fs.readFileSync('tests/fixtures/hybrid-unseen-public/after.png'),b={...image,id:'next',sha:crypto.createHash('sha256').update(nextBytes).digest('hex'),data:'data:image/png;base64,'+nextBytes.toString('base64')},d={...doc,steps:[image,b]},r=R.createRegistry(d,'docx',{id:'wordfixture'}),aRef=r.ref('media',{stepId:image.id,imageSHA:image.sha}),bRef=r.ref('media',{stepId:b.id,imageSHA:b.sha}),text=r.ref('step-note',{stepId:image.id,mediaRef:aRef,baseline:''});
 const review=R.diffObjects(r.snapshot(),[{name:aRef,kind:'media',imageSHA:image.sha},{name:bRef,kind:'media',imageSHA:b.sha},{name:text,kind:'text',text:'此欄位用於手冊名稱'}]),edited=R.applyReviewed(review,[text],true);
 assert.equal(R.caseDrafts(review,edited,[text]).length,0);const pending=R.pendingCases(review,edited,[text]);assert.equal(pending.length,1);assert.equal(pending[0].result,'');assert.match(pending[0].reason,/確認/);
});
test('edited annotation number, optional text and label layout remain independently reviewable',()=>{
 const d={...doc,steps:[{...image,marks:[{id:'m',kind:'box',text:'說明',rect:{x:.1,y:.2,w:.2,h:.1},label:{x:.1,y:.3,w:.3,h:.1,safe:true},fontSize:.03}]}]},r=R.createRegistry(d,'pptx',{id:'numbers'}),pic=r.ref('media',{stepId:image.id,imageSHA:hash}),label=r.ref('mark-label',{stepId:image.id,markId:'m',mediaRef:pic,value:'說明',baseline:'1 說明',label:{x:.1,y:.3,w:.3,h:.1,safe:true},fontSize:.03});
 const rev=R.diffObjects(r.snapshot(),[{name:pic,kind:'media',imageSHA:hash,page:1,geometry:{x:100,y:100,w:100,h:100}},{name:label,kind:'shape',text:'3 修訂文字',page:1,geometry:{x:120,y:140,w:30,h:10}}]);
 assert.deepEqual(rev.changes.map(c=>c.kind),['mark-number','mark-label','mark-label-layout']);const applied=R.applyReviewed(rev,rev.changes.map(c=>c.name),true),m=applied.steps[0].marks[0];assert.equal(m.customNumber,3);assert.equal(m.text,'修訂文字');assert.equal(m.label.x,.2);assert.equal(m.label.safe,false);
});
test('roundtrip manifest survives Office-style custom XML part renaming if its internal relationship remains valid',async()=>{
 const r=R.createRegistry(doc,'docx',{id:'rename1'}),z=new Zip();z.file('[Content_Types].xml','<Types></Types>');z.file('word/_rels/document.xml.rels','<Relationships></Relationships>');
 const out=await Zip.loadAsync(await R.pack(await z.generateAsync({type:'uint8array'}),r,Zip)),xml=await out.file('customXml/itemSopRoundtrip.xml').async('string');
 out.file('customXml/item9.xml',xml);out.remove('customXml/itemSopRoundtrip.xml');out.file('word/_rels/document.xml.rels',(await out.file('word/_rels/document.xml.rels').async('string')).replace('itemSopRoundtrip.xml','item9.xml'));
 assert.equal((await R.readManifest(out,'docx',C.validate)).exportId,'rename1');out.file('word/_rels/document.xml.rels','<Relationships></Relationships>');await assert.rejects(R.readManifest(out,'docx',C.validate),/關聯遺失/);
});
test('source identity names are stable when unrelated native object order changes, and stripped metadata can use chosen matching original only',()=>{
 const a=R.createRegistry(doc,'pptx',{id:'export123'}),n=a.ref('step-title',{stepId:image.id,baseline:'原始畫面'});a.ref('document-title',{baseline:'主題'});const b=R.createRegistry(doc,'pptx',{id:'export123'});b.ref('document-title',{baseline:'主題'});assert.equal(b.ref('step-title',{stepId:image.id,baseline:'原始畫面'}),n);
 const raw={status:'unbound',objects:[{name:n,kind:'shape',text:'新名稱'}],revisionSHA:'a'.repeat(64)};
 const result=R.assistOriginal(raw,a.snapshot());assert.equal(result.assistedOriginal,true);assert.equal(result.changes.length,0,'without source image proof do not accept revised step');assert.ok(result.held.length);
 const wrong=R.createRegistry(doc,'pptx',{id:'other123'});wrong.ref('step-title',{stepId:image.id,baseline:'原始畫面'});assert.throws(()=>R.assistOriginal(raw,wrong.snapshot()),/識別不符/);
});
test('editing a note containing generated source fragments preserves the exact source segment and association',()=>{
 const segment='\n原廠來源說明',step={...image,note:'手動文字'+segment,batchSourceNotes:[{key:'source-pair',segment}]},d={...doc,steps:[step]},r=R.createRegistry(d,'docx',{id:'note1x'}),source=r.ref('media',{stepId:step.id,imageSHA:step.sha}),note=r.ref('step-note',{stepId:step.id,baseline:'手動文字',value:'手動文字',sourceSegments:[{key:'source-pair',segment}],imageIds:[step.id]});
 const review=R.diffObjects(r.snapshot(),[{name:source,kind:'media',imageSHA:step.sha},{name:note,kind:'text',text:'修訂手動文字'}]),out=R.applyReviewed(review,[note],true);assert.equal(out.steps[0].note,'修訂手動文字'+segment);assert.deepEqual(out.steps[0].batchSourceNotes,step.batchSourceNotes);
});
test('cropped original image bytes are not sufficient to authorize full-image geometry mapping',()=>{
 const step={...image,marks:[{id:'m',kind:'box',rect:{x:.1,y:.2,w:.2,h:.1},text:'原文',label:{x:.1,y:.4,w:.2,h:.1,safe:true}}]},r=R.createRegistry({...doc,steps:[step]},'pptx',{id:'crop01'}),pic=r.ref('media',{stepId:step.id,imageSHA:step.sha}),box=r.ref('mark-shape',{stepId:step.id,markId:'m',mediaRef:pic,geometry:{rect:step.marks[0].rect},markKind:'box'}),label=r.ref('mark-label',{stepId:step.id,markId:'m',mediaRef:pic,value:'原文',baseline:'原文',label:step.marks[0].label});
 const review=R.diffObjects(r.snapshot(),[{name:pic,kind:'media',imageSHA:step.sha,cropped:true,page:1,geometry:{x:100,y:200,w:100,h:100}},{name:box,kind:'shape',shape:'rect',page:1,geometry:{x:120,y:220,w:20,h:10}},{name:label,kind:'shape',page:1,text:'修訂文字',geometry:{x:140,y:240,w:20,h:10}}]);assert.deepEqual(review.changes.map(c=>c.kind),['mark-label']);assert.ok(review.held.some(c=>c.kind==='mark-shape'));assert.ok(review.held.some(c=>c.kind==='mark-label-layout'));
});
test('reversible source registry retains visible source-function and topic presentation metadata, not hidden prior text or OCR',()=>{
 const sourceFunction={source:'known-visible-function',sourceCommit:'exact-current',title:'反查紙帶',imageSHA:hash,secret:'PRIVATE META'};
 const mark=(id,text,instruction,visible=true)=>({id,text,rect:{x:.1,y:.1,w:.2,h:.1},label:null,annotationVisible:visible,observed:{source:'source-scoped-ui-function',functionImageSHA:hash,functionOriginal:text,functionInstruction:instruction,secret:'PRIVATE OBSERVATION'}});
 const visible=mark('m1','反查','按反查查看紙帶可量測氣體'),hidden=mark('m2','HIDDEN','PRIVATE HIDDEN FUNCTION',false),edited=mark('m3','修訂文字','PRIVATE OLD FUNCTION');edited.observed.functionOriginal='old';
 const d={...doc,steps:[{...image,sourceFunction,sourceTopicId:'reverse',ocrReading:{secret:'PRIVATE OCR'},marks:[visible,hidden,edited]}],batchReview:[{key:'case',basis:'generic-v2:end',kind:'generic',status:'evidence-draft',action:'按查詢',result:'顯示資料',presentation:{schema:'source-presentation-v1',kind:'execution',group:'query',keep:'both',secret:'PRIVATE PRESENTATION'}}]};
 const source=R.createRegistry(d,'pptx',{id:'sourcefunctions'}).snapshot().sourceDoc,s=source.steps[0];assert.equal(s.sourceTopicId,'reverse');assert.deepEqual(s.sourceFunction,{source:'known-visible-function',sourceCommit:'exact-current',title:'反查紙帶',imageSHA:hash});assert.equal(s.marks[0].observed.functionInstruction,visible.observed.functionInstruction);assert.equal(s.marks[1].observed.functionInstruction,undefined);assert.equal(s.marks[2].observed.functionInstruction,undefined);assert.equal(source.batchReview[0].presentation.group,'query');assert.doesNotMatch(JSON.stringify(source),/PRIVATE|HIDDEN/);
});
