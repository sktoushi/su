/* Opt-in expanded IndexedDB storage: metadata plus individually keyed records.
 * Ordinary review writes touch only the changed card, not a 50k-card snapshot. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./srs-engine-ai.js'):root.SRSCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSStorage=api})(globalThis,function(C){
'use strict';
const META='meta',RECORDS='records',KEY='current',SCHEMA='srs-ai-expanded-v1';
function openAdapter(indexed,name){return new Promise((resolve,reject)=>{let request;try{request=indexed.open(name,1)}catch(e){reject(e);return}request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(META))request.result.createObjectStore(META);if(!request.result.objectStoreNames.contains(RECORDS))request.result.createObjectStore(RECORDS,{keyPath:'key'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||Error('IndexedDB unavailable'));request.onblocked=()=>reject(Error('Storage upgrade blocked by another tab'))})}
function readSnapshot(db,metaOnly=false){return new Promise((resolve,reject)=>{const tx=db.transaction(metaOnly?[META]:[META,RECORDS],'readonly');let meta,list;const m=tx.objectStore(META).get(KEY);m.onsuccess=()=>{meta=m.result};if(!metaOnly){const r=tx.objectStore(RECORDS).getAll();r.onsuccess=()=>{list=r.result}}tx.oncomplete=()=>resolve({meta:meta??null,list:list??[]});tx.onerror=()=>reject(tx.error||Error('Read failed'));tx.onabort=()=>reject(tx.error||Error('Read aborted'))})}
function metaValid(meta){if(!meta||meta.schema!==SCHEMA||meta.state?.version!==C.VERSION||!Number.isInteger(meta.revision)||meta.revision<1||!Number.isInteger(meta.count)||meta.count<0||meta.count>C.EXPANDED_RECORDS||!Number.isInteger(meta.graded)||meta.graded<0||meta.graded>meta.count)throw Error('Expanded learning data is missing or incompatible; old snapshot has not been overwritten');return meta}
function validated(meta,list){metaValid(meta);if(list.length!==meta.count)throw Error('Expanded record count mismatch; no data overwritten');const raw={...meta.state,records:Object.fromEntries(list.map(r=>[r.key,r]))};const state=C.sanitizeState(raw,C.EXPANDED_RECORDS);if(Object.keys(state.records).length!==meta.count||Object.values(state.records).filter(r=>r.reviews>0).length!==meta.graded)throw Error('Expanded record integrity check failed; no records were merged');return {revision:meta.revision,state}}
function expandedFromLocal(local){return C.sanitizeState(local,C.EXPANDED_RECORDS)}
function metadata(clean,revision,count,graded){const {records,...state}=clean;return {schema:SCHEMA,revision,updated:Date.now(),count,graded,state}}
function verifyGraded(original,clean){if(Object.values(original.records).filter(r=>r?.reviews>0).length!==Object.values(clean.records).filter(r=>r.reviews>0).length)throw Error('Expanded graded-record limit or record validation; no data overwritten')}
function fullWrite(db,original,expectedRevision){
 const clean=C.sanitizeState(original,C.EXPANDED_RECORDS);verifyGraded(original,clean);const list=Object.values(clean.records),graded=list.filter(r=>r.reviews>0).length,revision=(expectedRevision||0)+1;
 return new Promise((resolve,reject)=>{const tx=db.transaction([META,RECORDS],'readwrite'),metaStore=tx.objectStore(META),recordStore=tx.objectStore(RECORDS),get=metaStore.get(KEY);let fail=null;
  get.onsuccess=()=>{const current=get.result;if((current?.revision??null)!==expectedRevision){fail=Error('Expanded state changed in another tab; retry with fresh data');tx.abort();return}recordStore.clear();for(const record of list)recordStore.put(record);metaStore.put(metadata(clean,revision,list.length,graded),KEY)};
  tx.oncomplete=()=>resolve(revision);tx.onerror=()=>reject(fail||tx.error||Error('Expanded snapshot write failed'));tx.onabort=()=>reject(fail||tx.error||Error('Expanded snapshot write aborted'));
 });
}
function deltaWrite(db,original,expectedRevision,dirtyKeys){
 // The explicit mutation keys are produced by the review engine, never user content.
 // A rare record-limit prune can add evicted ungraded keys. Counts are checked in the
 // same atomic transaction to catch omitted pruning or an inconsistent delta.
 let state=original,keys=new Set([...dirtyKeys,...(Array.isArray(original._pruned)?original._pruned:[])]);
 if(Object.keys(state.records).length>C.EXPANDED_RECORDS){state=C.sanitizeState(original,C.EXPANDED_RECORDS);verifyGraded(original,state);for(const key of Object.keys(original.records))if(!state.records[key])keys.add(key)}
 const graded=Object.values(state.records).filter(r=>r?.reviews>0).length,count=Object.keys(state.records).length,meta=C.sanitizeState({...state,records:{}},C.EXPANDED_RECORDS),subset=Object.fromEntries([...keys].filter(k=>!!state.records[k]).map(k=>[k,state.records[k]])),cleanSubset=C.sanitizeState({version:C.VERSION,records:subset},C.EXPANDED_RECORDS).records;
 if(Object.keys(cleanSubset).length!==Object.keys(subset).length)throw Error('A changed record fails validation; no data overwritten');const revision=expectedRevision+1;
 return new Promise((resolve,reject)=>{const tx=db.transaction([META,RECORDS],'readwrite'),m=tx.objectStore(META),r=tx.objectStore(RECORDS),get=m.get(KEY);let fail=null;
  get.onsuccess=()=>{const current=get.result;if(current?.schema!==SCHEMA||current.revision!==expectedRevision){fail=Error('Expanded state changed in another tab; retry with fresh data');tx.abort();return}
   const rejectDelta=message=>{fail=Error(message+'; no data overwritten');tx.abort()};
   const oldReceipts=new Set((current.state?.events||[]).map(e=>e.id));
   // An omitted dirty key can leave record count unchanged while saving a
   // new grade event or a wrong graded total. Validate the receipt witnesses
   // and exact per-key count deltas BEFORE scheduling any record mutation.
   if((meta.events||[]).some(e=>!oldReceipts.has(e.id)&&!keys.has(e.key))){rejectDelta('Expanded grade receipt missing its changed record');return}
   let pending=keys.size,expectedCount=current.count,expectedGraded=current.graded;
   const writeVerified=()=>{
    if(expectedCount!==count){rejectDelta('Expanded record count changed unexpectedly');return}
    if(expectedGraded!==graded){rejectDelta('Expanded graded record count changed unexpectedly');return}
    for(const key of keys){if(cleanSubset[key])r.put(cleanSubset[key]);else r.delete(key)}
    const check=r.count();check.onsuccess=()=>{if(check.result!==count){rejectDelta('Expanded record count changed unexpectedly');return}m.put(metadata(meta,revision,count,graded),KEY)};
   };
   if(!pending){writeVerified();return}
   for(const key of keys){const old=r.get(key);old.onsuccess=()=>{
     const before=old.result,after=cleanSubset[key];
     expectedCount+=Number(!!after)-Number(!!before);expectedGraded+=Number(after?.reviews>0)-Number(before?.reviews>0);
     if(--pending===0)writeVerified();
   }}
  };
  tx.oncomplete=()=>resolve(revision);tx.onerror=()=>reject(fail||tx.error||Error('Expanded delta write failed'));tx.onabort=()=>reject(fail||tx.error||Error('Expanded delta write aborted'));
 });
}
function equivalent(a,b){
 const {records:ar,...am}=a,{records:br,...bm}=b;
 if(JSON.stringify(am)!==JSON.stringify(bm)||Object.keys(ar).length!==Object.keys(br).length)return false;
 // IDB getAll is ordered by key; in-memory insertion order is not a data fact.
 for(const [key,record] of Object.entries(ar))if(!br[key]||JSON.stringify(record)!==JSON.stringify(br[key]))return false;
 return true;
}
async function activate(indexed,name,local){
 const db=await openAdapter(indexed,name);try{const old=await readSnapshot(db),base=expandedFromLocal(local);let next=base,expected=null;
  if(old.meta){const prior=validated(old.meta,old.list);next=C.mergeBackup(prior.state,C.backupState(base,true));expected=prior.revision}
  const rev=await fullWrite(db,next,expected),read=await readSnapshot(db),verified=validated(read.meta,read.list);
  if(verified.revision!==rev||!equivalent(verified.state,C.sanitizeState(next,C.EXPANDED_RECORDS)))throw Error('Expanded migration readback mismatch; local snapshot retained');
  return verified.state;
 }finally{db.close()}
}
async function load(indexed,name){const db=await openAdapter(indexed,name);try{const read=await readSnapshot(db);return validated(read.meta,read.list)}finally{db.close()}}
async function revision(indexed,name){const db=await openAdapter(indexed,name);try{return metaValid((await readSnapshot(db,true)).meta).revision}finally{db.close()}}
async function save(indexed,name,state,expectedRevision,dirtyKeys=null){const db=await openAdapter(indexed,name);try{return await (Array.isArray(dirtyKeys)?deltaWrite(db,state,expectedRevision,dirtyKeys):fullWrite(db,state,expectedRevision))}finally{db.close()}}
return {SCHEMA,activate,load,save,revision,expandedFromLocal};
});
