'use strict';
const test=require('node:test'),A=require('node:assert/strict'),O=require('../office-export.js');
const fit=(id,w,h)=>({q:{id},f:{w,h}}),cand=(rows,placed,cont=[])=>({rows:Array.from({length:rows}),placed,continuations:cont,overflow:0,area:placed.reduce((n,p)=>n+p.f.w*p.f.h,0)});
test('long manual action and figure notes choose a balanced measured source layout instead of the oversized-image narrow-text winner',()=>{
 const narrow=cand(25,[fit('action',9,.6),fit('photo1',4,3),fit('photo2',4,3)]),
 balanced=cand(10,[fit('action',8,.55),fit('photo1',3.3,2.5),fit('photo2',3.3,2.5)]),
 tiny=cand(7,[fit('action',3,.2),fit('photo1',1,.75),fit('photo2',1,.75)]);
 A.equal(O.chooseSourceLayout([narrow,balanced,tiny],true),balanced);
});
test('layout remains content-driven: short note can prioritize full image; plain source appendices maintain existing physical optimum',()=>{
 const large=cand(2,[fit('action',9,3)]),small=cand(2,[fit('action',6,2)]),extra=cand(1,[fit('action',9,3)],[{rows:['rest']}]);
 A.equal(O.chooseSourceLayout([large,small,extra],true),large);A.equal(O.chooseSourceLayout([large,small],false),large);
});
