const {test}=require('node:test'),A=require('node:assert/strict'),I=require('../builtin-manual-pdf-source-drafts.json'),M=require('../manual-pdf-draft.js'),R=require('../photo-reference.js');
test('exact Fo33 previously extraction-ordered captions and next heading remain original reference, not foreign action scope',()=>{
 const c=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='foamtec-33');
 const expected=[[3,9,[10,11,12,13,14],.653,.702],[4,13,[12,13],.753,.788],[5,16,[12],.699,.749],[13,41,[17],.569,.604]];
 for(const [page,num,foreign,min,max] of expected){const p=c.page(d,page),draft=M.pageDraft(page,p),g=draft.procedures.find(x=>x.number===num);
  A.ok(g.rect[1]>=min&&g.rect[1]+g.rect[3]<=max,'correct exact source action body for '+num);
  for(const i of foreign){const text=p.rows.find(r=>r.ordinal===i).translation;A.ok(!g.note.includes(text),'foreign row must not be action note '+num+':'+i);A.ok(draft.note.includes(text),'retain full source reference '+num+':'+i);}
  A.ok(g.mark.text.includes(p.rows.find(x=>x.ordinal===p.procedures.find(x=>x.number===num).rows[1]).translation),'approved action readable at marker '+num);
 }
 const p3=M.pageDraft(3,c.page(d,3)).procedures.find(g=>g.number===9);A.ok(p3.held&&p3.note.includes('原圖與目前步驟關聯尚未完整核對'));A.ok(p3.note.includes('圖 8')&&p3.note.includes('圖 9'));A.equal(p3.photos.length,0);
 const p5=M.pageDraft(5,c.page(d,5)).procedures.find(g=>g.number===16);A.ok(p5.held&&p5.note.includes('5 個同一步驟原文項目待核對'));A.equal(p5.photos.length,0);
 const p13=M.pageDraft(13,c.page(d,13));A.ok(p13.procedures.find(g=>g.number===42).sectionTitle.includes('機台復機'));
});
test('body-scope proof cannot attach to foreign edition, stale source row or changed owner geometry',()=>{
 const c=M.readCatalog(I,R.digestText),d=I.documents.find(x=>x.id==='foamtec-33'),p=c.page(d,4),get=x=>M.pageDraft(4,x).procedures.find(g=>g.number===13);
 A.ok(get(p).rect[1]>.75);
 for(const change of [{...p,exactProcedureBodyScopeEdition:'f'.repeat(64)},{...p,nativeSourceSHA:'f'.repeat(64)},{...p,rows:p.rows.map(r=>r.ordinal===11?{...r,targetSHA:'f'.repeat(64)}:r)},{...p,procedures:p.procedures.map(g=>g.number===13?{...g,rect:[.08,.24,.83,.56]}:g)}]){const bad=get(change);A.ok(bad.rect[1]<.3);A.ok(bad.note.includes('圖 10'));}
});
test('every actual confirmed source-body geometry scope has current exact owner, complete local mark where proved, no foreign caption or heading and keeps original reference',()=>{
 const c=M.readCatalog(I,R.digestText),proof=require('../builtin-manual-procedure-body-scope-registry.json');A.equal(proof.schema,'exact-existing-native-procedure-body-scope-v1');A.equal(proof.operationAuthority,false);A.equal(proof.sourceOnly,true);
 const seen=new Set();for(const s of proof.scopes){const key=s.edition+':'+s.page+':'+s.ownerSourceSHA;A.ok(!seen.has(key));seen.add(key);
  const d=I.documents.find(x=>x.sourceSHA===s.edition),p=c.page(d,s.page),draft=M.pageDraft(s.page,p),g=draft.procedures.find(x=>x.ownerSourceSHA===s.ownerSourceSHA),group=p.procedures.find(x=>x.ownerSourceSHA===s.ownerSourceSHA);
  A.equal(d.id,s.sourceId);A.equal(p.nativeSourceSHA,s.nativeSourceSHA);A.ok(/^[a-f0-9]{64}$/.test(s.originalPageSHA));A.equal(g.number,s.number);
  for(const m of s.actionMembers){const row=p.rows.find(x=>x.ordinal===m.ordinal);A.equal(row.sourceSHA,m.sourceSHA);A.equal(row.targetSHA,m.targetSHA);A.equal(row.evidenceSHA,m.evidenceSHA);}
  if(s.narrowCrop!==false)A.deepEqual(g.rect,s.actionRect);
  if(s.fullActionMark){const {x,y,w,h}=g.mark.rect;A.deepEqual([x,y,w,h],s.actionRect);A.ok(g.mark.text);}
  for(const m of s.foreign){const row=p.rows.find(x=>x.ordinal===m.ordinal);A.ok(!g.note.includes(row.translation),key+':'+m.ordinal);A.ok(draft.note.includes(row.translation)||row.route==='accepted-linked-source-member');}
  if(group.heldCount||p.explicitFigureOwners?.get(group.ownerSourceSHA)?.state==='held')A.ok(g.held,key+' preserve real source hold');
 }
 A.equal(seen.size,proof.scopes.length);for(const s of proof.scopes.filter(s=>s.visualEvidence?.sourcePageOnly)){A.match(s.visualEvidence.actualReceiptSHA,/^[a-f0-9]{64}$/);A.equal(s.visualEvidence.currentOriginalSHA,s.originalPageSHA);}
});

test('actual physical source body excludes preceding foreign figures and following sections, without losing original appendix',()=>{const A=require('node:assert/strict'),C=require('../builtin-manual-pdf-source-drafts.json'),M=require('../manual-pdf-draft.js'),H=require('../photo-reference.js').digestText,v=M.readCatalog(C,H),reg=require('../builtin-manual-procedure-body-scope-registry.json');const cases=[['foamtec-10',3,8,[9,10,11]],['foamtec-19',2,5,[17]],['foamtec-20',6,15,[14,15]],['foamtec-21',7,23,[14,15,13]],['foamtec-29',10,28,[14,15]],['tel-unity-drm',2,3,[12,13,14]],['foamtec-02',3,11,[]],['foamtec-03',3,7,[]],['foamtec-06',5,12,[]],['foamtec-07',8,15,[]],['foamtec-08',2,3,[]],['foamtec-08',17,37,[]],['foamtec-08',18,39,[]]];for(const [id,page,num,foreign] of cases){const d=C.documents.find(x=>x.id===id),p=v.page(d,page),draft=M.pageDraft(page,p),g=draft.procedures.find(x=>x.number===num),proof=reg.scopes.find(s=>s.sourceId===id&&s.page===page&&s.number===num);A.ok(proof&&proof.fullActionMark,id+' exact physical source scope');A.deepEqual(g.rect,proof.actionRect,id+' crop');A.deepEqual(Object.values(g.mark.rect),proof.actionRect,id+' complete native source action red outline');for(const i of foreign){const text=p.rows.find(r=>r.ordinal===i).translation;A.ok(!g.note.includes(text),id+' foreign caption/section no longer part of action');A.ok(draft.note.includes(text),id+' exact original source appendix preserved');}A.equal(g.held,false);}});
