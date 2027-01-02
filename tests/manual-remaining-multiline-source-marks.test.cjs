'use strict';
const test=require('node:test'),A=require('node:assert/strict'),M=require('../manual-pdf-draft.js'),I=require('../builtin-manual-pdf-source-drafts.json'),H=require('../photo-reference.js').digestText,G=require('../builtin-manual-procedure-body-scope-registry.json'),cat=M.readCatalog(I,H);
const cases=[['foamtec-03',6,14,15,[13,14,15,16,17,18,19]],['foamtec-08',17,37,37,[11,12,13]],['foamtec-28',2,3,3,[9,10]],['foamtec-33',13,38,34,[7]],['foamtec-34',10,40,26,[9]],['amat-wxp-wxz-correct',2,3,4,[10]],['amat-wxp-wxz-correct',3,4,5,[5]],['amat-wxp-wxz-correct',3,6,7,[11]],['tel-rie-pc',5,10,13,[7,8]],['tel-rie-pc',6,11,14,[5,6]]];
for(const [id,pn,n,slide,ordinals] of cases)test(id+' source page '+pn+' action '+n+' boxes every exact current native action member without admitting foreign/held source',()=>{
 const d=I.documents.find(x=>x.id===id),p=cat.page(d,pn),owner=p.procedures.find(x=>x.number===n),s=G.scopes.find(x=>x.sourceId===id&&x.page===pn&&x.ownerSourceSHA===owner.ownerSourceSHA),g=M.pageDraft(pn,p).procedures.find(x=>x.number===n);
 const expected=ordinals.map(o=>p.rows.find(r=>r.ordinal===o));A.equal(g.mark.text,expected.map(r=>r.translation).join('\n'),'complete actual approved action text, not a marker/partial sentence');
 A.ok(g.mark.rect.w>p.rows.find(r=>r.ordinal===owner.rows[0]).rect[2],'actual native red box covers the adjacent action body, not just the printed step marker');
 A.ok(s);A.equal(s.visualEvidence.slide,slide);A.ok(s.sourceOnly);A.equal(s.operationAuthority,false);
 A.deepEqual(g.rect,s.actionRect);A.deepEqual([g.mark.rect.x,g.mark.rect.y,g.mark.rect.w,g.mark.rect.h],s.actionRect);
 const rows=s.actionMembers.slice(1).map(m=>p.rows.find(r=>r.ordinal===m.ordinal));A.equal(g.mark.text,rows.map(r=>r.translation).join('\n'));A.deepEqual(g.mark.detailMembers,rows.map(r=>[r.sourceSHA,r.targetSHA]));
 for(const foreign of s.foreign){const r=p.rows.find(r=>r.ordinal===foreign.ordinal);A.ok(!g.mark.text.includes(r.translation));A.ok(g.mark.rect.y+g.mark.rect.h<=foreign.rect[1]||foreign.rect[1]+foreign.rect[3]<=g.mark.rect.y);}
 if(id==='amat-wxp-wxz-correct'||id==='tel-rie-pc'&&n===11)A.equal(g.held,true,'unverified original figure/source hold remains explicit; no invented evidence');
 if(id==='amat-wxp-wxz-correct'&&n===4)A.match(g.note,/只能使用去離子水/u);
 if(id==='amat-wxp-wxz-correct'&&n===6){A.match(g.note,/必須立即擦拭/u);A.match(g.note,/必須重新刷洗/u);A.doesNotMatch(g.note,/圖 3：/u);}
 if(id==='foamtec-33')A.match(g.note,/最重要的步驟/u);
 const bad={...p,rows:p.rows.map(r=>r.ordinal===rows[0].ordinal?{...r,targetSHA:'f'.repeat(64)}:r)};
 const fallback=M.pageDraft(pn,bad).procedures.find(x=>x.number===n);A.notDeepEqual(fallback.mark?.detailMembers,g.mark.detailMembers,'foreign current target cannot use verified whole native scope');
});
