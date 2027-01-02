const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../local-translator-approval.js'),C=require('../core.js'),sha=require('../photo-reference.js').digestText;
const edition=sha('synthetic edition'),scope='fab:document-'+edition,source='Close the demo inspection cover.',target='關閉測試檢查蓋。',key=sha(JSON.stringify(['verified-automatic-phrase-v1',scope,source]));
const owner={schema:'local-native-approved-owner-v1',edition,page:1,profile:'fab',role:'body',ordinals:[2],sourceSHA:sha(source),ownerSHA:sha('owner'),termsSHA:sha('terms')};
const view=r=>L.create(r,r.sopApproved);
function fixture(revision=1,{term='測試感測器',blocked=false,cleared=false}={}){
 const glossary=term?JSON.stringify({preset:'auto',terms:'demo sensor = '+term}):'',automatic=JSON.stringify({version:1,rows:[blocked?{key,blocked:true}:{key,translation:target}]}),corrections='';
 const data={glossary,automatic,corrections},body={schema:'paperflow-local-sop-approved-index-v1',revision,sourceOnly:true,operationAuthority:false,payloadSHA:sha(JSON.stringify([corrections,automatic,glossary])),terms:term?[{sourceSHA:sha('demo sensor'),targetSHA:sha(term),preset:'auto'}]:[],explicit:[],native:[blocked?{owner,blocked:true}:{owner,targetSHA:sha(target)}],automatic:[blocked?{key,blocked:true}:{key,targetSHA:sha(target)}]};
 return {version:1,revision,cleared,data,sopApproved:{...body,digest:sha(JSON.stringify(body))}};
}
test('reads one revision and exact scoped native/phrase or custom term; stale, foreign and revoked held',()=>{
 let record=fixture(),index=view(record);assert.equal(index.term('Demo Sensor').target,'測試感測器');assert.equal(index.exact({source,scope}).target,target);assert.equal(index.exact({source,owner}).target,target);assert.equal(index.exact({source,scope}).operationAuthority,false);
 assert.equal(index.exact({source,scope:'fab:document-'+sha('foreign')}),null);assert.equal(index.exact({source,owner:{...owner,page:2}}),null);assert.equal(index.exact({source}),null);
 record.data.glossary='';assert.equal(view(record),null);record=fixture();record.revision++;assert.equal(view(record),null);
 index=view(fixture(2,{term:'校正感測器'}));assert.equal(index.term('Demo Sensor').target,'校正感測器');index=view(fixture(3,{term:null,blocked:true}));assert.equal(index.term('Demo Sensor'),null);assert.equal(index.exact({source,scope}),null);assert.equal(index.exact({source,owner}),null);assert.equal(view(fixture(4,{cleared:true})),null);
});
test('different origin or disabled storage never opens translator DB; no creation for missing DB',async()=>{
 let opened=0;const factory={databases:async()=>[],open(){opened++;throw Error('unexpected');}},storage={getItem:()=>null};
 assert.equal(await L.read({factory,storage,location:{origin:'https://example.org',pathname:'/sop-maker/'}}),null);
 assert.equal(await L.read({factory,storage:{getItem:()=> 'off'},location:{origin:'https://devilbats80224-pixel.github.io',pathname:'/sop-maker/'}}),null);
 assert.equal(await L.read({factory,storage,location:{origin:'https://devilbats80224-pixel.github.io',pathname:'/sop-maker/'}}),null);assert.equal(opened,0);
});
test('current local translation custom term participates in Maker actual label rule, manual override retained',()=>{
 global.SopLocalTranslatorApproval={current:view(fixture())};try{
 assert.equal(C.termFor('Demo Sensor').target,'測試感測器');
 assert.equal(C.termFor('Demo Sensor',[{source:'Demo Sensor',target:'本機手動標籤',scope:'本機',origin:'user-selected'}]).target,'本機手動標籤');
 assert.equal(C.applicableTerm(C.termFor('Demo Sensor')),true);
 assert.ok(C.lexiconPage([], 'Demo Sensor').rows.some(r=>r.target==='測試感測器'&&r.origin==='本機翻譯器'));
 }finally{delete global.SopLocalTranslatorApproval;}
});
test('actual reader opens existing store readonly and reads record/index together; next refresh retires old target',async()=>{
 let row=fixture(),opens=0,closed=0;const factory={databases:async()=>[{name:'paperflow-vetted-memory-v1'}],open(name,version){assert.equal(name,'paperflow-vetted-memory-v1');assert.equal(version,1);opens++;const req={result:{objectStoreNames:{contains:n=>n==='memory'},close(){closed++},transaction(store,mode){assert.equal(store,'memory');assert.equal(mode,'readonly');const tx={},keys=[];tx.objectStore=()=>({get(k){keys.push(k);const r={};queueMicrotask(()=>{r.result=k==='vetted'?row:row.sopApproved;r.onsuccess();if(k==='sop-approved'){assert.deepEqual(keys,['vetted','sop-approved']);tx.oncomplete();}});return r;}});return tx;}}};queueMicrotask(()=>req.onsuccess());return req;}},options={factory,storage:{getItem:()=>null},location:{origin:'https://devilbats80224-pixel.github.io',pathname:'/sop-maker/'}};
 await L.refresh(options);assert.equal(L.current.term('Demo Sensor').target,'測試感測器');
 row=fixture(2,{term:'校正感測器'});await L.refresh(options);assert.equal(L.current.term('Demo Sensor').target,'校正感測器');
 row=fixture(3,{term:null,blocked:true});await L.refresh(options);assert.equal(L.current.term('Demo Sensor'),null);assert.equal(opens,3);assert.equal(closed,3);L.invalidate();
});
