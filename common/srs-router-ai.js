/* All AI clones execute this before legacy-derived scripts; no prototype/global patches. */
(function(){'use strict';
const CORE=window.SRSCore, MAP=window.SRS_ROUTE_MAP, SCRIPT=document.currentScript.src, ROOT=new URL('../',SCRIPT), ROOT_PATH=ROOT.pathname, PREFIX='srs-ai-v1:', STATE_KEY=PREFIX+'learning',MODE_KEY=PREFIX+'learning-storage-mode',EXPANDED_DB='learning-expanded-v1';
const params=new URLSearchParams(location.search), preview=params.get('preview')==='1';
// Dry-run navigation needs tab persistence across routes but may never
// replace or evict real review receipts and resumable study sessions.
const ROUTE_PREFIX=PREFIX+(preview?'preview:':''),SESSION_KEY=ROUTE_PREFIX+'run',PENDING_KEY=ROUTE_PREFIX+'pending',STUDY_PREFIX=ROUTE_PREFIX+'study-session:',STUDY_LIST=ROUTE_PREFIX+'study-sessions',RECEIPT_LIST_KEY=ROUTE_PREFIX+'receipts-in-tab',RECEIPT_PREFIX=ROUTE_PREFIX+'receipt:';
// Only legacy-derived AI pages need this color-only theme; shared UI pages
// have their own palette. Never style legacy pages or change route behavior.
function installCloneTheme(){
 if(!location.pathname.endsWith('-ai.html')||!document.documentElement||!document.head||typeof document.createElement!=='function'||typeof document.querySelector!=='function')return;
 if(document.querySelector('link[href*="common/srs-ui-ai.css"],link[data-srs-ai-clone-theme]'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('common/srs-route-dark.css?v=20270102-35',ROOT).href;link.setAttribute('data-srs-ai-clone-theme','');
 document.documentElement.setAttribute('data-srs-ai-clone-theme','');document.head.append(link);
}
try{installCloneTheme()}catch{/* Styling is optional; navigation must stay functional. */}

function safeStorage(name){try{return window[name]}catch{return null}}
const nativeLocal=safeStorage('localStorage'),nativeSession=safeStorage('sessionStorage');
const mem=new Map();
const rawGet=(s,k)=>{try{return s?s.getItem(k):mem.get(k)??null}catch{return mem.get(k)??null}};
const rawSet=(s,k,v)=>{try{if(s){s.setItem(k,v);return true}mem.set(k,v);return false}catch{mem.set(k,v);return false}};
const rawRemove=(s,k)=>{try{s?.removeItem(k)}catch{}mem.delete(k)};
function getJSON(s,k,fallback){try{return JSON.parse(rawGet(s,k))??fallback}catch{return fallback}}
function putJSON(s,k,v){return rawSet(s,k,JSON.stringify(v))}
function storageFacade(native,kind){const p=PREFIX+'legacy-derived:'+kind+':',m=new Map();function keys(){if(preview||!native)return [...m.keys()];let a=[];try{for(let i=0;i<native.length;i++){let k=native.key(i);if(k?.startsWith(p))a.push(k.slice(p.length))}}catch{}return [...new Set([...a,...m.keys()])]}
 const target={getItem(k){k=String(k);if(preview||!native)return m.get(k)??null;return rawGet(native,p+k)??m.get(k)??null},setItem(k,v){k=String(k);v=String(v);if(preview||!native)m.set(k,v);else if(!rawSet(native,p+k,v))m.set(k,v)},removeItem(k){k=String(k);m.delete(k);if(!preview)rawRemove(native,p+k)},clear(){for(const k of keys())this.removeItem(k)},key(i){return keys()[i]??null},get length(){return keys().length}};
 return new Proxy(target,{get(t,k){if(k in t){const v=t[k];return typeof v==='function'?v.bind(t):v}if(typeof k==='string')return t.getItem(k);return undefined},set(t,k,v){if(typeof k==='string'){t.setItem(k,v);return true}return false},deleteProperty(t,k){if(typeof k==='string')t.removeItem(k);return true},ownKeys(){return keys()},getOwnPropertyDescriptor(t,k){if(typeof k==='string'&&keys().includes(k))return {enumerable:true,configurable:true,writable:true,value:t.getItem(k)};return undefined},has(t,k){return k in t||typeof k==='string'&&keys().includes(k)}});
}
const local=storageFacade(nativeLocal,'local'),session=storageFacade(nativeSession,'session');
// Preview never opens a native IndexedDB database. This narrow in-memory
// adapter supports the request/transaction operations used by the audited
// clones. It intentionally does not emulate browser storage across pages.
function makeMemoryIDB(){
 const stores=new Map(),schedule=fn=>setTimeout(fn,0),copy=v=>{if(v===undefined)return undefined;try{return structuredClone(v)}catch{return JSON.parse(JSON.stringify(v))}};
 const token=k=>JSON.stringify(k),same=(a,b)=>token(a)===token(b);
 const error=(name,message)=>Object.assign(new Error(message),{name});
 const pathValue=(v,p)=>Array.isArray(p)?p.map(x=>pathValue(v,x)):String(p).split('.').reduce((a,k)=>a?.[k],v);
 function match(q,k){if(q===undefined||q===null)return true;if(typeof q.includes==='function'&&typeof q==='object'&&!Array.isArray(q)){try{return q.includes(k)}catch{return false}}return same(q,k)}
 function request(run,tx){const req={result:undefined,error:null,onsuccess:null,onerror:null};if(tx)tx.pending++;schedule(()=>{try{req.result=run();req.onsuccess?.({target:req})}catch(e){req.error=e;req.onerror?.({target:req});if(tx){tx.error=e;tx.onerror?.({target:tx})}}finally{if(tx){tx.pending--;tx.finish()}}});return req;}
 function cursor(rows,tx,store){const req={result:null,error:null,onsuccess:null,onerror:null};let i=0,continued=false;tx.pending++;const step=()=>schedule(()=>{continued=false;if(i<rows.length){const entry=rows[i];req.result={key:copy(entry.indexKey??entry.key),primaryKey:copy(entry.key),value:copy(entry.value),continue(){if(continued)return;continued=true;i++;step()},delete(){return store.delete(entry.key)},update(v){return store.put(v,store.keyPath==null?entry.key:undefined)}}}else req.result=null;try{req.onsuccess?.({target:req})}finally{if(!continued){tx.pending--;tx.finish()}}});step();return req}
 function objectStore(data,tx){
  const rows=()=>[...data.rows.values()],write=()=>{if(tx.mode==='readonly')throw error('ReadOnlyError','Read only preview transaction')};
  const store={keyPath:data.keyPath,indexNames:{contains:n=>data.indexes.has(n)},createIndex(n,kp){data.indexes.set(n,kp);return store.index(n)},index(n){if(!data.indexes.has(n))throw error('NotFoundError','Missing index');const kp=data.indexes.get(n),ordered=()=>rows().map(e=>({...e,indexKey:pathValue(e.value,kp)})).sort((a,b)=>String(a.indexKey).localeCompare(String(b.indexKey)));return {get:q=>request(()=>copy(ordered().find(e=>match(q,e.indexKey))?.value),tx),getAll:q=>request(()=>ordered().filter(e=>match(q,e.indexKey)).map(e=>copy(e.value)),tx),openCursor:q=>cursor(ordered().filter(e=>match(q,e.indexKey)),tx,store)}},
   get:k=>request(()=>copy(data.rows.get(token(k))?.value),tx),getAll:q=>request(()=>rows().filter(e=>match(q,e.key)).map(e=>copy(e.value)),tx),getAllKeys:q=>request(()=>rows().filter(e=>match(q,e.key)).map(e=>copy(e.key)),tx),count:q=>request(()=>rows().filter(e=>match(q,e.key)).length,tx),
   put:(v,k)=>request(()=>{write();return insert(v,k,false)},tx),add:(v,k)=>request(()=>{write();return insert(v,k,true)},tx),delete:k=>request(()=>{write();data.rows.delete(token(k))},tx),clear:()=>request(()=>{write();data.rows.clear()},tx),openCursor:(q,direction)=>cursor(rows().filter(e=>match(q,e.key)).sort((a,b)=>String(a.key).localeCompare(String(b.key))*(direction==='prev'?-1:1)),tx,store)};
  function insert(value,key,onlyNew){let v=copy(value),k=data.keyPath==null?key:pathValue(v,data.keyPath);if(k===undefined&&data.autoIncrement){k=++data.next;if(typeof data.keyPath==='string')v[data.keyPath]=k}if(k===undefined)throw error('DataError','Missing preview key');const t=token(k);if(onlyNew&&data.rows.has(t))throw error('ConstraintError','Duplicate preview key');data.rows.set(t,{key:copy(k),value:v});return k}
  return store;
 }
 function database(name){if(!stores.has(name))stores.set(name,{version:0,objects:new Map()});const d=stores.get(name);
  const db={name,get version(){return d.version},objectStoreNames:{contains:n=>d.objects.has(n),get length(){return d.objects.size}},close(){},createObjectStore(n,options={}){if(d.objects.has(n))throw error('ConstraintError','Store already exists');const data={rows:new Map(),indexes:new Map(),keyPath:options.keyPath??null,autoIncrement:!!options.autoIncrement,next:0};d.objects.set(n,data);return objectStore(data,{mode:'versionchange',pending:0,finish(){}})},deleteObjectStore(n){d.objects.delete(n)},transaction(names,mode='readonly'){
   const tx={mode,pending:0,error:null,finished:false,oncomplete:null,onerror:null,onabort:null,objectStore(n){if(!d.objects.has(n))throw error('NotFoundError','Missing preview store '+n);return objectStore(d.objects.get(n),tx)},finish(){schedule(()=>{if(!tx.pending&&!tx.finished){tx.finished=true;tx.oncomplete?.({target:tx})}})},abort(){tx.finished=true;tx.onabort?.({target:tx})}};tx.finish();return tx}};return {db,data:d};}
 return {open(name,version=1){const req={result:null,error:null,onsuccess:null,onerror:null,onupgradeneeded:null};schedule(()=>{try{const {db,data}=database(String(name));req.result=db;if(version>data.version){const oldVersion=data.version;data.version=version;req.onupgradeneeded?.({target:req,oldVersion,newVersion:version})}req.onsuccess?.({target:req})}catch(e){req.error=e;req.onerror?.({target:req})}});return req},deleteDatabase:name=>request(()=>{stores.delete(String(name))}),cmp:(a,b)=>same(a,b)?0:a<b?-1:1,async databases(){return [...stores].map(([name,d])=>({name,version:d.version}))}};
}

let realDB=null;try{realDB=window.indexedDB}catch{}
const db=preview||!realDB?makeMemoryIDB():{open(name,...v){return realDB.open(PREFIX+'db:'+String(name),...v)},deleteDatabase(name){return realDB.deleteDatabase(PREFIX+'db:'+String(name))},cmp(...a){return realDB.cmp(...a)},async databases(){if(!realDB.databases)return [];return (await realDB.databases()).filter(x=>x.name?.startsWith(PREFIX+'db:')).map(x=>({...x,name:x.name.slice((PREFIX+'db:').length)}))}};
let stateError='';
function loadState(){
 const raw=rawGet(nativeLocal,STATE_KEY);if(raw==null)return CORE.newState();
 let parsed;try{parsed=JSON.parse(raw)}catch{if(preview)return CORE.newState();stateError='The local learning snapshot is not valid JSON. It has not been overwritten.';throw Error(stateError)}
 if(!parsed||parsed.version!==CORE.VERSION||!parsed.records||typeof parsed.records!=='object'||Array.isArray(parsed.records)){if(preview)return CORE.newState();stateError='The local learning snapshot has an unsupported format. It has not been overwritten.';throw Error(stateError)}
 const safe=CORE.sanitizeState(parsed);if(Object.values(parsed.records).filter(r=>Number(r?.reviews)>0).length!==Object.values(safe.records).filter(r=>r.reviews>0).length){if(preview)return CORE.newState();stateError='The local snapshot contains graded records that cannot be validated within this storage mode. No data was overwritten.';throw Error(stateError)}
 if(!preview)reconcileStudySessions(safe);return safe;
}
function lastStateError(){return stateError}
function recoverySnapshot(){return rawGet(nativeLocal,STATE_KEY)}

function saveState(s){if(preview||expandedActive()){stateError=expandedActive()?'Expanded storage is active; use a refreshed review page.':'Preview does not save learning evidence.';return false}const ok=putJSON(nativeLocal,STATE_KEY,CORE.sanitizeState(s));if(!ok)stateError='Browser local storage could not save the change. Existing durable data was not intentionally replaced.';return ok}
function expandedActive(){return !preview&&rawGet(nativeLocal,MODE_KEY)==='expanded-v1'}
function storageMode(){return expandedActive()?'expanded':'local'}
let expandedModulePromise=null;
function storageModule(){if(window.SRSStorage)return Promise.resolve(window.SRSStorage);if(!expandedModulePromise)expandedModulePromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('common/srs-storage-ai.js?v=20270101-10',ROOT).href;script.onload=()=>window.SRSStorage?resolve(window.SRSStorage):reject(Error('Expanded storage adapter unavailable'));script.onerror=()=>reject(Error('Expanded storage adapter failed to load'));document.head.append(script)}).catch(e=>{expandedModulePromise=null;throw e});return expandedModulePromise;}
let expandedCache=null;
function copyExpanded(value){try{return structuredClone(value)}catch{return JSON.parse(JSON.stringify(value))}}
async function expandedRead(readOnly=false){if(!realDB)throw Error('Expanded IndexedDB is unavailable; the original snapshot remains unchanged');const adapter=await storageModule(),cached=expandedCache;
 if(cached&&await adapter.revision(db,EXPANDED_DB)===cached.revision)return {revision:cached.revision,state:readOnly?cached.state:copyExpanded(cached.state)};
 const fresh=await adapter.load(db,EXPANDED_DB);expandedCache=fresh;return {revision:fresh.revision,state:readOnly?fresh.state:copyExpanded(fresh.state)}}
async function loadStateAsync(){if(!expandedActive())return loadState();const state=(await expandedRead()).state;reconcileStudySessions(state);return state}
// The internal selectors are synchronous read-only consumers. Their cached
// snapshot never escapes the closure. Receipt publication separately locks,
// reads a fresh mutable copy, and rechecks the recommendation evidence.
async function selectReadOnly(selector){if(!expandedActive())return selector(loadState());const state=(await expandedRead(true)).state;reconcileStudySessions(state);return selector(state)}
async function expandedWrite(state,revision,dirtyKeys=null,owned=true){const adapter=await storageModule();const nextRevision=await adapter.save(db,EXPANDED_DB,state,revision,dirtyKeys);expandedCache=!owned||Object.keys(state.records).length>CORE.EXPANDED_RECORDS?null:{revision:nextRevision,state};delete state._pruned;return true}
function enableExpanded(){if(preview)return Promise.resolve({ok:false,reason:'Preview never activates persistent storage'});if(!realDB||!nativeLocal||!navigator.locks?.request)return Promise.resolve({ok:false,reason:'This browser does not provide the required IndexedDB and cross-tab locks'});return withStateLock(async()=>{try{if(expandedActive())return {ok:true,already:true};const adapter=await storageModule(),original=loadState(),migrated=await adapter.activate(db,EXPANDED_DB,original);if(!rawSet(nativeLocal,MODE_KEY,'expanded-v1'))return {ok:false,reason:'Verified copy created, but activation marker could not be saved. Original snapshot retained.'};return {ok:true,records:Object.keys(migrated.records).length}}catch(e){return {ok:false,reason:String(e?.message||e)}}});}

function withStateLock(work){
 // Legacy browser fallback stays functional; all modern same-origin AI tabs
 // serialize the read-modify-write sequence using one explicit lock.
 stateError='';const fail=e=>{stateError=String(e?.message||'Learning state unavailable').slice(0,240);return null};
 if(preview||!navigator.locks?.request){try{const r=work();return r&&typeof r.then==='function'?r.catch(fail):r}catch(e){return fail(e)}}
 try{return navigator.locks.request(STATE_KEY,{mode:'exclusive'},work).catch(fail)}catch(e){return fail(e)}
}
function updateState(change,dirtyKeys=null){if(preview||typeof change!=='function')return false;return withStateLock(()=>{if(expandedActive())return expandedRead().then(({state,revision})=>expandedWrite(change(state)||state,revision,dirtyKeys,false));const state=loadState();const next=change(state)||state;return saveState(next)})}

function runId(){try{return crypto.randomUUID()}catch{return String(Date.now())+'-'+CORE.randomInt(0x100000000)}}
function getStudySession(id){if(typeof id!=='string'||!/^[a-z0-9-]{8,80}$/i.test(id)||typeof CORE.sanitizeStudySession!=='function')return null;const s=CORE.sanitizeStudySession(getJSON(nativeSession,STUDY_PREFIX+id,null));return s&&s.preview===preview?s:null}
function activeStudySession(){
 const current=getStudySession(getJSON(nativeSession,SESSION_KEY,null)?.studyId);if(current&&!current.done)return current;
 const keys=getJSON(nativeSession,STUDY_LIST,[]);if(!Array.isArray(keys))return null;
 for(const id of [...keys].reverse()){const s=getStudySession(id);if(s&&!s.done)return s}return null;
}
function startStudySession(goal=10,mode='mixed',max=11,topic='',gapBit=null){if(typeof CORE.newStudySession!=='function')return null;const s=CORE.newStudySession(runId(),goal,mode,max,Date.now(),preview,topic,gapBit);if(!s)return null;const raw=getJSON(nativeSession,STUDY_LIST,[]),list=Array.isArray(raw)?raw.filter(x=>typeof x==='string'):[];list.push(s.id);while(list.length>8){const completed=list.findIndex(id=>{if(id===s.id)return false;const prior=getStudySession(id);return !prior||prior.done});const drop=list.splice(completed<0?0:completed,1)[0];rawRemove(nativeSession,STUDY_PREFIX+drop)}return putJSON(nativeSession,STUDY_PREFIX+s.id,s)&&putJSON(nativeSession,STUDY_LIST,list)?s:null}
function resumeRoute(){const prior=getJSON(nativeSession,SESSION_KEY,null),study=getStudySession(prior?.studyId),max=study?.max??Math.max(1,Math.min(11,Math.floor(Number(prior?.max||params.get('max'))||11))),u=new URL('all503020-scheduler-ai.html',ROOT);u.searchParams.set('max',String(max));u.searchParams.set('mode','ai');u.searchParams.set('entry','1');if(study&&!study.done)u.searchParams.set('study',study.id);if(preview)u.searchParams.set('preview','1');return u.href}
function settleStudy(p,kind){const s=getStudySession(p?.run?.studyId);if(!s)return null;const next=CORE.settleStudySession(s,p.id,kind);if(next)putJSON(nativeSession,STUDY_PREFIX+s.id,next);return next}
// Durable grade event is authoritative; recover session progress if a tab was
// closed between saving the learning state and saving session metadata.
function reconcileStudySessions(state){if(preview)return;const list=getJSON(nativeSession,STUDY_LIST,[]);if(!Array.isArray(list))return;
 for(const id of list.slice(-8)){let study=getStudySession(id);if(!study||study.done)continue;const original=study.completed;for(const event of state.events||[]){if(event.studyId!==id||event.at<study.started||event.at>Date.now())continue;study=CORE.settleStudySession(study,event.id,'grade');if(study.done)break}if(study.completed!==original)putJSON(nativeSession,STUDY_PREFIX+id,study)}
}
// A previously cached AI core may not yet expose the new helper.
function receiptSettled(s,id){return typeof CORE.receiptSettled==='function'?CORE.receiptSettled(s,id):typeof id!=='string'||!id.trim()||id.length>100||(s.receipts||[]).includes(id)||(s.events||[]).some(e=>e.id===id)}
function reconcilePendingGrade(state,p){const event=(state.events||[]).find(e=>e.id===p.id&&e.key===p.source?.key&&e.at>=p.created);if(event&&(!event.studyId||event.studyId===p.run?.studyId)){settleStudy(p,'grade');p.graded=true;savePending(p);return true}return false}

function newRun(opts={}){const study=getStudySession(opts.studyId),run={id:runId(),started:Date.now(),trace:[],max:study?.max??Math.max(1,Math.min(11,Math.floor(Number(opts.max)||2))),preview,forced:opts.forced??null,nextMode:opts.nextMode??'adaptive',studyId:study?.id??null,...(opts.scoped===true||study&&study.mode!=='mixed'?{scoped:true}:{})};putJSON(nativeSession,SESSION_KEY,run);return run}
function getRun(){let r=getJSON(nativeSession,SESSION_KEY,null);if(!r||!Array.isArray(r.trace)||Date.now()-r.started>20*60*1000||r.preview!==preview)r=newRun({max:r?.max||params.get('max')||11,preview,studyId:r?.studyId});return r;}
function appendTrace(label){const r=getRun();r.trace.push(String(label).slice(0,220));r.trace=r.trace.slice(-24);putJSON(nativeSession,SESSION_KEY,r);return r}
function thatPath(u){try{return new URL(u,location.href).pathname.slice(ROOT_PATH.length)}catch{return ''}}
function mapURL(raw){try{return CORE.routeLocal(raw,MAP,location.href,ROOT_PATH)}catch{return {kind:'invalid',url:null}}}
function carry(u){const v=new URL(u);if(preview)v.searchParams.set('preview','1');if(v.pathname.endsWith('/all503020-scheduler-ai.html')&&!v.searchParams.has('entry'))v.searchParams.set('recursive','1');return v.href}
let navigationCommitted=false,navigationQueued=false,errorShown=false;
function hardNavigate(u,replace=true){if(navigationCommitted)return null;navigationCommitted=true;if(replace)location.replace(u);else location.assign(u);return u;}
function showError(message,raw){errorShown=true;const render=()=>{const box=document.createElement('main');box.setAttribute('role','alert');box.style.cssText='max-width:32rem;margin:10vh auto;padding:1rem;line-height:1.6;font:1rem system-ui;color:#e6edf3;background:#0d1117';const h=document.createElement('h1');h.textContent='AI route paused';const p=document.createElement('p');p.textContent=message;const a=document.createElement('a');a.href=resumeRoute();a.textContent='Choose another AI route';a.style.color='#58a6ff';box.append(h,p,a);if(raw&&CORE.identify(raw,location.href)){const dest=new URL(raw,location.href);if(dest.protocol==='https:'||dest.protocol==='http:'){const br=document.createElement('p'),l=document.createElement('a');l.href=dest.href;l.rel='noopener noreferrer';l.textContent='Open original manually';l.style.color='#58a6ff';br.append(l);box.append(br)}}document.body.replaceChildren(box);};if(document.body)render();else document.addEventListener('DOMContentLoaded',render,{once:true});return null;}
function deliver(raw,options={}){
 if(navigationCommitted||navigationQueued)return null;
 const source=CORE.identify(raw,location.href);if(!source)return showError('This destination cannot be retained safely. No learning record was created.',raw);
 navigationQueued=true;
 const commit=(state,revision=null)=>{
  const run=appendTrace('terminal: '+source.kind),now=Date.now(),allow=routeAssociationAllowed(),hint=allow?options.association:null;
  const anchor=hint&&state.records[hint.anchorKey],candidate=state.records[source.key];
  if(candidate&&now<Math.max(candidate.last||0,candidate.lastGradeAt||0,candidate.lastAvailabilityAt||0)){navigationQueued=false;return showError('Device clock precedes the last recorded event; no review receipt was saved.',source.url)}
  // Selection can precede the storage lock. Require the same evidence now;
  // another tab may have settled, postponed or superseded either source.
  const soundAnchor=hint&&CORE.recentAssociationAnchor?.(state,now)?.key===anchor?.key&&CORE.successfulAssociationAnchor?.(state,anchor,now);
  const association=soundAnchor&&CORE.ordinaryDueEligible?.(state,candidate,now)?CORE.associationContext(anchor,candidate):null;let verifiedAssociation=association&&association.kind===hint?.kind?association:null;
  if(!verifiedAssociation&&!hint&&options.reason==='new-or-ungraded'&&allow&&typeof CORE.discoveryBridge==='function')verifiedAssociation=CORE.discoveryBridge(state,source);
  if(verifiedAssociation&&CORE.associationPairSeen?.(state,verifiedAssociation.anchorKey,source.key,now))verifiedAssociation=null;
  let reason=options.reason||'legacy-derived candidate';
  if(reason==='association-review'&&!verifiedAssociation)reason='due-review';
  if(reason==='passive-revisit'&&(!allow||!CORE.passiveRevisitEligible?.(candidate,state,now)))reason=candidate?.reviews>0?(CORE.reviewPriority(candidate,now)>0?'due-review':'early-practice'):candidate?.exposures>0?'exploration-revisit':'new-or-ungraded';
  if(reason==='due-review'&&!(CORE.reviewPriority(candidate,now)>0))reason=candidate?.reviews>0?'early-practice':candidate?.exposures>0?'exploration-revisit':'new-or-ungraded';
  if(!verifiedAssociation&&allow&&reason==='passive-revisit'&&typeof CORE.passiveComparisonBridge==='function')verifiedAssociation=CORE.passiveComparisonBridge(state,source,now);
  const promptId=verifiedAssociation&&CORE.mentalComparisonPrompt?.(state,verifiedAssociation,candidate,source,now)?.id;const receipt={id:runId(),source,association:verifiedAssociation,...(promptId?{comparisonPrompt:promptId}:{}),reason,profile:options.profile||null,reviewMode:options.reviewMode||null,eligible:options.eligible??null,due:options.due??null,run,created:Date.now(),opened:false,graded:false};
  if(!rememberReceipt(receipt)){navigationQueued=false;return showError('Session storage is unavailable; no source URL was saved or sent.',raw)}
  const finish=()=>{const next=new URL('srs-review-ai.html',ROOT);next.searchParams.set('receipt',receipt.id);if(preview)next.searchParams.set('preview','1');return hardNavigate(next.href,true)};
  if(!preview){if(typeof CORE.notePresented==='function')CORE.notePresented(state,source);else state.stats.presented++;if(verifiedAssociation&&allow)CORE.noteAssociationPair?.(state,verifiedAssociation.anchorKey,source.key,now);if(revision!==null)return expandedWrite(state,revision,[]).then(finish);if(!saveState(state)){navigationQueued=false;return showError(stateError||'Learning state could not be saved; open the source manually.',raw)}}
  return finish();
 };
 const work=()=>expandedActive()?expandedRead().then(({state,revision})=>commit(state,revision)):commit(loadState());
 const result=withStateLock(work);if(result&&typeof result.then==='function')return result.then(value=>{if(!value&&!navigationCommitted){navigationQueued=false;if(!errorShown)return showError(stateError||'Review state is busy or unavailable; please choose another route.',raw)}return value});
 if(result===null&&!navigationCommitted){navigationQueued=false;if(!errorShown)return showError(stateError||'Review state is busy or unavailable; please choose another route.',raw)}return result;
}
function reviewIndependently(raw,options={}){
 if(navigationCommitted||navigationQueued)return null;
 newRun({max:options.max??getRun().max??11,preview,forced:null,studyId:null,scoped:true});
 return deliver(raw,options);
}
function navigate(raw,replace=true){if(navigationCommitted||navigationQueued)return null;const r=mapURL(raw);if(r.kind==='explicit-legacy')return hardNavigate(r.url,replace);if(r.kind==='invalid')return showError('Unsafe or invalid destination was not opened.',null);if(r.kind==='unknown-local')return showError('A legacy-derived local path is outside the audited AI graph. It was not opened automatically.',r.url);
 if(r.kind==='ai'){const path=thatPath(r.url);let run=appendTrace(path);let repeated=run.trace.filter(v=>v===path).length;if(run.trace.length>=20||repeated>2)return showError('A recursive route hit the AI safety hop limit. Choose a fresh route.',null);return hardNavigate(carry(r.url),replace)}
 if(preview)return deliver(r.url,{reason:'dry-run destination'});
 // No ARKAD calls or data transfer in the AI lane. A legacy link to ARKAD remains a terminal manual reference, not an AI backend.
 return deliver(r.url);
}
function open(raw,target,features){const r=mapURL(raw);if(r.kind==='explicit-legacy')return window.open(r.url,target,features);if(r.kind==='invalid'||r.kind==='unknown-local'){showError('That link is outside the audited AI route set.',r.url);return null}if(r.kind==='ai')return window.open(carry(r.url),target,features);if(preview){deliver(r.url,{reason:'dry-run destination'});return null}if(navigator.userActivation&&navigator.userActivation.isActive===false){navigate(r.url,true);return null}return window.open(r.url,target,features);}
function routeAssociationAllowed(){const run=getRun(),study=getStudySession(run.studyId);return !preview&&!run.forced&&(!study||study.mode==='mixed')}
function markGlobalReviewGate(share,revision){const run=getRun();if(run.max!==11||!routeAssociationAllowed()||run.scoped||!Number.isFinite(share)||share<=0||share>.65||typeof revision!=='string'||!(/^[a-f0-9]{64}$/.test(revision)))return false;run.globalReviewGate={share,revision,at:Date.now()};return putJSON(nativeSession,SESSION_KEY,run)}
async function explicitPick(entries,opts={}){try{const chosen=await selectReadOnly(state=>CORE.pickExplicit(entries,state,{...opts,association:routeAssociationAllowed()}));if(!chosen)throw Error('No eligible source in this explicit source pool.');return await deliver(chosen.url,chosen)}catch(e){return showError(String(e?.message||e),null)}}
async function registryPick(group,opts={}){try{if(!window.AllConfigFresh)throw Error('Live registry helper unavailable');const snapshot=await AllConfigFresh.load();let config=snapshot.config;const chosen=await selectReadOnly(state=>CORE.pickRegistry(config,group,state,{...opts,association:routeAssociationAllowed(),reviewGatePrior:routeAssociationAllowed()?(CORE.reviewGatePrior?.(getRun(),snapshot.revision)||0):0}));if(!chosen)throw Error('No eligible source under the configured range and current exclusions.');const confirm=await AllConfigFresh.load();if(confirm.revision!==snapshot.revision)throw Error('Registry changed while choosing. Retry against the fresh revision.');return deliver(chosen.url,chosen)}catch(e){return showError(String(e?.message||e),null)}}
function choosePath(max){const state=loadState(),v=CORE.pickVersion(max,state);if(!preview){if(CORE.noteRouteDraw)CORE.noteRouteDraw(state,Math.max(1,Math.min(11,Math.floor(Number(max)||2))),v,runId(),Date.now());else{state.versionPicks[v]=(state.versionPicks[v]||0)+1;state.recentVersions=(state.recentVersions||[]).concat(v).slice(-8);}if(!saveState(state))return null}return v;}
function choosePathLocked(max){return withStateLock(()=>{if(!expandedActive())return choosePath(max);return expandedRead().then(async ({state,revision})=>{const v=CORE.pickVersion(max,state);if(CORE.noteRouteDraw)CORE.noteRouteDraw(state,Math.max(1,Math.min(11,Math.floor(Number(max)||2))),v,runId(),Date.now());else{state.versionPicks[v]=(state.versionPicks[v]||0)+1;state.recentVersions=(state.recentVersions||[]).concat(v).slice(-8);}await expandedWrite(state,revision,[]);return v})})}
function rememberReceipt(p){const list=getJSON(nativeSession,RECEIPT_LIST_KEY,[]),ids=Array.isArray(list)?list.filter(x=>typeof x==='string'&&x!==p.id):[];ids.push(p.id);while(ids.length>32){const settled=ids.findIndex(id=>{if(id===p.id)return false;const prior=getJSON(nativeSession,RECEIPT_PREFIX+id,null);return !validPendingMode(prior)||prior.graded===true});const drop=ids.splice(settled<0?0:settled,1)[0];rawRemove(nativeSession,RECEIPT_PREFIX+drop)}return putJSON(nativeSession,RECEIPT_PREFIX+p.id,p)&&putJSON(nativeSession,RECEIPT_LIST_KEY,ids)&&putJSON(nativeSession,PENDING_KEY,p)}
function validPendingMode(p){return !!p&&typeof p.id==='string'&&/^[0-9a-z-]{8,80}$/i.test(p.id)&&!!p.run?.preview===preview}
function readPending(){const receipt=params.get('receipt');if(receipt&&!/^[0-9a-z-]{8,80}$/i.test(receipt))return null;const p=getJSON(nativeSession,receipt?RECEIPT_PREFIX+receipt:PENDING_KEY,null);return validPendingMode(p)&&(!receipt||p.id===receipt)?p:null}
function savePending(p){if(!validPendingMode(p))return false;const current=getJSON(nativeSession,PENDING_KEY,null);let ok=putJSON(nativeSession,RECEIPT_PREFIX+p.id,p);if(!current||current.id===p.id)ok=putJSON(nativeSession,PENDING_KEY,p)&&ok;return ok}
function gradeChange(s,grade,cue,topic,practice,rubric=null,answerKey){
 const p=readPending();if(!p||preview)return null;if(reconcilePendingGrade(s,p)||p.graded||!p.opened)return null;const prior=s.records[p.source.key],openedAt=p.openedAt||p.created;
 if(receiptSettled(s,p.id)||prior?.lastGradeAt>openedAt||(Number.isInteger(p.priorReviews)&&p.priorReviews!==(prior?.reviews||0))){p.graded=true;savePending(p);return null}
 const version=Number(p.run?.forced)||Number((p.run?.trace||[]).find(x=>/^all503020v\d+-ai\.html$/.test(x))?.match(/^all503020v(\d+)/)?.[1])||null;
 const now=Date.now();if(now<openedAt||now<Math.max(prior?.last||0,prior?.lastGradeAt||0,prior?.lastAvailabilityAt||0)){stateError='Device clock precedes the last recorded event; no grade was saved.';return null}
 const study=getStudySession(p.run?.studyId),scoped=!!p.run?.scoped||!!(study&&study.mode!=='mixed');
 const r=CORE.grade(s,p.source,grade,p.id,now,p.preRecall===true&&!(prior?.last>openedAt)?'delayed':'study',{recallAt:p.openedAt,priorExposureAt:p.priorExposureAt,studyId:p.run?.studyId,confidence:p.confidence,rubric,routeVersion:version,routeForced:!!p.run?.forced,routeScoped:scoped});if(!r){stateError='Grade not saved: the source is already settled, is not a stable recall item, or the graded-record limit was reached.';return null;}
 if(CORE.updatePersonalFields)CORE.updatePersonalFields(r,{cue,answerKey,topic},r.lastGradeAt);else{if(typeof cue==='string')r.cue=cue.trim().slice(0,240);if(typeof answerKey==='string')r.answerKey=answerKey.trim().slice(0,600);if(typeof topic==='string')r.topic=topic.trim().slice(0,60);}if(typeof practice==='string')r.lastPractice=practice.slice(0,40);return {p,r};
}
function finishGrade(change){settleStudy(change.p,'grade');change.p.graded=true;savePending(change.p);return change.r}
function gradePending(...args){if(expandedActive())return null;const s=loadState(),change=gradeChange(s,...args);if(!change||!saveState(s))return null;return finishGrade(change)}
function gradePendingLocked(...args){return withStateLock(()=>{if(!expandedActive())return gradePending(...args);return expandedRead().then(async ({state,revision})=>{const change=gradeChange(state,...args);if(!change)return null;await expandedWrite(state,revision,[change.r.key]);return copyExpanded(finishGrade(change))})})}
function openChange(s,preRecall=false,confidence=null){
 const p=readPending();if(!p||preview)return null;if(p.opened)return {p,write:false};const old=s.records[p.source.key],now=Date.now();if(old&&now<Math.max(old.last||0,old.lastGradeAt||0,old.lastAvailabilityAt||0)){stateError='Device clock precedes the last recorded event; no opening was recorded.';return null}if(receiptSettled(s,p.id))return null;
 const openedReceipts=s.openedReceipts||(s.openedReceipts=[]),wasOpened=openedReceipts.includes(p.id);p.priorReviews=old?.reviews||0;p.priorExposureAt=old?.last>(old?.lastGradeAt||0)?old.last:null;p.preRecall=!wasOpened&&preRecall===true&&old?.reviews>0&&now-Math.max(old.lastGradeAt||0,old.last||0)>=10*CORE.MINUTE;p.confidence=p.preRecall&&typeof confidence==='number'&&Number.isFinite(confidence)&&confidence>=0&&confidence<=1?confidence:null;
 if(!wasOpened){CORE.noteOpen(s,p.source,now);openedReceipts.push(p.id);s.openedReceipts=openedReceipts.slice(-400)}
 p.opened=true;p.openedAt=now;return {p,write:!wasOpened};
}
function finishOpen(change){savePending(change.p);return change.p.source.url}
function openPending(...args){if(expandedActive())return null;const s=loadState(),change=openChange(s,...args);if(!change||change.write&&!saveState(s))return null;return finishOpen(change)}
function openPendingLocked(...args){return withStateLock(()=>{if(!expandedActive())return openPending(...args);return expandedRead().then(async ({state,revision})=>{const change=openChange(state,...args);if(!change)return null;if(change.write)await expandedWrite(state,revision,change.p.source.gradable===false?[]:[change.p.source.key]);return finishOpen(change)})})}
function comparisonOpenChange(state){
 const p=readPending(),key=p?.association?.anchorKey;if(preview||!p||typeof key!=='string'||key===p.source?.key)return null;
 const source=CORE.identify(key),old=state.records[key],now=Date.now(),id=p.id+'-comparison';
 if(!source?.gradable||source.key!==key||!old||old.blockedUntil>now||now<Math.max(old.last||0,old.lastGradeAt||0,old.lastAvailabilityAt||0))return null;
 const opened=state.openedReceipts||(state.openedReceipts=[]);if(opened.includes(id))return null;
 const record=CORE.noteOpen(state,source,now);if(!record)return null;
 state.openedReceipts=opened.concat(id).slice(-400);return key;
}
function recordComparisonOpenLocked(){return withStateLock(()=>{
 if(!expandedActive()){const state=loadState(),key=comparisonOpenChange(state);return !!key&&saveState(state)}
 return expandedRead().then(async ({state,revision})=>{const key=comparisonOpenChange(state);if(!key)return false;await expandedWrite(state,revision,[key]);return true});
})}
function comparisonFeedbackChange(state,vote){
 const p=readPending();if(preview||!p?.opened||!p.association||!p.comparisonPrompt||p.run?.forced||p.run?.scoped||!CORE.comparisonPromptText?.(p.association.kind,p.comparisonPrompt))return false;
 return !!CORE.noteComparisonFeedback?.(state,p.association,p.source.key,p.comparisonPrompt,vote,p.id,Date.now());
}
function recordComparisonFeedbackLocked(vote){return withStateLock(()=>{
 if(!expandedActive()){const state=loadState();return comparisonFeedbackChange(state,vote)&&saveState(state)}
 return expandedRead().then(async ({state,revision})=>{if(!comparisonFeedbackChange(state,vote))return false;await expandedWrite(state,revision,[]);return true});
})}
function skipChange(s,unavailable=false){const p=readPending();if(!p||preview)return null;if(reconcilePendingGrade(s,p)||p.graded)return null;if(receiptSettled(s,p.id)){p.graded=true;savePending(p);return null}if(unavailable){if(p.source.gradable!==false){const at=Date.now();if(!CORE.markUnavailable(s,p.source,at)){const existing=s.records[p.source.key];stateError=existing&&at<Math.max(existing.last||0,existing.lastGradeAt||0,existing.lastAvailabilityAt||0)?'Device clock precedes the last recorded event; no access hold was saved.':!existing&&Object.values(s.records).filter(r=>r.reviews>0).length>=CORE.stateCapacity(s)?'Unavailable status not saved: all learning slots contain graded records. Skip this source without blocking it, or expand storage.':'Unavailable status not saved: source identity or event chronology prevented this access hold. You may skip without blocking.';return null}p.unavailableUntil=s.records[p.source.key]?.blockedUntil||0}else s.stats.unavailable++;}else{ s.stats.skipped++;if(!p.run?.forced&&typeof CORE.noteSkip==='function')CORE.noteSkip(s,p.source); }s.receipts.push(p.id);s.receipts=s.receipts.slice(-400);return p}
function finishSkip(p){p.graded=true;savePending(p);settleStudy(p,'skip');return true}
function skipPending(...args){if(expandedActive())return false;const s=loadState(),p=skipChange(s,...args);if(!p||!saveState(s))return false;return finishSkip(p)}
function skipPendingLocked(...args){return withStateLock(()=>{if(!expandedActive())return skipPending(...args);return expandedRead().then(async ({state,revision})=>{const p=skipChange(state,...args);if(!p)return false;await expandedWrite(state,revision,args[0]&&p.source.gradable!==false?[p.source.key]:[]);return finishSkip(p)})})}
window.AISRS=Object.freeze({localStorage:local,sessionStorage:session,indexedDB:db,routeURL:raw=>mapURL(raw).url,replace:raw=>navigate(raw,true),assign:raw=>navigate(raw,false),open,deliver,reviewIndependently,registryPick,explicitPick,choosePath,choosePathLocked,newRun,getRun,markGlobalReviewGate,getStudySession,activeStudySession,startStudySession,resumeRoute,readPending,savePending,loadState,loadStateAsync,saveState,updateState,withStateLock,storageMode,enableExpanded,lastStateError,recoverySnapshot,gradePending,gradePendingLocked,openPending,openPendingLocked,recordComparisonOpenLocked,recordComparisonFeedbackLocked,skipPending,skipPendingLocked,showError,preview,root:ROOT.href,version:1});
// All anchors generated after startup are normalized when clicked. No hidden navigation or network collection.
document.addEventListener('click',e=>{const a=e.target?.closest?.('a[href]');if(!a||a.hasAttribute('download')||a.getAttribute('href')?.startsWith('#'))return;const r=mapURL(a.href);if(r.kind==='ai'){a.href=carry(r.url)}else if(r.kind==='unknown-local'){e.preventDefault();showError('That local path was not audited for AI routing.',r.url)}},true);
})();
