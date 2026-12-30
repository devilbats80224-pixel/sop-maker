(() => {
  'use strict';
  if(window.__sopOneShotSelection)return;
  window.__sopOneShotSelection=true;
  const controls='button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=radio],[role=combobox],[role=textbox],[role=menuitem]';
  const clean=s=>String(s??'').replace(/\s+/gu,' ').trim().slice(0,200);
  function visibleText(e){return clean(e?.innerText);}
  function labelFor(el,role){
    // User-selected target only. Never read text-entry value, password, typed contents, URL or surrounding page.
    const aria=clean(el.getAttribute('aria-label'));
    const labelled=clean(el.getAttribute('aria-labelledby')).split(/\s+/u).filter(Boolean).map(id=>visibleText(document.getElementById(id))).filter(Boolean).join(' ');
    if(['text-entry','select','checkbox','radio','file'].includes(role)){
      const fromLabel=Array.from(el.labels||[]).map(visibleText).filter(Boolean).join(' ');
      return clean(aria||labelled||fromLabel||el.getAttribute('placeholder')||(role==='file'?'Choose File':''));
    }
    if(el.tagName==='INPUT'&&['button','submit','reset'].includes(el.type))return clean(aria||labelled||el.getAttribute('value')||el.type);
    return clean(visibleText(el)||aria||labelled||el.getAttribute('title'));
  }
  function roleFor(el){
    const r=el.getAttribute('role'),t=el.tagName;
    if(t==='INPUT'){if(['button','submit','reset'].includes(el.type))return 'button';if(el.type==='file')return 'file';if(['checkbox','radio'].includes(el.type))return el.type;return 'text-entry';}
    if(t==='TEXTAREA'||r==='textbox')return 'text-entry';
    if(t==='SELECT'||r==='combobox')return 'select';
    if(t==='BUTTON'||r==='button'||r==='menuitem')return 'button';
    if(t==='A'||r==='link')return 'link';
    if(['checkbox','radio'].includes(r))return r;
    return 'other';
  }
  function pageTopAt(x,y){return document.elementsFromPoint(x,y).find(e=>e!==overlay&&!overlay.contains(e));}
  function targetFrom(el){
    if(!el||!el.isConnected)return null;
    const role=roleFor(el),label=labelFor(el,role),r=el.getBoundingClientRect(),v=window.visualViewport;
    const w=v?.width||innerWidth,h=v?.height||innerHeight,left=v?.offsetLeft||0,top=v?.offsetTop||0;
    // Fully visible single target only: do not pretend clipped, stale or invisible controls were captured.
    if(r.width<5||r.height<5||r.left<left-.5||r.top<top-.5||r.right>left+w+.5||r.bottom>top+h+.5||document.visibilityState!=='visible')return null;
    const dx=Math.min(r.width/3,Math.max(3,r.width*.15)),dy=Math.min(r.height/3,Math.max(3,r.height*.20));const points=[[r.left+r.width/2,r.top+r.height/2],[r.left+dx,r.top+dy],[r.right-dx,r.top+dy],[r.left+dx,r.bottom-dy],[r.right-dx,r.bottom-dy]];if(points.some(([x,y])=>{const topEl=pageTopAt(x,y);return topEl!==el&&!el.contains(topEl);}))return null;
    const rect={x:Math.max(0,(r.left-left)/w),y:Math.max(0,(r.top-top)/h),w:Math.min(r.width/w,1-Math.max(0,(r.left-left)/w)),h:Math.min(r.height/h,1-Math.max(0,(r.top-top)/h))};
    return {source:'browser-visible-control',role,label,rect,userSelected:true,stable:true,view:{w,h,left,top}};
  }
  function stable(a,b){return !!a&&!!b&&a.role===b.role&&a.label===b.label&&['x','y','w','h'].every(k=>Math.abs(a.rect[k]-b.rect[k])<.002)&&['w','h','left','top'].every(k=>Math.abs(a.view[k]-b.view[k])<1);}
  const overlay=document.createElement('div');overlay.id='sop-capture-selection';Object.assign(overlay.style,{position:'fixed',inset:'0',background:'transparent',cursor:'crosshair',zIndex:'2147483647',touchAction:'none'});
  const box=document.createElement('div');Object.assign(box.style,{position:'fixed',outline:'3px solid #d00019',pointerEvents:'none',display:'none'});
  const tip=document.createElement('div');tip.textContent='點選要記錄的控制（不會執行）；Esc 取消';Object.assign(tip.style,{position:'fixed',top:'8px',left:'8px',padding:'8px 12px',background:'#fff',border:'1px solid #d00019',color:'#a90012',font:'bold 14px system-ui',borderRadius:'6px',pointerEvents:'none'});
  overlay.append(box,tip);document.documentElement.append(overlay);
  let captured=null,object=null,token=null,closed=false;
  function under(e){return pageTopAt(e.clientX,e.clientY)?.closest(controls)||null;}
  function highlight(e){const el=under(e),t=targetFrom(el);if(!t){box.style.display='none';return;}const r=el.getBoundingClientRect();Object.assign(box.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});}
  function stopOverlay(){if(closed)return;closed=true;overlay.remove();document.removeEventListener('keydown',escape,true);}
  function finish(){stopOverlay();chrome.runtime.onMessage.removeListener(verify);delete window.__sopOneShotSelection;}
  function escape(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}}
  function verify(msg,sender,send){if(msg?.type!=='verify-selected-target'||msg.token!==token)return;const now=targetFrom(object);send({ok:stable(captured,now)});return false;}
  chrome.runtime.onMessage.addListener(verify);
  overlay.addEventListener('pointermove',highlight);
  for(const ev of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend'])overlay.addEventListener(ev,e=>{e.stopPropagation();},{passive:false});
  overlay.addEventListener('click',async e=>{
    e.preventDefault();e.stopImmediatePropagation();const el=under(e),t=targetFrom(el);
    if(!t){tip.textContent='請選取完整可見的實際按鈕或欄位；Esc 取消';return;}
    captured=t;object=el;token=crypto.randomUUID();stopOverlay();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(!stable(captured,targetFrom(object))){finish();return;}
    try{const result=await chrome.runtime.sendMessage({type:'capture-selected',token,target:captured});if(!result?.ok)throw Error(result?.error||'未擷取');}catch(err){const notice=document.createElement('div');notice.textContent='操作截圖未完成：'+clean(err.message)+'。請重新選取。';Object.assign(notice.style,{position:'fixed',top:'8px',left:'8px',background:'white',color:'#a90012',padding:'8px 12px',border:'1px solid #a90012',zIndex:'2147483647',pointerEvents:'none'});document.documentElement.append(notice);setTimeout(()=>notice.remove(),4000);}finally{finish();}
  },true);
  document.addEventListener('keydown',escape,true);
})();
