(function(root){
 'use strict';
 const M=typeof module==='object'&&module.exports?require('./operation-memory.js'):root.SopOperationMemory,dbName='sop-maker-operation-memory-v1',caseStore='cases',settingStore='settings';
 const fromRows=records=>({schema:M.schema,records});
 function engine(rows){
  let raw=JSON.stringify(M.read(fromRows(rows)));return M.open({getItem:()=>raw,setItem:(_,v)=>{raw=v;}});
 }
 function dbOpen(idb){return new Promise((resolve,reject)=>{if(!idb)return reject(Error('本機 IndexedDB 不可用'));const q=idb.open(dbName,1);q.onupgradeneeded=()=>{q.result.createObjectStore(caseStore,{keyPath:'key'});q.result.createObjectStore(settingStore);};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('本機案例資料庫開啟失敗'));q.onblocked=()=>reject(Error('本機案例資料庫被其他頁面占用'));});}
 async function open(idb,{onChange=()=>{},channel=typeof BroadcastChannel==='function'?new BroadcastChannel(dbName):null}={}){
  const db=await dbOpen(idb);let cache=engine([]),disabledKeys=new Set(),closed=false;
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
  function setDisabled(keys,enabled){return new Promise((resolve,reject)=>{const tx=db.transaction(settingStore,'readwrite'),store=tx.objectStore(settingStore),q=store.get('disabled-public-knowledge');let next;q.onsuccess=()=>{try{M.read({schema:M.schema,records:[],disabledKeys:keys});next=new Set(q.result||[]);for(const k of keys)enabled?next.delete(k):next.add(k);store.put([...next].sort(),'disabled-public-knowledge');}catch(e){tx.abort();}};tx.oncomplete=()=>{disabledKeys=next;channel?.postMessage('changed');resolve([...next]);};tx.onerror=tx.onabort=()=>reject(tx.error||Error('本機共用資料設定儲存失敗'));});}
  return {refresh,lookup:q=>cache.lookup(q),get:key=>cache.get(key),candidates:q=>cache.candidates(q),backup:()=>({...cache.backup(),disabledKeys:[...disabledKeys].sort()}),confirm:(...x)=>write('confirm',x),revise:(...x)=>write('revise',x),revoke:(...x)=>write('revoke',x),revokeMany:(...x)=>write('revokeMany',x),recoverMany:(...x)=>write('recoverMany',x),purge:(...x)=>write('purge',x),restore:(...x)=>write('restore',x),disabled:()=>new Set(disabledKeys),setDisabled,close(){closed=true;channel?.close();db.close();}};
 }
 const api={open,dbName,caseStore,settingStore};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopOperationMemoryIDB=api;
})(globalThis);
