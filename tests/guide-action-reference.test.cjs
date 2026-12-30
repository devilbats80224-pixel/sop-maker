const test=require('node:test'),assert=require('node:assert/strict'),G=require('../guide-action-reference.js'),bundle=G.read(require('../guide-action-index.json'));
const step=f=>({sha:f.rawSHA,w:f.width,h:f.height});
test('exact original raw pair and dimensions recover only reviewed source marks and action/result',()=>{
 assert.equal(bundle.records.length,3);
 for(const r of bundle.records){const a=step(r.before),b=step(r.after),q=G.exact(bundle,a,b);assert.equal(q.kind,'exact-guide-reference');assert.equal(q.geometryAuthority,'exact-original-only');assert.equal(q.record.sourceAction,r.sourceAction);assert.equal(q.record.observedResult,r.observedResult);assert.equal(q.candidates.length,r.before.marks.length+r.after.marks.length);for(const c of q.candidates){const f=c.imageSHA===a.sha?r.before:r.after;assert.ok(f.marks.some(m=>m.text===c.text&&m.pixelRect.every((x,i)=>Math.abs(x-[c.rect.x*f.width,c.rect.y*f.height,c.rect.w*f.width,c.rect.h*f.height][i])<1e-8)));}assert.equal(G.exact(bundle,b,a),null);assert.equal(G.exact(bundle,a,{...b,w:b.w+1}),null);assert.equal(G.exact(bundle,a,{...b,sha:'e'.repeat(64)}),null);}
});
test('one same frame cannot authorize another transition, only source reference context',()=>{
 const r=bundle.records[0],a=step(r.before),b={...step(r.after),sha:'e'.repeat(64)},related=G.related(bundle,a,b);assert.equal(related.length,1);assert.equal(related[0].relation,'user-selected-reference-only');assert.equal(related[0].afterSHA,b.sha);assert.ok(!related[0].rect&&!related[0].marks&&!related[0].geometryAuthority);assert.equal(G.related(bundle,{...a,sha:'d'.repeat(64)},b).length,0);
});
test('reject ambiguous same pair, malformed scope and outside image geometry; exact import cannot overwrite',()=>{
 const r=bundle.records[0],newBundle={schema:bundle.schema,records:[{...r,sourceAction:'wrong source instruction'}]};assert.throws(()=>G.merge(bundle,newBundle),/不覆寫/);assert.throws(()=>G.read({schema:bundle.schema,records:[r,r]}));assert.throws(()=>G.read({schema:bundle.schema,records:[{...r,receiptSHA:'bad'}]}));assert.throws(()=>G.read({schema:bundle.schema,records:[{...r,before:{...r.before,marks:[{kind:'control',text:'wrong',pixelRect:[0,0,20000,1]}]}}]}));
});
