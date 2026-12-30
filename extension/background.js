const pendingKey=id=>'pending:'+id;
const active=async windowId=>(await chrome.tabs.query({active:true,...(windowId!==undefined?{windowId}:{currentWindow:true})}))[0];
const bytes=url=>Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
const hex=arr=>Array.from(new Uint8Array(arr),b=>b.toString(16).padStart(2,'0')).join('');
function dimension(b){if(b.length<24||b[0]!==137||b[1]!==80||b[2]!==78||b[3]!==71)throw Error('擷取不是PNG');const d=new DataView(b.buffer);return {w:d.getUint32(16),h:d.getUint32(20)};}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 (async()=>{
  if(m?.type==='start-select'){
   const t=await active();if(!t?.id)throw Error('沒有目前頁面');await chrome.storage.session.set({[pendingKey(t.id)]:{windowId:t.windowId,at:Date.now()}});
   try{await chrome.scripting.executeScript({target:{tabId:t.id},files:['select.js']});}catch(e){await chrome.storage.session.remove(pendingKey(t.id));throw e;}return {ok:true};
  }
  if(m?.type==='capture-selected'){
   const t=sender.tab,key=pendingKey(t?.id),slot=(await chrome.storage.session.get(key))[key];await chrome.storage.session.remove(key);
   if(!slot||Date.now()-slot.at>120000||slot.windowId!==t.windowId||typeof m.token!=='string')throw Error('選取已逾時或不在原頁面。');
   if((await active(t.windowId))?.id!==t.id)throw Error('目前頁面已切換。');
   const data=await chrome.tabs.captureVisibleTab(t.windowId,{format:'png'});
   if((await active(t.windowId))?.id!==t.id)throw Error('擷取期間已切換頁面。');
   const proof=await chrome.tabs.sendMessage(t.id,{type:'verify-selected-target',token:m.token},{frameId:sender.frameId??0});
   if(!proof?.ok)throw Error('擷取期間控制位置或文字已改變。');
   const b=bytes(data),size=dimension(b),v=m.target?.view;if(!v||Math.abs(size.w/size.h-v.w/v.h)>.035)throw Error('畫面與控制座標比例不一致。');
   const target={source:m.target.source,role:m.target.role,label:m.target.label,rect:m.target.rect,userSelected:true,stable:true};
   const pkg={schema:'sop-observed-capture-v1',image:{sha:hex(await crypto.subtle.digest('SHA-256',b)),data,...size},target};
   await chrome.storage.session.set({latestCapture:{id:m.token,pkg}});
   await chrome.tabs.create({url:chrome.runtime.getURL('handoff.html')+'#'+encodeURIComponent(m.token)});
   return {ok:true};
  }
  return {ok:false,error:'不支援的操作'};
 })().then(reply,e=>reply({ok:false,error:e.message}));return true;
});
