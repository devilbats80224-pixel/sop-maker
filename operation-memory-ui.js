(function(root){
 'use strict';
 // Private confirmed-case authoring.  No automatic save during editing.
 // Caller owns live-frame verification and document application.
 function mount(panel,memory,{onConfirm,onRevoke,onError}){
  let signature=null,current=null;
  const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const status=el('p'),heading=el('strong','確認操作案例'),action=el('textarea'),result=el('textarea'),la=el('label','操作／用途'),lr=el('label','實際結果／注意事項'),buttons=el('div'),save=el('button','確認並記住'),revoke=el('button','撤銷記憶'),hint=el('p'),references=el('div');
  status.setAttribute('role','status');status.id='operation-memory-status';
  action.id='operation-memory-action';result.id='operation-memory-result';la.htmlFor=action.id;lr.htmlFor=result.id;
  action.rows=result.rows=2;action.placeholder='這兩張圖之間的實際操作或功能';result.placeholder='確認後一張畫面實際顯示的結果';
  save.id='operation-memory-confirm';revoke.id='operation-memory-revoke';save.type=revoke.type='button';save.className='secondary';revoke.className='quiet';
  hint.className='tip';hint.textContent='只記住你確認的操作與結果。原圖仍在本機；其他圖片只提供參考，不直接套用舊結果。';
  buttons.className='memory-buttons';buttons.append(save,revoke);panel.append(heading,status,la,action,lr,result,buttons,hint,references);
  function refreshButtons(){save.disabled=!current||!action.value.trim()||!result.value.trim();}
  action.addEventListener('input',refreshButtons);result.addEventListener('input',refreshButtons);
  save.onclick=async()=>{const ctx=current;if(!ctx)return;const fields={action:action.value.trim(),result:result.value.trim()};save.disabled=true;try{await onConfirm(ctx,fields);signature=null;}catch(err){onError(err);}finally{refreshButtons();}};
  revoke.onclick=async()=>{const ctx=current;if(!ctx||ctx.lookup.status!=='confirmed')return;try{await onRevoke(ctx);signature=null;}catch(err){onError(err);}};
  function render(ctx){
   if(!ctx){current=null;signature=null;panel.hidden=true;return;}
   if(!ctx.observation){current=null;signature=null;panel.hidden=false;status.textContent='同一對圖片有多個確認案例；請在下方已記住案例中撤銷不適用的記錄。';action.value=result.value='';revoke.hidden=true;references.replaceChildren();refreshButtons();return;}
   let lookup;try{lookup=memory.lookup(ctx.observation);}catch(err){onError(err);panel.hidden=true;return;}
   panel.hidden=false;current={...ctx,lookup};
   const k=JSON.stringify([ctx.observation,ctx.action,ctx.result,lookup.status,lookup.record?.revision,lookup.revision]);
   if(signature!==k){signature=k;
    action.value=lookup.status==='confirmed'?lookup.record.action:ctx.action||'';
    result.value=lookup.status==='confirmed'?lookup.record.result:ctx.result||'';
   }
   const n=ctx.position;status.textContent='圖片 '+n+' → '+(n+1)+'｜'+(lookup.status==='confirmed'?'本機已記住（第 '+lookup.record.revision+' 版）':lookup.status==='revoked'?'已撤銷；不再自動沿用':'尚未記住，確認實際操作後再儲存');
   save.textContent=lookup.status==='confirmed'?'確認更新記憶':'確認並記住';revoke.hidden=lookup.status!=='confirmed';references.replaceChildren();
   if(lookup.status==='unknown'){
    const hits=memory.candidates({...ctx.observation,text:ctx.action||''});
    if(hits.length){const d=el('details'),title=el('summary','可參考已確認案例（'+hits.length+'）');d.append(title);
     for(const r of hits){const p=el('p',r.action+'｜舊案例結果：'+r.result+'（僅供對照，未驗證本次結果）');d.append(p);}references.append(d);
    }
   }
   refreshButtons();
  }
  return {render};
 }
 function mountList(container,memory,actions,onError){
  const list=container.querySelector('[data-memory-list]'),summary=container.querySelector('summary'),tools=document.createElement('div');
  const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;},button=(text,fn)=>{const b=el('button',text);b.type='button';b.className='quiet';b.onclick=fn;return b;};
  let tab='local',page=0,selected=new Set(),knowledge=null,knowledgeLoading=false,catalog=new Map();
  const localTab=button('本機個人案例',()=>switchTab('local')),builtinTab=button('內建共用知識',()=>switchTab('builtin')),search=el('input'),filter=el('select'),sourceFilter=el('select'),kindFilter=el('select'),meta=el('p'),paging=el('div'),prev=button('上一頁',()=>{if(page)page--;render();}),next=button('下一頁',()=>{page++;render();}),multi=el('div');
  search.type='search';search.placeholder='搜尋操作、結果或來源';search.setAttribute('aria-label','搜尋知識庫');
  filter.setAttribute('aria-label','知識分類');sourceFilter.setAttribute('aria-label','知識來源');kindFilter.setAttribute('aria-label','內建資料類型');
  meta.id='operation-memory-count';tools.className='memory-library-controls';tools.append(localTab,builtinTab,search,kindFilter,filter,sourceFilter,meta,multi);container.insertBefore(tools,list);paging.append(prev,next);container.append(paging);
  const options=(node,values)=>{const old=node.value;node.replaceChildren(...values.map(([value,label])=>{const o=el('option',label);o.value=value;return o;}));if(values.some(v=>v[0]===old))node.value=old;};
  function switchTab(value){tab=value;page=0;selected.clear();search.value='';filter.value='';sourceFilter.value='';render();}
  function reset(){page=0;selected.clear();render();}
  search.oninput=reset;filter.onchange=reset;sourceFilter.onchange=reset;kindFilter.onchange=()=>{filter.value='';sourceFilter.value='';reset();};options(kindFilter,[['manual','原廠手冊概念'],['equipment','設備來源關聯']]);
  const selectBox=(key)=>{const c=el('input');c.type='checkbox';c.checked=selected.has(key);c.setAttribute('aria-label','選取知識案例');c.onchange=()=>{c.checked?selected.add(key):selected.delete(key);renderMulti();};return c;};
  let visibleRows=[],allRows=[];
  const chooseAll=button('選取本頁',()=>{for(const r of visibleRows)selected.add(r.key);render();});
  const clear=button('取消選取',()=>{selected.clear();render();});
  async function run(fn){try{await fn();selected.clear();render();}catch(err){onError(err);}}
  function localChange(keys,mode){const records=allRows.filter(r=>keys.includes(r.key)).map(r=>({key:r.key,revision:r.history.at(-1).revision}));if(!records.length)return;
   if(mode==='purge'&&!confirm('永久刪除選取的 '+records.length+' 個已撤銷案例及其版本，無法復原。確定？'))return;
   return run(()=>actions[mode](records));}
  function renderMulti(){multi.replaceChildren(chooseAll,clear);
   const picked=allRows.filter(r=>selected.has(r.key));if(!picked.length)return;
   multi.append(el('span','已選 '+picked.length+' 筆'));
   if(tab==='local'){const rs=picked.map(r=>r.history.at(-1).status);if(rs.every(s=>s==='confirmed'))multi.append(button('撤銷選取',()=>localChange([...selected],'revoke')));
    if(rs.every(s=>s==='revoked'))multi.append(button('復原選取',()=>localChange([...selected],'recover')),button('永久刪除選取',()=>localChange([...selected],'purge')));
   }else multi.append(button('本機停用選取',()=>run(()=>actions.setDisabled([...selected],false))),button('恢復使用選取',()=>run(()=>actions.setDisabled([...selected],true))));
  }
  const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
  async function renderBuiltIn(){
   if(!knowledge){list.textContent='正在讀取網頁內建共用知識…';if(knowledgeLoading)return;knowledgeLoading=true;try{knowledge=await actions.knowledge();}finally{knowledgeLoading=false;}if(tab!=='builtin')return;if(!knowledge){list.textContent='共用知識暫時無法讀取。';return;}}
   options(kindFilter,[['manual','原廠手冊概念'],['equipment','設備來源關聯'],...(knowledge.semanticCount?[['semantic','共用已核准翻譯關聯']]:[]),...(knowledge.guideCount?[['guide','既有工具 SOP']]:[]),...(knowledge.photoCount?[['photo','設備圖像及介面關聯']]:[])]);const disabled=memory.disabled(),kind=kindFilter.value||'manual';
   if(!catalog.has(kind)){const items=[];for(let offset=0;;offset+=100){const b=knowledge.browse({kind,offset,limit:100});items.push(...b.items);if(items.length>=b.total||!b.items.length)break;}catalog.set(kind,items);}
   const all=catalog.get(kind),processes=[...new Set(all.flatMap(r=>r.processes||[]))],sources=new Map(all.map(r=>[r.sourceId,r.manualLabel||r.sourceId]));
   options(filter,[['','全部製程'],...processes.map(p=>[p,p])]);options(sourceFilter,[['','全部來源'],...[...sources].map(([id,label])=>[id,label])]);
   const query=knowledge.browse({kind,query:search.value,process:filter.value||null,sourceId:sourceFilter.value||null,disabledKeys:[...disabled],offset:page*30,limit:30});
   meta.textContent=(knowledge.documents?.length?'來源定位 '+knowledge.documents.length+' 份／'+knowledge.documents.filter(d=>d.hasConcepts).length+' 冊有已核概念｜':'')+'手冊概念 '+knowledge.count+' 筆／共用已核准翻譯關聯 '+(knowledge.semanticCount||0)+' 筆／設備來源 '+knowledge.equipmentCount+' 筆／既有工具 SOP '+(knowledge.guideCount||0)+' 筆／設備圖像及介面 '+(knowledge.photoCount||0)+' 筆｜本類 '+query.total+' 筆｜符合 '+query.matched+' 筆｜本機停用 '+query.disabledCount+' 筆｜版本 '+knowledge.version.slice(0,12)+'…';
   allRows=all;visibleRows=query.items;list.replaceChildren();
   if(kind==='manual'&&knowledge.documents?.length){const d=el('details'),title=el('summary','查看全部原廠來源定位（非操作案例）');d.append(title);for(const source of knowledge.documents){const p=el('p',source.id+'｜'+source.pageCount+' 頁｜'+(source.hasConcepts?'已有關聯概念':'目前僅有來源定位'));if(typeof source.sourceUrl==='string'&&source.sourceUrl.startsWith('https://')){const a=el('a','公開來源');a.href=source.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';p.append(a);}d.append(p);}list.append(d);}
   for(const r of query.items){const proofNames={'direct-page-audit':'已存完整頁面稽核','historical-custody-and-semantic':'歷史來源暨語意已驗','accepted-ledger-source-translation':'已合格清冊＋精確原文譯文（概念）','fresh-approved-source-association':'最新已核准原文譯文及精確來源（概念）','manufacturer-single-photo-comparison':'原廠單圖比較','manufacturer-source-constraint':'原廠限定機型與操作限制','manufacturer-source-purpose':'原廠單圖用途','manufacturer-photo-concept-only':'原廠圖對參考','public-lab-sop-photo-context':'公開實驗室 SOP 圖像參考','public-lab-sop-ui-context':'公開實驗室 SOP 介面截圖（精確來源）','public-lab-sop-graphic-context':'公開實驗室 SOP 示意圖或標示組圖（精確來源）'};const roleNames={operation:'動作',purpose:'用途',condition:'條件',result:'結果'};const row=el('section'),label=el('strong',(r.labels||[]).map(l=>l.source===l.target?l.source:l.source+'：'+l.target).join('／')||(r.roles||[]).map(x=>(roleNames[x.kind]?roleNames[x.kind]+'：':'')+x.label).join('／')||proofNames[r.evidenceKind]||'來源概念'),text=el('p',r.manualLabel+(r.sourcePages?.length?'｜第 '+r.sourcePages.join('／')+' 頁':r.page?'｜第 '+r.page+' 頁':'')+(r.device==='desktop'?'｜電腦':r.device==='mobile'?'｜手機':'')+'｜'+(r.processes||[]).join('、')+'｜'+(r.disabled?'本機停用':'內建共用')+'；來源定位，不代表現場已操作。');row.append(selectBox(r.key),label,text);if(r.uiLabels?.length){const labels=el('details');labels.append(el('summary','查看 '+r.uiLabels.length+(r.evidenceKind==='public-lab-sop-graphic-context'?' 個原始圖示標示（非操作指令）':' 個原始介面標示（非操作指令）')));for(const x of r.uiLabels)labels.append(el('p',x.source+'：'+x.target));row.append(labels);}if(r.sourceSHA||r.evidenceSHA)row.append(el('p','來源版本 '+(r.sourceSHA||r.evidenceSHA).slice(0,12)+'…｜'+(proofNames[r.evidenceKind]||r.evidenceKind)));if(typeof r.sourceUrl==='string'&&r.sourceUrl.startsWith('https://')){const source=el('a','公開來源');source.href=r.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';row.append(source);}row.append(button(r.disabled?'恢復使用':'本機停用',()=>run(()=>actions.setDisabled([r.key],r.disabled))));list.append(row);}
   if(!query.items.length)list.textContent='沒有符合的內建知識。';prev.disabled=page===0;next.disabled=(page+1)*30>=query.matched;renderMulti();
  }
  function render(){
   try{
    const records=memory.backup().records,active=records.filter(r=>r.history.at(-1).status==='confirmed');summary.textContent='知識庫（本機 '+active.length+' 筆）';localTab.setAttribute('aria-pressed',String(tab==='local'));builtinTab.setAttribute('aria-pressed',String(tab==='builtin'));
    kindFilter.hidden=tab!=='builtin';if(tab==='builtin'){renderBuiltIn().catch(onError);return;}
    options(filter,[['','全部狀態'],['confirmed','已確認'],['revoked','已撤銷／可復原']]);options(sourceFilter,[['','全部來源'],['user','本人操作'],['guide','既有 SOP'],['manual','原廠手冊']]);
    const q=search.value.trim().toLowerCase(),filtered=records.filter(r=>{const h=r.history.at(-1);return (!filter.value||h.status===filter.value)&&(!sourceFilter.value||r.source.kind===sourceFilter.value)&&(!q||[h.action,h.result,r.source.id,r.source.version,...r.history.flatMap(v=>v.provenance?[v.provenance.fileSHA,v.provenance.exportId,'Office 修訂']:[])].some(v=>v.toLowerCase().includes(q)));});
    meta.textContent='本機已確認 '+active.length+' 筆｜已撤銷 '+(records.length-active.length)+' 筆｜符合 '+filtered.length+' 筆｜內容約 '+size(new TextEncoder().encode(JSON.stringify(memory.backup())).length)+'（不含原圖；僅本機）';
    allRows=records;visibleRows=filtered.slice(page*30,(page+1)*30);list.replaceChildren();
    for(const r of visibleRows){const h=r.history.at(-1),row=el('section'),label=el('strong',h.status==='confirmed'?h.action:'已撤銷｜'+h.action),text=el('p','結果：'+h.result+'｜第 '+h.revision+' 版；來源 '+r.source.id+'／'+r.source.version),details=el('details'),head=el('summary','版本紀錄（'+r.history.length+'）');details.append(head);
     for(const v of r.history)details.append(el('p',v.revision+'｜'+v.at+'｜'+(v.status==='confirmed'?'已確認':'已撤銷')+'｜'+v.action+'｜'+v.result+(v.provenance?'｜Office 修訂檔 SHA-256：'+v.provenance.fileSHA:'')));
     row.append(selectBox(r.key),label,text,details);
     if(h.status==='confirmed')row.append(button('撤銷此案例',()=>localChange([r.key],'revoke')));
     else row.append(button('復原案例',()=>localChange([r.key],'recover')),button('永久刪除',()=>localChange([r.key],'purge')));
     list.append(row);
    }
    if(!visibleRows.length)list.textContent='沒有符合的本機案例。';prev.disabled=page===0;next.disabled=(page+1)*30>=filtered.length;renderMulti();
   }catch(err){onError(err);}
  }
  return {render};
 }
 const api={mount,mountList};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemoryUI=api;
})(globalThis);
