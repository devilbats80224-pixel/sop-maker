const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs');
test('office exporter is local, callable and publishes all three editable/portable formats',()=>{
 const x=require('../office-export.js');
 assert.deepEqual(Object.keys(x.formats),['md','pptx','docx']);
 assert.equal(typeof x.generate,'function');
 assert.match(fs.readFileSync('index.html','utf8'),/id="export-format"/);
 assert.match(fs.readFileSync('scripts/build-pages.cjs','utf8'),/public-assets\.cjs/);assert.ok(require('../scripts/public-assets.cjs').includes('office-export.js'));
});
test('ordered logical groups include multiple contiguous media and text separately',()=>{
 const x=require('../office-export.js'), d={steps:[{title:'A',groupId:'g'},{title:'B',groupId:'g'},{kind:'text',title:'C'},{title:'D',groupId:'g'}]};
 assert.deepEqual(x.entries(d,{}).map(s=>[s.index,s.part,s.title]),[[1,1,'1．A（1/2）'],[1,2,'1．B（2/2）'],[2,1,'2．C'],[3,1,'3．D']]);
});
test('native PowerPoint outlines have deck-unique identities and explicit no-fill without altering geometry or original media',async()=>{
 const O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js'),z=new Zip();
 const outline='<p:sp><p:nvSpPr><p:cNvPr id="3" name="Shape 2"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="111" y="222"/><a:ext cx="333" cy="444"/></a:xfrm><a:prstGeom prst="rect"/><a:solidFill><a:srgbClr val="FFFFFF"><a:alpha val="0"/></a:srgbClr></a:solidFill><a:ln w="22860"><a:solidFill><a:srgbClr val="D00019"/></a:solidFill></a:ln></p:spPr></p:sp>';
 const slide=(ref)=>'<p:sld><p:cNvPr id="1" name=""/><p:cNvPr id="2" name="'+ref+'"/>'+outline+'<a:stCxn id="3" idx="0"/></p:sld>';
 z.file('ppt/slides/slide1.xml',slide('SOPRT_test_a_1'));z.file('ppt/slides/slide2.xml',slide('SOPRT_test_b_1'));z.file('ppt/slideMasters/slideMaster1.xml','<p:cNvPr id="19" name="Master"/>');z.file('ppt/media/image1.png',new Uint8Array([1,2,3]));const raw=await z.generateAsync({type:'uint8array'}),patched=await O.uniqueSlideObjects(raw,Zip),out=await Zip.loadAsync(patched);
 const texts=await Promise.all([1,2].map(i=>out.file('ppt/slides/slide'+i+'.xml').async('string'))),ids=texts.flatMap(t=>[...t.matchAll(/<p:cNvPr id="(\d+)"/g)].map(m=>m[1])),names=texts.flatMap(t=>[...t.matchAll(/<p:cNvPr id="\d+" name="([^"]*)"/g)].map(m=>m[1]));
 assert.equal(new Set(ids).size,6);assert.ok(ids.every(id=>Number(id)>19));assert.equal(new Set(names).size,6);assert.ok(names.includes('SOPRT_test_a_1')&&names.includes('SOPRT_test_b_1'));for(const t of texts){assert.match(t,/<a:off x="111" y="222"\/><a:ext cx="333" cy="444"\/>/);assert.match(t,/<a:noFill\/><a:ln w="22860">/);const shape=t.match(/<p:cNvPr id="(\d+)" name="SOP-S\d+-O3 Shape 2"/)[1];assert.ok(t.includes('<a:stCxn id="'+shape+'" idx="0"/>'));}
 assert.deepEqual(await out.file('ppt/media/image1.png').async('uint8array'),new Uint8Array([1,2,3]));assert.equal(await out.file('ppt/slideMasters/slideMaster1.xml').async('string'),'<p:cNvPr id="19" name="Master"/>');
});

test('combined editable PowerPoint preserves narrow site connectors and separate manual source panel without duplicating annotations',async()=>{
 const vm=require('node:vm'),crypto=require('node:crypto'),C=require('../core.js'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');
 // Use a tiny invented image solely to exercise native Office output. Actual
 // source screenshots and manuals are verified in separate source cohorts.
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=';
 const sha=crypto.createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex'),id=crypto.randomUUID;
 const side={id:id(),kind:'image',title:'Site navigation',w:390,h:844,data:png,sha,note:'',marks:[{text:'氣體及對應偵測器等資料',rect:{x:.08461538461538462,y:.7014218009478673,w:.8205128205128205,h:.17654028436018956},label:{x:.24,y:.65,w:.51,h:.031,safe:false}},{text:'清空查詢',rect:{x:.7974358974358975,y:.48104265402843605,w:.14358974358974358,h:.052132701421800945},label:{x:.944,y:.481,w:.049,h:.034,safe:false}},{text:'查詢管理',rect:{x:.06,y:.54,w:.88,h:.054},label:{x:.3,y:.6,w:.3,h:.03,safe:true}}].map(m=>({...m,id:id(),kind:'rect',autoFontSize:true,fontSize:.035,observed:{draft:true}}))};
 const note='原文步驟：確認測試來源圖說',manual={id:id(),kind:'image',title:'Documented source exercise',w:800,h:350,data:png,sha,note:'來源待核對',sourceManual:{kind:'procedure'},marks:[{id:id(),kind:'rect',text:note,rect:{x:.05,y:.1,w:.88,h:.3},autoFontSize:true,observed:{source:'manual-pdf-source-reference',draft:true}}]};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const doc={title:'Synthetic mixed source fixture',steps:[side,manual],trash:[]},out=await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS}),z=await Zip.loadAsync(out);
 const slides=await Promise.all(Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(n=>z.file(n).async('string'))),gas=slides.find(x=>x.includes('氣體及對應偵測器等資料')&&x.includes('清空查詢')),source=slides.find(x=>x.includes(note)&&x.includes('<p:pic>'));
 assert.ok(gas);assert.ok((gas.match(/Teaching edge connector/g)||[]).length>=4);assert.ok(source);assert.equal((source.match(/Teaching edge connector/g)||[]).length,0);assert.ok(source.includes('C00013'));assert.equal((source.match(new RegExp(note,'gu'))||[]).length,1);
 const media=await Promise.all(Object.keys(z.files).filter(n=>n.startsWith('ppt/media/')&&!n.endsWith('/')).map(n=>z.file(n).async('nodebuffer').then(b=>crypto.createHash('sha256').update(b).digest('hex'))));assert.ok(media.every(h=>h===sha));
});

test('dense native source safety paragraphs use explicit measured line pitch and no implicit second wrap',async()=>{
 const O=require('../office-export.js'),C=require('../core.js'),Zip=require('../vendor/jszip.min.js'),vm=require('node:vm');
 global.JSZip=Zip;vm.runInThisContext(fs.readFileSync('./vendor/pptxgen.min.js','utf8'),{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const d=C.fresh(),s=C.addTextStep(d);s.title='來源安全與待核對事項';s.note=Array.from({length:45},(_,i)=>'安全條件 '+(i+1)+'：不得改變已核對的原廠限制。').join('\n');s.sourceManual={kind:'review',sourceOnly:true,operationAuthority:false,automaticStore:false};
 const raw=await O.generate('pptx',d,{C,Zip,Pptx:PptxGenJS}),z=await Zip.loadAsync(raw),slides=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/slide(\d+)/)[1]-+b.match(/slide(\d+)/)[1]);let out='';
 for(const n of slides.slice(1)){const xml=await z.file(n).async('string'),shape=Array.from(xml.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g),m=>m[1]).find(v=>v.includes('安全條件 '));assert.ok(shape);assert.match(shape,/<a:bodyPr[^>]*wrap="none"/);const pitch=Array.from(shape.matchAll(/<a:lnSpc><a:spcPts val="(\d+)"\/><\/a:lnSpc>/g),m=>+m[1]/100),rows=Array.from(shape.matchAll(/<a:t>(.*?)<\/a:t>/g),m=>m[1]);assert.equal(pitch.length,rows.length);const extent=shape.match(/<a:ext cx="\d+" cy="(\d+)"\/>/);assert.ok(extent&&pitch.reduce((a,b)=>a+b,0)<=+extent[1]/12700+.01);out+=rows.join('\n')+'\n';}
 assert.equal(out.trim(),s.note);
});

test('edited screenshot topic title, action and result survive imported manual sections in every ordinary export',async()=>{
 const C=require('../core.js'),T=require('../topic-layout.js'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js'),vm=require('node:vm'),crypto=require('node:crypto');
 const originalLayout=global.SopTopicLayout,originalMeasure=T.browserMeasure;global.SopTopicLayout=T;T.browserMeasure=(t,w)=>Math.max(1,Math.ceil(String(t).length/(w/10)))*20;
 try{
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=',sha=crypto.createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex');
  const image=(id,title)=>({id,kind:'image',title,sha,data:png,w:640,h:400,marks:[],note:''}),a=image('screen-before','原始畫面A'),b=image('screen-after','原始畫面B'),manual={...image('manual','手冊來源'),sourceManual:{kind:'procedure',operationAuthority:false,automaticStore:false},note:'來源安全條件不得遺漏'};
  const doc={title:'Mixed document',steps:[a,b],batchReview:[{key:'exact-source',beforeId:a.id,afterId:b.id,source:'synthetic-source',status:'evidence-draft',basis:'fixture',action:'原始動作',result:'原始結果'}],trash:[]};
  const topic=T.draftTopics(doc)[0];topic.title='使用者修改的標題';topic.edited=true;topic.steps[0].action='使用者修改的操作';topic.steps[0].result='使用者修改的結果';doc.topicDrafts=[topic];doc.steps.push(manual);
  const before=JSON.stringify(doc),expected=[topic.title,topic.steps[0].action,topic.steps[0].result,manual.title,manual.note],html=C.exportHTML(doc);
  for(const text of expected)assert.ok(html.includes(text),'HTML: '+text);assert.match(html,/class="sop-topic"/u);assert.match(html,/手冊來源/);
  const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
  for(const format of ['pptx','docx','md']){
   const bytes=await O.generate(format,doc,{C,Zip,Pptx:sandbox.PptxGenJS,renderImage:async s=>({data:s.data,w:s.w,h:s.h})}),z=await Zip.loadAsync(bytes),names=Object.keys(z.files).filter(n=>format==='pptx'?/^ppt\/slides\/slide\d+\.xml$/.test(n):n===(format==='docx'?'word/document.xml':'SOP.md')),body=(await Promise.all(names.map(n=>z.file(n).async('string')))).join('').replace(/<[^>]+>/gu,'');
   for(const text of expected)assert.ok(body.includes(text),format+': '+text);
  }
  assert.equal(JSON.stringify(doc),before,'export must not modify source steps or user edits');
 }finally{T.browserMeasure=originalMeasure;global.SopTopicLayout=originalLayout;}
});

test('real native Office source table preserves measured Fo11 BOM row identities, repeated columns, terminal footer and editable cells',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),cat=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='foamtec-11'),draft=M.pageDraft(1,cat.page(d,1));
 const doc=C.fresh(),s=C.addTextStep(doc);s.title='實際來源用品參考';s.note=draft.note;s.sourceManual={kind:'reference',sourceSHA:d.sourceSHA,originalNote:s.note,referenceTable:draft.referenceTable,sourceOnly:true,operationAuthority:false};const before=JSON.stringify(doc);
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const norm=x=>x.normalize('NFKC').replace(/\s+/gu,''),text=x=>[...x.matchAll(/<(?:a|w):t(?:\s[^>]*)?>([\s\S]*?)<\/(?:a|w):t>/g)].map(m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join('');
 const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),pages=await Promise.all(names.map(n=>z.file(n).async('string'))),ownerPages=[];
 for(const [i,row] of draft.referenceTable.rows.entries()){
  const matches=pages.map((p,j)=>({j,cells:[...p.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]).filter(v=>v.includes('Source BOM row '+(i+1)+' '))})).filter(x=>x.cells.length);assert.equal(matches.length,1,'real source BOM row shares one native slide when physically fits');assert.equal(matches[0].cells.length,3);assert.deepEqual(matches[0].cells.map(x=>norm(text(x))),row.cells.map(norm));ownerPages.push(matches[0].j);
 }
 for(const j of new Set(ownerPages))for(const label of ['數量','料號','品名'])assert.ok(text(pages[j]).includes(label));
 const footer=pages.findIndex(p=>text(p).includes('本文件僅供參考')&&text(p).includes('Scotch')&&text(p).includes('商標'));assert.ok(footer>=Math.max(...ownerPages));
 const w=await Zip.loadAsync(await O.generate('docx',doc,{C,Zip})),xml=await w.file('word/document.xml').async('string'),trs=[...xml.matchAll(/<w:tr>[\s\S]*?<\/w:tr>/g)].map(m=>m[0]);assert.ok(xml.includes('<w:tblHeader/>'));for(const row of draft.referenceTable.rows)assert.ok(trs.some(v=>(v.match(/<w:tc>/g)||[]).length===3&&row.cells.every(c=>norm(text(v)).includes(norm(c)))));
 const m=await Zip.loadAsync(await O.generate('md',doc,{C,Zip})),md=await m.file('SOP.md').async('string');assert.ok(md.includes('| 5 ea. | HT5790S | MiraWIPE® 高纖無塵布 |'));assert.ok(md.indexOf('HT1700 及 HT1701')<md.lastIndexOf('本文件僅供參考'));assert.equal(JSON.stringify(doc),before);
});

test('source product rows paginate by actual measured content with repeated header, not a fixed row limit or split SKU',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');const doc=C.fresh(),s=C.addTextStep(doc);s.title='合成原文用品排版回歸';s.note='僅合成版面';
 const rows=Array.from({length:23},(_,i)=>({role:'product',cells:[String(i+1)+' ea.','SYN-'+(i+1),'合成品名 '+(i+1)+' '+('完整來源項目描述'.repeat(i%4+1))]}));const table={schema:'source-reference-product-table-presentation-v1',before:['僅合成版面'],heading:'用品清單',context:['實際語意需另行核對'],columns:['數量','料號','品名'],rows,after:['完整清單終端來源註記'],sourceOnly:true,operationAuthority:false};s.sourceManual={kind:'materials',originalNote:s.note,referenceTable:table,sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),pages=await Promise.all(names.map(n=>z.file(n).async('string'))),ownerPages=[],norm=x=>x.normalize('NFKC').replace(/\s+/gu,''),text=x=>[...x.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>m[1]).join('');
 for(const [i,row] of rows.entries()){
  const matches=pages.map((p,j)=>({j,cells:[...p.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]).filter(v=>v.includes('Source BOM row '+(i+1)+' '))})).filter(x=>x.cells.length);
  assert.equal(matches.length,1);assert.equal(matches[0].cells.length,3);assert.deepEqual(matches[0].cells.map(x=>norm(text(x))),row.cells.map(norm));ownerPages.push(matches[0].j);
 }
 assert.ok(new Set(ownerPages).size>1,'actual source material requires continuation');for(const j of new Set(ownerPages))for(const label of table.columns)assert.ok(text(pages[j]).includes(label));assert.ok(pages.findIndex(x=>text(x).includes('完整清單終端來源註記'))>=Math.max(...ownerPages));
});

test('current exact sourced command has one editable native text occurrence in direct PPTX, Word and Markdown; stored note is unchanged',async()=>{
 const vm=require('node:vm'),crypto=require('node:crypto'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js');
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='foamtec-07'),draft=M.pageDraft(8,cat.page(d,8)),g=draft.procedures.find(x=>x.number===15),command=g.mark.text;
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=',hash=x=>crypto.createHash('sha256').update(x).digest('hex'),source=hash('fixture-original');
 const page={...draft,procedures:[g],sha:source,data:png,w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page:8,pageCount:d.pages.length,sourceId:d.id,imageSHA:source,sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const [i,q] of M.cropPlans(page).entries()){const b=M.cropPixels(q.rect,page.w,page.h);page.crops[q.key]={sha:hash('fixture-crop-'+i),data:png,w:b.w,h:b.h,pixelRect:b};}
 const full=C.fresh();M.addToDocument(full,{pages:[page]},C);const step=full.steps.find(s=>s.sourceManual.kind==='procedure'),doc={...full,steps:[step]},stored=JSON.stringify(doc);
 assert.ok(step.note.startsWith(command+'\n'));
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const norm=x=>x.normalize('NFKC').replace(/[\s\\]/gu,''),native=x=>[...x.matchAll(/<(?:a|w):t(?:\s[^>]*)?>([\s\S]*?)<\/(?:a|w):t>/g)].map(m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join('');
 const count=x=>norm(x).split(norm(command)).length-1,renderImage=async s=>({data:s.data,w:s.w,h:s.h});
 for(const format of ['pptx','docx','md']){
  const z=await Zip.loadAsync(await O.generate(format,doc,{C,Zip,Pptx:sandbox.PptxGenJS,renderImage}));
  const body=format==='md'?await z.file('SOP.md').async('string'):format==='docx'?native(await z.file('word/document.xml').async('string')):native((await Promise.all(Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(n=>z.file(n).async('string')))).join(''));
  assert.equal(count(body),1,format+' exact approved command must appear once as editable body text');
 }
 assert.equal(JSON.stringify(doc),stored);
});

test('actual mixed Fo34 combined native source material retains each authored item boundary and one row without overlap',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),cat=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='foamtec-34'),draft=M.pageDraft(1,cat.page(d,1)),doc=C.fresh(),s=C.addTextStep(doc);
 s.title='實際來源用品參考';s.note=draft.note;s.sourceManual={kind:'reference',sourceSHA:d.sourceSHA,originalNote:s.note,referenceTable:draft.referenceTable,sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),slides=await Promise.all(names.map(n=>z.file(n).async('string'))),shapes=slides.flatMap(p=>[...p.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]));
 const row=shapes.filter(v=>v.includes('Source BOM row 1 '));assert.ok(row.length);const paragraphs=row.flatMap(v=>[...v.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>m[1]));
 const norm=x=>x.normalize('NFKC').replace(/\s+/gu,'');assert.equal(norm(paragraphs.join('')),norm(draft.referenceTable.rows[0].cells[0]));
 // Original combined source row contains separate explicitly punctuated
 // quantity items; every next authored quantity starts a new editable
 // paragraph, never wraps a new native render line over the next row.
 const items=draft.referenceTable.rows[0].cells[0].split(/[；;](?=\s*\(\d+\))/u).map(x=>x.trim()).filter(Boolean);
 assert.ok(items.length>1);for(const item of items){const p=item.match(/^\(\d+\)\s+\S+/u)?.[0];assert.ok(p&&paragraphs.some(v=>v.trim().startsWith(p)),'authored product starts a native source line');}
 const first=shapes.find(v=>v.includes('Source BOM row 1 ')),next=shapes.find(v=>v.includes('Source BOM row 2 '));if(first&&next&&slides.some(p=>p.includes(first)&&p.includes(next))){
 const geom=v=>({y:+v.match(/<a:off x="\d+" y="(\d+)"/)[1],h:+v.match(/<a:ext cx="\d+" cy="(\d+)"/)[1]});assert.ok(geom(first).y+geom(first).h<=geom(next).y,'separate native row text boxes');}
});

test('long source reference keeps the actual portrait original in a full-height native panel, not an unreadable thumbnail',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),cat=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='amat-p5000-rit-teos'),draft=M.pageDraft(5,cat.page(d,5)),doc=C.fresh();
 // Synthetic single-pixel fixture with source aspect metadata, not any
 // original manual image or private capture.
 const data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',aspect={w:612,h:792},s=C.addStep(doc,{sha:'synthetic-portrait-reference',data,...aspect}).step;s.title='來源參考';s.note=draft.note;s.sourceManual={kind:'reference',sourceSHA:d.sourceSHA,originalNote:s.note,sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),slides=await Promise.all(names.map(n=>z.file(n).async('string'))),p=slides.find(x=>x.includes('<p:pic>'));assert.ok(p);
 const picture=p.match(/<p:pic>[\s\S]*?<\/p:pic>/u)[0],m=picture.match(/<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/u),actual={x:+m[1]/914400,y:+m[2]/914400,w:+m[3]/914400,h:+m[4]/914400};
 const height=6.15-.12*aspect.h/aspect.w;assert.ok(Math.abs(actual.h-height)<1/72,'original uses its full aspect-fit height after the real panel gutter');
 const bodies=[...p.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]).filter(v=>v.includes('原始手冊內容參考'));assert.equal(bodies.length,1);const left=+bodies[0].match(/<a:off x="(\d+)"/)[1]/914400;assert.ok(left>=actual.x+actual.w,'editable source narrative does not cover original');
 const text=slides.flatMap(x=>[...x.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>m[1])).join('');assert.ok(text.includes('原始手冊內容參考'));assert.ok(text.includes('6.7.3'));assert.ok(slides.length>2,'long text continues without shrinking original');
});

test('actual native Stepper source comparison emits exact four-column matrix and terminal note in editable PPTX, Word and Markdown',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),cat=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='asml-cornell-stepper-training'),draft=M.pageDraft(3,cat.page(d,3)),doc=C.fresh(),s=C.addTextStep(doc);s.title='規格原文參考';s.note=draft.note;s.sourceManual={kind:'reference',sourceSHA:d.sourceSHA,originalNote:s.note,referenceTable:draft.referenceTable,sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});const norm=x=>x.normalize('NFKC').replace(/\s+/gu,''),text=x=>[...x.matchAll(/<(?:a|w):t(?:\s[^>]*)?>([\s\S]*?)<\/(?:a|w):t>/g)].map(m=>m[1]).join('');
 const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),pages=await Promise.all(names.map(n=>z.file(n).async('string'))),rows=draft.referenceTable.rows;
 for(const [i,row] of rows.entries()){const cells=pages.flatMap(p=>[...p.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)].map(m=>m[0]).filter(v=>v.includes('Source comparison row '+(i+1)+' ')));for(const [k,value] of row.cells.entries())if(value){const cell=cells.find(v=>v.includes('Source comparison row '+(i+1)+' '+draft.referenceTable.columns[k]+'"'));assert.ok(cell);assert.equal(norm(text(cell)),norm(value));}}
 const word=await Zip.loadAsync(await O.generate('docx',doc,{C,Zip})),xml=await word.file('word/document.xml').async('string'),trs=[...xml.matchAll(/<w:tr>[\s\S]*?<\/w:tr>/g)].map(m=>m[0]);assert.equal(trs.length,rows.length+1);for(const [i,r] of rows.entries()){const cells=[...trs[i+1].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map(m=>norm(text(m[0])));assert.deepEqual(cells,r.cells.map(norm));}assert.ok(xml.indexOf('0.63 - 0.40')<xml.indexOf('DUV 光阻的 k1 值不同'));
 const md=await Zip.loadAsync(await O.generate('md',doc,{C,Zip})),source=await md.file('SOP.md').async('string');assert.ok(source.includes('| 數值孔徑（N.A.） | 0.30 | 0.45 | 0.63 - 0.40 |'));assert.ok(source.indexOf('0.63 - 0.40')<source.lastIndexOf('DUV 光阻的 k1 值不同'));
});

test('actual source appendix paragraphs, SKU descriptions and step headings stay together at measured native slide boundaries',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),cat=M.readCatalog(I,R.digestText);
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=';
 const normalize=x=>x.normalize('NFKC').replace(/\s+/gu,'');
 const native=x=>[...x.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')).join('');
 for(const [id,p] of [['foamtec-07',5],['foamtec-22',2],['kla-arizona-p15',4]]){
  const d=I.documents.find(x=>x.id===id),draft=M.pageDraft(p,cat.page(d,p)),doc=C.fresh(),s=C.addStep(doc,{sha:'synthetic-reference-'+id,data,w:612,h:792}).step;s.title='來源附錄 '+id;s.note=draft.note;s.sourceManual={kind:'reference',sourceOnly:true,operationAuthority:false,originalNote:s.note};
  const stable=JSON.stringify(doc),z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/slide(\d+)/)[1]-+b.match(/slide(\d+)/)[1]),slides=await Promise.all(names.map(n=>z.file(n).async('string'))),texts=slides.slice(1).map(native).map(normalize);
  const authored=s.note.split('\n');
  for(let i=0;i<authored.length;i++){
   const line=normalize(authored[i]);if(!line)continue;
   assert.ok(texts.some(t=>t.includes(line)),id+' source paragraph '+i+' stays on one slide');
   if(/(?:註冊商標|registered trademark)/iu.test(authored[i])&&i>0)assert.ok(texts.some(t=>t.includes(normalize(authored[i-1]+authored[i]))),id+' terminal brand footer stays with its preceding source paragraph');
   if(/^【原文步驟[^】]+】$/u.test(authored[i])){let last=i+1;while(last+1<authored.length&&/^步驟\s*[\d.]+\s*[：:]$/u.test(authored[last]))last++;assert.ok(texts.some(t=>t.includes(normalize(authored.slice(i,last+1).join('')))),id+' heading and command stay on one slide');}
  }
  assert.equal(slides.filter(x=>x.includes('<p:pic>')).length,1,'source reference picture is not repainted or repeated');
  assert.equal(JSON.stringify(doc),stable);
 }
});

test('flattened Office/Markdown image rendering uses exact source dimensions rather than a fixed canvas cap',async()=>{
 const O=require('../office-export.js'),C=require('../core.js'),previous={Image:globalThis.Image,document:globalThis.document};let size,drawn,encoded,canvas;
 try{
  globalThis.Image=class {async decode(){this.naturalWidth=5000;this.naturalHeight=3600;}};
  globalThis.document={createElement:()=>canvas={width:0,height:0,getContext(){return {fillRect(){},translate(){},drawImage(_image,...args){drawn=args;}};},toDataURL(){encoded=[this.width,this.height];return 'data:image/png;base64,AAAA';}}};
  const s={w:5000,h:3600,data:'data:image/png;base64,AAAA',marks:[]};size=await O.render(s,C,false);
  assert.deepEqual(drawn,[0,0,5000,3600]);assert.deepEqual(encoded,[5000,3600]);assert.equal(size.sourceWidth,5000);assert.equal(size.w,5000);assert.equal(size.h,3600);assert.equal(canvas.width*canvas.height,1);
  globalThis.document={createElement:()=>({width:0,height:0,getContext(){return null;}})};
  await assert.rejects(()=>O.render(s,C,false),/畫布|資源/);
  globalThis.document={createElement:()=>({width:0,height:0,getContext(){return {fillRect(){},translate(){},drawImage(){}};},toDataURL(){return 'data:,';}})};
  await assert.rejects(()=>O.render(s,C,false),/畫布|資源/);
 }finally{globalThis.Image=previous.Image;globalThis.document=previous.document;}
});

test('actual Fo08 composite product list keeps final native product and source trademark together instead of a one-line orphan',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js'),c=M.readCatalog(I,R.digestText),d=I.documents.find(d=>d.id==='foamtec-08'),draft=M.pageDraft(1,c.page(d,1)),doc=C.fresh(),s=C.addTextStep(doc);s.title='實際來源用品參考';s.note=draft.note;s.sourceManual={kind:'reference',sourceSHA:d.sourceSHA,originalNote:s.note,referenceTable:draft.referenceTable,sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS,sourceTextMeasure:{measureText:t=>({width:Array.from(t).reduce((n,c)=>n+(/[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(c)?24:12),0),fontBoundingBoxAscent:22,fontBoundingBoxDescent:5,actualBoundingBoxAscent:21,actualBoundingBoxDescent:3})}})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),pages=await Promise.all(names.map(n=>z.file(n).async('string')));const footer=pages.find(p=>p.includes('均為應用材料公司的註冊商標'));assert.ok(footer&&footer.includes('Source BOM row '),'source footer stays beside at least the final native material item');
});

test('grouped original operation and source photo use the real native slide title rather than false logical part numbering',async()=>{
 const vm=require('node:vm'),C=require('../core.js'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js'),doc=C.fresh(),data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD3sAAAAASUVORK5CYII=';const a=C.addStep(doc,{sha:'exact-current-source-a',data,w:800,h:350}).step,b=C.addStep(doc,{sha:'exact-current-source-b',data,w:800,h:500}).step; a.title='原文步驟 4';b.title='原始圖 2';a.note='來源操作說明。';a.groupId=b.groupId='exact-source-group';a.sourceManual={kind:'procedure',sourceSHA:'a'.repeat(64),sourceOnly:true,operationAuthority:false};b.sourceManual={kind:'procedure-photo',sourceSHA:'a'.repeat(64),sourceOnly:true,operationAuthority:false};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});const z=await Zip.loadAsync(await O.generate('pptx',doc,{C,Zip,Pptx:sandbox.PptxGenJS})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)),pages=await Promise.all(names.map(n=>z.file(n).async('string')));const slide=pages.find(p=>p.includes('原文步驟 4'));assert.ok(slide);assert.ok(!slide.includes('原文步驟 4（1/2）'));assert.ok(slide.includes('原始圖 2')&&slide.includes('來源操作說明'));
});

test('actual Utah shared Fig3 has one durable asset but native figure in each distinct current source action group',async()=>{
 const vm=require('node:vm'),crypto=require('node:crypto'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js');
 const hash=x=>crypto.createHash('sha256').update(x).digest('hex'),png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=';
 const cat=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='kla-tencor-utah'),p3=M.pageDraft(3,cat.page(d,3)),p5=M.pageDraft(5,cat.page(d,5)),owners=p3.procedures.filter(g=>['6.3.3','6.3.4'].includes(g.number));
 assert.equal(owners.length,2);assert.equal(owners[0].crossPhotos[0].key,owners[1].crossPhotos[0].key);assert.notEqual(owners[0].ownerSourceSHA,owners[1].ownerSourceSHA);
 const page=(page,md,procedures)=>({...md,procedures,sha:hash('source-'+page),data:png,w:1224,h:1584,sourceManual:{sourceSHA:d.sourceSHA,page,pageCount:d.pages.length,sourceId:d.id,imageSHA:hash('source-'+page),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}});
 const a=page(3,p3,owners),b=page(5,p5,[]),pages=[a,b],key=owners[0].crossPhotos[0].key;
 for(const p of pages)for(const q of M.cropPlans(p)){const box=M.cropPixels(q.rect,p.w,p.h);p.crops[q.key]={sha:hash('fixture-'+q.key),data:png,w:box.w,h:box.h,pixelRect:box};}
 assert.ok(b.crops[key]);const doc=C.fresh();M.addToDocument(doc,{pages},C);
 const saved=C.validate(JSON.parse(JSON.stringify(doc))),asset=saved.steps.find(s=>s.sourceManual?.kind==='procedure-photo'&&s.kind==='image'),aliases=saved.steps.filter(s=>s.sourceManual?.visualReference);
 assert.equal(saved.steps.filter(s=>s.sha===asset.sha).length,1);assert.equal(aliases.length,1);assert.equal(aliases[0].data,undefined);assert.notEqual(asset.sourceManual.ownerSourceSHA,aliases[0].sourceManual.ownerSourceSHA);
 const original=JSON.stringify(saved);assert.equal(M.addToDocument(saved,{pages},C).length,0);assert.equal(JSON.stringify(saved),original);
 const output=M.exportProjection(saved,{includeAppendix:true});for(const n of ['6.3.3','6.3.4']){const body=output.steps.find(s=>s.sourceManual.kind==='procedure'&&s.sourceManual.number===n),photos=output.steps.filter(s=>s.groupId===body.groupId&&s.sourceManual.kind==='procedure-photo');assert.equal(photos.length,1);assert.equal(photos[0].data,asset.data);assert.equal(photos[0].sha,asset.sha);assert.equal(photos[0].sourceManual.ownerSourceSHA,body.sourceManual.ownerSourceSHA);}
 // Exact worker path: the presentation has two visible occurrences, while
 // the durable project has only one image asset and an independent alias.
 assert.throws(()=>C.validate(output),/重複的截圖/);
 for(const projected of [M.exportProjection(saved),output]){
  assert.equal(M.validateExportProjection(saved,projected,C),projected);
  const occurrence=projected.steps.find(s=>s.id===aliases[0].id);
  assert.equal(occurrence.data,asset.data);
  const forged=C.copy(projected);forged.steps.find(s=>s.id===aliases[0].id).data=png+'A';
  assert.throws(()=>M.validateExportProjection(saved,forged,C),/原圖投影/);
  const wrongOwner=C.copy(projected);wrongOwner.steps.find(s=>s.id===aliases[0].id).sourceManual.ownerSourceSHA=hash('other');
  assert.throws(()=>M.validateExportProjection(saved,wrongOwner,C),/原圖投影/);
  const unexpected=C.copy(projected);unexpected.steps.push({...asset,id:'unrelated-extra',groupId:undefined});
  assert.throws(()=>M.validateExportProjection(saved,unexpected,C),/重複的截圖/);
 }
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const z=await Zip.loadAsync(await O.generate('pptx',output,{C,Zip,Pptx:sandbox.PptxGenJS})),slides=await Promise.all(Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).map(n=>z.file(n).async('string')));
 for(const n of ['6.3.3','6.3.4']){const p=slides.find(s=>s.includes('原文步驟 '+n)&&s.includes('原廠圖 3'));assert.ok(p,'authored action and actual figure on same native slide '+n);assert.equal((p.match(/<p:pic>/g)||[]).length,2);}
 assert.ok(slides.every(s=>!s.includes('原圖與已加入來源完全相同')));assert.equal(JSON.stringify(saved),original);
 const edited=aliases[0];edited.note='獨立使用者補充';assert.equal(M.exportProjection(saved,{includeAppendix:true}).steps.find(x=>x.id===edited.id).note,edited.note);assert.notEqual(asset.note,edited.note);
 assert.ok(C.deleteStep(saved,edited.id));assert.ok(!M.exportProjection(saved,{includeAppendix:true}).steps.some(s=>s.id===edited.id));assert.ok(C.restoreStep(saved,edited.id));assert.ok(C.deleteStep(saved,asset.id));const held=M.exportProjection(saved,{includeAppendix:true});assert.ok(held.steps.some(s=>s.sourceManual.procedureHeld&&s.note.includes('原圖未在目前文件中')));assert.ok(!held.steps.some(s=>s.id===edited.id));assert.equal(saved.trash.length,1);assert.ok(C.restoreStep(saved,asset.id));
 const foreign=C.copy(saved);foreign.steps.find(s=>s.id===asset.id).sourceManual.originalPageSHA=hash('foreign');assert.ok(!M.exportProjection(foreign,{includeAppendix:true}).steps.some(s=>s.id===edited.id));
 const legacy=C.copy(saved),legacyRef=legacy.steps.find(s=>s.id===edited.id);delete legacyRef.sourceManual.visualReference;delete legacyRef.sourceManual.procedureStepId;legacyRef.note=legacyRef.sourceManual.originalNote+'\n原圖與已加入來源完全相同；見 '+asset.title+'。';
 assert.deepEqual(M.addToDocument(legacy,{pages},C).map(s=>s.id),[legacyRef.id]);assert.ok(legacyRef.sourceManual.visualReference);assert.equal(legacyRef.note,legacyRef.sourceManual.originalNote);assert.equal(M.addToDocument(legacy,{pages},C).length,0);
 const custom=C.copy(saved),customRef=custom.steps.find(s=>s.id===edited.id);delete customRef.sourceManual.visualReference;delete customRef.sourceManual.procedureStepId;customRef.note='使用者手動註解';assert.equal(M.addToDocument(custom,{pages},C).length,0);assert.equal(customRef.note,'使用者手動註解');assert.equal(customRef.sourceManual.visualReference,undefined);

});

test('actual Fo13 manifold action stays on the same native slide as its original Fig12, before secondary continuations',async()=>{
 const vm=require('node:vm'),crypto=require('node:crypto'),C=require('../core.js'),O=require('../office-export.js'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js'),I=require('../builtin-manual-pdf-source-drafts.json'),Zip=require('../vendor/jszip.min.js');
 const hash=x=>crypto.createHash('sha256').update(x).digest('hex'),png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XdcAAAAASUVORK5CYII=',cat=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='foamtec-13'),draft=M.pageDraft(6,cat.page(d,6)),g=draft.procedures.find(x=>x.number===11);
 assert.ok(g.crossPhotos.some(f=>f.figure==='12'));const page={...draft,sha:hash('Fo13 source geometry'),data:png,w:928,h:1200,procedures:[g],crossSourceFigures:draft.crossSourceFigures.filter(f=>g.crossPhotos.some(x=>x.key===f.key)),sourceManual:{sourceSHA:d.sourceSHA,page:6,pageCount:d.pages.length,sourceId:d.id,imageSHA:hash('Fo13 source geometry'),sourceOnly:true,operationAuthority:false,automaticStore:false},crops:{}};
 for(const q of M.cropPlans(page)){const b=M.cropPixels(q.rect,page.w,page.h);page.crops[q.key]={sha:hash(q.key),data:png,w:b.w,h:b.h,pixelRect:b};}
 const doc=C.fresh();M.addToDocument(doc,{pages:[page]},C);const out=M.exportProjection(doc);
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const measure={measureText:t=>({width:Array.from(t).reduce((n,c)=>n+(/[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(c)?24:12),0),fontBoundingBoxAscent:24,fontBoundingBoxDescent:7,actualBoundingBoxAscent:23,actualBoundingBoxDescent:3})};
 const z=await Zip.loadAsync(await O.generate('pptx',out,{C,Zip,Pptx:sandbox.PptxGenJS,sourceTextMeasure:measure})),names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>+a.match(/\d+/)[0]-+b.match(/\d+/)[0]),slides=await Promise.all(names.map(n=>z.file(n).async('string'))),first=slides.find(s=>s.includes('原文步驟 11')&&s.includes('原廠圖 12'));assert.ok(first);assert.equal((first.match(/<p:pic>/g)||[]).length,2);const visible=s=>[...s.matchAll(/<a:t>([^]*?)<\/a:t>/gu)].map(m=>m[1]).join('').replace(/\s+/gu,'');assert.ok(visible(first).includes(g.mark.text.replace(/\s+/gu,'')),'complete source action and actual associated photo must be on same first native slide whenever physically feasible');
 assert.ok(visible(first).includes(g.crossPhotos.find(f=>f.figure==='12').sourceCaption.replace(/\s+/gu,'')),'exact authored original Fig12 caption must stay with its actual photo rather than text-only continuation');
 assert.ok(visible(slides.join('')).includes('RPS保養僅使用去離子水稍微沾濕的MiraWIPE®高纖無塵布。'),'secondary safety source retained');
});

test('native direct PPTX and Word keep independent picture objects but emit each exact image binary only once',async()=>{
 const vm=require('node:vm'),crypto=require('node:crypto'),C=require('../core.js'),O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js'),path=require('node:path').posix;
 const pngs=['tests/fixtures/hybrid-unseen-public/before.png','tests/fixtures/hybrid-unseen-public/after.png'].map(f=>fs.readFileSync(f)),h=b=>crypto.createHash('sha256').update(b).digest('hex');
 const step=(id,b)=>({id,kind:'image',title:id,note:'editable '+id,marks:[],sha:h(b),w:b.readUInt32BE(16),h:b.readUInt32BE(20),data:'data:image/png;base64,'+b.toString('base64')});
 const doc={title:'Synthetic direct native images',steps:[step('first',pngs[0]),step('second',pngs[0]),step('different',pngs[1])],trash:[]};
 const sandbox={JSZip:Zip,console,TextEncoder,TextDecoder,Buffer,setTimeout,clearTimeout,Promise,process};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../vendor/pptxgen.min.js'),'utf8'),sandbox,{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 for(const f of ['pptx','docx']){
  const z=await Zip.loadAsync(await O.generate(f,doc,{C,Zip,Pptx:sandbox.PptxGenJS,renderImage:async s=>({data:s.data,w:s.w,h:s.h})})),prefix=f==='pptx'?'ppt':'word',parts=Object.keys(z.files).filter(n=>n.startsWith(prefix+'/media/')&&z.file(n));
  assert.equal(parts.length,2,f+' exactly distinct native image bytes');
  const hashes=await Promise.all(parts.map(n=>z.file(n).async('nodebuffer').then(h)));assert.deepEqual(new Set(hashes),new Set(pngs.map(h)));
  const pages=f==='pptx'?Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)):['word/document.xml'],refs=[];
  for(const name of pages){
   const xml=await z.file(name).async('string'),rp=path.dirname(name)+'/_rels/'+path.basename(name)+'.rels',rels=z.file(rp)&&await z.file(rp).async('string');
   for(const object of xml.matchAll(f==='pptx'?/<p:pic>[^]*?<\/p:pic>/g:/<w:drawing>[^]*?<\/w:drawing>/g)){
    const re=object[0].match(/r:embed="([^"]+)"/),id=object[0].match(f==='pptx'?/<p:cNvPr[^>]*\bid="([^"]+)"/:/<wp:docPr[^>]*\bid="([^"]+)"/);
    assert.ok(re&&id);const rel=[...rels.matchAll(/<Relationship\b[^>]*\/>/g)].find(x=>x[0].includes('Id="'+re[1]+'"'));assert.ok(rel);
    const a=path.normalize(path.join(path.dirname(name),rel[0].match(/Target="([^"]+)"/)[1]));assert.ok(z.file(a));refs.push({id:id[1],page:name,part:a});
   }
  }
  assert.equal(refs.length,3);assert.equal(new Set(refs.map(x=>x.page+':'+x.id)).size,3);assert.equal(refs[0].part,refs[1].part);assert.notEqual(refs[1].part,refs[2].part);
 }
});

test('native package optimization preserves non-image-linked, different media, per-part content types and unknown relationship graphs',async()=>{
 const O=require('../office-export.js'),Zip=require('../vendor/jszip.min.js');
 const NS='http://schemas.openxmlformats.org/package/2006/relationships',OD='http://schemas.openxmlformats.org/officeDocument/2006/relationships',root=x=>'<Relationships xmlns="'+NS+'">'+x+'</Relationships>',rel=(i,t,n,mode='')=>'<Relationship Id="rId'+i+'" Type="'+OD+'/'+t+'" Target="'+n+'"'+mode+'/>';
 const zip=new Zip(),parts=['a.png','b.png','foreign.png','distinct.png','override.png','own.png'];
 for(const n of parts)zip.file('ppt/media/'+n,new Uint8Array(n==='distinct.png'?[3,2,1]:[1,2,3]));
 zip.file('ppt/media/_rels/own.png.rels',root(''));
 zip.file('[Content_Types].xml','<Types><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/media/override.png" ContentType="image/png"/></Types>');
 zip.file('ppt/slides/slide1.xml','native object identity must stay exact');
 zip.file('ppt/slides/_rels/slide1.xml.rels',root(parts.map((n,i)=>rel(i+1,'image','../media/'+n)).join('')+rel(7,'hyperlink','https://example.org/b.png',' TargetMode="External"')+rel(8,'package','../media/foreign.png')));
 await O.shareExactNativeImageParts(zip);
 assert.ok(zip.file('ppt/media/a.png'));assert.equal(zip.file('ppt/media/b.png'),null);
 for(const n of parts.slice(2))assert.ok(zip.file('ppt/media/'+n));
 const rels=await zip.file('ppt/slides/_rels/slide1.xml.rels').async('string');assert.ok(rels.includes(rel(2,'image','../media/a.png')));assert.ok(rels.includes(rel(7,'hyperlink','https://example.org/b.png',' TargetMode="External"')));assert.ok(rels.includes(rel(8,'package','../media/foreign.png')));
 assert.equal(await zip.file('ppt/slides/slide1.xml').async('string'),'native object identity must stay exact');
 const other=new Zip();for(const n of ['x.png','y.png'])other.file('word/media/'+n,new Uint8Array([1,1]));
 other.file('[Content_Types].xml','<Types><Default Extension="png" ContentType="image/png"/></Types>');
 other.file('word/_rels/document.xml.rels',root(rel(1,'image','media/x.png')+rel(2,'image','media/y.png')+rel(3,'image','media/%79.png')));
 const before=await other.file('word/_rels/document.xml.rels').async('string');await O.shareExactNativeImageParts(other);assert.ok(other.file('word/media/y.png'));assert.equal(await other.file('word/_rels/document.xml.rels').async('string'),before,'unknown internal URI cannot orphan a possibly referenced part');
});
