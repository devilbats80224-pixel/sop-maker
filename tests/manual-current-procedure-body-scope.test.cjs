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
