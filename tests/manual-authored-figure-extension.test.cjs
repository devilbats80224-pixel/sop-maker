'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),H=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const PUBLISHED=require('../builtin-manual-pdf-source-drafts.json'),authored=require('../scripts/manual-current-authored-step-admission.json'),E=require('../scripts/manual-current-authored-figure-extension.json'),M=require('../manual-cross-page-figure-source-registry.js'),L=require('../manual-figure-source-registry.js'),P=require('../scripts/derive-authored-figure-extension.cjs');
const {referencePostAuthoredContext,referenceAlternateAuthoredStepAdmission,referenceAuthoredFigureExtension,referenceAuthoredStepAdmission,...C}=require('../scripts/apply-manual-current-normal-save-source.cjs').revert(PUBLISHED);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),resign=r=>{const {evidenceSHA,...body}=r;r.evidenceSHA=H(JSON.stringify(body));};
const setup=()=>{
 // This reproduces the exact independently validated authored page output
 // using its stored current marker/member bindings; no original PDF opened.
 const {docs}=P.projectAuthoredDocuments(C,authored),by=new Map(docs.map(d=>[d.sourceSHA,d])),base={...C,referenceAuthoredStepAdmission:{...authored,catalogSHA:'0'.repeat(64)}};
 return {base,validated:{lookup:sha=>by.get(sha),page:(d,n)=>by.get(d.sourceSHA)?.pages[n-1]},by};
};
test('post-authored extension resolves exact actual current owner/figure delta and leaves older exact source photos intact',()=>{
 const {base,validated,by}=setup(),result=M.applyAuthoredExtension(E,base,validated,H,L);
 A.equal(E.registry.groups.length,114);A.equal(base.referenceFigureOwnershipGroups.crossFigures.groups.length,77);
 const old=base.referenceFigureOwnershipGroups.crossFigures.groups;
 for(const g of old){const q=E.registry.groups.find(x=>x.edition===g.edition&&x.number===g.number&&x.kind===g.kind&&x.page===g.page);A.ok(q);for(const a of g.actions)A.ok(q.actions.some(x=>same(x,a)));}
 const added=E.registry.groups.find(g=>!old.some(o=>g.edition===o.edition&&g.number===o.number&&g.page===o.page&&g.kind===o.kind)&&g.actions.some(a=>authored.scopes.some(s=>s.edition===g.edition&&s.page===a.page&&s.groups.some(q=>!q.previousOwner&&q.ownerSourceSHA===a.ownerSourceSHA))));
 A.ok(added,'at least one independently newly admitted authored owner obtains its real source photo');const a=added.actions.find(a=>authored.scopes.some(s=>s.edition===added.edition&&s.page===a.page&&s.groups.some(q=>!q.previousOwner&&q.ownerSourceSHA===a.ownerSourceSHA))),d=by.get(added.edition),p=result.page(d,a.page),g=p.crossFigureProjection.find(x=>x.evidenceSHA===added.evidenceSHA);
 A.ok(p.procedures.some(x=>x.ownerSourceSHA===a.ownerSourceSHA&&x.authoredComplete));A.ok(g.captionText);A.ok(p.explicitFigureOwners.get(a.ownerSourceSHA).figures.includes(added.number));
 const q=E.registry.actionOwners.find(g=>g.state==='held'&&authored.scopes.some(s=>s.edition===g.edition&&s.page===g.page&&s.groups.some(x=>x.ownerSourceSHA===g.ownerSourceSHA)));A.ok(q);A.equal(result.page(by.get(q.edition),q.page).explicitFigureOwners.get(q.ownerSourceSHA).state,'held');
});
test('wrong author membership, dropped prior source, stale scope and changed graph fail closed',()=>{
 const {base,validated,by}=setup();
 const old=structuredClone(E),g=old.registry.groups[0];g.originalPageSHA='0'.repeat(64);resign(g);resign(old);A.throws(()=>M.applyAuthoredExtension(old,base,validated,H,L),/圖文來源證據/);
 const scopes=structuredClone(E);scopes.scopes.shift();resign(scopes);A.throws(()=>M.applyAuthoredExtension(scopes,base,validated,H,L),/圖文來源證據/);
 const changed=structuredClone(base);changed.referenceAuthoredStepAdmission.scopes[0].groups[0].members.pop();A.throws(()=>M.applyAuthoredExtension(E,changed,validated,H,L),/圖文來源證據/);
 const altered=E.registry.actionOwners.find(x=>x.state==='bound'&&authored.scopes.some(s=>s.edition===x.edition&&s.page===x.page&&s.groups.some(g=>g.ownerSourceSHA===x.ownerSourceSHA))),p=by.get(altered.edition).pages[altered.page-1];p.procedures.find(g=>g.ownerSourceSHA===altered.ownerSourceSHA).rows=[];
 A.throws(()=>M.applyAuthoredExtension(E,base,validated,H,L),/圖文來源證據/);
});
test('final MIT Rainbow Step2 and Yale finishing Step1 update exact source scopes without inventing figure references',()=>{
 const {base,validated,by}=setup(),result=M.applyAuthoredExtension(E,base,validated,H,L);
 for(const [id,page,owner] of [['mit-lam-rainbow',1,'cd542cc96df804ad5b2a34857d411cfc9cb0f84f80ae3b945ecdfa2aef092dbf'],['yale-kla-p7',7,'9dae89ba14752e25dc4c9b020cfe7c08f4863101afb927733f7de3b2f3507661']]){
  const d=[...by.values()].find(x=>x.id===id),p=result.page(d,page);A.ok(p.procedures.some(x=>x.ownerSourceSHA===owner&&x.authoredComplete));A.ok(!p.explicitFigureOwners?.has(owner));A.ok(!p.crossFigureProjection?.some(g=>g.actions.some(a=>a.page===page&&a.ownerSourceSHA===owner)));
 }
});
