/* Local portable exports. All bytes are generated in the browser; no upload. */
(function(g){
 'use strict';
 const formats={md:{ext:'.md.zip',mime:'application/zip'},pptx:{ext:'.pptx',mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation'},docx:{ext:'.docx',mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}};
 const xml=t=>String(t??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const md=t=>String(t??'').replace(/[\\`*_{}\[\]<>()#!|]/g,'\\$&');
 const b64=data=>data.slice(data.indexOf(',')+1);
 // Readability is a measured tradeoff, not a fixed width/size rule. For the
 // same number of physical continuation pages, compare the text wrapping and
 // every individual source image's attainable fitted area. Maximizing only
 // the sum of image areas used to produce narrow, awkward caption columns.
 function chooseSourceLayout(candidates,procedure){
  const original=(a,b)=>a.continuations.length-b.continuations.length||a.overflow-b.overflow||b.area-a.area;
  if(!procedure||candidates.length<2||!candidates.some(c=>c.placed.length&&c.rows.length))return [...candidates].sort(original)[0];
  // A procedure is taught by its original source action beside the related
  // image. If measured layouts can keep the full primary action there,
  // prioritize that semantic pairing before minimizing continuation pages.
  // Secondary safety/notes still flow into measured continuation panels.
  const together=candidates.filter(c=>c.placed.length&&c.primaryActionComplete),withText=candidates.filter(c=>c.placed.length&&c.rows.length);candidates=together.length?together:withText;
  const continuations=Math.min(...candidates.map(c=>c.continuations.length)),pool=candidates.filter(c=>c.continuations.length===continuations),count=c=>c.rows.length+c.continuations.reduce((n,p)=>n+p.rows.length,0);
  const minRows=Math.min(...pool.map(count)),best=new Map();
  for(const c of pool)for(const p of c.placed){const id=p.q.id;best.set(id,Math.max(best.get(id)||0,p.f.w*p.f.h));}
  const balance=c=>Math.min(minRows?minRows/Math.max(minRows,count(c)):1,...c.placed.map(p=>p.f.w*p.f.h/(best.get(p.q.id)||1)));
  return [...pool].sort((a,b)=>balance(b)-balance(a)||original(a,b))[0];
 }

 function sourceNoteMarkdown(s,C){
  const t=C.sourceReferenceTable?.(s);if(!t)return s.note?[md(s.note),'']:[];
  const cell=x=>md(x).replace(/\|/g,'\\|').replace(/\n/g,'<br>');
  return [...t.before.map(md),'',md(t.heading),...t.context.map(md),'','| '+t.columns.map(cell).join(' | ')+' |','| '+t.columns.map(()=> '---').join(' | ')+' |',...t.rows.map(r=>'| '+r.cells.map(cell).join(' | ')+' |'),' ',...t.after.map(md),''];
 }
 function groups(doc,C){return C?.stepGroups?C.stepGroups(doc.steps):doc.steps.reduce((out,s)=>{const prev=out.at(-1);if(s.kind!=='text'&&s.groupId&&prev?.at(-1)?.groupId===s.groupId)prev.push(s);else out.push([s]);return out;},[]);}
 function entries(doc,C){return groups(doc,C).flatMap((group,i)=>group.map((s,j)=>({step:s,title:(s.sourceManual?'':(i+1)+'．')+s.title+(group.length>1?'（'+(j+1)+'/'+group.length+'）':''),index:i+1,part:j+1})));}
 function effectiveNumbers(s,C){const ns=C.markNumbers(s.marks);return s.marks.map((m,i)=>{const n=globalThis.SopTopicLayout?.projectionNumber(m);return n===null||Number.isSafeInteger(n)&&n>0?n:ns[i];});}
 function actionLines(s,C){const numbers=effectiveNumbers(s,C);return s.marks.flatMap((m,j)=>C.annotationHasText(m)?[C.annotationActionText(s.marks,j,numbers)]:[]);}
 function wrap(ctx,t,w){return String(t).split('\n').flatMap(line=>{const out=[];let row='';for(const c of Array.from(line)){if(row&&ctx.measureText(row+c).width>w){out.push(row);row='';}row+=c;}out.push(row);return out;});}
 async function render(s,C,annotate=true,sideRoom=0){
  const image=new Image();image.src=s.data;await image.decode();
  // Preserve the actual source resolution. The selected browser decides
  // whether its canvas can represent the source plus annotations; never
  // silently downsample a valid input to an application-defined ceiling.
  if(image.naturalWidth!==s.w||image.naturalHeight!==s.h)throw Error('來源畫面尺寸不符');
  const numbers=effectiveNumbers(s,C),group=annotate?C.teachingCallouts(s,numbers):null,side=annotate?C.presentationSideCallouts(s,group,sideRoom,sideRoom):new Map(),c=document.createElement('canvas'),W=image.naturalWidth,H=image.naturalHeight,left=Math.ceil(Math.max(0,...[...side.values()].map(v=>-v.label.x))*W),right=Math.ceil(Math.max(0,...[...side.values()].map(v=>v.label.x+v.label.w-1))*W);const width=W+left+right,height=H+Math.ceil((group?.height||0)*H);try{c.width=width;c.height=height;if(c.width!==width||c.height!==height)throw Error('目前裝置無法建立原始尺寸的匯出畫布');const ctx=c.getContext('2d');if(!ctx)throw Error('目前裝置無法建立原始尺寸的匯出畫布');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.translate(left,0);ctx.drawImage(image,0,0,W,H);
  ctx.textBaseline='top';ctx.textAlign='left';
  if(annotate)s.marks.forEach((m,j)=>{const r=m.rect,number=numbers[j];ctx.strokeStyle='#d00019';ctx.lineWidth=Math.max(m.lineWidth===undefined?2:1,W*(m.lineWidth??.0035));
   if(C.shapeVisible(m)){if(m.kind==='arrow'){const x=m.start.x*W,y=m.start.y*H,ex=m.end.x*W,ey=m.end.y*H,dx=ex-x,dy=ey-y,L=Math.hypot(dx,dy);
    if(L){const size=Math.min(L*.42,Math.max(8,ctx.lineWidth*4));const ux=dx/L,uy=dy/L,bx=ex-ux*size,by=ey-uy*size;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(bx-uy*size*.48,by+ux*size*.48);ctx.lineTo(bx+uy*size*.48,by-ux*size*.48);ctx.closePath();ctx.fillStyle='#d00019';ctx.fill();}
   }else if(m.kind==='ellipse'){ctx.beginPath();ctx.ellipse((r.x+r.w/2)*W,(r.y+r.h/2)*H,r.w*W/2,r.h*H/2,0,0,2*Math.PI);ctx.stroke();}else ctx.strokeRect(r.x*W,r.y*H,r.w*W,r.h*H);}const text=C.annotationLabelText(s.marks,j,numbers);
   const g=C.teachingGeometry(m,s.marks,s.w,s.h,number),callout=side.get(j)||group?.items.find(v=>v.index===j),a=g.label;if(callout){if(callout.connected){const points=callout.path||[callout.a,callout.b,callout.c];ctx.strokeStyle='#d00019';ctx.lineWidth=Math.max(1,W*.0018);ctx.beginPath();ctx.moveTo(points[0].x*W,points[0].y*H);for(const q of points.slice(1))ctx.lineTo(q.x*W,q.y*H);ctx.stroke();}const font=callout.font*W;ctx.font='bold '+font+'px sans-serif';ctx.fillStyle='#c00013';if(callout.side){const r=callout.label,l=wrap(ctx,callout.text,r.w*W),align=r.x<0?'right':'left';for(const [i,row]of l.entries())ctx.fillText(row,r.x*W+(align==='right'?r.w*W-ctx.measureText(row).width:0),r.y*H+(r.h*H-l.length*font*1.35)/2+i*font*1.35);}else if(callout.wrap){const l=callout.label;wrap(ctx,callout.text,l.w*W-2).forEach((text,i)=>ctx.fillText(text,l.x*W,l.y*H+i*font*1.35));return;}else ctx.fillText(callout.text,callout.c.x*W-ctx.measureText(callout.text).width/2,callout.c.y*H);if(callout.connected)return;}if(g.leader){const path=g.leader.path||[g.leader.a,g.leader.b];ctx.beginPath();ctx.moveTo(path[0].x*W,path[0].y*H);for(const q of path.slice(1))ctx.lineTo(q.x*W,q.y*H);ctx.lineWidth=Math.max(1,W*.0018);ctx.stroke();}if(text&&a){if(a.overlay){ctx.fillStyle='white';ctx.fillRect(a.x*W,a.y*H,a.w*W,a.h*H);}const font=C.labelSize(text,s.w,s.h,m).font;ctx.font='bold '+font+'px sans-serif';ctx.fillStyle='#c00013';const lines=wrap(ctx,text,a.w*W-2);if(lines.length*font*1.35<=a.h*H+2){lines.forEach((l,i)=>ctx.fillText(l,a.x*W,a.y*H+i*font*1.35));if(!g.badge)return;}}
   if(g.badge){const b=g.badge,font=Math.min(b.h*H*.72,b.w*W/Math.max(1,C.numberLabel(number).length)*.83);ctx.font='bold '+font+'px sans-serif';ctx.fillStyle='#d00019';ctx.fillRect(b.x*W,b.y*H,b.w*W,b.h*H);ctx.fillStyle='white';ctx.fillText(C.numberLabel(number),b.x*W+(b.w*W-ctx.measureText(C.numberLabel(number)).width)/2,b.y*H+(b.h*H-font)/2);return;}if(!C.shapeVisible(m)||number===null)return;const font=Math.max(11,W*.015);ctx.font='bold '+font+'px sans-serif';ctx.fillStyle='#d00019';const badge=C.numberLabel(number),bw=ctx.measureText(badge).width+6;const y=Math.max(0,r.y*H-font-4);ctx.fillRect(r.x*W,y,bw,font+3);ctx.fillStyle='white';ctx.fillText(badge,r.x*W+3,y+1);
  });
  const data=c.toDataURL('image/png');if(!data.startsWith('data:image/png;base64,'))throw Error('目前裝置無法編碼原始尺寸的匯出畫布');return {data,w:width,h:height,sourceWidth:W};
  }finally{c.width=c.height=1;}
 }
 const big=(w,h,maxW,maxH)=>{const v=Math.min(maxW/w,maxH/h);return {w:w*v,h:h*v};};
 const NS='http://schemas.openxmlformats.org/';
 const REL=NS+'package/2006/relationships',OD=NS+'officeDocument/2006/relationships';
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const p=(t,{size=22,bold=false,color='172B40',heading=false}={})=>'<w:p><w:pPr>'+(heading?'<w:keepNext/><w:spacing w:before="180" w:after="100"/>':'<w:spacing w:after="100"/>')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft JhengHei"/><w:sz w:val="'+size+'"/><w:color w:val="'+color+'"/>'+(bold?'<w:b/>':'')+'</w:rPr>'+String(t).split('\n').map((ln,i)=>(i?'<w:br/>':'')+'<w:t xml:space="preserve">'+xml(ln)+'</w:t>').join('')+'</w:r></w:p>';
 function sourceNoteWord(s,C){
  const t=C.sourceReferenceTable?.(s);if(!t)return s.note?p(s.note):'';
  const tr=(cells,header=false)=>'<w:tr><w:trPr>'+(header?'<w:tblHeader/>':'')+'<w:cantSplit/></w:trPr>'+cells.map(x=>'<w:tc><w:tcPr><w:vAlign w:val="top"/></w:tcPr>'+p(x,{bold:header})+'</w:tc>').join('')+'</w:tr>';
  return t.before.map(x=>p(x)).join('')+p(t.heading,{heading:true,bold:true})+t.context.map(x=>p(x,{heading:true})).join('')+'<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="autofit"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="C5CDD5"/><w:left w:val="single" w:sz="4" w:color="C5CDD5"/><w:bottom w:val="single" w:sz="4" w:color="C5CDD5"/><w:right w:val="single" w:sz="4" w:color="C5CDD5"/><w:insideH w:val="single" w:sz="4" w:color="C5CDD5"/><w:insideV w:val="single" w:sz="4" w:color="C5CDD5"/></w:tblBorders></w:tblPr>'+tr(t.columns,true)+t.rows.map(r=>tr(r.cells)).join('')+'</w:tbl>'+t.after.map(x=>p(x)).join('');
 }
 function drawing(rel,i,w,h,title,name="Picture "+i){const cx=Math.round(w*914400),cy=Math.round(h*914400);return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+i+'" name="'+xml(name)+'" descr="'+xml(title)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="'+NS+'drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="Picture '+i+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rel+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';}
 // Native Office pictures have independent shape/drawing identities and
 // relationship IDs. The target image part itself can be shared without
 // changing their editable geometry, labels, or original source evidence.
 // Only optimize the exact self-generated relationship graph: unrecognized
 // parts/URI syntax remain untouched rather than risking an orphaned part.
 async function shareExactNativeImageParts(zip){
  if(!g.crypto?.subtle)return;
  const names=Object.keys(zip.files),types=zip.file('[Content_Types].xml');
  if(!types)return;
  const typeXML=await types.async('string'),images=new Set([...typeXML.matchAll(/<Default\s+Extension="([a-zA-Z0-9]+)"\s+ContentType="image\/[^"]+"\s*\/>/g)].map(m=>m[1]));
  const candidate=new Map();
  for(const n of names){
   const m=n.match(/^(ppt|word)\/media\/([A-Za-z0-9_.-]+)\.([A-Za-z0-9]+)$/u);
   if(!m||!images.has(m[3])||!zip.file(n)||zip.file(m[1]+'/media/_rels/'+m[2]+'.'+m[3]+'.rels'))continue;
   // An explicit part override may represent a distinct content type.
   if(typeXML.includes('PartName="/'+n+'"')||typeXML.includes("PartName='/"+n+"'"))continue;
   candidate.set(n,{key:m[1]+'/'+m[3],refs:0,blocked:false});
  }
  if(candidate.size<2)return;
  const records=[];
  for(const name of names){
   if(!name.endsWith('.rels')||!zip.file(name))continue;
   const owner=name==='_rels/.rels'?[]:name.match(/^(.*)\/_rels\/[^/]+\.rels$/u)?.[1]?.split('/');
   if(!owner)return;
   const source=await zip.file(name).async('string'),root=source.match(/^\s*(?:<\?xml[^?]*\?>\s*)?<Relationships\s+xmlns=(["'])http:\/\/schemas\.openxmlformats\.org\/package\/2006\/relationships\1\s*>([^]*)<\/Relationships>\s*$/u);
   if(!root)return;
   const tags=[...root[2].matchAll(/<Relationship\b[^>]*\/>/g)];
   if(root[2].replace(/<Relationship\b[^>]*\/>/g,'').trim())return;
   const local=new Map();
   for(const hit of tags){
    const tag=hit[0],attrs=new Map(),aText=tag.slice('<Relationship'.length,-2);
    const attrRE=/\s+([A-Za-z][A-Za-z0-9]*)\s*=\s*(["'])([^]*?)\2/g;
    for(const a of aText.matchAll(attrRE)){
     if(attrs.has(a[1]))return;attrs.set(a[1],{value:a[3],text:a[0],quote:a[2]});
    }
    if(aText.replace(attrRE,'').trim())return;
    const target=attrs.get('Target'),type=attrs.get('Type')?.value,mode=attrs.get('TargetMode')?.value;
    if(!target||!type||!attrs.get('Id')?.value||mode&&mode!=='Internal'&&mode!=='External')return;
    if(mode==='External')continue;
    if(!/^[A-Za-z0-9._/-]+$/u.test(target.value))return;
    const path=target.value.startsWith('/')?[]:[...owner];
    for(const part of target.value.split('/')){if(!part||part==='.')continue;if(part==='..'){if(!path.length)return;path.pop();}else path.push(part);}
    const key=path.join('/'),c=candidate.get(key);if(!c)continue;
    if(type!==OD+'/image'){c.blocked=true;continue;}
    c.refs++;local.set(tag,{target,key});
   }
   if(local.size)records.push({name,source,local});
  }
  // SHA-256 of each actual emitted part, not a project image identifier,
  // dimensions, source text or an encoded URI. Same image type/namespace
  // and exact byte count are required; unrelated media never gets merged.
  const byHash=new Map(),aliases=new Map();
  for(const [name,c] of candidate){
   if(c.blocked||!c.refs)continue;
   const raw=await zip.file(name).async('uint8array'),digest=new Uint8Array(await g.crypto.subtle.digest('SHA-256',raw)),hash=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join(''),key=c.key+'/'+raw.byteLength+'/'+hash;
   const old=byHash.get(key);
   if(old)aliases.set(name,old);else byHash.set(key,name);
  }
  if(!aliases.size)return;
  // Reuse each relationship's own relative/absolute URI prefix and ID.
  // Every red box, picture object, edit registry and geometry remains in
  // the untouched native document/slide XML.
  for(const {name,source,local} of records){
   const patched=source.replace(/<Relationship\b[^>]*\/>/g,tag=>{
    const ref=local.get(tag),shared=ref&&aliases.get(ref.key);if(!shared)return tag;
    const {target}=ref,base=shared.slice(shared.lastIndexOf('/')+1),value=target.value.slice(0,target.value.lastIndexOf('/')+1)+base;
    return tag.replace(target.text,target.text.replace(target.quote+target.value+target.quote,target.quote+value+target.quote));
   });
   if(patched!==source)zip.file(name,patched);
  }
  for(const name of aliases.keys())zip.remove(name);
 }
 // Older native mobile preview renderers can cache a slide-local shape ID
 // across slides. Use deck-unique numeric IDs and descriptive names while
 // retaining every original native object, geometry and round-trip identity.
 // Source image bytes remain unchanged; exact duplicate image-part targets
 // may share one native asset, while every object retains its own ID.
 async function uniqueSlideObjects(bytes,Zip){
  const zip=await Zip.loadAsync(bytes),names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/(\d+)\.xml$/)[1])-Number(b.match(/(\d+)\.xml$/)[1]));
  if(!names.length)return bytes;
  const parts=Object.keys(zip.files).filter(n=>/^ppt\/(?:slides|slideLayouts|slideMasters|notesSlides|notesMasters)\/[^/]+\.xml$/.test(n)),texts=new Map();let maximum=0;
  for(const n of parts){const t=await zip.file(n).async('string');texts.set(n,t);for(const hit of t.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/g))maximum=Math.max(maximum,Number(hit[1]));}
  let next=maximum+1;const registryNames=new Set();
  for(const [slide,n] of names.entries()){
   const mapping=new Map();let count=0;
   let t=texts.get(n).replace(/<p:cNvPr\b[^>]*>/g,tag=>{
    const id=tag.match(/\bid="(\d+)"/),name=tag.match(/\bname="([^"]*)"/);
    if(!id||!name||mapping.has(id[1])||!Number.isSafeInteger(next)||next>4294967295)throw Error('PowerPoint 物件識別不完整，無法安全匯出');
    const value=next++;mapping.set(id[1],String(value));count++;
    const registered=name[1].startsWith('SOPRT_');if(registered){if(registryNames.has(name[1]))throw Error('PowerPoint 回匯物件識別重複');registryNames.add(name[1]);}
    const descriptive='SOP-S'+(slide+1)+'-O'+count+(name[1]?' '+name[1]:'');
    return tag.replace(id[0],'id="'+value+'"').replace(name[0],'name="'+(registered?name[1]:descriptive)+'"');
   });
   t=t.replace(/<(?:a:stCxn|a:endCxn|p:spTgt|p:subSp|p:oleObj|p:control)\b[^>]*>/g,tag=>tag.replace(/\b(id|spid)="(\d+)"/g,(_,key,old)=>{const id=mapping.get(old);if(!id)throw Error('PowerPoint 物件連結遺失');return key+'="'+id+'"';}));
   // A fully transparent white fill has the same appearance as explicit
   // no-fill; the latter avoids retaining a cached transparent shape layer.
   t=t.replace(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g,shape=>shape.includes('val="D00019"')?shape.replace(/<a:solidFill><a:srgbClr val="FFFFFF"><a:alpha val="0"\/><\/a:srgbClr><\/a:solidFill>(?=<a:ln\b)/g,'<a:noFill/>'):shape);
   zip.file(n,t);
  }
  await shareExactNativeImageParts(zip);
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE',compressionOptions:{level:3}});
 }
 async function generate(format,doc,{C=g.SopCore,Zip=g.JSZip,Pptx=g.PptxGenJS,renderImage=render,roundtrip=false,registryId,sourceTextMeasure=null}={}){
  if(!formats[format]||!C||!Zip)throw Error('匯出功能尚未載入');
  // The same native source command projection serves direct API exports and
  // the UI's concise/appendix choices; the editable source note stays intact.
  if(C.sourceProcedurePresentationNote)doc={...doc,steps:doc.steps.map(s=>{const note=C.sourceProcedurePresentationNote(s);return note===s.note?s:{...s,note};})};
  if(roundtrip&&doc.steps.some(s=>s.sourceManual?.visualReference)){
   const M=g.SopManualPdfDraft||(typeof module==='object'&&module.exports?require('./manual-pdf-draft.js'):null);
   if(!M)throw Error('原廠共用原圖回匯功能尚未載入');
   doc=M.exportProjection(doc,{includeAppendix:true});
  }
  if(roundtrip&&['pptx','docx'].includes(format)){
   const R=g.SopOfficeRoundtrip,T=g.SopTopicLayout;if(!R||!T)throw Error('回匯功能尚未載入');
   const prepared={...doc,topicDrafts:T.draftTopics(doc)},registry=R.createRegistry(prepared,format,registryId?{id:registryId}:{});
   const bytes=await generateTopic(format,prepared,{C,Zip,Pptx,renderImage,T,registry});
   return R.pack(bytes,registry,Zip);
  }
  if(doc.topicDrafts?.length&&g.SopTopicLayout)return generateTopic(format,doc,{C,Zip,Pptx,renderImage,T:g.SopTopicLayout});
  const list=entries(doc,C);
  if(format==='md'){
   const zip=new Zip(),lines=['# '+md(doc.title),''];
   for(const [i,e] of list.entries()){const s=e.step;lines.push('## '+md(e.title),'');if(s.kind!=='text'){const im=await renderImage(s,C),name='step-'+String(i+1).padStart(3,'0'),ext=s.data.match(/^data:image\/(\w+)/)[1].replace('jpeg','jpg');zip.file('images/'+name+'.png',b64(im.data),{base64:true});zip.file('originals/'+name+'.'+ext,b64(s.data),{base64:true});lines.push('!['+md(s.title)+'](images/'+name+'.png)','',...actionLines(s,C).map(t=>'- '+md(t)),'','[原始截圖](originals/'+name+'.'+ext+')','');}lines.push(...sourceNoteMarkdown(s,C));}
   zip.file('SOP.md',lines.join('\n'));return zip.generateAsync({type:'uint8array',compression:'STORE'});
  }
  if(format==='docx'){
   const zip=new Zip(),rels=[],body=[p(doc.title,{size:36,bold:true,heading:true})];let i=0;
   for(const e of list){const s=e.step;body.push(p(e.title,{size:28,bold:true,heading:true}));if(s.kind!=='text'){const im=await renderImage(s,C);++i;zip.file('word/media/image'+i+'.png',b64(im.data),{base64:true});const rel='rId'+i;rels.push('<Relationship Id="'+rel+'" Type="'+OD+'/image" Target="media/image'+i+'.png"/>');const fit=big(im.w,im.h,6.7,5.8);body.push(drawing(rel,i,fit.w,fit.h,s.title));for(const line of actionLines(s,C))body.push(p(line,{color:'B00018'}));}if(s.note)body.push(sourceNoteWord(s,C));}
   zip.file('[Content_Types].xml',decl+'<Types xmlns="'+NS+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
   zip.file('_rels/.rels',decl+'<Relationships xmlns="'+REL+'"><Relationship Id="rId1" Type="'+OD+'/officeDocument" Target="word/document.xml"/></Relationships>');
   zip.file('word/_rels/document.xml.rels',decl+'<Relationships xmlns="'+REL+'">'+rels.join('')+'</Relationships>');
   zip.file('word/document.xml',decl+'<w:document xmlns:w="'+NS+'wordprocessingml/2006/main" xmlns:r="'+OD+'" xmlns:wp="'+NS+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+NS+'drawingml/2006/main" xmlns:pic="'+NS+'drawingml/2006/picture"><w:body>'+body.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850"/></w:sectPr></w:body></w:document>');
   await shareExactNativeImageParts(zip);
   return zip.generateAsync({type:'uint8array',compression:'STORE'});
  }
  if(!Pptx)throw Error('PowerPoint 匯出功能尚未載入');
  const ppt=new Pptx();ppt.layout='LAYOUT_WIDE';ppt.title=doc.title;
  const fontFace='Microsoft JhengHei';
  const addHeader=(slide,title)=>slide.addText(title,{x:.4,y:.25,w:12.5,h:.7,fontFace,fontSize:23,bold:true,color:'172B40',fit:'shrink',margin:0});
  const titleSlide=ppt.addSlide();titleSlide.addText(doc.title,{x:.6,y:2.5,w:12.1,h:2,fontFace,fontSize:36,bold:true,color:'172B40',fit:'shrink'});
  // Manual source groups have a genuine original crop and exact source text;
  // keep both editable on the same slide instead of always creating a
  // separate image slide followed by arbitrary fixed-row note slides.
  const {sourceSeen,sourceSlides}=createSourceSlideWriter({ppt,C,list,fontFace,addHeader,sourceTextMeasure});
  for(const e of list){const s=e.step;if(s.sourceManual){if(!sourceSeen.has(s.id))await sourceSlides(e);continue;}if(s.kind!=='text'){const im=/^data:image\/(png|jpeg);/.test(s.data)?{data:s.data,w:s.w,h:s.h}:await render(s,C,false),slide=ppt.addSlide();addHeader(slide,e.title);const group=C.teachingCallouts(s,effectiveNumbers(s,C)),f=big(im.w,im.h,12.5,6.15/(1+(group?.height||0))),x=(13.333-f.w)/2,y=1+(6.15-f.h*(1+(group?.height||0)))/2;slide.addImage({data:im.data,x,y,w:f.w,h:f.h});
    nativeMarks(ppt,slide,s,C,x,y,f,fontFace);
    }
   const lines=[...actionLines(s,C),...(s.note?[s.note]:[])];if(s.kind==='text'&&!lines.length)lines.push('');
   // Bound by the actual number of characters/lines, then retain every editable line across slides.
   const rows=lines.flatMap(t=>String(t).split('\n').flatMap(l=>{const a=Array.from(l);return a.length?Array.from({length:Math.ceil(a.length/52)},(_,i)=>a.slice(i*52,i*52+52).join('')):[''];}));
   for(let i=0;i<rows.length;i+=10){const slide=ppt.addSlide();addHeader(slide,e.title+(s.kind==='text'?'':'｜操作說明'));slide.addText(rows.slice(i,i+10).join('\n'),{x:.45,y:1.1,w:12.4,h:5.9,fontFace,fontSize:18,color:'172B40',breakLine:false,fit:'shrink',valign:'top',margin:0});}
  }
  return uniqueSlideObjects(new Uint8Array(await ppt.write({outputType:'arraybuffer'})),Zip);
 }
 function createSourceSlideWriter({ppt,C,list,fontFace,addHeader,sourceTextMeasure}){
  const sourceSeen=new Set(),sourceFont=18,sourceMeasure=sourceTextMeasure||(typeof document!=='undefined'?document.createElement('canvas').getContext('2d'):null);
  if(sourceMeasure)sourceMeasure.font=(sourceFont*96/72)+'px '+fontFace;
  const glyphs=new Map();
  function sourceLines(text,width){
   const advanceOf=c=>{if(glyphs.has(c))return glyphs.get(c);
    const wide=/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u.test(c);
    // Office can substitute a local CJK or Latin fallback for the requested
    // face. Measure these actual font choices (including glyph overhang)
    // rather than assuming the initiating canvas's one-face estimate.
    const faces=[fontFace,'Arial','PingFang TC','sans-serif'],font=(sourceFont*96/72)+'px ';
    const advances=sourceMeasure?faces.map(face=>{sourceMeasure.font=font+face;const m=sourceMeasure.measureText(c);return Math.max(m.width,Math.abs(m.actualBoundingBoxLeft||0)+Math.abs(m.actualBoundingBoxRight||0),wide?(m.fontBoundingBoxAscent||0)+(m.fontBoundingBoxDescent||0):0)*72/96;}):[sourceFont];
    if(sourceMeasure)sourceMeasure.font=font+fontFace;
    const advance=Math.max(...advances);glyphs.set(c,advance);return advance;};
   // The CJK fallback viewer can advance wide glyphs by its font bounding
   // em rather than the initiating Canvas's glyph advance; use the measured
   // larger value, including actual overhang, for native line geometry.
   const measure=t=>Array.from(t).reduce((n,c)=>n+advanceOf(c),0);
   // Reserve one actual widest glyph advance for cross-viewer font substitution
   // and native text bounds, not an arbitrary character or width cap.
   const advance=Math.max(sourceFont,...Array.from(new Set(Array.from(String(text))),c=>measure(c))),limit=Math.max(advance,width*72-advance);
   const out=[];for(const line of String(text).split('\n')){let cur='';const push=()=>{out.push({text:cur,breakAfter:false});cur='';};for(const token of line.match(/[A-Za-z0-9®™µμ%+./_-]+|./gu)||[]){if(cur&&measure(cur+token)>limit)push();if(measure(token)<=limit)cur+=token;else for(const c of token){if(cur&&measure(cur+c)>limit)push();cur+=c;}}out.push({text:cur,breakAfter:true});}return out;
  }
  // Office defaults differ across viewers and may add a second implicit
  // CJK line wrap or larger paragraph spacing. Measure actual font glyph
  // ascent/descent, use the same explicit point pitch for pagination and
  // native paragraphs, and preserve our measured source line breaks.
  const sourcePitch=rows=>Math.max(sourceFont*1.35,...rows.map(r=>{const m=sourceMeasure?.measureText(r.text);return m?Math.max((m.fontBoundingBoxAscent||0)+(m.fontBoundingBoxDescent||0),(m.actualBoundingBoxAscent||0)+(m.actualBoundingBoxDescent||0))*72/96*1.2:0;}));
  const sourceCapacity=(h,rows)=>Math.max(1,Math.floor(h*72/sourcePitch(rows)));
  // Source note newlines are semantic rows, not the native viewer's wrapped
  // line breaks. Keep named step headings and their actual command together,
  // as well as terminal source branding with its preceding complete item.
  function sourceBlocks(text){
   if(!String(text).trim())return [];
   const rows=String(text).split('\n'),out=[];let pending=[];
   const heading=x=>/^【[^】]+】$/u.test(x.trim())||/^步驟\s*[\d.]+\s*[：:]$/u.test(x.trim())||/[：:]$/u.test(x.trim())||/^(?:重要提示|備註|注意|或)$/u.test(x.trim());
   const terminal=x=>/(?:註冊商標|為.+商標|registered trademark)/iu.test(x)&&!heading(x);
   for(const row of rows){if(heading(row)){pending.push(row);continue;}if(!row.trim()){pending.push(row);continue;}
    if(terminal(row)&&!pending.length&&out.length)out[out.length-1]+='\n'+row;
    else{out.push([...pending,row].join('\n'));pending=[];}
   }
   if(pending.length){if(out.length)out[out.length-1]+='\n'+pending.join('\n');else out.push(pending.join('\n'));}
   return out;
  }
  const fitsSourceRows=(rows,h)=>!rows.length||rows.length*sourcePitch(rows)<=h*72;
  const wrappedBlocks=(blocks,w)=>blocks.flatMap(b=>sourceLines(b,w));
  // Permit a split only when one complete semantic block cannot fit even a
  // fresh full slide. Prefer actual sentence boundaries, then actual source
  // paragraph boundaries. A truly oversized one-sentence unit must use a
  // physical line as the last resort; no text is discarded or retranslated.
  function splitOversizeSourceBlock(block,full){
   const matches=block.match(/[^。！？；!?;\n]+[。！？；!?;]?|[。！？；!?;]|\n/gu)||[block],chunks=[];let cur='';
   for(const part of matches){const next=cur+part;if(cur&&part!=='\n'&&!fitsSourceRows(sourceLines(next,full.w),full.h)){chunks.push(cur);cur='';}cur+=part;}
   if(cur)chunks.push(cur);
   const headingOnly=x=>x.split('\n').filter(v=>v.trim()).every(v=>/^【[^】]+】$/u.test(v.trim())||/^步驟\s*[\d.]+\s*[：:]$/u.test(v.trim())||/[：:]$/u.test(v.trim())||/^(?:重要提示|備註|注意|或)$/u.test(v.trim()));
   if(chunks.length>1&&headingOnly(chunks[0])){chunks[1]=chunks[0]+chunks[1];chunks.shift();}
   if(chunks.length>1&&!chunks.some(x=>!x.trim())&&fitsSourceRows(sourceLines(chunks[0],full.w),full.h))return chunks;
   const rows=sourceLines(block,full.w);
   const n=sourceCapacity(full.h,rows);if(n>=rows.length)return null;
   const a=rows.slice(0,n).map(r=>r.text+(r.breakAfter?'\n':'')).join(''),b=rows.slice(n).map(r=>r.text+(r.breakAfter?'\n':'')).join('').replace(/\n$/u,'');
   return a&&b?[a,b]:null;
  }
  // Pack one actual measured panel from complete blocks. Continuations get
  // their own full-width measurement, never a suffix of prior wrapped lines.
  function packSourceBlocks(blocks,box,full){
   const rest=blocks.slice(),placed=[];let rows=[];
   while(rest.length){
    const block=rest[0],wrapped=sourceLines(block,box.w),next=[...rows,...wrapped];
    if(fitsSourceRows(next,box.h)){rest.shift();placed.push(block);rows=next;continue;}
    if(rows.length)break;
    if(fitsSourceRows(sourceLines(block,full.w),full.h))break;
    const split=splitOversizeSourceBlock(block,full);if(!split)break;
    rest.splice(0,1,...split);
   }
   return {rows,rest,blocks:placed,pitch:sourcePitch(rows)};
  }
  function fullSourceContinuations(blocks,total){
   const pages=[];let rest=blocks.slice();
   while(rest.length){const p=packSourceBlocks(rest,total,total);if(!p.rows.length)throw Error('來源段落無可用原生排版空間');pages.push(p);rest=p.rest;}
   return pages;
  }

  const sourceText=(slide,rows,box,procedure=false,pitch=sourcePitch(rows))=>slide.addText(rows.map(r=>r.text).join('\n'),{...box,fontFace,fontSize:sourceFont,color:procedure?'C00013':'172B40',breakLine:false,valign:'top',margin:0,wrap:false,lineSpacing:pitch,paraSpaceBefore:0,paraSpaceAfter:0});
  function sourceMediaPlan(frames,box){
   const bands=frames.length>1&&!frames.every(v=>v.q.sourceManual?.teachingOnly&&v.q.sourceManual.kind==='procedure-photo')?[[frames[0]],frames.slice(1)]:[frames],gap=.12,natural=bands.map(b=>Math.max(...b.map(({im})=>(box.w/b.length-gap)*im.h/im.w))),caps=bands.map(b=>b.some(({q})=>q.sourceManual?.kind==='procedure-photo')?.22:0),total=natural.reduce((n,v)=>n+v,0),capTotal=caps.reduce((n,v)=>n+v,0),scale=Math.min(1,Math.max(.01,(box.h-gap*(bands.length-1)-capTotal)/total));let top=box.y;const placed=[];
   for(const [i,band] of bands.entries()){
    const bh=natural[i]*scale,slot=box.w/band.length;
    for(const [j,{q,im}] of band.entries()){const f=big(im.w,im.h,Math.max(.1,slot-gap),Math.max(.1,bh)),x=box.x+j*slot+(slot-f.w)/2,y=top;placed.push({q,im,f,x,y,captionY:top+bh});}top+=bh+caps[i]+gap;
   }return placed;
  }
  function sourceProductTableSlides(t,e,total){
   const pad=sourceFont/72*.3,em=sourceFont/72;
   const measure=x=>sourceMeasure?Math.max(sourceMeasure.measureText(x).width/96,...Array.from(x,c=>sourceMeasure.measureText(c).width/96)):Array.from(x).reduce((n,c)=>n+(/\p{Script=Han}/u.test(c)?em:em*.6),0);
   const columnContent=t.columns.map((h,i)=>[h,...t.rows.map(r=>r.cells[i])].flatMap(x=>String(x).split('\n')));
   const mins=columnContent.map(c=>Math.max(em,...c.flatMap(x=>Array.from(x,ch=>measure(ch))))+pad*2),pref=columnContent.map(c=>Math.max(em,...c.map(measure))+pad*2),base=mins.reduce((n,x)=>n+x,0),want=pref.reduce((n,x,i)=>n+Math.max(0,x-mins[i]),0);
   if(base>total.w)throw Error('用品表原生欄寬無法容納來源文字');
   const factor=want?Math.min(1,(total.w-base)/want):0,widths=mins.map((x,i)=>x+Math.max(0,pref[i]-x)*factor);const spare=total.w-widths.reduce((n,x)=>n+x,0),comparison=t.tableKind==='comparison'&&Array.isArray(t.sourceColumnFractions)&&t.sourceColumnFractions.length===widths.length&&t.sourceColumnFractions.every(x=>Number.isFinite(x)&&x>0);
   if(comparison){const sum=t.sourceColumnFractions.reduce((n,x)=>n+x,0);for(let i=0;i<widths.length;i++)widths[i]+=spare*t.sourceColumnFractions[i]/sum;}else widths[widths.length-1]+=spare;
   const prepare=cells=>{const lines=cells.map((c,i)=>sourceLines(t.columns.length===1?String(c).replace(/[；;](?=\s*\(\d+\))/gu,m=>m+'\n'):c,widths[i]-pad*2)),pitch=Math.max(...lines.map(sourcePitch));return {lines,pitch,rows:Math.max(...lines.map(x=>x.length))};};
   const header=prepare(t.columns),headerHeight=header.rows*header.pitch/72+pad*2;
   const heading=sourceLines([...(comparison?[]:[t.heading]),...t.context].filter(Boolean).join('\n'),total.w),headingPitch=sourcePitch(heading);
   const prefix=t.before.length===1?sourceLines(t.before[0],total.w):[],prefixPitch=sourcePitch(prefix);
   const maxY=total.y+total.h,headingFits=heading.length*headingPitch/72+headerHeight+sourceFont/72+pad*2<total.h;
   let slide,y,pageNo=0,materialOnSlide=false;
   const begin=(continuation=false,includeHeader=true)=>{
    slide=ppt.addSlide();pageNo++;addHeader(slide,(comparison?t.heading+' · 原文第 '+t.sourcePage+' 頁':e.title+' · '+(t.heading||'用品來源參考'))+(continuation?'（續）':''));y=total.y;materialOnSlide=false;
    if(!continuation&&prefix.length){const h=prefix.length*prefixPitch/72;sourceText(slide,prefix,{x:total.x,y,w:total.w,h},false,prefixPitch);y+=h+pad;}
    if(includeHeader&&headingFits&&heading.length){const h=heading.length*headingPitch/72;sourceText(slide,heading,{x:total.x,y,w:total.w,h},false,headingPitch);y+=h+pad;}
    if(includeHeader)draw(header,0,header.rows,'header',true);
   };
   function draw(row,off,count,name,isHeader=false){
    const h=count*row.pitch/72+pad*2;let x=total.x;
    for(let i=0;i<widths.length;i++){
     if(isHeader)slide.addShape(ppt.ShapeType.rect,{x,y,w:widths[i],h,line:{color:'C5CDD5',width:.6},fill:{color:'F0F4F7'}});
     else slide.addShape(ppt.ShapeType.rect,{x,y,w:widths[i],h,line:{color:'C5CDD5',width:.5},fill:{color:'FFFFFF',transparency:100}});
     const cells=row.lines[i].slice(off,off+count);if(cells.length)slide.addText(cells.map(r=>r.text).join('\n'),{objectName:(comparison?'Source comparison ':'Source BOM ')+name+' '+t.columns[i],x:x+pad,y:y+pad,w:widths[i]-pad*2,h:h-pad*2,fontFace,fontSize:sourceFont,bold:isHeader,color:'172B40',breakLine:false,valign:'top',margin:0,wrap:false,fit:'shrink',lineSpacing:row.pitch,paraSpaceAfter:0,paraSpaceBefore:0});
     x+=widths[i];
    }y+=h;if(!isHeader)materialOnSlide=true;
   }
   // Very long source context is kept as readable original text, without
   // repeating it at the cost of losing a product row on each continuation.
   if(!headingFits&&heading.length){for(const [i,part] of fullSourceContinuations(sourceBlocks([...(comparison?[]:[t.heading]),...t.context].filter(Boolean).join('\n')),total).entries()){const p=ppt.addSlide();addHeader(p,e.title+' · 用品來源說明'+(i?'（續）':''));sourceText(p,part.rows,total,false,part.pitch);}}
   begin(false);
   for(let r=0;r<t.rows.length;r++){
    const prepared=prepare(t.rows[r].cells),full=prepared.rows*prepared.pitch/72+pad*2;
    const freshCapacity=total.h-headerHeight-(headingFits?heading.length*headingPitch/72+pad:0);
    const final=r===t.rows.length-1,footerRows=final&&t.after.length?sourceLines(t.after.join('\n'),total.w):[],footerHeight=footerRows.length?footerRows.length*sourcePitch(footerRows)/72+pad:0;
    if(y+full>maxY&&full<=freshCapacity)begin(true);
    // A short source footer must stay with the last real material whenever
    // that pair fits on a fresh native slide. Keep complete rows together.
    if(final&&footerHeight&&materialOnSlide&&y+full+footerHeight>maxY&&full+footerHeight<=freshCapacity)begin(true);
    const composite=t.columns.length===1?prepared.lines[0]:[],lastItem=composite.map((v,i)=>/^\s*(?:[•●▪]|\(\d+(?:[-–]\d+)?\))/u.test(v.text)?i:-1).filter(i=>i>=0).at(-1);
    let off=0;while(off<prepared.rows){
     let n=Math.floor((maxY-y-pad*2)*72/prepared.pitch);
     if(n<1){begin(true);n=Math.floor((maxY-y-pad*2)*72/prepared.pitch);if(n<1)throw Error('用品表原生列沒有可讀空間');}
     let take=Math.min(n,prepared.rows-off);
     // The original one-cell BOM can contain multiple explicitly printed
     // materials. When necessary, carry the final whole printed item with
     // the legal/source footer, never cleave the SKU or a wrapped item.
     if(final&&footerHeight&&take===prepared.rows-off&&y+take*prepared.pitch/72+pad*2+footerHeight>maxY&&lastItem>off&&(prepared.rows-lastItem)*prepared.pitch/72+pad*2+footerHeight<=freshCapacity)take=lastItem-off;
     draw(prepared,off,take,'row '+(r+1)+(off?' continuation':''));off+=take;if(off<prepared.rows)begin(true);
    }
   }
   // Native footer and remaining source context are emitted only AFTER all
   // complete material rows, using remaining physical space before a new slide.
   if(t.after.length){const firstBox={x:total.x,y:y+pad,w:total.w,h:Math.max(0,maxY-y-pad)},first=packSourceBlocks(sourceBlocks(t.after.join('\n')),firstBox,total);
    if(first.rows.length)sourceText(slide,first.rows,firstBox,false,first.pitch);
    for(const part of fullSourceContinuations(first.rest,total)){begin(true,false);sourceText(slide,part.rows,total,false,part.pitch);}
   }
  }
  async function sourceSlides(e){
   const s=e.step,parts=s.groupId?list.filter(q=>q.step.groupId===s.groupId&&q.step.sourceManual).map(q=>q.step):[s];for(const q of parts)sourceSeen.add(q.id);if(parts.length>1)e={...e,title:s.title};
   const media=parts.filter(q=>q.kind!=='text'),texts=[],table=parts.length===1?C.sourceReferenceTable?.(s):null;
   if(table){if(media.length||table.before.length>1)texts.push(...table.before);}
   else for(const q of parts){for(const t of [...actionLines(q,C),...(q.note?[q.note]:[])])if(t&&!texts.includes(t))texts.push(t);}
   const total={x:.45,y:1.05,w:12.4,h:6.15},gap=.25,em=sourceFont/72,text=texts.join('\n'),frames=[],primaryBlocks=s.sourceManual.kind==='procedure'?sourceBlocks([s.sourceManual.teachingPrerequisites||'',s.sourceManual.teachingAction||actionLines(s,C).join('\n')].filter(Boolean).join('\n')):[];
   if(table&&!media.length&&!texts.length){sourceProductTableSlides(table,e,total);return;}
   for(const q of media){const im=/^data:image\/(png|jpeg);/.test(q.data)?{data:q.data,w:q.w,h:q.h}:await render(q,C,false);frames.push({q,im});}
   const candidates=[];
   const candidate=(imageBox,textBox)=>{
    const placed=imageBox?sourceMediaPlan(frames,imageBox):[];
    if(imageBox&&imageBox.x===textBox.x&&placed.length){const bottom=Math.max(...placed.map(p=>Math.max(p.y+p.f.h,p.q.sourceManual?.kind==='procedure-photo'?p.captionY+.22:0))),y=bottom+gap;textBox={...textBox,y,h:Math.max(.1,total.y+total.h-y)};}
    const pack=packSourceBlocks(sourceBlocks(text),textBox,total),continuations=fullSourceContinuations(pack.rest,total),overflow=continuations.reduce((n,p)=>n+p.rows.length*p.pitch,0),area=placed.reduce((n,p)=>n+p.f.w*p.f.h,0);candidates.push({placed,textBox,...pack,continuations,overflow,area,primaryActionComplete:!!primaryBlocks.length&&primaryBlocks.every((b,i)=>pack.blocks[i]===b)});};
   const portraitReference=s.sourceManual.kind==='reference'&&frames.length===1&&frames[0].im.h>frames[0].im.w;
   if(!frames.length)candidate(null,total);
   else if(portraitReference){
    // Fit the original's actual aspect into all of the available height.
    // Its true fitted width, not an arbitrary image/text ratio, leaves
    // every remaining horizontal inch for the editable source narrative.
    const iw=Math.min(total.w-gap,total.h*frames[0].im.w/frames[0].im.h);
    candidate({x:total.x,y:total.y,w:iw,h:total.h},{x:total.x+iw+gap,y:total.y,w:total.w-iw-gap,h:total.h});
   }else {
    // Explore physical panel sizes at a font-sized increment. No fixed
    // image/text ratio or fixed line count. Fit actual source content and
    // maximize the visible crop/photo area among equally fitting layouts.
    for(let tw=em*10;tw<=total.w-gap-em*12;tw+=em){const iw=total.w-gap-tw;candidate({x:total.x,y:total.y,w:iw,h:total.h},{x:total.x+iw+gap,y:total.y,w:tw,h:total.h});}
    for(let th=em*2.7;th<=total.h-gap-em*5;th+=em){const ih=total.h-gap-th;candidate({x:total.x,y:total.y,w:total.w,h:ih},{x:total.x,y:total.y+ih+gap,w:total.w,h:th});}
   }
   // A wide original command and a tall, independently source-owned UI
   // photograph need not share the same narrow media column. Keep the
   // original command fully wide above the photo and align its actual
   // visible-control label with that control in the adjacent panel.
   const uiLayouts=[],uiFrame=frames.find(v=>v.q.sourceManual?.uiContext===true&&v.q.marks?.length>0),bodyFrame=frames.find(v=>v.q.id===s.id);
   if(s.sourceManual.kind==='procedure'&&(frames.length===2&&bodyFrame||frames.length===1&&s.sourceManual.teachingOnly)&&uiFrame&&uiFrame.q.marks.length===1){
    const m=uiFrame.q.marks[0],uiLabel=actionLines(uiFrame.q,C)[0],bodyFit=bodyFrame?big(bodyFrame.im.w,bodyFrame.im.h,total.w,total.h):null,bodyPlaced=bodyFrame?{...bodyFrame,f:bodyFit,x:total.x+(total.w-bodyFit.w)/2,y:total.y}:null,below=bodyPlaced?total.y+bodyFit.h+gap:total.y,belowHeight=total.y+total.h-below;
    const uiText=sourceBlocks(texts.filter(t=>t!==uiLabel).join('\n'));
    if(uiLabel&&belowHeight>0)for(let tw=em*10;tw<=total.w-gap-em*12;tw+=em){
     const imageBox={x:total.x,y:below,w:total.w-gap-tw,h:belowHeight},picture=sourceMediaPlan([uiFrame],imageBox)[0],right=picture.x+picture.f.w+gap,width=total.x+total.w-right;
     if(width<=0)continue;const rows=sourceLines(uiLabel,width),pitch=sourcePitch(rows),h=rows.length*pitch/72,control={x:picture.x+(m.rect.x+m.rect.w)*picture.f.w,y:picture.y+(m.rect.y+m.rect.h/2)*picture.f.h},ly=Math.max(below,Math.min(total.y+total.h-h,control.y-h/2));
     const textBox={x:right,y:below,w:width,h:ly-below-gap};if(textBox.h<=0||!rows.length||ly+h>total.y+total.h)continue;
     const pack=packSourceBlocks(uiText,textBox,total);if(pack.rest.length||!primaryBlocks.every((v,i)=>pack.blocks[i]===v))continue;
     const placed=[bodyPlaced,picture].filter(Boolean),area=placed.reduce((n,p)=>n+p.f.w*p.f.h,0);
     uiLayouts.push({placed,textBox,...pack,continuations:[],overflow:0,area,primaryActionComplete:true,uiCallout:{m,rows,pitch,box:{x:right,y:ly,w:width,h},control}});
    }
   }
   // An exact source composite preserves both original caption boxes and
   // arrows. Keep the translated captions immediately beneath their actual
   // corresponding photos, in independent editable Chinese labels. Their
   // figure IDs are source evidence, never independently numbered actions.
   // A control near a screen edge should get its short direct label on
   // that edge, not a line traversing unrelated fields. An independently
   // authored isolated button icon uses its natural picture proportions
   // alongside measured text rather than expanding into a fake whole UI.
   if(s.sourceManual.teachingOnly&&frames.length===1&&uiFrame&&uiFrame.q.marks.length===1){
    const m=uiFrame.q.marks[0],side=m.rect.x+m.rect.w<=1/2?'left':'right',icon=uiFrame.q.sourceManual.teachingIcon===true,label=actionLines(uiFrame.q,C)[0];
    if(label&&(side==='left'||icon||!uiLayouts.length)){
     const narrative=sourceBlocks(texts.filter(t=>t!==label).join('\n')),rows=wrappedBlocks(narrative,total.w),pitch=sourcePitch(rows),narrativeH=rows.length*pitch/72,top=total.y+narrativeH+gap,available=total.y+total.h-top,adjacent=[];
     for(let tw=em*5;tw<=total.w-gap-em;tw+=em){const lr=sourceLines(label,tw),lp=sourcePitch(lr),lh=lr.length*lp/72;if(available<=lh||!lr.length)continue;
      const maxW=total.w-gap-tw,maxH=available,f=icon?big(uiFrame.im.w,uiFrame.im.h,maxW,Math.min(maxH,Math.max(uiFrame.im.h/96,lp/72+em))):big(uiFrame.im.w,uiFrame.im.h,maxW,maxH),combined=f.w+gap+tw,x=total.x+(total.w-combined)/2,px=side==='left'?x+tw+gap:x,y=top+(icon?Math.max(0,(lh-f.h)/2):0),control={x:px+(side==='left'?m.rect.x:m.rect.x+m.rect.w)*f.w,y:y+(m.rect.y+m.rect.h/2)*f.h},ly=Math.max(top,Math.min(total.y+total.h-lh,control.y-lh/2)),lx=side==='left'?x:px+f.w+gap,box={x:lx,y:ly,w:tw,h:lh},anchor={x:side==='left'?lx+tw+gap/3:lx-gap/3,y:ly+lh/2},picture={...uiFrame,f,x:px,y,captionY:y+f.h};
      adjacent.push({placed:[picture],textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows,pitch,blocks:narrative,continuations:[],overflow:0,area:f.w*f.h,primaryActionComplete:true,uiCallout:{m,rows:lr,pitch:lp,box,control,anchor,align:side==='left'?'right':'left'},captionFrames:[uiFrame.q.id]});
     }
     if(adjacent.length){const shortest=Math.min(...adjacent.map(q=>q.uiCallout.rows.length));uiLayouts.splice(0,uiLayouts.length,...adjacent.filter(q=>q.uiCallout.rows.length===shortest));}
    }
   }
   // An authored conditional action can have more than one genuine
   // standalone UI icon. Keep the shared Chinese narrative and one native
   // editable target/label beside each original icon, in source order.
   if(s.sourceManual.teachingOnly&&frames.length>1&&frames.every(v=>v.q.sourceManual.teachingIcon===true&&v.q.marks.length===1)){
    const icons=frames.map(q=>({...q,m:q.q.marks[0],label:actionLines(q.q,C)[0]})),labelSet=new Set(icons.map(q=>q.label)),narrative=sourceBlocks(texts.filter(t=>!labelSet.has(t)).join('\n')),rows=wrappedBlocks(narrative,total.w),pitch=sourcePitch(rows),narrativeH=rows.length*pitch/72,top=total.y+narrativeH+gap,remaining=total.y+total.h-top;
    for(let tw=em;tw<total.w-gap-em;tw+=em){
     const prepared=icons.map(v=>{const lr=sourceLines(v.label,tw),lp=sourcePitch(lr),lh=lr.length*lp/72,f=big(v.im.w,v.im.h,total.w-gap-tw,Math.max(v.im.h/96,lp/72+em));return {...v,rows:lr,pitch:lp,lh,f,height:Math.max(lh,f.h)};});
     const used=prepared.reduce((n,v)=>n+v.height,0)+gap*(prepared.length-1);if(used>remaining||prepared.some(q=>!q.rows.length))continue;
     let y=top;const width=Math.max(...prepared.map(q=>q.f.w)),x=total.x+(total.w-width-gap-tw)/2,placed=[],callouts=[];
     for(const v of prepared){const px=x+(width-v.f.w),py=y+(v.height-v.f.h)/2,box={x:x+width+gap,y:y+(v.height-v.lh)/2,w:tw,h:v.lh},control={x:px+(v.m.rect.x+v.m.rect.w)*v.f.w,y:py+(v.m.rect.y+v.m.rect.h/2)*v.f.h},anchor={x:box.x-gap/3,y:box.y+box.h/2};placed.push({...v,x:px,y:py,captionY:py+v.f.h});callouts.push({m:v.m,rows:v.rows,pitch:v.pitch,box,control,anchor,align:'left'});y+=v.height+gap;}
     uiLayouts.push({placed,textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows,pitch,blocks:narrative,continuations:[],overflow:0,area:placed.reduce((n,q)=>n+q.f.w*q.f.h,0),primaryActionComplete:true,uiMultiCallouts:callouts,captionFrames:frames.map(q=>q.q.id),labelRows:prepared.reduce((n,q)=>n+q.rows.length,0)});
    }
    if(uiLayouts.length){const shortest=Math.min(...uiLayouts.map(q=>q.labelRows));uiLayouts.splice(0,uiLayouts.length,...uiLayouts.filter(q=>q.labelRows===shortest));}
   }
   // Several source-confirmed controls can belong to one sequence on the
   // same original screen. Lay their named Chinese callouts in source x
   // order and connect directly to their actual native boxes; never repeat
   // the screenshot or turn the pictured setting into an observed result.
   if(s.sourceManual.teachingOnly&&frames.length===1&&uiFrame&&uiFrame.q.marks.length>1){
    const ordered=uiFrame.q.marks.map((m,i)=>({m,text:C.annotationActionText(uiFrame.q.marks,i,effectiveNumbers(uiFrame.q,C))})).sort((a,b)=>a.m.rect.x+a.m.rect.w/2-b.m.rect.x-b.m.rect.w/2),labels=new Set(ordered.map(q=>q.text)),narrative=sourceBlocks(texts.filter(t=>!labels.has(t)).join('\n')),rows=wrappedBlocks(narrative,total.w),pitch=sourcePitch(rows),narrativeH=rows.length*pitch/72,top=total.y+narrativeH+gap/2,slot=(total.w-gap*(ordered.length-1))/ordered.length;
    if(slot>0){const prepared=ordered.map((q,i)=>{const x=total.x+i*(slot+gap),rs=sourceLines(q.text,slot),lp=sourcePitch(rs);return {...q,rows:rs,pitch:lp,box:{x,y:top,w:slot,h:rs.length*lp/72}};}),labelBottom=Math.max(...prepared.map(q=>q.box.y+q.box.h)),imageY=labelBottom+gap/2,remaining=total.y+total.h-imageY;
     if(remaining>0&&prepared.every(q=>q.rows.length)){const f=big(uiFrame.im.w,uiFrame.im.h,total.w,remaining),picture={...uiFrame,f,x:total.x+(total.w-f.w)/2,y:imageY,captionY:imageY+f.h},callouts=prepared.map(q=>{const control={x:picture.x+(q.m.rect.x+q.m.rect.w/2)*f.w,y:picture.y+q.m.rect.y*f.h},align=control.x<q.box.x?'left':control.x>q.box.x+q.box.w?'right':'center';return {...q,control,align,anchor:{x:align==='left'?q.box.x:align==='right'?q.box.x+q.box.w:q.box.x+q.box.w/2,y:q.box.y+q.box.h}};});uiLayouts.push({placed:[picture],textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows,pitch,blocks:narrative,continuations:[],overflow:0,area:f.w*f.h,primaryActionComplete:true,uiMultiCallouts:callouts,captionFrames:[uiFrame.q.id]});}
    }
   }
   const compositeLayouts=[],composite=frames.find(v=>Array.isArray(v.q.sourceManual?.captionAnchors)&&v.q.sourceManual.captionAnchors.length>1&&v.q.note===v.q.sourceManual.originalNote);
   if(s.sourceManual.kind==='procedure'&&frames.length===2&&bodyFrame&&composite){
    const refs=composite.q.sourceManual.captionAnchors,bodyFit=big(bodyFrame.im.w,bodyFrame.im.h,total.w,total.h),bodyPlaced={...bodyFrame,f:bodyFit,x:total.x+(total.w-bodyFit.w)/2,y:total.y},below=total.y+bodyFit.h+gap/2;
    const restText=sourceBlocks(texts.filter(t=>t!==composite.q.note).join('\n'));
    for(let h=total.y+total.h-below;h>0;h-=em){
     const fit=big(composite.im.w,composite.im.h,total.w,h),placed={...composite,f:fit,x:total.x+(total.w-fit.w)/2,y:below,captionY:below+fit.h},centers=refs.map(r=>placed.x+(r.photoRect[0]+r.photoRect[2]/2)*fit.w);
     if(!centers.every((v,i)=>i===0||v>centers[i-1]))continue;
     const labels=refs.map((r,i)=>{const l=i===0?total.x:(centers[i-1]+centers[i])/2+gap/2,right=i===refs.length-1?total.x+total.w:(centers[i]+centers[i+1])/2-gap/2,width=right-l,rows=sourceLines('步驟 '+s.sourceManual.number+' · '+r.text,width),pitch=sourcePitch(rows);return {rows,pitch,box:{x:l,y:placed.captionY+gap/3,w:width,h:rows.length*pitch/72}};});
     const y=Math.max(...labels.map(q=>q.box.y+q.box.h))+gap/2,textBox={x:total.x,y,w:total.w,h:total.y+total.h-y};
     if(textBox.h<=0)continue;const pack=packSourceBlocks(restText,textBox,total);if(pack.rest.length||!primaryBlocks.every((v,i)=>pack.blocks[i]===v))continue;
     compositeLayouts.push({placed:[bodyPlaced,placed],textBox,...pack,continuations:[],overflow:0,area:bodyFit.w*bodyFit.h+fit.w*fit.h,primaryActionComplete:true,captionCallouts:labels,captionFrame:composite.q.id});
    }
   }
   const teachingPhotoLayouts=[];
   if(s.sourceManual.teachingOnly&&frames.length&&frames.every(v=>v.q.sourceManual?.teachingOnly&&v.q.sourceManual.kind==='procedure-photo'&&!v.q.sourceManual.uiContext)){
    const narrative=sourceBlocks(s.note||''),narrativeRows=sourceLines(s.note||'',total.w),narrativePitch=sourcePitch(narrativeRows),narrativeH=narrativeRows.length*narrativePitch/72,below=total.y+narrativeH+gap;
    // Source-proved physical part labels continue the original red arrow
    // at the photograph edge. Three source arrows may name four parts;
    // never split a shared source arrow into invented individual targets.
    const partLabels=frames.length===1&&frames[0].q.sourceManual.teachingPartLabels;
    if(Array.isArray(partLabels)&&partLabels.length){
     const v=frames[0],available=total.y+total.h-below;
     for(let tw=em;tw<total.w-gap-em;tw+=em){const f=big(v.im.w,v.im.h,total.w-gap-tw,available),x=total.x+(total.w-f.w-gap-tw)/2,y=below,labels=partLabels.map(l=>{const rows=sourceLines(l.text,tw),pitch=sourcePitch(rows),h=rows.length*pitch/72,cy=y+l.edgeY*f.h;return {rows,pitch,box:{x:x+f.w+gap,y:cy-h/2,w:tw,h},control:{x:x+f.w,y:cy},anchor:{x:x+f.w+gap/2,y:cy}};});
      if(labels.some((l,i)=>!l.rows.length||l.box.y<below||l.box.y+l.box.h>total.y+total.h||i&&l.box.y<labels[i-1].box.y+labels[i-1].box.h))continue;
      teachingPhotoLayouts.push({placed:[{...v,f,x,y,captionY:y+f.h}],textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows:narrativeRows,pitch:narrativePitch,blocks:narrative,continuations:[],overflow:0,area:f.w*f.h,primaryActionComplete:true,partCallouts:labels,captionFrames:[v.q.id],labelRows:labels.reduce((a,l)=>a+l.rows.length,0)});
     }
     if(teachingPhotoLayouts.length){const min=Math.min(...teachingPhotoLayouts.map(q=>q.labelRows));teachingPhotoLayouts.splice(0,teachingPhotoLayouts.length,...teachingPhotoLayouts.filter(q=>q.labelRows===min));}
    }
    // A genuine overview and explicitly identified supplemental original
    // details have different roles and pixel scales. Retain the overview's
    // visual priority, while displaying details at its natural source scale.
    const supplements=frames.filter(v=>v.q.sourceManual.teachingSupplement===true),primary=frames.filter(v=>v.q.sourceManual.teachingSupplement!==true);
    if(primary.length===1&&supplements.length&&frames[0]===primary[0]){
     const v=primary[0],available=total.y+total.h-below,caption=v.q.sourceManual.teachingCaption||v.q.note;
     for(let side=em;side<total.w-gap-em;side+=em){const mainW=total.w-gap-side,rows=sourceLines(caption,mainW),pitch=sourcePitch(rows),labelH=rows.length*pitch/72,mainH=available-labelH-gap/3;if(mainH<=0||!rows.length)continue;const f=big(v.im.w,v.im.h,mainW,mainH),scale=Math.min(f.w/v.im.w,f.h/v.im.h),prepared=supplements.map(q=>{const rr=sourceLines(q.q.sourceManual.teachingCaption||q.q.note,side),lp=sourcePitch(rr),lh=rr.length*lp/72,bigFit=big(q.im.w,q.im.h,Math.min(side,q.im.w*scale),q.im.h*scale);return {...q,f:bigFit,rows:rr,pitch:lp,lh};});
      if(prepared.some(q=>!q.rows.length)||prepared.reduce((n,q)=>n+q.f.h+q.lh+gap/3,0)+gap*(prepared.length-1)>available)continue;
      const mx=total.x+(mainW-f.w)/2,x=total.x+mainW+gap,placed=[{...v,f,x:mx,y:below,captionY:below+f.h}],labels=[{rows,pitch,box:{x:total.x,y:below+f.h+gap/3,w:mainW,h:labelH}}];let yy=below;
      for(const q of prepared){placed.push({...q,x:x+(side-q.f.w)/2,y:yy,captionY:yy+q.f.h});labels.push({rows:q.rows,pitch:q.pitch,box:{x,y:yy+q.f.h+gap/3,w:side,h:q.lh}});yy+=q.f.h+q.lh+gap/3+gap;}
      teachingPhotoLayouts.push({placed,textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows:narrativeRows,pitch:narrativePitch,blocks:narrative,continuations:[],overflow:0,area:placed.reduce((n,p)=>n+p.f.w*p.f.h,0),primaryActionComplete:true,captionCallouts:labels,captionFrames:frames.map(q=>q.q.id),labelRows:rows.length+prepared.reduce((n,q)=>n+q.rows.length,0)});
     }
     if(teachingPhotoLayouts.length){const min=Math.min(...teachingPhotoLayouts.map(q=>q.labelRows));teachingPhotoLayouts.splice(0,teachingPhotoLayouts.length,...teachingPhotoLayouts.filter(q=>q.labelRows===min));}
    }
    // The actual action is taught in Chinese. Each verified individual
    // original image has its own adjacent editable caption. A source
    // figure identifier remains a citation, never a new step.
    const hasSourceSpecificLayout=teachingPhotoLayouts.length>0;for(let cols=1;!hasSourceSpecificLayout&&cols<=frames.length;cols++){
     const bandCount=Math.ceil(frames.length/cols),slot=(total.w-(cols-1)*gap)/cols,bandH=(total.y+total.h-below-(bandCount-1)*gap)/bandCount;
     if(bandH<=0||slot<=0)continue;const placed=[],labels=[];let valid=true;
     for(const [i,v] of frames.entries()){const row=Math.floor(i/cols),col=i%cols,x=total.x+col*(slot+gap),y=below+row*(bandH+gap),text=v.q.sourceManual.teachingCaption||v.q.note,caption=text||'',rows=caption?sourceLines(caption,slot):[],pitch=sourcePitch(rows),labelH=rows.length*pitch/72,h=bandH-labelH-(rows.length?gap/3:0);if(h<=0){valid=false;break;}
      const f=big(v.im.w,v.im.h,slot,h),px=x+(slot-f.w)/2,captionY=y+f.h;placed.push({...v,f,x:px,y,captionY});if(rows.length)labels.push({rows,pitch,box:{x,y:captionY+gap/3,w:slot,h:labelH}});
     }
     if(valid){const area=placed.reduce((n,p)=>n+p.f.w*p.f.h,0);teachingPhotoLayouts.push({placed,textBox:{x:total.x,y:total.y,w:total.w,h:narrativeH},rows:narrativeRows,pitch:narrativePitch,blocks:narrative,continuations:[],overflow:0,area,primaryActionComplete:true,captionCallouts:labels,captionFrames:frames.map(v=>v.q.id)});}
    }
   }
   let chosen=chooseSourceLayout(teachingPhotoLayouts.length?teachingPhotoLayouts:compositeLayouts.length?compositeLayouts:uiLayouts.length?uiLayouts:candidates,s.sourceManual.kind==='procedure');
   // The previous layout may fit the original action and its original
   // numbered figure but put the exact caption in a text-only continuation.
   // Repack the already measured same physical panels only when a complete
   // source-bound caption is actually detached. Keep valid existing slides
   // unchanged, never invent a caption or replace an original figure.
   if(s.sourceManual.kind==='procedure'&&!chosen.captionCallouts&&!chosen.partCallouts){
    const captions=[...new Set(parts.filter(q=>q.sourceManual?.kind==='procedure-photo'&&q.kind!=='text'&&q.note===q.sourceManual.originalNote&&/^圖\s*\d/u.test(q.note?.trim()||'')).map(q=>q.note))];
    const onSlide=(c,caption)=>c.blocks.join('\n').includes(caption);
    if(captions.length&&captions.some(t=>!onSlide(chosen,t))){
     const actions=actionLines(s,C),provenance=String(s.note||'').split('\n')[0],hasProvenance=/^原廠手冊第 \d+ 頁 · 原文/u.test(provenance),priority=[...actions,...(hasProvenance?[provenance]:[]),...captions],priorityText=priority.join('\n');
     const remaining=texts.filter(t=>!actions.includes(t)&&!captions.includes(t)).map(t=>hasProvenance&&t===s.note?t.split('\n').slice(1).join('\n'):t).filter(Boolean);
     const ordered=sourceBlocks([...priority,...remaining].join('\n')),priorityBlocks=sourceBlocks(priorityText),alternates=[];
     for(const c of candidates){const pack=packSourceBlocks(ordered,c.textBox,total),continuations=fullSourceContinuations(pack.rest,total),overflow=continuations.reduce((n,p)=>n+p.rows.length*p.pitch,0);const primaryActionComplete=priorityBlocks.every((b,i)=>pack.blocks[i]===b)&&captions.every(t=>onSlide(pack,t));if(primaryActionComplete)alternates.push({...c,...pack,continuations,overflow,primaryActionComplete});}
     if(alternates.length)chosen=chooseSourceLayout(alternates,true);
    }
   }
   const slide=ppt.addSlide();addHeader(slide,e.title);
   for(const p of chosen.placed){slide.addImage({data:p.im.data,x:p.x,y:p.y,w:p.f.w,h:p.f.h});nativeMarks(ppt,slide,p.q,C,p.x,p.y,p.f,fontFace,null,undefined,undefined,true);if(p.q.sourceManual?.kind==='procedure-photo'&&p.q.id!==chosen.captionFrame&&!chosen.captionFrames?.includes(p.q.id))slide.addText(p.q.title,{x:p.x,y:p.captionY,w:p.f.w,h:.2,fontFace,fontSize:12,color:'172B40',align:'center',margin:0});}
   if(chosen.partCallouts)for(const [i,q] of chosen.partCallouts.entries()){slide.addShape(ppt.ShapeType.line,{objectName:'Source physical part connector '+i,x:q.control.x,y:q.control.y,w:q.anchor.x-q.control.x,h:0,line:{color:'D00019',width:1.4}});slide.addText(q.rows.map(r=>r.text).join('\n'),{...q.box,objectName:'Source physical part label '+i,fontFace,fontSize:sourceFont,bold:true,color:'C00013',breakLine:false,valign:'top',margin:0,wrap:false,lineSpacing:q.pitch,paraSpaceBefore:0,paraSpaceAfter:0});}
   if(chosen.captionCallouts)for(const [i,q] of chosen.captionCallouts.entries())slide.addText(q.rows.map(r=>r.text).join('\n'),{...q.box,objectName:'Source figure attached caption '+i,fontFace,fontSize:sourceFont,bold:true,color:'C00013',breakLine:false,valign:'top',margin:0,wrap:false,lineSpacing:q.pitch,paraSpaceBefore:0,paraSpaceAfter:0});
   if(chosen.rows.length)sourceText(slide,chosen.rows,chosen.textBox,s.sourceManual.kind==='procedure',chosen.pitch);
   if(chosen.uiMultiCallouts)for(const q of chosen.uiMultiCallouts){slide.addShape(ppt.ShapeType.line,{objectName:'Source UI label connector '+q.m.id,x:Math.min(q.control.x,q.anchor.x),y:Math.min(q.control.y,q.anchor.y),w:Math.abs(q.control.x-q.anchor.x),h:Math.abs(q.control.y-q.anchor.y),flipH:q.anchor.x>q.control.x,flipV:q.anchor.y>q.control.y,line:{color:'D00019',width:1.4}});slide.addText(q.rows.map(r=>r.text).join('\n'),{...q.box,objectName:'Source UI visible label '+q.m.id,fontFace,fontSize:sourceFont,bold:true,color:'C00013',align:q.align,breakLine:false,valign:'top',margin:0,wrap:false,lineSpacing:q.pitch,paraSpaceBefore:0,paraSpaceAfter:0});}
   if(chosen.uiCallout){const q=chosen.uiCallout,anchor=q.anchor||{x:q.box.x-gap/3,y:q.box.y+q.box.h/2};slide.addShape(ppt.ShapeType.line,{objectName:'Source UI label connector '+q.m.id,x:Math.min(q.control.x,anchor.x),y:Math.min(q.control.y,anchor.y),w:Math.abs(q.control.x-anchor.x),h:Math.abs(q.control.y-anchor.y),flipH:q.control.x>anchor.x,flipV:q.control.y>anchor.y,line:{color:'D00019',width:1.4}});
    slide.addText(q.rows.map(r=>r.text).join('\n'),{...q.box,objectName:'Source UI visible label '+q.m.id,fontFace,fontSize:sourceFont,bold:true,color:'C00013',align:q.align||'left',breakLine:false,valign:'top',margin:0,wrap:false,lineSpacing:q.pitch,paraSpaceBefore:0,paraSpaceAfter:0});
   }
   if(s.sourceManual.teachingOnly&&s.sourceManual.teachingCitation)slide.addText(s.sourceManual.teachingCitation,{x:9.4,y:7.24,w:3.4,h:.2,fontFace,fontSize:10,color:'516475',align:'right',margin:0});
   for(const p of chosen.continuations){const next=ppt.addSlide();addHeader(next,e.title+'（續）');sourceText(next,p.rows,total,s.sourceManual.kind==='procedure',p.pitch);}
   if(table)sourceProductTableSlides({...table,before:[]},e,total);
  }
  return {sourceSeen,sourceSlides};
 }
 function nativeMarks(ppt,slide,s,C,x,y,f,fontFace,registry=null,mediaRef,bounds={left:.4,right:12.9},sourcePanel=false){
    const numbers=effectiveNumbers(s,C),group=C.teachingCallouts(s,numbers),side=sourcePanel?new Map():C.presentationSideCallouts(s,group,(x-bounds.left)/f.w,(bounds.right-x-f.w)/f.w);for(const [j,m] of s.marks.entries()){const r=m.rect,number=numbers[j],line=m.lineWidth===undefined?1.8:Math.max(.1,f.w*72*m.lineWidth),ref=(k,extra)=>registry?registry.ref(k,{stepId:s.id,markId:m.id,mediaRef,...extra}):undefined;
     const shape=()=>ref('mark-shape',{markKind:m.kind,geometry:m.kind==='arrow'?{start:m.start,end:m.end}:{rect:r},lineWidth:C.markLineWidth(m),renderedLineWidth:line/(f.w*72)});
     if(C.shapeVisible(m)){if(m.kind==='arrow'){const a=m.start,b=m.end;slide.addShape(ppt.ShapeType.line,{objectName:shape(),x:x+Math.min(a.x,b.x)*f.w,y:y+Math.min(a.y,b.y)*f.h,w:Math.abs(a.x-b.x)*f.w,h:Math.abs(a.y-b.y)*f.h,flipH:a.x>b.x,flipV:a.y>b.y,line:{color:'D00019',width:m.lineWidth===undefined?1.8:Math.max(.1,f.w*72*m.lineWidth),endArrowType:'triangle'}});}
     else slide.addShape(m.kind==='ellipse'?ppt.ShapeType.ellipse:ppt.ShapeType.rect,{objectName:shape(),x:x+r.x*f.w,y:y+r.y*f.h,w:r.w*f.w,h:r.h*f.h,line:{color:'D00019',width:m.lineWidth===undefined?1.8:Math.max(.1,f.w*72*m.lineWidth)},fill:{color:'FFFFFF',transparency:100}});}
     if(sourcePanel&&m.observed?.source==='manual-pdf-source-reference')continue;
     const callout=side.get(j)||group?.items.find(v=>v.index===j);if(callout){const add=(a,b)=>slide.addShape(ppt.ShapeType.line,{objectName:'Teaching edge connector '+m.id,x:x+Math.min(a.x,b.x)*f.w,y:y+Math.min(a.y,b.y)*f.h,w:Math.abs(a.x-b.x)*f.w,h:Math.abs(a.y-b.y)*f.h,flipH:a.x>b.x,flipV:a.y>b.y,line:{color:'D00019',width:Math.max(.7,f.w*72*.0018)}});if(callout.connected){const pts=callout.path||[callout.a,callout.b,callout.c];for(let i=1;i<pts.length;i++)add(pts[i-1],pts[i]);}const l=callout.label;slide.addText(callout.text,{objectName:ref('mark-label',{value:m.text,baseline:callout.text}),x:x+l.x*f.w,y:y+l.y*f.h,w:l.w*f.w,h:l.h*f.h,fontFace,fontSize:callout.font*f.w*72,margin:0,bold:true,color:'C00013',align:callout.side?(l.x<0?'right':'left'):callout.wrap?'left':'center',valign:callout.side?'mid':'top',fit:'shrink'});if(callout.connected||callout.wrap)continue;}const g=C.teachingGeometry(m,s.marks,s.w,s.h,number),label=g.label,text=C.annotationLabelText(s.marks,j,numbers);if(g.leader){const points=g.leader.path||[g.leader.a,g.leader.b];for(const [i,b]of points.slice(1).entries()){const a=points[i];slide.addShape(ppt.ShapeType.line,{objectName:'Teaching connector '+m.id,x:x+Math.min(a.x,b.x)*f.w,y:y+Math.min(a.y,b.y)*f.h,w:Math.abs(a.x-b.x)*f.w,h:Math.abs(a.y-b.y)*f.h,flipH:a.x>b.x,flipV:a.y>b.y,line:{color:'D00019',width:Math.max(.6,f.w*72*.0018)}});}}if(text&&label){slide.addText(text,{objectName:ref('mark-label',{value:m.text,baseline:text,label,fontSize:C.markFontSize(m,s.w),renderedFontSize:Math.max(4,C.labelSize(text,s.w,s.h,m).font/s.w*f.w*72)/(f.w*72)}),x:x+label.x*f.w,y:y+label.y*f.h,w:label.w*f.w,h:label.h*f.h,fontFace,fontSize:Math.max(4,C.labelSize(text,s.w,s.h,m).font/s.w*f.w*72),margin:0,bold:true,color:'C00013',...(label.overlay?{fill:{color:'FFFFFF'}}:{}),valign:'top',fit:'shrink'});}if(g.badge){const b=g.badge,font=Math.min(b.h*f.h*72*.72,b.w*f.w*72/Math.max(1,C.numberLabel(number).length)*.83);slide.addText(C.numberLabel(number),{objectName:ref('mark-badge',{baseline:C.numberLabel(number)}),x:x+b.x*f.w,y:y+b.y*f.h,w:b.w*f.w,h:b.h*f.h,fontFace,fontSize:font,bold:true,margin:0,color:'FFFFFF',fill:{color:'D00019'},align:'center',valign:'mid'});}else if(!label&&C.shapeVisible(m)&&number!==null){const badgeW=Math.max(.13,Math.min(f.w*.18,Math.max(.27,C.numberLabel(number).length*.13)));slide.addText(C.numberLabel(number),{objectName:ref('mark-badge',{baseline:C.numberLabel(number)}),x:x+r.x*f.w,y:Math.max(y,y+r.y*f.h-.22),w:Math.max(.13,badgeW),h:.22,fontFace,fontSize:10,bold:true,margin:0,color:'FFFFFF',fill:{color:'D00019'},align:'center'});}
    }
 }
 async function generateTopic(format,doc,{C,Zip,Pptx,renderImage,T,registry=null}){
  const specs=format==='docx'?{width:630,height:830}:{width:1200,height:625},topics=T.draftTopics(doc),mixed=!registry&&doc.steps.some(s=>s.sourceManual),blocks=mixed?T.mixedExportBlocks(doc):topics.map(topic=>({kind:'topic',topic,doc}));let index=0;
  const pages=blocks.flatMap(block=>{if(block.kind==='manual')return [{manualSteps:block.steps,title:block.steps[0].title}];const t=block.topic,i=++index;return T.exportPlan(t,block.doc,{...specs,measure:T.browserMeasure,separateEvidence:!!registry}).map(p=>({...p,topic:t,title:i+'．'+t.title+(p.continuation?'（續 '+p.page+'）':'')}));});
  const rowText=r=>(r.number>0?r.number+'. ':'')+r.action+(r.result?'；'+r.result:'');
  const ref=(kind,meta)=>registry?registry.ref(kind,meta):undefined;
  const titleRef=page=>ref('topic-title',{topicKey:page.topic.key,value:page.topic.title,baseline:page.title,imageIds:page.topic.imageIds});
  const tagged=(paragraph,name)=>name?'<w:sdt><w:sdtPr><w:tag w:val="'+xml(name)+'"/></w:sdtPr><w:sdtContent>'+paragraph+'</w:sdtContent></w:sdt>':paragraph;
  const rowRef=(page,row)=>{
   if(!registry)return undefined;
   const baseline=rowText(row),topic=page.topic,matched=topic.steps.find(r=>r.evidence&&r.evidence===row.evidence);
   if(matched&&row.action===matched.action&&row.result===matched.result)return ref('topic-row',{topicKey:topic.key,rowEvidence:matched.evidence,action:matched.action,result:matched.result,baseline,imageIds:matched.imageIds});
   if(row.markId){const step=doc.steps.find(s=>row.markId.startsWith(s.id+':')),mark=step?.marks.find(m=>row.markId===step.id+':'+m.id);
    if(mark&&row.action===mark.text&&!row.result)return ref('mark-label',{stepId:step.id,markId:mark.id,value:mark.text,baseline,imageIds:[step.id]});
   }
   const step=doc.steps.find(s=>row.rowId==='manual-note:'+s.id||s.kind==='text'&&topic.key==='text:'+s.id);if(step&&!row.result){let manual=step.note||'';const sourceSegments=[];for(const n of step.batchSourceNotes||[])if(typeof n.segment==='string'&&n.segment&&manual.includes(n.segment)){manual=manual.replace(n.segment,'');sourceSegments.push({key:n.key,segment:n.segment});}manual=manual.trim();if(row.action===manual)return ref('step-note',{stepId:step.id,value:manual,baseline,imageIds:step.kind==='text'?[]:[step.id],sourceSegments});}
   return ref('text-fragment',{topicKey:topic.key,baseline,imageIds:row.imageIds?.length?row.imageIds:topic.imageIds});
  };
  const mediaRef=async(s,im)=>registry?ref('media',{stepId:s.id,imageSHA:s.sha,emittedSHA:await g.SopOfficeRoundtrip.digest(Uint8Array.from(atob(b64(im.data)),c=>c.charCodeAt(0)))}):undefined;
  if(format==='md'){
   const zip=new Zip(),lines=['# '+md(doc.title),''],originals=new Set();let k=0;
   for(const page of pages){if(page.manualSteps){lines.push('## '+md(page.title),'');for(const s of page.manualSteps){if(s!==page.manualSteps[0])lines.push('### '+md(s.title),'');if(s.kind!=='text'){const im=await renderImage(s,C),name='placement-'+String(++k).padStart(3,'0'),ext=s.data.match(/^data:image\/(\w+)/)[1].replace('jpeg','jpg'),original='originals/'+s.sha+'.'+ext;zip.file('images/'+name+'.png',b64(im.data),{base64:true});if(!originals.has(original)){zip.file(original,b64(s.data),{base64:true});originals.add(original);}lines.push('!['+md(s.title)+'](images/'+name+'.png)','',...actionLines(s,C).map(t=>'- '+md(t)),'','[原始截圖]('+original+')','');}lines.push(...sourceNoteMarkdown(s,C));}continue;}lines.push('## '+md(page.title),'',...page.steps.map(r=>'- '+md(rowText(r))),'');
    for(const {step:s} of page.media){const im=await renderImage(s,C),name='placement-'+String(++k).padStart(3,'0'),ext=s.data.match(/^data:image\/(\w+)/)[1].replace('jpeg','jpg'),original='originals/'+s.sha+'.'+ext;zip.file('images/'+name+'.png',b64(im.data),{base64:true});if(!originals.has(original)){zip.file(original,b64(s.data),{base64:true});originals.add(original);}lines.push('!['+md(s.title)+'](images/'+name+'.png)','','[原始截圖]('+original+')','');}
   }zip.file('SOP.md',lines.join('\n'));return zip.generateAsync({type:'uint8array',compression:'STORE'});
  }
  if(format==='docx'){
   const zip=new Zip(),rels=[],body=[tagged(p(doc.title,{size:36,bold:true,heading:true}),ref('document-title',{value:doc.title,baseline:doc.title}))];let i=0;
   const wordRows=(page,rows)=>rows.map(row=>tagged(p(rowText(row),{color:'171717'}),rowRef(page,row)));
   const wordMedia=async(m,maxWidth=6.55)=>{const s=m.step,displayWidth=Math.min(maxWidth,m.width/96),sideRoom=Math.max(0,(maxWidth-displayWidth)/2/displayWidth),im=await renderImage(s,C,true,sideRoom);++i;zip.file('word/media/image'+i+'.png',b64(im.data),{base64:true});const rel='rId'+i;rels.push('<Relationship Id="'+rel+'" Type="'+OD+'/image" Target="media/image'+i+'.png"/>');const fit=big(im.w,im.h,Math.min(maxWidth,displayWidth*(im.sourceWidth?im.w/im.sourceWidth:1)),Math.min(6,m.height/96));return drawing(rel,i,fit.w,fit.h,s.title,await mediaRef(s,im));};
   for(const [pi,page] of pages.entries()){if(pi)body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');if(page.manualSteps){body.push(p(page.title,{size:28,bold:true,heading:true}));for(const s of page.manualSteps){if(s!==page.manualSteps[0])body.push(p(s.title,{size:24,bold:true,heading:true}));if(s.kind!=='text'){body.push(await wordMedia({step:s,width:s.w,height:s.h}));for(const line of actionLines(s,C))body.push(p(line,{color:'B00018'}));}if(s.note)body.push(sourceNoteWord(s,C));}continue;}body.push(tagged(p(page.title,{size:28,bold:true,heading:true}),titleRef(page)));
    if(page.columns?.length){const cells=[],grid=[];let last=0;for(const col of page.columns){const space=Math.round((col.x-last)*15);if(space>0){grid.push('<w:gridCol w:w="'+space+'"/>');cells.push('<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+space+'"/></w:tcPr><w:p/></w:tc>');}const w=Math.floor(col.width*15);grid.push('<w:gridCol w:w="'+w+'"/>');const content=[...wordRows(page,col.steps)];for(const m of col.media)content.push(await wordMedia(m,col.width/96));cells.push('<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+w+'"/><w:vAlign w:val="top"/></w:tcPr>'+content.join('')+'</w:tc>');last=col.x+col.width;}
     body.push('<w:tbl><w:tblPr><w:tblW w:type="dxa" w:w="'+Math.floor(specs.width*15)+'"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+grid.join('')+'</w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>'+cells.join('')+'</w:tr></w:tbl>');}
    else{body.push(...wordRows(page,page.steps));for(const m of page.media)body.push(await wordMedia(m));}
   }
   zip.file('[Content_Types].xml',decl+'<Types xmlns="'+NS+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
   zip.file('_rels/.rels',decl+'<Relationships xmlns="'+REL+'"><Relationship Id="rId1" Type="'+OD+'/officeDocument" Target="word/document.xml"/></Relationships>');
   zip.file('word/_rels/document.xml.rels',decl+'<Relationships xmlns="'+REL+'">'+rels.join('')+'</Relationships>');
   zip.file('word/document.xml',decl+'<w:document xmlns:w="'+NS+'wordprocessingml/2006/main" xmlns:r="'+OD+'" xmlns:wp="'+NS+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+NS+'drawingml/2006/main" xmlns:pic="'+NS+'drawingml/2006/picture"><w:body>'+body.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850"/></w:sectPr></w:body></w:document>');
   await shareExactNativeImageParts(zip);
   return zip.generateAsync({type:'uint8array',compression:'STORE'});
  }
  if(!Pptx)throw Error('PowerPoint 匯出功能尚未載入');
  const ppt=new Pptx();ppt.layout='LAYOUT_WIDE';ppt.title=doc.title;const fontFace='Microsoft JhengHei';
  const addHeader=(slide,title)=>slide.addText(title,{x:.4,y:.25,w:12.5,h:.7,fontFace,fontSize:23,bold:true,color:'172B40',fit:'shrink',margin:0});
  const {sourceSeen,sourceSlides}=createSourceSlideWriter({ppt,C,list:entries(doc,C),fontFace,addHeader});
  for(const page of pages){if(page.manualSteps){const step=page.manualSteps[0];if(!sourceSeen.has(step.id))await sourceSlides({step,title:page.title});continue;}const slide=ppt.addSlide();slide.addText(page.title,{objectName:titleRef(page),x:.4,y:.2,w:12.5,h:.55,fontFace,fontSize:23,bold:true,color:'172B40',margin:0});
   const addRows=(rows,x,w,measureWidth)=>{let top=.9;for(const row of rows){const text=rowText(row),h=T.browserMeasure(text,measureWidth)/96+.075;slide.addText(text,{objectName:rowRef(page,row),x,y:top,w,h,fontFace,fontSize:14.25,color:'171717',margin:0,valign:'top',breakLine:false});top+=h;}return top;};
   const addMedia=async(list,x,w,y)=>{const remaining=Math.max(.1,7.25-y),total=list.reduce((n,m)=>n+m.height,0);for(const m of list){const s=m.step,im=/^data:image\/(png|jpeg);/.test(s.data)?{data:s.data,w:s.w,h:s.h}:await render(s,C,false),available=Math.max(.1,(remaining-.1*(list.length-1))*m.height/(total||1)),group=C.teachingCallouts(s,effectiveNumbers(s,C)),panel=s.sourceFunction?.essentialPanelSource,displayW=panel?Math.min(w,m.width/96):w,displayH=panel?Math.min(available,m.height/96):available,f=big(im.w,im.h,displayW,displayH/(1+(group?.height||0))),left=x+(w-f.w)/2;const media=await mediaRef(s,im);slide.addImage({data:im.data,x:left,y,w:f.w,h:f.h,objectName:media});nativeMarks(ppt,slide,s,C,left,y,f,fontFace,registry,media,{left:x,right:x+w});y+=f.h*(1+(group?.height||0))+.1;}};
   if(page.columns?.length){for(const col of page.columns){const x=.45+col.x/specs.width*12.4,w=col.width/specs.width*12.4;await addMedia(col.media,x,w,addRows(col.steps,x,w,col.width));}}
   else await addMedia(page.media,.45,12.4,addRows(page.steps,.45,12.4,specs.width));
  }
  if(!pages.length){const slide=ppt.addSlide();slide.addText(doc.title,{x:.6,y:2,w:12,h:2,fontFace,fontSize:24});}
  return uniqueSlideObjects(new Uint8Array(await ppt.write({outputType:'arraybuffer'})),Zip);
 }
 const api={formats,generate,entries,groups,render,uniqueSlideObjects,chooseSourceLayout,shareExactNativeImageParts};if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.SopOffice=api;
})(globalThis);
