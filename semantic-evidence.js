/* Local semantic evidence contract; no model, provider, network or UI mutation. */
(function(g){
  'use strict';
  const packetVersion='sop-semantic-evidence-v1',outputVersion='sop-semantic-draft-v1';
  const validSHA=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
  const text=(s,n=400)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
  const rect=r=>r&&['x','y','w','h'].every(k=>Number.isFinite(r[k]))&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1.000001&&r.y+r.h<=1.000001;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
  const dataURL=/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/u;
  async function hashFrame(frame){
    if(!frame||!validSHA(frame.sha)||!Number.isInteger(frame.w)||!Number.isInteger(frame.h)||frame.w<=0||frame.h<=0)throw Error('原圖身分不正確');
    const m=dataURL.exec(frame.data??'');if(!m)throw Error('僅接受本機圖像原始資料');
    if(!g.crypto?.subtle)throw Error('需可在本機核對 SHA-256 的環境');
    const bytes=Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0)),digest=await g.crypto.subtle.digest('SHA-256',bytes),actual=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
    if(actual!==frame.sha)throw Error('原圖 SHA-256 不一致');
    return {frameSHA:frame.sha,width:frame.w,height:frame.h,imageData:frame.data};
  }
  function validScope(s){return s&&text(s.model,100)&&text(s.edition,100)&&validSHA(s.sourceSHA)&&Number.isInteger(s.page)&&s.page>0&&validSHA(s.assetSHA);}
  const scopeKeys=['model','edition','sourceSHA','page','assetSHA'];
  const sameScope=(a,b)=>validScope(a)&&validScope(b)&&scopeKeys.every(k=>a[k]===b[k]);
  function exactManualEvidence(rows,scope){if(!validScope(scope)||!Array.isArray(rows))return [];const out=[];
    for(const r of rows.slice(0,5000)){
      if(!sameScope(r?.scope,scope)||!text(r.id,200)||!rect(r.box)||!text(r.sourceText,1600)||!validSHA(r.receiptSHA)||!['reviewed','source-exact'].includes(r.verification))continue;
      if(r.verification==='reviewed'&&!text(r.targetText,1600))continue;
      const id='manual:'+r.scope.sourceSHA+':'+r.scope.page+':'+r.id;if(out.some(x=>x.id===id))continue;
      out.push({id,kind:r.verification==='reviewed'?'manual-reviewed':'manual-source',scope:clone(r.scope),assetSHA:r.scope.assetSHA,box:clone(r.box),sourceText:r.sourceText,targetText:r.verification==='reviewed'?r.targetText:null,verification:r.verification,receiptSHA:r.receiptSHA,adjacentStepIds:Array.isArray(r.adjacentStepIds)?r.adjacentStepIds.filter(x=>text(x,160)).slice(0,12):[]});
      if(out.length>=40)break;
    }return out;
  }
  function sourceRows(frame){const r=frame?.ocrReading;if(!r||r.imageSHA!==frame.sha||!Array.isArray(r.candidates))return [];const out=[];
    for(const [i,c]of r.candidates.slice(0,5000).entries())if(text(c?.text,300)&&rect(c.rect)&&(c.confidence===null||Number.isFinite(c.confidence)&&c.confidence>=0&&c.confidence<=1))out.push({id:'ocr:'+frame.sha+':'+i,kind:'visible-text',frameSHA:frame.sha,rect:clone(c.rect),text:c.text,confidence:c.confidence,verification:'ocr-candidate'});return out;}
  function sourceTransitions(before,after){if(!before||!after||before.sha===after.sha)return [];const out=[],pair={beforeSHA:before.sha,afterSHA:after.sha};
    const visual=after.visualTransition;
    // Derived evidence is useful only when it is paired to exact source
    // identities and the viewport has independent stable OCR anchors.
    const core=typeof module!=='undefined'&&module.exports?require('./core.js'):g.SopCore;if(core?.sameViewportAnchors?.(before,after)&&visual?.version==='visual-transition-v1'&&visual.previousSHA===before.sha&&visual.imageSHA===after.sha&&visual.comparable===true){
      if(visual.control&&rect(visual.control.rect)&&typeof visual.control.activated==='boolean')out.push({id:'control:'+after.sha,kind:'visible-control-change',...pair,rect:clone(visual.control.rect),activated:visual.control.activated});
      const r=visual.result;if(r&&rect(r.rect)&&['rows-added','rows-removed'].includes(r.kind)&&Number.isInteger(r.beforeBands)&&Number.isInteger(r.afterBands)&&Math.abs(r.beforeBands-r.afterBands)>=2)out.push({id:'result:'+after.sha,kind:'visible-result-change',...pair,rect:clone(r.rect),contextRect:rect(r.contextRect)?clone(r.contextRect):null,change:r.kind,beforeBands:r.beforeBands,afterBands:r.afterBands});
    }
    const selection=after.selectionTransition;
    if(core?.sameViewportAnchors?.(before,after)&&selection?.version==='local-selection-v1'&&selection.previousSHA===before.sha&&selection.imageSHA===after.sha&&Array.isArray(selection.items)){
      for(const [i,s]of selection.items.slice(0,4).entries()){if(!rect(s?.rect)||!['radio','checkbox'].includes(s.kind)||typeof s.selected!=='boolean'||(s.kind==='radio'&&(!rect(s.otherRect)||!s.selected)))continue;
        out.push({id:'selection:'+after.sha+':'+i,kind:'visible-setting-change',...pair,rect:clone(s.rect),otherRect:rect(s.otherRect)?clone(s.otherRect):null,controlType:s.kind,selected:s.selected});
        for(const name of ['labelRead','headingRead','labelLeadRead','headingInsetRead']){const read=s[name];if(read?.imageSHA!==after.sha||!rect(read.region)||!Array.isArray(read.candidates))continue;for(const [j,c]of read.candidates.slice(0,120).entries()){
          if(!text(c?.text,300)||!rect(c.rect)||!Number.isFinite(c.confidence)||c.confidence<.65||c.confidence>1||c.rect.x<read.region.x-.001||c.rect.y<read.region.y-.001||c.rect.x+c.rect.w>read.region.x+read.region.w+.001||c.rect.y+c.rect.h>read.region.y+read.region.h+.001)continue;
          out.push({id:'local-text:'+after.sha+':'+i+':'+name+':'+j,kind:'visible-text',frameSHA:after.sha,rect:clone(c.rect),text:c.text,confidence:c.confidence,relatedEvidenceId:'selection:'+after.sha+':'+i,verification:'ocr-candidate'});
        }}
      }
    }return out;
  }
  async function preparePacket({before,after=null,scope=null,technicalEvidence=[]}={}){
    const l=await hashFrame(before),r=after?await hashFrame(after):null;if(r&&r.frameSHA===l.frameSHA)throw Error('前後畫面必須有不同原始圖像');
    const manual=exactManualEvidence(technicalEvidence,scope),evidence=[...sourceRows(before),...(after?sourceRows(after):[]),...sourceTransitions(before,after),...manual];
    // Raw screenshots remain local. Neither this packet builder nor the
    // validator invokes a model, performs network calls or writes the editor.
    return deepFreeze({schema:packetVersion,localOnly:true,scope:validScope(scope)?clone(scope):null,beforeSHA:l.frameSHA,afterSHA:r?.frameSHA??null,frames:r?[l,r]:[l],evidence});
  }
  function noModel(packet){return {schema:outputVersion,status:'model-unavailable',beforeSHA:packet?.beforeSHA??null,afterSHA:packet?.afterSHA??null,observed:null,possibleAction:null,purpose:null,result:null,unknown:['尚無經品質驗收的本機語意模型；保留原圖、現有文字證據與可編輯草稿。']};}
  function validateDraftResult(packet,answer){
    if(packet?.schema!==packetVersion||packet.localOnly!==true||!validSHA(packet.beforeSHA)||!Array.isArray(packet.evidence))throw Error('語意證據封包不正確');
    const output={schema:outputVersion,status:'review-required',beforeSHA:packet.beforeSHA,afterSHA:packet.afterSHA,observed:null,possibleAction:null,purpose:null,result:null,unknown:[]};
    if(answer?.schema!==outputVersion||answer.beforeSHA!==packet.beforeSHA||answer.afterSHA!==packet.afterSHA){output.unknown.push('語意回傳與原圖不符。');return output;}
    const index=new Map(packet.evidence.map(e=>[e.id,e]));
    const types={observed:new Set(['visible-text','visible-control-change','visible-setting-change','visible-result-change']),possibleAction:new Set(['visible-control-change','visible-setting-change','visible-text','manual-reviewed','manual-source']),purpose:new Set(['visible-text','manual-reviewed','manual-source']),result:new Set(['visible-setting-change','visible-result-change'])};
    for(const field of Object.keys(types)){
      const claim=answer[field];if(!claim){output.unknown.push(field);continue;}
      const ids=Array.isArray(claim.evidenceIds)?[...new Set(claim.evidenceIds)]:[];
      if(!text(claim.text,240)||!ids.length||ids.length>14||ids.some(id=>typeof id!=='string'||!index.has(id))){output.unknown.push(field);continue;}
      const proof=ids.map(id=>index.get(id));if(!proof.some(e=>types[field].has(e.kind))){output.unknown.push(field);continue;}
      if(field==='result'){
        // An image showing a selected setting is not evidence of a completed
        // scan, equipment operation, approval or safety condition.
        if(!packet.afterSHA||!['visible-setting','visible-change'].includes(claim.kind)||!proof.some(e=>e.beforeSHA===packet.beforeSHA&&e.afterSHA===packet.afterSHA&&e.kind===(claim.kind==='visible-setting'?'visible-setting-change':'visible-result-change'))){output.unknown.push(field);continue;}
      }
      if(field==='possibleAction'&&(claim.frameSHA!==packet.beforeSHA||!proof.some(e=>e.frameSHA===packet.beforeSHA||e.beforeSHA===packet.beforeSHA&&e.afterSHA===packet.afterSHA))){output.unknown.push(field);continue;}
      const anchors=proof.filter(e=>rect(e.rect)&&((e.frameSHA===packet.beforeSHA)||(e.beforeSHA===packet.beforeSHA&&e.afterSHA===packet.afterSHA))).map(e=>({evidenceId:e.id,rect:clone(e.rect)}));
      output[field]={text:claim.text.trim(),evidenceIds:ids,reviewRequired:true,kind:field==='result'?claim.kind:field==='possibleAction'?'suggested-not-executed':'draft',anchors};
    }
    // No free-form model 'unknown' prose can sneak unsupported claims into
    // the editor; only bounded missing-field identifiers are retained.
    return output;
  }
  const api={packetVersion,outputVersion,exactManualEvidence,preparePacket,noModel,validateDraftResult};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.SopSemantic=api;
})(globalThis);
