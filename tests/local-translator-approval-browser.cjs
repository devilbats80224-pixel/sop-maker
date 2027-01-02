// Actual browser, two paths on one fresh isolated origin, exact source modules.
// No network/site data/model, and no user browser profile. For candidate CI:
// TRANSLATOR_SOURCE=/absolute/verified/translator/checkout node tests/local-translator-approval-browser.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),translator=process.env.TRANSLATOR_SOURCE;
if(!translator)throw Error('TRANSLATOR_SOURCE must name the verified compatible translator source checkout');
const req=createRequire(path.join(translator,'package.json')),esbuild=req('esbuild'),{chromium}=req('playwright');
const origin='https://devilbats80224-pixel.github.io',producer='/offline-manual-translator/',reader='/sop-maker/',foreign='https://example.invalid/sop-maker/';
const source="Inspect the film on the cover.",zh="檢查蓋上的薄膜。",corrected="檢查蓋子上的薄膜。";
(async()=>{
 const modules={
  'local-durable-memory.mjs':['createDurableMemory','indexedMemoryIO'],
  'local-portable-backup.mjs':['createPortableBackup','readPortableBackup','authorizePortableMemory'],
  'local-sop-approved-projection.mjs':['projectLocalSopApproval'],
  'translation-memory.mjs':['rememberCorrection','serializeCorrections','readCorrections'],
  'local-memory-recycle.mjs':['changeLocalMemoryRecycle'],
  'glossary.mjs':['defaultTerms'],
  'core.mjs':['parseGlossary'],
  'local-native-action-format.mjs':['createLocalNativeActionSnapshot'],
  'bounded-source-sha.mjs':['exactSourceSHA256']
 };
 const imports=Object.entries(modules).map(([module,names])=>'import {'+names.join(',')+'} from '+JSON.stringify('./src/'+module)+';').join('\n');
 const names=Object.values(modules).flat();
 const manifest=JSON.parse(fs.readFileSync(path.join(translator,'src/trained-mozilla-public-release-assets.json'))),nativePath=process.env.TRANSLATOR_NATIVE_INDEX;
 if(!nativePath)throw Error('TRANSLATOR_NATIVE_INDEX must name the verified current public native index asset');
 const nativeBytes=fs.readFileSync(nativePath),pin=manifest.assets['mozilla-native-index'];
 assert.equal(nativeBytes.length,pin.bytes);assert.equal(createHash('sha256').update(nativeBytes).digest('hex'),pin.sha256);
 // Use the exact production public-derived build boundary, not test
 // substitutions or 493MB private archive/frame dependencies.
 const previous=process.cwd();process.chdir(translator);
 const policy=await import(pathToFileURL(path.join(translator,'scripts/public-derived-model-release.mjs')));
 const authority=await policy.readPublicDerivedAuthority(JSON.parse(nativeBytes),manifest);
 let result;try{result=await esbuild.build({stdin:{contents:imports+'\nObject.assign(globalThis,{'+names.join(',')+'});',resolveDir:translator,sourcefile:'same-origin-fixture.mjs'},bundle:true,write:false,platform:'browser',format:'iife',target:'es2022',logLevel:'silent',metafile:true,minify:true,plugins:[policy.publicDerivedModelPlugin(authority)]});}finally{process.chdir(previous);}
 assert.ok(!Object.keys(result.metafile.inputs).some(n=>/public-draft-first-preview-.*\.json$/u.test(n)),'no raw archive frame input');
 const bundle=result.outputFiles[0].text;if(process.env.PROBE_BUNDLE_ONLY==='1'){console.log(JSON.stringify({bytes:Buffer.byteLength(bundle),inputs:Object.values(result.metafile.outputs).flatMap(x=>Object.entries(x.inputs)).sort((a,b)=>b[1].bytesInOutput-a[1].bytesInOutput).slice(0,10)}));return;}const html='<!doctype html><meta charset=utf-8><title>Isolated local approval fixture</title>',scripts=['translator-lexicon.js','core.js','photo-reference.js','approved-semantic-bridge.js','local-translator-approval.js'];
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 let receiver;
 try {
  const context=await browser.newContext({serviceWorkers:'block'});let unexpected=0;
  const routeFixture=async route=>{const u=new URL(route.request().url());if(u.origin===origin&&u.pathname===producer+'fixture.js')return route.fulfill({contentType:'application/javascript',body:bundle});
   if((u.origin===origin||u.origin==='https://example.invalid')&&u.pathname.startsWith(reader)){const name=u.pathname.slice(reader.length);if(scripts.includes(name))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,name))});if(name==='builtin-approved-semantic-bridge.json')return route.fulfill({contentType:'application/json',body:fs.readFileSync(path.join(root,name))});}
   if((u.origin===origin&&[producer,reader].includes(u.pathname))||route.request().url()===foreign)return route.fulfill({contentType:'text/html',body:html});unexpected++;return route.abort();};
  await context.route('**/*',routeFixture);
  const page=await context.newPage(),maker=await context.newPage();await page.goto(origin+producer);await maker.goto(origin+reader);
  await page.addScriptTag({url:origin+producer+'fixture.js'});for(const script of scripts)await maker.addScriptTag({url:origin+reader+script});await maker.evaluate(async()=>SopApprovedSemanticBridge.setCurrent(SopApprovedSemanticBridge.create(await (await fetch('builtin-approved-semantic-bridge.json')).json())));
  const setup=await page.evaluate(async({source,zh})=>{
   const edition=exactSourceSHA256('synthetic edition'),scope='fab:document-'+edition;
   const native={schema:'local-native-approved-owner-v1',edition,page:1,profile:'fab',role:'body',ordinals:[2],sourceSHA:exactSourceSHA256(source),ownerSHA:exactSourceSHA256('synthetic owner'),termsSHA:exactSourceSHA256('synthetic terms')};
   const correction={scope,source,translation:zh,nativeActions:[native]};
   const empty={corrections:'',automatic:'',drafts:'',glossary:''};
   const validate=x=>({...empty,...x,corrections:x.corrections?serializeCorrections(readCorrections(x.corrections,{contextual:'trusted-local'})):'',glossary:x.glossary?JSON.stringify(JSON.parse(x.glossary)):''});
   const mem=createDurableMemory({move:indexedMemoryIO(indexedDB,{projectApproved:projectLocalSopApproval}),seed:()=>empty,validate});
   await mem.start();globalThis.fixture={mem,correction,native,source,scope,terms:target=>JSON.stringify({preset:'auto',terms:defaultTerms('auto')+'\nDemo Sensor = '+target}),options:{parse:parseGlossary,baseline:defaultTerms,preset:'auto'}};
   await mem.save({corrections:serializeCorrections(rememberCorrection([],correction)),glossary:fixture.terms('測試感測器')},{approvedCorrection:correction});
   return {scope,native};
  },{source,zh});
  const query=()=>maker.evaluate(async({source,scope,native})=>{
   const live=await SopLocalTranslatorApproval.refresh();return {revision:live?.revision??null,term:SopCore.termFor('Demo Sensor')?.target??null,phrase:live?.exact({source,scope})?.target??null,owner:live?.exact({source,owner:native})?.target??null,foreignOwner:live?.exact({source,owner:{...native,page:2}})??null,foreignScope:live?.exact({source,scope:'fab:document-'+'f'.repeat(64)})??null,manualOverride:SopCore.termFor('Demo Sensor',[{source:'Demo Sensor',target:'手動標籤',scope:'本機',origin:'user-selected'}])?.target??null};
  },{source,...setup});
  const first=await query();assert.deepEqual(first,{revision:2,term:'測試感測器',phrase:zh,owner:zh,foreignOwner:null,foreignScope:null,manualOverride:'手動標籤'});
  // Correct the same exact source natively. Existing owner receives current
  // new target, and the old target is not a competing SOP choice.
  await page.evaluate(async corrected=>{const f=fixture,r={...f.correction,translation:corrected};await f.mem.save({corrections:serializeCorrections(rememberCorrection([f.correction],r)),glossary:f.terms('校正感測器')},{approvedCorrection:r});f.correction=r;},corrected);
  const second=await query();assert.equal(second.revision,3);assert.equal(second.term,'校正感測器');assert.equal(second.phrase,corrected);assert.equal(second.owner,corrected);
  const canonical=await page.evaluate(async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('paperflow-vetted-memory-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});try{return await new Promise((ok,no)=>{const tx=db.transaction('memory','readonly'),os=tx.objectStore('memory'),a=os.get('vetted'),b=os.get('sop-approved');tx.oncomplete=()=>ok({record:a.result,index:b.result});tx.onerror=()=>no(tx.error);});}finally{db.close();}});
  assert.equal(canonical.record.revision,canonical.index.revision);assert.ok(!Object.hasOwn(canonical.record,'sopApproved'));assert.ok(!JSON.stringify(canonical.index).includes(corrected));assert.ok(!JSON.stringify(canonical.index).includes('校正感測器'));
  // Cross-profile full JSON portable merge reads the same transactional
  // producer/receiver projection, not a separate Maker terms store.
  const raw=await page.evaluate(async()=>createPortableBackup({history:{generation:1,legacyBlocked:false,rows:[]},memory:await fixture.mem.exportPortable()}));
  receiver=await browser.newContext({serviceWorkers:'block'});await receiver.route('**/*',routeFixture);
  const b=await receiver.newPage(),m=await receiver.newPage();await b.goto(origin+producer);await b.addScriptTag({url:origin+producer+'fixture.js'});
  const merged=await b.evaluate(async raw=>{
   const empty={corrections:'',automatic:'',drafts:'',glossary:''},validate=x=>({...empty,...x,corrections:x.corrections?serializeCorrections(readCorrections(x.corrections,{contextual:'trusted-local'})):'',glossary:x.glossary?JSON.stringify(JSON.parse(x.glossary)):''});
   const mem=createDurableMemory({move:indexedMemoryIO(indexedDB,{projectApproved:projectLocalSopApproval}),seed:()=>empty,validate});await mem.start();
   await mem.save({glossary:JSON.stringify({preset:'auto',terms:defaultTerms('auto')+'\nIndependent Local Fixture = 獨立測試詞'})});
   const backup=await readPortableBackup(raw),admitted=await authorizePortableMemory(backup.memory,{confirm:()=>true});
   const result=await mem.importPortable(admitted.record,{contextualApproval:admitted.capability,restoreCleared:true});
   return {revision:result.record.revision};
  },raw);
  const openReader=async()=>{await m.goto(origin+reader);for(const script of scripts)await m.addScriptTag({url:origin+reader+script});await m.evaluate(async()=>SopApprovedSemanticBridge.setCurrent(SopApprovedSemanticBridge.create(await (await fetch('builtin-approved-semantic-bridge.json')).json())));};
  const inspectMerged=()=>m.evaluate(async({source,scope,native})=>{const live=await SopLocalTranslatorApproval.refresh();return {revision:live?.revision,term:SopCore.termFor('Demo Sensor')?.target??null,existing:SopCore.termFor('Independent Local Fixture')?.target??null,phrase:live?.exact({source,scope})?.target??null,owner:live?.exact({source,owner:native})??null,foreign:live?.exact({source,scope:'fab:document-'+'f'.repeat(64)})??null,builtin:SopCore.termFor('Chamber')?.target??null};},{source,...setup});
  await openReader();const received=await inspectMerged();assert.deepEqual(received,{revision:merged.revision,term:'校正感測器',existing:'獨立測試詞',phrase:corrected,owner:null,foreign:null,builtin:'腔室'});
  await openReader();assert.deepEqual(await inspectMerged(),received,'Maker navigation reuses actual imported local memory; no second import');
  await receiver.close();receiver=null;
  // Settings/recycle removes only actual local rows, not a built-in source.
  await page.evaluate(async()=>{const f=fixture;await f.mem.changeRecycle(r=>changeLocalMemoryRecycle(r,{type:'move-correction',record:f.correction},f.options));await f.mem.changeRecycle(r=>changeLocalMemoryRecycle(r,{type:'move-custom',source:'demo sensor',target:'校正感測器'},f.options));});
  const revoked=await query();assert.equal(revoked.revision,5);assert.equal(revoked.term,null);assert.equal(revoked.phrase,null);assert.equal(revoked.owner,null);
  const builtIn=await maker.evaluate(()=>SopCore.termFor('Chamber')?.target);assert.equal(builtIn,'腔室');
  await page.evaluate(async()=>{await fixture.mem.clear();});const cleared=await query();assert.equal(cleared.revision,null);assert.equal(cleared.term,null);assert.equal(cleared.phrase,null);assert.equal(cleared.owner,null);
  assert.equal(await maker.evaluate(()=>SopCore.termFor('Chamber')?.target),'腔室');
  // Fresh different origin cannot read same local memory and no DB is created.
  const outsider=await context.newPage();await outsider.goto(foreign);for(const script of scripts)await outsider.addScriptTag({url:'https://example.invalid'+reader+script});assert.equal(await outsider.evaluate(async()=>{await SopLocalTranslatorApproval.refresh();return SopLocalTranslatorApproval.current;}),null);assert.equal(await outsider.evaluate(async()=>(await indexedDB.databases()).length),0);
  assert.equal(unexpected,0,'no network request outside isolated fixture paths');
  console.log(JSON.stringify({schema:'same-origin-local-approved-browser-v1',realIndexedDB:true,producerReaderSameOrigin:true,add:true,replace:true,revoke:true,clear:true,immutableBuiltin:true,foreignDenied:true,portableCrossProfile:true,portableImportCount:1,pendingNativeOwnerHeld:true,noDuplicateTarget:true,networkRequestsOutsideFixture:unexpected,producerBundleBytes:Buffer.byteLength(bundle)}));
 }finally{await receiver?.close();await browser.close();}
})().catch(e=>{console.error(e.stack||String(e));process.exitCode=1;});
