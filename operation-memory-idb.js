(function(root){
 'use strict';
 const M=typeof module==='object'&&module.exports?require('./operation-memory.js'):root.SopOperationMemory,dbName='sop-maker-local-v1',dbVersion=2,documentStore='documents',caseStore='operation-cases',settingStore='operation-settings';
 const fromRows=records=>({schema:M.schema,records});
 function engine(rows){
  let raw=JSON.stringify(M.read(fromRows(rows)));return M.open({getItem:()=>raw,setItem:(_,v)=>{raw=v;}});
 }
 function dbOpen(idb){return new Promise((resolve,reject)=>{if(!idb)return reject(Error('本機 IndexedDB 不可用'));const q=idb.open(dbName,dbVersion);let blocked=false;q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains(documentStore))d.createObjectStore(documentStore);if(!d.objectStoreNames.contains(caseStore))d.createObjectStore(caseStore,{keyPath:'key'});if(!d.objectStoreNames.contains(settingStore))d.createObjectStore(settingStore);};q.onsuccess=()=>{if(blocked){q.result.close();return;}q.result.onversionchange=()=>q.result.close();resolve(q.result);};q.onerror=()=>reject(q.error||Error('本機案例資料庫開啟失敗'));q.onblocked=()=>{blocked=true;reject(Error('本機資料庫被舊版頁面占用'));};});}
 async function open(idb,{onChange=()=>{},channel=typeof BroadcastChannel==='function'?new BroadcastChannel(dbName):null}={}){
  let db;try{db=await dbOpen(idb);}catch(e){channel?.close();throw e;}let cache=engine([]),disabledKeys=new Set(),closed=false;
  function refresh(){return new Promise((resolve,reject)=>{const tx=db.transaction([caseStore,settingStore],'readonly'),a=tx.objectStore(caseStore).getAll(),b=tx.objectStore(settingStore).get('disabled-public-knowledge');tx.oncomplete=()=>{try{cache=engine(a.result);disabledKeys=new Set(Array.isArray(b.result)?b.result.filter(x=>typeof x==='string'):[]);resolve();}catch(e){reject(e);}};tx.onerror=tx.onabort=()=>reject(tx.error||Error('本機案例讀取失敗'));});}
  await refresh();
  if(channel)channel.onmessage=()=>{if(!closed)refresh().then(onChange,onChange);};
  function write(method,args){
   return new Promise((resolve,reject)=>{
    const tx=db.transaction(method==='restore'?[caseStore,settingStore]:caseStore,'readwrite'),store=tx.objectStore(caseStore),request=store.getAll();let next=null,result,error=null,nextDisabled=null;
    request.onsuccess=()=>{try{const prior=request.result,staged=engine(prior);result=staged[method](...args);const records=staged.backup().records,keys=new Set(records.map(r=>r.key)),before=new Map(prior.map(r=>[r.key,JSON.stringify(r)]));for(const r of records)if(before.get(r.key)!==JSON.stringify(r))store.put(r);for(const key of before.keys())if(!keys.has(key))store.delete(key);next=staged;if(method==='restore'){const settings=tx.objectStore(settingStore),q=settings.get('disabled-public-knowledge'),incoming=M.read(args[0]).disabledKeys||[];q.onsuccess=()=>{nextDisabled=new Set([...(q.result||[]),...incoming]);settings.put([...nextDisabled].sort(),'disabled-public-knowledge');};}}catch(e){error=e;tx.abort();}};
    tx.oncomplete=()=>{cache=next;if(nextDisabled)disabledKeys=nextDisabled;channel?.postMessage('changed');resolve(result);};
    tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('本機案例儲存失敗，尚未記住'));
   });
  }
  function restoreDocuments(bundle,document,extras){
   return new Promise((resolve,reject)=>{
    const tx=db.transaction([documentStore,caseStore,settingStore],'readwrite'),docs=tx.objectStore(documentStore),cases=tx.objectStore(caseStore),settings=tx.objectStore(settingStore),reqs=[cases.getAll(),settings.get('disabled-public-knowledge'),docs.getAllKeys(),docs.getAll()];let pending=reqs.length,error=null,next=null,nextDisabled=null;
    const fail=e=>{error=e;try{tx.abort();}catch{}};
    const stage=()=>{if(--pending)return;try{
     const [prior,disabled,keys,values]=reqs.map(r=>r.result),existing=new Map(keys.map((k,i)=>[k,values[i]]));for(const x of extras)if(existing.has(x.key)&&JSON.stringify(existing.get(x.key))!==JSON.stringify(x.document))throw Error('已存手冊識別衝突，不覆寫原本手冊');
     next=engine(prior);nextDisabled=new Set(disabled||[]);
     if(bundle){next.restore(bundle,{confirmed:true});for(const k of M.read(bundle).disabledKeys||[])nextDisabled.add(k);const before=new Map(prior.map(r=>[r.key,JSON.stringify(r)]));for(const r of next.backup().records)if(before.get(r.key)!==JSON.stringify(r))cases.put(r);settings.put([...nextDisabled].sort(),'disabled-public-knowledge');}
     docs.put(document,'current');for(const x of extras)if(!existing.has(x.key))docs.put(x.document,x.key);
    }catch(e){fail(e);}};
    for(const q of reqs)q.onsuccess=stage;
    tx.oncomplete=()=>{cache=next;disabledKeys=nextDisabled;channel?.postMessage('changed');resolve();};
    tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('完整備份還原失敗，原資料未變更'));
   });
  }
  function commitOfficeRevision({expectedCurrent,archiveKey,entries,buildDocument,confirmed}){
   return new Promise((resolve,reject)=>{
    if(confirmed!==true||!Array.isArray(entries)||typeof buildDocument!=='function')return reject(Error('須明確確認整份修訂'));
    const tx=db.transaction([documentStore,caseStore],'readwrite'),docs=tx.objectStore(documentStore),cases=tx.objectStore(caseStore),reqs=[docs.get('current'),cases.getAll(),docs.get(archiveKey)];let pending=reqs.length,result,next,error;
    const stage=()=>{if(--pending)return;try{
     const [current,prior,archive]=reqs.map(q=>q.result);
     if(JSON.stringify(current)!==JSON.stringify(expectedCurrent)||archive!==undefined)throw Error('目前手冊已變更或備份識別重複；請重新匯回確認');
     next=engine(prior);const records=entries.map(e=>{
      const found=next.lookup(e.observation),revision=found.status==='confirmed'?found.record.revision:found.status==='revoked'?found.revision:null;
      if(revision!==e.expectedRevision)throw Error('案例版本已變更，整批修訂尚未套用');
      if(revision===null)return next.confirm({...e.observation,...e.fields},{confirmed:true});
      return next.revise(found.status==='confirmed'?found.record.key:found.key,revision,e.fields,{confirmed:true});
     });
     const document=buildDocument(records),before=new Map(prior.map(r=>[r.key,JSON.stringify(r)]));
     for(const r of next.backup().records)if(before.get(r.key)!==JSON.stringify(r))cases.put(r);
     if(current?.steps?.length||current?.trash?.length||current?.lexicon?.length)docs.put(current,archiveKey);
     docs.put(document,'current');result={document,records};
    }catch(e){error=e;tx.abort();}};
    for(const q of reqs)q.onsuccess=stage;
    tx.oncomplete=()=>{cache=next;channel?.postMessage('changed');resolve(result);};tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('批次修訂未儲存，原稿與案例保持不變'));
   });
  }
  function setDisabled(keys,enabled){return new Promise((resolve,reject)=>{const tx=db.transaction(settingStore,'readwrite'),store=tx.objectStore(settingStore),q=store.get('disabled-public-knowledge');let next;q.onsuccess=()=>{try{M.read({schema:M.schema,records:[],disabledKeys:keys});next=new Set(q.result||[]);for(const k of keys)enabled?next.delete(k):next.add(k);store.put([...next].sort(),'disabled-public-knowledge');}catch(e){tx.abort();}};tx.oncomplete=()=>{disabledKeys=next;channel?.postMessage('changed');resolve([...next]);};tx.onerror=tx.onabort=()=>reject(tx.error||Error('本機共用資料設定儲存失敗'));});}
  return {refresh,lookup:q=>cache.lookup(q),get:key=>cache.get(key),candidates:q=>cache.candidates(q),backup:()=>({...cache.backup(),disabledKeys:[...disabledKeys].sort()}),confirm:(...x)=>write('confirm',x),revise:(...x)=>write('revise',x),revoke:(...x)=>write('revoke',x),revokeMany:(...x)=>write('revokeMany',x),recoverMany:(...x)=>write('recoverMany',x),purge:(...x)=>write('purge',x),restore:(...x)=>write('restore',x),restoreDocuments,commitOfficeRevision,disabled:()=>new Set(disabledKeys),setDisabled,close(){closed=true;channel?.close();db.close();}};
 }
 const api={open,dbOpen,dbName,dbVersion,documentStore,caseStore,settingStore};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemoryIDB=api;
})(globalThis);
