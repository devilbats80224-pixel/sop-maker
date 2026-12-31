(function(root){
 'use strict';
 function mount(dialog,{apply,onError,onChooseOriginal}){
  const R=root.SopOfficeRoundtrip,make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const button=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b;};
  const heading=make('h2','匯回整份修訂 SOP'),status=make('p'),list=make('div'),hold=make('details'),holdTitle=make('summary'),holdList=make('div'),learning=make('div'),intro=make('p','修訂內容先預覽；只有原圖與物件識別符合的修改才可批次套用。不同原圖、缺少來源或無法判斷的操作不會被自動學習。');
  const controls=make('div');controls.className='office-review-controls';list.className='office-review-list';const all=button('全選可確認修改',()=>choose(true)),none=button('取消選取',()=>choose(false)),save=button('確認套用並記住',()=>submit()),close=button('取消',()=>dialog.close());const original=button('選擇原始 SOP 協助核對',()=>onChooseOriginal?.());original.hidden=true;controls.append(all,none,save,original,close);hold.append(holdTitle,holdList);dialog.replaceChildren(heading,intro,status,controls,list,learning,hold);
  let review=null,selected=new Set(),pendingInputs=new Map(),learnCheck=make('input'),lastSignature='';
  learnCheck.type='checkbox';learnCheck.checked=true;learnCheck.id='roundtrip-learn';const learnLabel=make('label','同時記住可確認操作案例（只留本機）');learnLabel.htmlFor=learnCheck.id;learnCheck.onchange=()=>refreshLearning();controls.prepend(learnCheck,learnLabel);
  const labelKind={'document-title':'手冊名稱','step-title':'步驟標題','step-note':'操作文字','topic-title':'主題標題','topic-row':'操作與結果','mark-label':'圖旁註解','mark-shape':'紅框／箭頭位置','mark-number':'編號','mark-label-layout':'標示位置／文字大小','topic-order':'主題步驟順序（不作操作學習）','document-order':'圖片頁序（不作操作學習）'};
  function text(v){if(typeof v==='string')return v;if(v===null)return '不編號';if(v?.action!==undefined)return '操作：'+v.action+'｜結果：'+v.result;if(typeof v==='number')return String(v);if(Array.isArray(v))return v.map((x,i)=>(i+1)+'. '+String(x).slice(0,22)).join(' → ');return '位置或樣式已變更';}
  function relativeOverlay(r,cls){if(!r)return null;const n=make('span');n.className=cls;Object.assign(n.style,{position:'absolute',left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%',border:cls==='old-mark'?'2px dashed #146fae':'2px solid #c00013',boxSizing:'border-box',pointerEvents:'none'});return n;}
  function preview(c){const s=review.manifest?.sourceDoc.steps.find(x=>x.id===c.meta.stepId),before=c.before?.rect||c.before?.label,after=c.after?.rect||c.after?.label;if(!s?.data||!before&&!after)return null;const box=make('div'),plane=make('div'),img=make('img'),caption=make('p','藍色虛線：原位置；紅框：修訂位置');plane.style.position='relative';plane.style.maxWidth='390px';img.src=s.data;img.loading='lazy';img.style.width='100%';img.style.display='block';plane.append(img);const a=relativeOverlay(before,'old-mark'),b=relativeOverlay(after,'new-mark');if(a)plane.append(a);if(b)plane.append(b);box.append(caption,plane);return box;}
  function choose(yes){selected=new Set(yes?review.changes.map(c=>c.name):[]);for(const c of list.querySelectorAll('input[type=checkbox]'))c.checked=selected.has(c.value);refreshLearning();}
  function refreshLearning(){
   const sig=[...selected].sort().join('|'),keep=sig===lastSignature;lastSignature=sig;
   if(!review||review.status!=='review'){save.disabled=true;learning.replaceChildren();return;}
   save.disabled=!selected.size;save.textContent=learnCheck.checked?'確認套用並記住':'只套用修訂';
   const revised=learnCheck.checked&&selected.size?R.applyReviewed(review,[...selected],true):null,ready=revised?R.caseDrafts(review,revised,[...selected]):[],pending=revised?R.pendingCases(review,revised,[...selected]):[];
   status.textContent='可確認修訂 '+review.changes.length+' 項｜已選 '+selected.size+' 項｜待核對 '+review.held.length+' 項｜可記住實際操作 '+ready.length+' 組';
   const oldInputs=pendingInputs;pendingInputs=new Map();learning.replaceChildren();if(!learnCheck.checked)return;
   learning.append(make('strong','可學習 '+ready.length+' 組已核對來源的操作'));
   if(pending.length){learning.append(make('p','下列功能／操作文字是已對應原圖的修訂，但實際結果不明。若你確認，也可填寫兩欄後同時記住。'));
    for(const x of pending){const row=make('section'),use=make('input'),a=make('textarea'),b=make('textarea'),title=make('label','確認此案例'),labelA=make('label','使用方式／操作'),labelB=make('label','後一張的實際結果');use.type='checkbox';a.rows=b.rows=2;const prior=oldInputs.get(x.key);use.checked=!!prior?.use.checked;a.value=prior?.a.value||x.action;b.value=prior?.b.value||'';title.prepend(use);labelA.append(a);labelB.append(b);row.append(title,make('p',x.reason),labelA,labelB);learning.append(row);pendingInputs.set(x.key,{x,use,a,b});}
   }
  }
  async function submit(){
   if(!review||review.status!=='review'||!selected.size)return;
   const names=[...selected],revised=R.applyReviewed(review,names,true),ready=learnCheck.checked?R.caseDrafts(review,revised,names):[],pending=[];
   if(learnCheck.checked)for(const p of pendingInputs.values())if(p.use.checked){if(!p.a.value.trim()||!p.b.value.trim()){onError(Error('已勾選案例須填寫操作及實際結果'));return;}pending.push({...p.x,action:p.a.value.trim(),result:p.b.value.trim()});}
   save.disabled=true;try{await apply({review,document:revised,names,cases:[...ready,...pending],learn:learnCheck.checked});dialog.close();}catch(e){onError(e);}finally{save.disabled=!selected.size;}
  }
  function show(value){
   review=value;selected=new Set(value.changes.map(c=>c.name));list.replaceChildren();holdList.replaceChildren();pendingInputs=new Map();
   for(const c of value.changes){const row=make('section'),checkbox=make('input'),label=make('label',labelKind[c.kind]||'可確認修改');checkbox.type='checkbox';checkbox.checked=true;checkbox.value=c.name;checkbox.onchange=()=>{checkbox.checked?selected.add(c.name):selected.delete(c.name);refreshLearning();};label.prepend(checkbox);row.append(label,make('p','原稿：'+text(c.before)),make('p','修訂：'+text(c.after)));const box=preview(c);if(box)row.append(box);list.append(row);}
   holdTitle.textContent='待核對而不自動套用（'+value.held.length+'）';hold.hidden=!value.held.length;for(const h of value.held){const row=make('p',h.reason||'來源待核對');if(h.text)row.append(make('span','｜'+h.text));holdList.append(row);}
   if(value.status!=='review'){status.textContent='未找到可核對的匯出來源識別，請保留原稿或改用可回匯學習的匯出；此檔不會被當成已確認案例。';all.disabled=none.disabled=save.disabled=true;learning.replaceChildren();}
   else {all.disabled=none.disabled=false;refreshLearning();}
   original.hidden=value.status==='review'||!onChooseOriginal;if(!dialog.open)dialog.showModal();
  }
  return {show};
 }
 root.SopOfficeRoundtripUI={mount};
})(globalThis);
