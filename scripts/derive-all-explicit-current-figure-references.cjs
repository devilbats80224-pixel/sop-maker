// Source-only graph. Reads already retained native source metadata, verified
// photo observations and selected actual receipts; never opens or renders a PDF.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const H=x=>crypto.createHash('sha256').update(x).digest('hex'), read=x=>JSON.parse(fs.readFileSync(x)), hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const figList=String.raw`\d+[a-z]?(?:\s*(?:,|&|and|[-–—]|to|\.\s+)\s*\d+[a-z]?)*`;
const seenRef=new RegExp(String.raw`\b(?:see|refer\s+to|shown\s+in)\s+(?:the\s+)?fig(?:ure)?s?\.?\s*(${figList})(?![a-z0-9]|\.\d|\s*(?:[-–—]|to)\s*[a-z0-9])`,'gi');
const bracketRef=new RegExp(String.raw`\(\s*fig(?:ure)?s?\.?\s*(${figList})\s*\)`,'gi');
function parseList(value){
 const tokens=[...value.toLowerCase().matchAll(/\d+[a-z]?|[-–—]|\bto\b/g)].map(x=>x[0]),out=[];
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i];if(!/^\d+[a-z]?$/.test(t))return [];
  if(i+2<tokens.length&&/^(?:[-–—]|to)$/.test(tokens[i+1])){const e=tokens[i+2];if(!/^\d+$/.test(t)||!/^\d+$/.test(e)||+e<+t||!Number.isSafeInteger(+t)||!Number.isSafeInteger(+e))return [];for(let n=+t;n<=+e;n++)out.push(String(n));i+=2;}
  else out.push(t);
 }
 return [...new Set(out)];
}
function refs(s){return [...new Set([...s.matchAll(seenRef),...s.matchAll(bracketRef)].sort((a,b)=>a.index-b.index).flatMap(m=>parseList(m[1])))];}
function parentheticalRefs(s){return [...new Set([...s.matchAll(bracketRef)].flatMap(m=>parseList(m[1])))];}
const union=rs=>{const l=Math.min(...rs.map(r=>r[0])),t=Math.min(...rs.map(r=>r[1])),rr=Math.max(...rs.map(r=>r[0]+r[2])),b=Math.max(...rs.map(r=>r[1]+r[3]));return [l,t,rr-l,b-t];};
const overlap=(a,b)=>Math.max(a[0],b[0])<Math.min(a[0]+a[2],b[0]+b[2])&&Math.max(a[1],b[1])<Math.min(a[1]+a[3],b[1]+b[3]);
function rect(box,v){const [x,y,r,b]=box,m=v.transform,q=[[x,y],[r,y],[x,b],[r,b]].map(([u,z])=>[(m[0]*u+m[2]*z+m[4])/v.width,(m[1]*u+m[3]*z+m[5])/v.height]);const l=Math.min(...q.map(x=>x[0])),t=Math.min(...q.map(x=>x[1])),rr=Math.max(...q.map(x=>x[0])),bb=Math.max(...q.map(x=>x[1]));return l>=0&&t>=0&&rr<=1&&bb<=1&&rr>l&&bb>t?[l,t,rr-l,bb-t]:null;}
const pin=r=>({ordinal:r.ordinal,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA});
const exact=(r,u)=>r&&u&&H(u.orig)===r.sourceSHA&&hex(r.targetSHA)&&hex(r.evidenceSHA)&&r.route!=='accepted-linked-source-member';
function derive({catalog,index,observations,packs,assetMaps,selected,actualDir,priorLocal,priorCross,scopeOwnerKeys,sourceReceipts}){
 const old=structuredClone(priorCross.groups||[]),groups=[...old],actionOwners=scopeOwnerKeys?structuredClone(priorCross.actionOwners||[]).filter(x=>!scopeOwnerKeys.has(x.edition+':'+x.page+':'+x.ownerSourceSHA)):[],stats={selectedPages:selected.length,explicitOwners:0,admittedOwners:0,heldOwners:0,alreadyBoundOwners:0,held:[]};
 const selectedSet=new Map(selected.map(x=>[x.key,x])),allAssets=assetMaps.filter(a=>hex(a.assetSHA)&&hex(a.decodedRGBASHA)&&Array.isArray(a.sourceBox));
 for(const d of catalog.documents){
  if(scopeOwnerKeys&&![...scopeOwnerKeys].some(k=>k.startsWith(d.sourceSHA+':')))continue;
  const pages=new Map(),si=index.sourceIndex.docs.find(x=>x.sourceId===d.id); if(!si)continue;
  let actual;try{actual=read(path.join(actualDir,d.id,'receipt.json'));}catch{}
  if(actual&&(actual.edition!==d.sourceSHA||actual.operationAuthority!==false))continue;
  for(const p of d.pages){
   const sel=selectedSet.get(d.id+':'+p.page);if(!sel||sel.sourceSHA!==d.sourceSHA||sel.nativeSourceSHA!==p.nativeSourceSHA)continue;
   const n=packs.filter(q=>q.id===d.id&&q.rawSHA===d.sourceSHA).map(q=>q.nativeSkeleton?.[p.page-1]).find(n=>n?.view&&H(JSON.stringify(n.units.map(x=>x.orig)))===p.nativeSourceSHA);
   const ix=si.pages[p.page-1],current=actual?.pages.find(q=>q.page===p.page)||sourceReceipts?.get(d.id+':'+p.page);
   if(!n||ix?.nativeSourceSHA!==p.nativeSourceSHA||current?.nativeSourceSHA!==p.nativeSourceSHA||!hex(current.originalSHA))continue;
   pages.set(p.page,{p,n,ix,current});
  }
  const sourceObs=observations.filter(o=>o.sourceId===d.id&&o.sourceSHA===d.sourceSHA&&o.operationAuthority===false);
  const candidates=new Map();
  // An original caption's printed figure identifier, positive photo
  // observation and decoded original source asset identity must agree.
  for(const ctx of pages.values()){
   const {p,n,ix,current}=ctx;
   for(const c of ix.captions||[]){
    const f=String(c.printedFigures).trim().toLowerCase();if(!/^\d+[a-z]?$/.test(f))continue;
    const cr=p.rows.find(r=>r.ordinal===c.ordinal),u=n.units[c.ordinal];if(!exact(cr,u)||cr.sourceSHA!==c.sourceSHA||!new RegExp('^fig(?:ure)?\\.?\\s*'+f+'(?:\\b|(?=:))','i').test(u.orig.trim()))continue;
    const boxes=u.boxes.map(b=>!b.noOverlay&&rect([b.x,b.y,b.x+b.w,b.y+b.h],n.view));if(!boxes.length||boxes.some(b=>!b))continue;
    const capRect=union(boxes);
    const obs=sourceObs.filter(o=>o.page===p.page&&o.figures.length===1&&String(o.figures[0]).toLowerCase()===f&&hex(o.evidenceSHA)&&o.actions.some(a=>a.ordinal===c.ordinal&&a.sourceSHA===cr.sourceSHA&&a.targetSHA===cr.targetSHA));
    // Some exact reviews bind the authored action but not the caption in
    // their action roster. The separately hashed native printed caption
    // supplies caption authority; require the reviewed source photo anyway.
    const photos=obs.length?obs:sourceObs.filter(o=>o.page===p.page&&o.figures.length===1&&String(o.figures[0]).toLowerCase()===f&&hex(o.evidenceSHA));
    const uniq=[...new Map(photos.map(o=>[o.assetSHA,o])).values()];if(uniq.length!==1)continue;const o=uniq[0];
    const matched=allAssets.filter(a=>a.id===d.id&&a.sourceSHA===d.sourceSHA&&a.page===p.page&&a.assetSHA===o.assetSHA&&Number.isSafeInteger(a.operatorIndex));
    const identities=[...new Map(matched.map(a=>[JSON.stringify([a.operatorIndex,a.sourceBox,a.decodedRGBASHA]),a])).values()];if(identities.length!==1)continue;const a=identities[0],ar=rect(a.sourceBox,n.view);if(!ar)continue;
    const native=ix.assets.find(q=>q.operatorIndex===a.operatorIndex);if(native&&(JSON.stringify(native.box)!==JSON.stringify(a.sourceBox)||native.decodedRGBASHA!==a.decodedRGBASHA))continue;
    let crop=union([capRect,ar]);
    // Never crop another original photograph into the selected one; strict
    // exact disjoint source geometry, irrespective of ratios or pixels.
    const foreign=box=>allAssets.some(b=>b.id===d.id&&b.sourceSHA===d.sourceSHA&&b.page===p.page&&b.operatorIndex!==a.operatorIndex&&rect(b.sourceBox,n.view)&&overlap(box,rect(b.sourceBox,n.view)))||ix.captions.some(q=>q.ordinal!==c.ordinal&&n.units[q.ordinal]?.boxes.some(b=>{const z=rect([b.x,b.y,b.x+b.w,b.y+b.h],n.view);return z&&overlap(box,z);}));
    // Caption can be shown as exact approved text adjacent to the original
    // full photo where a rectangular combined band includes another photo.
    // Original printed caption remains in the untouched source appendix.
    if(foreign(crop))crop=ar;
    if(foreign(crop))continue;
    const sourceInventorySHA=ix.sourceInventorySHA||H(JSON.stringify([d.sourceSHA,p.page,p.nativeSourceSHA,a.operatorIndex,a.sourceBox,a.decodedRGBASHA,o.assetSHA,o.evidenceSHA]));
    const g={sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,originalPageSHA:current.originalSHA,sourceInventorySHA,visualReviewSHA:o.evidenceSHA,sourceOnly:true,operationAuthority:false,automaticStore:false,kind:'explicit-original-figure',number:f,caption:pin(cr),figureRect:crop,assets:[{operatorIndex:a.operatorIndex,assetSHA:a.assetSHA,decodedRGBASHA:a.decodedRGBASHA,sourceRect:ar,reviewEvidenceSHA:o.evidenceSHA}],actions:[]};
    if(!candidates.has(f))candidates.set(f,[]);candidates.get(f).push({g,o});
   }
  }
  for(const {p,n} of pages.values())for(const owner of p.procedures||[]){
   if(scopeOwnerKeys&&!scopeOwnerKeys.has(d.sourceSHA+':'+p.page+':'+owner.ownerSourceSHA))continue;
   const actionRows=owner.rows.map(i=>p.rows.find(r=>r.ordinal===i)).filter(r=>r&&exact(r,n.units[r.ordinal])&&!r.caption&&r.stepOwnerSHA===owner.ownerSourceSHA&&refs(n.units[r.ordinal].orig).length);
   if(!actionRows.length)continue;stats.explicitOwners++;
   const required=[...new Set(actionRows.flatMap(r=>refs(n.units[r.ordinal].orig)))],marker=p.rows.find(r=>r.sourceSHA===owner.ownerSourceSHA&&owner.rows.includes(r.ordinal));
   const actionBoxes=[marker,actionRows[0]].filter(Boolean).flatMap(r=>n.units[r.ordinal].boxes.map(b=>!b.noOverlay&&rect([b.x,b.y,b.x+b.w,b.y+b.h],n.view)));
   const actionRect=actionBoxes.length&&actionBoxes.every(Boolean)?union(actionBoxes):null;
   const register=state=>{if(!actionRect||!marker||!exact(marker,n.units[marker.ordinal]))return;const body={sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,ownerSourceSHA:owner.ownerSourceSHA,number:owner.number,marker:pin(marker),actions:actionRows.map(pin),figures:required,actionRect,state,sourceOnly:true,operationAuthority:false};actionOwners.push({...body,evidenceSHA:H(JSON.stringify(body))});};
   const bound=priorLocal.groups.some(g=>g.edition===d.sourceSHA&&g.page===p.page&&g.ownerSourceSHA===owner.ownerSourceSHA&&required.every(f=>g.figures.some(x=>x.figure===f)))||required.every(f=>old.some(g=>g.edition===d.sourceSHA&&g.number===f&&g.actions.some(x=>x.page===p.page&&x.ownerSourceSHA===owner.ownerSourceSHA)));
   if(bound){if(scopeOwnerKeys&&required.every(f=>old.some(g=>g.edition===d.sourceSHA&&g.number===f&&g.actions.some(x=>x.page===p.page&&x.ownerSourceSHA===owner.ownerSourceSHA))))register('bound');stats.alreadyBoundOwners++;continue;}
   if(required.every(f=>owner.photos?.some(x=>String(x.figure).toLowerCase()===f&&hex(x.assetSHA)&&hex(x.evidenceSHA)))){register('prior-bound');stats.alreadyBoundOwners++;continue;}
   const valid=required.map(f=>{const prior=old.filter(g=>g.kind==='explicit-original-figure'&&g.edition===d.sourceSHA&&g.number===f&&pages.has(g.page)&&pages.get(g.page).current.originalSHA===g.originalPageSHA);
    const cs=candidates.get(f)||[];const r=actionRows.find(r=>refs(n.units[r.ordinal].orig).includes(f));
    if(prior.length===1){if(cs.length&&cs.some(x=>x.g.page!==prior[0].page))return null;return {g:prior[0],r};}
    if(prior.length||cs.length!==1)return null;const {g,o}=cs[0];
    // Within the source figure page require the existing reviewed action
    // relation; crossing pages requires an exact unique printed figure,
    // current native owner and explicit source reference.
    if(g.page===p.page&&!o.actions.some(a=>a.ordinal===r.ordinal&&a.sourceSHA===r.sourceSHA&&a.targetSHA===r.targetSHA))return null;
    return {g,r};});
   if(valid.some(x=>!x)){register('held');stats.heldOwners++;stats.held.push({id:d.id,page:p.page,number:owner.number,figures:required,reason:'missing-or-conflicting-exact-caption-photo-owner'});continue;}
   for(const {g,r} of valid)if(!g.actions.some(a=>a.page===p.page&&a.ownerSourceSHA===owner.ownerSourceSHA))g.actions.push({page:p.page,nativeSourceSHA:p.nativeSourceSHA,number:owner.number,ownerSourceSHA:owner.ownerSourceSHA,action:pin(r)});
   register('bound');stats.admittedOwners++;
  }
  for(const cs of candidates.values())for(const {g} of cs)if(g.actions.length)groups.push({...g,evidenceSHA:H(JSON.stringify(g))});
 }
 return {registry:{...priorCross,groups:groups.filter(g=>g.kind!=='explicit-original-figure'||g.actions.length).map(g=>{const {evidenceSHA,...body}=g;return {...body,evidenceSHA:H(JSON.stringify(body))};}),actionOwners},stats};
}
module.exports={refs,parentheticalRefs,parseList,derive};
if(require.main===module){
 const [evidence,manifestPath,actualDir,out,receipt]=process.argv.slice(2),root=path.join(__dirname,'..'),manifest=read(manifestPath),files=fs.readdirSync(evidence,{recursive:true});
 const readAll=s=>files.filter(f=>f.endsWith(s)).flatMap(f=>{const p=read(path.join(evidence,f));return Array.isArray(p)?p:[];});
 const result=derive({catalog:read(path.join(root,'builtin-manual-pdf-source-drafts.json')),index:read(path.join(root,'builtin-manual-source-index.json')),observations:read(path.join(root,'builtin-equipment-photo-knowledge-index.json')).observations,packs:readAll('current-source-pack.json'),assetMaps:readAll('asset-map.json'),selected:manifest.selected,actualDir,priorLocal:read(path.join(__dirname,'manual-current-figure-reference-registry.json')),priorCross:read(path.join(__dirname,'manual-current-cross-page-figure-references.json'))});
 fs.writeFileSync(out,JSON.stringify(result.registry,null,2)+'\n');fs.writeFileSync(receipt,JSON.stringify(result.stats,null,2)+'\n');console.log(JSON.stringify({...result.stats,held:undefined,groups:result.registry.groups.length}));
}
