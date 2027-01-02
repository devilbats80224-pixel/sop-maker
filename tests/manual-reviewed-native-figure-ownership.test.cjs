const {test}=require('node:test'),A=require('node:assert/strict'),I=require('../builtin-manual-pdf-source-drafts.json'),M=require(process.env.BASELINE_MANUAL_PDF||'../manual-pdf-draft.js'),R=require('../photo-reference.js'),G=require('../builtin-manual-procedure-body-scope-registry.json');
const C=M.readCatalog(I,R.digestText),D=id=>I.documents.find(d=>d.id===id),P=(id,page)=>C.page(D(id),page),Q=(id,page,step)=>M.pageDraft(page,P(id,page)).procedures.find(g=>g.number===step);
const figs=q=>q.photos.map(f=>f.figure);
test('actual Lithius original native source figure ownership no longer follows extraction-order adjacent operation',()=>{
 const expected=[[4,3,['8']],[4,4,['9']],[4,5,['10','11']],[5,6,['12']],[5,7,[]],[7,5,['18']],[7,6,['19','20']],[9,2,['27','28']],[11,6,['35']],[11,7,['36']],[11,8,[]],[12,9,['38']],[12,10,['39','40','41']],[12,12,[]],[14,3,[]],[14,4,[]],[14,5,['45']]];
 for(const [page,step,photos] of expected){const p=P('tel-lithius-pm',page),g=Q('tel-lithius-pm',page,step),s=G.reviewedFigureScopes.find(r=>r.sourceId==='tel-lithius-pm'&&r.page===page&&r.number===step);A.deepEqual(figs(g),photos,page+':'+step);A.deepEqual(g.rect,s.actionRect);A.deepEqual([g.mark.rect.x,g.mark.rect.y,g.mark.rect.w,g.mark.rect.h],s.actionRect);
  for(const r of s.foreign){const row=p.rows.find(x=>x.ordinal===r.ordinal);A.ok(!g.note.includes(row.translation),page+':'+step+':'+r.ordinal);A.ok(M.pageDraft(page,p).note.includes(row.translation));}
  if(s.photos.length)for(const f of s.photos){A.ok(f.assets.every(a=>/^[a-f0-9]{64}$/.test(a.observationSHA)&&/^[a-f0-9]{64}$/.test(a.decodedRGBASHA)));A.ok(g.photos.some(x=>x.figure===f.figure&&x.evidenceSHA===s.evidenceSHA));}
 }
 A.equal(Q('tel-lithius-pm',7,6).held,false);A.ok(Q('tel-lithius-pm',7,6).mark.text.includes('顯影模組前部'));
 A.ok(Q('tel-lithius-pm',11,6).held);A.ok(Q('tel-lithius-pm',11,6).photos[0].sourceCaption.includes('IPA'));A.ok(Q('tel-lithius-pm',11,6).note.includes('清潔介質條件需核對'));
 for(const [step,figure] of [[3,'43'],[4,'44']]){const g=Q('tel-lithius-pm',14,step);A.ok(g.held&&g.note.includes(figure+' 尚無完整原圖來源證據'));}
 A.ok(Q('tel-lithius-pm',12,12).note.includes('FS750'));
 A.ok(Q('tel-lithius-pm',9,2).note.includes('高耐磨性'));
});
test('Fo07 unrelated Fig6 remains original appendix and source Fig7 held; Fo29 foreign verified Fig3 not duplicated into current Fig4 procedure',()=>{
 let p=P('foamtec-07',3),g=Q('foamtec-07',3,6),r=p.rows.find(r=>r.ordinal===10);A.ok(!g.note.includes(r.translation));A.ok(M.pageDraft(3,p).note.includes(r.translation));A.ok(g.held&&g.note.includes('原文指向圖 7'));A.equal(g.photos.length,0);
 p=P('foamtec-29',3);g=Q('foamtec-29',3,5);r=p.rows.find(r=>/^圖 3：/.test(r.translation));A.ok(r&&!g.note.includes(r.translation));A.ok(M.pageDraft(3,p).note.includes(r.translation));A.deepEqual(g.crossPhotos.map(x=>x.figure),['4']);
});
test('new figure evidence refuses stale/foreign source, altered approved caption, action or group geometry',()=>{
 const p=P('tel-lithius-pm',4), get=q=>M.pageDraft(4,q).procedures.find(g=>g.number===3);A.deepEqual(figs(get(p)),['8']);
 for(const x of [{...p,exactProcedureBodyScopeEdition:'f'.repeat(64)},{...p,nativeSourceSHA:'f'.repeat(64)},{...p,rows:p.rows.map(r=>r.ordinal===12?{...r,targetSHA:'f'.repeat(64)}:r)},{...p,rows:p.rows.map(r=>r.ordinal===5?{...r,sourceSHA:'f'.repeat(64)}:r)},{...p,procedures:p.procedures.map(g=>g.number===3?{...g,rect:[.1,.1,.2,.2]}:g)}])A.deepEqual(figs(get(x)),[]);
});
