'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),H=require('../photo-reference.js').digestText,B=require('../approved-semantic-bridge.js'),P=require('../builtin-approved-semantic-bridge.json'),I=require('../builtin-manual-knowledge-index.json'),L=require('../translator-lexicon.js'),K=require('../knowledge-reference.js'),C=require('../core.js'),sourcePins=require('./fixtures/shared-approved-semantic-current-source-pins.json');
const bridge=B.create(P,I.documents),clone=x=>JSON.parse(JSON.stringify(x));
test('one exact current positive authority with complete active origins and no raw source/manual/draft data',()=>{
 const {bridgeSHA,...body}=P;A.equal(H(JSON.stringify(body)),bridgeSHA);A.equal(P.pairs.length,P.receipt.eligiblePairs);A.equal(P.pairs.reduce((n,x)=>n+x.origins.length,0),P.receipt.activeSourceOrigins);A.equal(P.recovered.length,P.receipt.recoveredPairs);
 const by=new Map(P.pairs.map(x=>[x.ordinal,x]));A.ok(Object.values(P.canonicalRefs).every(n=>by.has(n)));A.ok(P.pairs.every(x=>Object.keys(x).sort().join(',')==='ordinal,origins,sourceSHA,targetSHA'));A.ok(P.pairs.every(x=>H(P.targets[x.targetSHA])===x.targetSHA));A.ok(P.terms.every(x=>typeof x.source==='string'&&H(x.source)===x.sourceSHA));A.equal(P.operationAuthority,false);A.equal(P.automaticStore,false);
 const wrong=clone(P);wrong.targets[P.pairs[0].targetSHA]='wrong sense';A.throws(()=>B.create(wrong,I.documents),/指紋/);
 const old=clone(P);const {bridgeSHA:_,...raw}=old;raw.pairs[0].origins.push({edition:'0'.repeat(64),page:1,kind:'historical',evidenceSHA:'0'.repeat(64)});A.throws(()=>B.create({...raw,bridgeSHA:H(JSON.stringify(raw))},I.documents),/指紋/);
});
test('Current Grit, Utah title, four source groups and MIT verified gas owner resolve current only',()=>{
 for(const pin of sourcePins.proofs){const p=P.pairs.find(x=>x.ordinal===pin.ordinal),hit=bridge.exact(pin);A.equal(p?.sourceSHA,pin.sourceSHA);A.equal(p.targetSHA,pin.targetSHA);A.ok(hit);A.equal(hit.targetSHA,pin.targetSHA);A.equal(H(hit.target),pin.targetSHA);A.equal(hit.operationAuthority,false);A.equal(hit.automaticStore,false);
 for(const bad of [{...pin,edition:'f'.repeat(64)},{...pin,page:9999},{...pin,evidenceSHA:'a'.repeat(64)},{...pin,kind:'unverified'},{sourceSHA:pin.sourceSHA}])A.equal(bridge.exact(bad),null);
 A.equal(bridge.exact({...pin,disabledKeys:[hit.key]}),null);
 }
 A.match(bridge.exact(sourcePins.proofs.find(x=>x.ordinal===815)).target,/280 Grit/);
 const mit=sourcePins.proofs.find(x=>x.ordinal===3828);A.ok(mit);A.equal(bridge.exact(mit).targetSHA,mit.targetSHA);A.equal(bridge.exact({...mit,edition:'f'.repeat(64)}),null);
 for(const x of sourcePins.proofs.filter(x=>x.ordinal===2183))A.equal(bridge.exact(x).target,'Tencor 輪廓儀操作規程（Profilometer SOP）');
 const f=sourcePins.proofs.find(x=>x.ordinal===3794);A.match(bridge.exact(f).target,/豐美國際的最終擦拭程序/);A.equal(bridge.exact({...f,evidenceSHA:'c21ffeab79c7f59ce18e7700ac2ca3ee073142902de061de98d8269d2c976ed0'}),null);
 A.ok(!P.pairs.some(x=>x.targetSHA==='b010a14dd085dea6322826ee0a19819c04a37e764df053b2f232a3ab31d7dbf6'));A.ok(!Object.values(P.targets).some(x=>H(x)==='b010a14dd085dea6322826ee0a19819c04a37e764df053b2f232a3ab31d7dbf6'));
});
test('recovered native logical source only shares exact verified context and stale scope never guesses',()=>{
 for(const p of P.recovered){for(const o of p.origins){const hit=bridge.exact({sourceSHA:p.sourceSHA,...o});A.ok(hit);A.equal(hit.recoveredSourceSHA,p.sourceSHA);A.equal(hit.targetSHA,p.targetSHA);A.equal(bridge.exact({sourceSHA:p.sourceSHA}),null);A.equal(bridge.exact({sourceSHA:p.sourceSHA,...o,evidenceSHA:'0'.repeat(64)}),null);}}
});
test('active semantic bridge drives Maker retrieval, source-roles stay independent, stale knowledge omitted and local disable honored',()=>{
 const k=K.createLookup(I,L,null,null,bridge),active=I.rows.filter(r=>bridge.rowStatus(r)==='active');A.equal(k.count,active.length);A.equal(k.semanticCount,bridge.count);A.ok(I.rows.some(r=>bridge.rowStatus(r)==='superseded'));A.ok(I.rows.some(r=>bridge.rowStatus(r)==='held'));
 const result=k.browse({kind:'semantic',query:'280 Grit',limit:100});A.ok(result.matched);A.ok(result.items.every(x=>x.operationAuthority===false));
 const hit=bridge.candidates({texts:['Wafer']});A.ok(hit.some(x=>x.labels.some(y=>y.target==='晶圓')));A.ok(hit.every(x=>x.operationAuthority===false));
 A.ok(!bridge.candidates({texts:['Export Graph']}).some(x=>x.labels.some(y=>y.source.toLowerCase()==='export graph')));A.equal(bridge.generalTerm('ESC'),null);
 const before=bridge.browse({query:'Grit',limit:1}).items[0],hidden=bridge.browse({query:'Grit',disabledKeys:[before.key],limit:1});A.equal(hidden.items[0].disabled,true);
 // Public bridge is a local read-only reference, not a learned operation or
 // mutation of a private user glossary. User-authored choices are preserved.
 const previous=global.SopApprovedSemanticBridge;global.SopApprovedSemanticBridge=B;B.setCurrent(bridge);
 try{A.equal(C.termFor('Wafer').target,'晶圓');A.equal(C.termFor('Chamber').target,'腔室');B.setDisabledKeys([bridge.generalTerm('Chamber').key]);A.equal(C.termFor('Chamber'),null);B.setDisabledKeys([]);A.equal(C.termFor('Wafer',[{source:'Wafer',target:'自訂晶圓',scope:'本機',origin:'user-selected'}]).target,'自訂晶圓');A.equal(C.lexiconPage([],'',0).sourceCommit,P.translatorCommit);A.equal(C.lexiconPage([],'Export Graph',0).rows.some(x=>x.source.toLowerCase()==='export graph'),false);}
 finally{B.setDisabledKeys([]);B.setCurrent(null);global.SopApprovedSemanticBridge=previous;}
});
test('legacy WxP fragment is not a current approval; exact verified RIT safety remains independently visible',()=>{
 const old=I.rows.find(r=>r.sourceId==='amat-wxp-wxz-correct'&&r.page===7&&r.ordinal===4);
 A.equal(old.sourceSHA256,'200752716352d56223eb2f86e97460d4e3c0387ffc62f89b3568ed9e7f3ca06e');
 A.equal(old.translationSHA256,'4d16f31d4bd21e95243f64a97321e61063172bad5a0532265a763a25df7415b6');
 A.equal(bridge.rowStatus(old),'not-in-current-canonical-authority');
 const k=K.createLookup(I,L,null,null,bridge);
 A.equal(k.browse({query:'接續第6頁'}).matched,0);
 const whole=P.pairs.find(p=>p.ordinal===3009);A.equal(whole.sourceSHA,'dcc77426041544cc4d707f9253ae02dc97e97fa94aad472ea2f52e839242f837');A.equal(whole.targetSHA,'ded34d532d1c2ab6651fb6a1da9620ae548b8b7f505a1e0df3007678146ab1b9');
 const origin=whole.origins.find(o=>o.page===7&&o.kind==='body-group');A.ok(origin);const exact=bridge.exact({sourceSHA:whole.sourceSHA,...origin});A.equal(exact.targetSHA,whole.targetSHA);A.equal(exact.operationAuthority,false);A.equal(bridge.exact({sourceSHA:old.sourceSHA256,...origin}),null);
 const combined=k.browse({kind:'semantic',query:'皆無法再擦除更多沉積物'}).items;A.deepEqual(combined.map(r=>r.page).sort(),[6,7]);A.ok(combined.every(r=>r.sourceId===old.sourceId&&r.sourceKind==='body-group'&&r.operationAuthority===false));
 const safe=I.rows.find(r=>r.sourceId==='rit-asml'&&r.page===3&&r.ordinal===16);
 A.equal(bridge.rowStatus(safe),'active');const matching=k.browse({query:'聯絡機台技術人員'}).items;
 A.ok(matching.some(r=>r.sourceId===safe.sourceId&&r.page===safe.page&&r.ordinal===safe.ordinal&&r.operationAuthority===false));
});
test('R9 all 26 independently current exact scopes use the shared one native source authority without fabricated operation or old heading alternate',()=>{
 const {r9}=sourcePins;A.equal(r9.nativeIndexSHA,'a784a24c35637480a42945f9c8e506f4462d30029a4b01970c97fe6fa0b17122');A.equal(r9.proofs.length,26);A.equal(P.receipt.eligiblePairs,3800);A.equal(P.receipt.activeSourceOrigins,6604);A.equal(P.receipt.retiredTargetsOmitted,48);
 for(const q of r9.proofs){const hit=bridge.exact(q);A.ok(hit,q.edition+':'+q.page+':'+q.sourceOrdinal);A.equal(hit.targetSHA,q.targetSHA);A.equal(hit.operationAuthority,false);A.equal(hit.automaticStore,false);for(const bad of [{...q,edition:'f'.repeat(64)},{...q,evidenceSHA:'0'.repeat(64)},{...q,page:9999},{sourceSHA:q.sourceSHA}])A.equal(bridge.exact(bad),null);}
 A.equal(r9.proofs.filter(q=>q.semanticOnly).length,1);A.equal(r9.proofs.find(q=>q.semanticOnly).page,8);A.ok(!P.pairs.some(p=>p.ordinal===117));A.deepEqual(P.pairs.find(p=>p.ordinal===99).origins.map(o=>o.page).sort((a,b)=>a-b),[3,4,5,6,7,8,9]);
});

test('R10 Fo13 complete original three labels uses exact shared corrected source, not inactive old pair or foreign scope',()=>{
 const {r10}=sourcePins,q=r10.proof;A.equal(P.nativeIndexSHA,r10.nativeIndexSHA);const hit=bridge.exact(q);A.ok(hit);A.equal(hit.targetSHA,q.targetSHA);A.equal(hit.target,'電源線\n訊號線\n歧管');A.equal(hit.operationAuthority,false);A.equal(hit.automaticStore,false);A.equal(q.semanticOnly,true);A.ok(!P.pairs.some(x=>x.ordinal===437));A.ok(!Object.hasOwn(P.targets,'2ed191e4250ea5e6995f8649ae9db6029e67afe72782a02f4537bcf021730b61'));for(const bad of [{...q,edition:'f'.repeat(64)},{...q,page:4},{...q,evidenceSHA:'ca6d1cfee3d40f59e3a8801ebaa4663d3aedf418d6ed69fcf1406407ff1cb08f'},{sourceSHA:q.sourceSHA}])A.equal(bridge.exact(bad),null);
});
test('public compact browser source pin matches actual current Maker semantic source provenance',()=>{
 const pin=require('./fixtures/local-approved-translator-source.json');
 A.equal(P.translatorCommit,pin.commit);A.equal(P.nativeIndexSHA,pin.nativeIndex.sha256);A.equal(P.nativeRelease,pin.releaseTag);
 A.ok(/^[a-f0-9]{40}$/.test(pin.tree));
});
