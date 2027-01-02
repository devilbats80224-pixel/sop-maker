// Source-only delta: original printed (Fig 1-4) and independently reviewed
// composite source photo sets. No source PDF, original pixels or OCR is read.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),A=require('node:assert/strict');
const H=x=>crypto.createHash('sha256').update(x).digest('hex'),read=x=>JSON.parse(fs.readFileSync(x)),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const {refs,parentheticalRefs,parseList,derive}=require('./derive-all-explicit-current-figure-references.cjs'),cross=require('../manual-cross-page-figure-source-registry.js'),M=require('../manual-pdf-draft.js');
const pin=r=>({ordinal:r.ordinal,sourceSHA:r.sourceSHA,targetSHA:r.targetSHA,evidenceSHA:r.evidenceSHA});
const exact=(r,u)=>r&&u&&H(u.orig)===r.sourceSHA&&hex(r.targetSHA)&&hex(r.evidenceSHA)&&r.route!=='accepted-linked-source-member';
const overlap=(a,b)=>Math.max(a[0],b[0])<Math.min(a[0]+a[2],b[0]+b[2])&&Math.max(a[1],b[1])<Math.min(a[1]+a[3],b[1]+b[3]);
const nextUp=x=>{const b=new ArrayBuffer(8),v=new DataView(b);v.setFloat64(0,x);v.setBigUint64(0,v.getBigUint64(0)+1n);return v.getFloat64(0);};
const span=(a,b)=>{let w=b-a;while(a+w<b)w=nextUp(w);return w;};
const union=rs=>{const l=Math.min(...rs.map(r=>r[0])),t=Math.min(...rs.map(r=>r[1])),rr=Math.max(...rs.map(r=>r[0]+r[2])),b=Math.max(...rs.map(r=>r[1]+r[3]));return [l,t,span(l,rr),span(t,b)];};
function rect(box,v){const [x,y,r,b]=box,m=v.transform,q=[[x,y],[r,y],[x,b],[r,b]].map(([u,z])=>[(m[0]*u+m[2]*z+m[4])/v.width,(m[1]*u+m[3]*z+m[5])/v.height]);const l=Math.min(...q.map(x=>x[0])),t=Math.min(...q.map(x=>x[1])),rr=Math.max(...q.map(x=>x[0])),bb=Math.max(...q.map(x=>x[1]));return l>=0&&t>=0&&rr<=1&&bb<=1&&rr>l&&bb>t?[l,t,rr-l,bb-t]:null;}
function sourceSetLabel(s){const m=/^物件\s+(\d+)（圖([\d\s–—\-／/、,&與及]+)(左上|右上|左下|右下|左|右|上|下)）$/u.exec(s);if(!m)return null;const figures=parseList(m[2].replace(/[／/、與及]/g,' & '));return figures.length>=2?{operatorIndex:+m[1],figures,position:m[3]}:null;}
const ranks={'左上':0,'右上':1,'左下':2,'右下':3,'左':0,'右':1,'上':0,'下':1};
function bodyRect(marker,action,n){const boxes=[marker,action].flatMap(r=>n.units[r.ordinal].boxes.map(b=>!b.noOverlay&&rect([b.x,b.y,b.x+b.w,b.y+b.h],n.view)));return boxes.length&&boxes.every(Boolean)?union(boxes):null;}
function display(figs){return figs.every((f,i)=>/^\d+$/.test(f)&&+f===+figs[0]+i)?figs[0]+'–'+figs.at(-1):figs.join('、');}
function sourceSet({d,p,n,owner,action,figures,sourceObs,assets,ix,current}){
 const labeled=sourceObs.filter(o=>o.sourceId===d.id&&o.sourceSHA===d.sourceSHA&&o.page===p.page&&o.operationAuthority===false&&o.figures.length===1&&hex(o.evidenceSHA)&&o.actions.some(a=>a.ordinal===action.ordinal&&a.sourceSHA===action.sourceSHA&&a.targetSHA===action.targetSHA)).map(o=>({o,label:sourceSetLabel(o.figures[0])})).filter(x=>x.label&&same(x.label.figures,figures));
 const members=[...new Map(labeled.map(x=>[x.o.assetSHA,x])).values()];
 if(members.length!==figures.length||new Set(members.map(x=>x.label.position)).size!==members.length)return null;
 const positions=members.map(x=>x.label.position).sort(),validPositions=[['左','右'],['上','下'],['右上','右下','左上','左下']];if(!validPositions.some(s=>positions.every(x=>s.includes(x))))return null;
 const out=[];
 for(const {o,label} of members){
  const found=assets.filter(a=>a.id===d.id&&a.sourceSHA===d.sourceSHA&&a.page===p.page&&a.assetSHA===o.assetSHA&&a.operatorIndex===label.operatorIndex&&hex(a.decodedRGBASHA)&&Array.isArray(a.sourceBox));
  const uniq=[...new Map(found.map(a=>[JSON.stringify([a.operatorIndex,a.sourceBox,a.decodedRGBASHA]),a])).values()];if(uniq.length!==1)return null;const a=uniq[0],r=rect(a.sourceBox,n.view);if(!r)return null;
  out.push({operatorIndex:a.operatorIndex,assetSHA:a.assetSHA,decodedRGBASHA:a.decodedRGBASHA,sourceRect:r,reviewEvidenceSHA:o.evidenceSHA,sourcePosition:label.position});
 }
 if(out.some((a,i)=>out.slice(i+1).some(b=>overlap(a.sourceRect,b.sourceRect))))return null;
 // Verify the named reviewed original positions against actual native boxes.
 for(const a of out)for(const b of out){if(a===b)continue;if(a.sourcePosition.includes('左')&&b.sourcePosition.includes('右')&&a.sourceRect[0]+a.sourceRect[2]>b.sourceRect[0])return null;if(a.sourcePosition.includes('上')&&b.sourcePosition.includes('下')&&a.sourceRect[1]+a.sourceRect[3]>b.sourceRect[1])return null;}
 out.sort((a,b)=>ranks[a.sourcePosition]-ranks[b.sourcePosition]);let figureRect=union(out.map(a=>a.sourceRect));
 if(assets.some(a=>a.id===d.id&&a.sourceSHA===d.sourceSHA&&a.page===p.page&&!out.some(o=>o.operatorIndex===a.operatorIndex)&&Array.isArray(a.sourceBox)&&rect(a.sourceBox,n.view)&&overlap(figureRect,rect(a.sourceBox,n.view))))return null;
 const caps=ix.captions.filter(c=>same(parseList(c.printedFigures.replace(/[／/、與及]/g,' & ')),figures)),cr=caps.length===1?p.rows.find(r=>r.ordinal===caps[0].ordinal):null,caption=cr&&exact(cr,n.units[cr.ordinal])&&cr.sourceSHA===caps[0].sourceSHA?pin(cr):undefined;
 if(caps.length&& !caption)return null;
 const base={sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,originalPageSHA:current.originalSHA,sourceInventorySHA:ix.sourceInventorySHA||H(JSON.stringify(out)),visualReviewSHA:H(JSON.stringify(out.map(a=>a.reviewEvidenceSHA))),sourceOnly:true,operationAuthority:false,automaticStore:false,kind:'explicit-original-figure-set',number:display(figures),figures,figureRect,assets:out,...(caption?{caption}:{}),actions:[{page:p.page,nativeSourceSHA:p.nativeSourceSHA,number:owner.number,ownerSourceSHA:owner.ownerSourceSHA,action:pin(action)}]};
 return {...base,evidenceSHA:H(JSON.stringify(base))};
}
function build({catalog,manifest,packs,index,observations,assetMaps,actualDir}){
 const prior=catalog.referenceAuthoredFigureExtension.registry,v=M.readCatalog(catalog,H),docs=catalog.documents.map(d=>({...d,pages:d.pages.map(p=>v.page(d,p.page))})),selected=new Map(manifest.selected.map(x=>[x.key,x])),scopes=new Map(),newSyntax=new Set(),groupsProof=new Map();
 for(const d of docs)for(const p of d.pages){const entry=selected.get(d.id+':'+p.page);if(!entry||entry.sourceSHA!==d.sourceSHA||entry.nativeSourceSHA!==p.nativeSourceSHA)continue;const n=packs.find(q=>q.id===d.id&&q.rawSHA===d.sourceSHA)?.nativeSkeleton[p.page-1];if(!n||H(JSON.stringify(n.units.map(u=>u.orig)))!==p.nativeSourceSHA)continue;
  const ix=index.sourceIndex.docs.find(q=>q.sourceId===d.id)?.pages[p.page-1];if(ix?.nativeSourceSHA!==p.nativeSourceSHA)continue;
  for(const owner of p.procedures){
   const actions=owner.rows.map(i=>p.rows.find(r=>r.ordinal===i)).filter(r=>exact(r,n.units[r.ordinal])&&r.stepOwnerSHA===owner.ownerSourceSHA&&!r.caption&&refs(n.units[r.ordinal].orig).length);
   if(!actions.length)continue;
   const required=[...new Set(actions.flatMap(r=>refs(n.units[r.ordinal].orig)))],key=d.sourceSHA+':'+p.page+':'+owner.ownerSourceSHA;
   const newly=actions.some(r=>parentheticalRefs(n.units[r.ordinal].orig).length);
   const previous=prior.actionOwners.find(g=>g.edition===d.sourceSHA&&g.page===p.page&&g.ownerSourceSHA===owner.ownerSourceSHA);
   // Only exact new syntax or an existing held group with the same new
   // composite proof type; do not re-run existing individually verified.
   const canSet=actions.some(r=>{const f=refs(n.units[r.ordinal].orig);return f.length>1&&observations.some(o=>o.sourceSHA===d.sourceSHA&&o.page===p.page&&o.actions.some(a=>a.ordinal===r.ordinal&&a.sourceSHA===r.sourceSHA&&a.targetSHA===r.targetSHA)&&o.figures.some(x=>same(sourceSetLabel(x)?.figures,f)));});
   if(!newly&&!(previous?.state==='held'&&canSet))continue;
   const actual=read(path.join(actualDir,d.id,'receipt.json')),current=actual.pages.find(q=>q.page===p.page);A.ok(actual.edition===d.sourceSHA&&actual.operationAuthority===false&&current?.nativeSourceSHA===p.nativeSourceSHA&&hex(current.originalSHA));
   const marker=p.rows.find(r=>r.sourceSHA===owner.ownerSourceSHA&&owner.rows.includes(r.ordinal)),ar=bodyRect(marker,actions[0],n);if(!marker||!exact(marker,n.units[marker.ordinal])||!ar)continue;
   scopes.set(key,{d,p,n,owner,actions,required,marker,ar,ix,current});if(newly)newSyntax.add(key);
   if(canSet)for(const action of actions){const figures=refs(n.units[action.ordinal].orig);if(figures.length<2)continue;const g=sourceSet({d,p,n,owner,action,figures,sourceObs:observations,assets:assetMaps,ix,current});if(g)groupsProof.set(key,g);}
  }
 }
 const result=derive({catalog:{...catalog,documents:docs},index,observations,packs,assetMaps,selected:manifest.selected,actualDir,priorLocal:catalog.referenceFigureOwnershipGroups.figures,priorCross:prior,scopeOwnerKeys:new Set(scopes.keys())});
 const full=result.registry,overrides=[],extraGroups=full.groups.filter(g=>!prior.groups.some(x=>x.evidenceSHA===g.evidenceSHA)),scopeList=[];
 // A printed NOTE preceding the exact approved referenced row is source
 // context, not a new operation. Preserve its identity alongside the photo.
 for(let i=0;i<extraGroups.length;i++){const g=extraGroups[i];if(prior.groups.some(x=>x.edition===g.edition&&x.page===g.page&&x.kind===g.kind&&x.number===g.number))continue;
  const note=g.actions.map(a=>{const n=scopes.get(g.edition+':'+a.page+':'+a.ownerSourceSHA)?.n,u=n?.units[a.action.ordinal-1];return u&&/^\s*NOTE\s*:\s*$/i.test(u.orig)?{page:a.page,ordinal:a.action.ordinal-1,sourceSHA:H(u.orig)}:null;});
  if(note.length&&note.every(Boolean)){const {evidenceSHA,...body}=g,updated={...body,sourceNoteMembers:note};updated.evidenceSHA=H(JSON.stringify(updated));extraGroups[i]=updated;const at=full.groups.findIndex(x=>x.evidenceSHA===g.evidenceSHA);full.groups[at]=updated;}
 }
 for(const [key,s] of scopes){
  const {d,p,owner,actions,marker,ar,required}=s,group=groupsProof.get(key);
  if(group&&!full.groups.some(g=>g.evidenceSHA===group.evidenceSHA)){full.groups.push(group);extraGroups.push(group);}
  const linked=full.groups.filter(g=>g.edition===d.sourceSHA&&g.actions.some(a=>a.page===p.page&&a.ownerSourceSHA===owner.ownerSourceSHA)),covered=required.every(f=>linked.some(g=>g.number===f||g.figures?.includes(f)));
  const state=covered?'bound':'held',record={sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,ownerSourceSHA:owner.ownerSourceSHA,number:owner.number,marker:pin(marker),actions:actions.map(pin),figures:required,actionRect:ar,state,sourceOnly:true,operationAuthority:false};
  overrides.push({...record,evidenceSHA:H(JSON.stringify(record))});
  scopeList.push({sourceId:d.id,edition:d.sourceSHA,page:p.page,nativeSourceSHA:p.nativeSourceSHA,ownerSourceSHA:owner.ownerSourceSHA,newParenthetical:newSyntax.has(key),state});
 }
 // Delta may add action associations to an existing figure; preserve old
 // original image/caption and all old action identities. No silent removal.
 for(const g of extraGroups){const old=prior.groups.find(o=>o.edition===g.edition&&o.page===g.page&&o.kind===g.kind&&o.number===g.number);if(old){const {actions:a,evidenceSHA:e,...src}=old,{actions:b,evidenceSHA:f,...dst}=g;A.deepEqual(src,dst);A.ok(a.every(x=>b.some(y=>same(x,y))));}}
 const payload={schema:'manual-printed-figure-reference-extension-v1',sourceOnly:true,operationAuthority:false,automaticStore:false,priorRegistrySHA:H(JSON.stringify(prior)),qualifiedLedgerSHA:manifest.qualifiedFrozenSHA,scopes:scopeList,groups:extraGroups,actionOwners:overrides};
 return {extension:{...payload,evidenceSHA:H(JSON.stringify(payload))},summary:{selected:manifest.selected.length,newSyntax:newSyntax.size,scopes:scopeList.length,addedGroups:extraGroups.length,states:Object.fromEntries(['bound','held'].map(k=>[k,scopeList.filter(x=>x.state===k).length])),scopeList}};
}
module.exports={sourceSetLabel,sourceSet,build};
if(require.main===module){const [catalogPath,manifestPath,packPath,assetDir,actualDir,out,receipt]=process.argv.slice(2),root=path.join(__dirname,'..'),files=fs.readdirSync(assetDir,{recursive:true}),assetMaps=files.filter(f=>f.endsWith('asset-map.json')).flatMap(f=>{const p=read(path.join(assetDir,f));return Array.isArray(p)?p:[];});const result=build({catalog:read(catalogPath),manifest:read(manifestPath),packs:read(packPath),index:read(path.join(root,'builtin-manual-source-index.json')),observations:read(path.join(root,'builtin-equipment-photo-knowledge-index.json')).observations,assetMaps,actualDir});fs.writeFileSync(out,JSON.stringify(result.extension,null,2)+'\n');fs.writeFileSync(receipt,JSON.stringify(result.summary,null,2)+'\n');console.log(JSON.stringify(result.summary));}
