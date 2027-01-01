/* All AI clones execute this before legacy-derived scripts; no prototype/global patches. */
(function(){'use strict';
const CORE=window.SRSCore, MAP=window.SRS_ROUTE_MAP, SCRIPT=document.currentScript.src, ROOT=new URL('../',SCRIPT), ROOT_PATH=ROOT.pathname, PREFIX='srs-ai-v1:', STATE_KEY=PREFIX+'learning', SESSION_KEY=PREFIX+'run', PENDING_KEY=PREFIX+'pending';
const params=new URLSearchParams(location.search), preview=params.get('preview')==='1';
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
let realDB=null;try{realDB=window.indexedDB}catch{}
const db=preview||!realDB?null:{open(name,...v){return realDB.open(PREFIX+'db:'+String(name),...v)},deleteDatabase(name){return realDB.deleteDatabase(PREFIX+'db:'+String(name))},cmp(...a){return realDB.cmp(...a)},async databases(){if(!realDB.databases)return [];return (await realDB.databases()).filter(x=>x.name?.startsWith(PREFIX+'db:')).map(x=>({...x,name:x.name.slice((PREFIX+'db:').length)}))}};
function loadState(){return CORE.sanitizeState(getJSON(nativeLocal,STATE_KEY,CORE.newState()))}
function saveState(s){if(preview)return false;return putJSON(nativeLocal,STATE_KEY,CORE.sanitizeState(s))}
function runId(){try{return crypto.randomUUID()}catch{return String(Date.now())+'-'+CORE.randomInt(0x100000000)}}
function newRun(opts={}){const run={id:runId(),started:Date.now(),trace:[],max:Math.max(1,Math.min(11,Math.floor(Number(opts.max)||2))),preview:!!opts.preview,forced:opts.forced??null,nextMode:opts.nextMode??'adaptive'};putJSON(nativeSession,SESSION_KEY,run);return run}
function getRun(){let r=getJSON(nativeSession,SESSION_KEY,null);if(!r||!Array.isArray(r.trace)||Date.now()-r.started>20*60*1000||r.preview!==preview)r=newRun({max:params.get('max')||11,preview});return r;}
function appendTrace(label){const r=getRun();r.trace.push(String(label).slice(0,220));r.trace=r.trace.slice(-24);putJSON(nativeSession,SESSION_KEY,r);return r}
function thatPath(u){try{return new URL(u,location.href).pathname.slice(ROOT_PATH.length)}catch{return ''}}
function mapURL(raw){try{return CORE.routeLocal(raw,MAP,location.href,ROOT_PATH)}catch{return {kind:'invalid',url:null}}}
function carry(u){const v=new URL(u);if(preview)v.searchParams.set('preview','1');if(v.pathname.endsWith('/all503020-scheduler-ai.html')&&!v.searchParams.has('entry'))v.searchParams.set('recursive','1');return v.href}
let navigationCommitted=false;
function hardNavigate(u,replace=true){if(navigationCommitted)return null;navigationCommitted=true;if(replace)location.replace(u);else location.assign(u);return u;}
function showError(message,raw){const render=()=>{const box=document.createElement('main');box.setAttribute('role','alert');box.style.cssText='max-width:32rem;margin:10vh auto;padding:1rem;line-height:1.6;font:1rem system-ui;color:#e6edf3;background:#0d1117';const h=document.createElement('h1');h.textContent='AI route paused';const p=document.createElement('p');p.textContent=message;const a=document.createElement('a');a.href=new URL('all503020-scheduler-ai.html?max=11&mode=ai',ROOT).href;a.textContent='Choose another AI route';a.style.color='#58a6ff';box.append(h,p,a);if(raw){const dest=new URL(raw,location.href);if(dest.protocol==='https:'||dest.protocol==='http:'){const br=document.createElement('p'),l=document.createElement('a');l.href=dest.href;l.rel='noopener noreferrer';l.textContent='Open original manually';l.style.color='#58a6ff';br.append(l);box.append(br)}}document.body.replaceChildren(box);};if(document.body)render();else document.addEventListener('DOMContentLoaded',render,{once:true});return null;}
function deliver(raw,options={}){if(navigationCommitted)return null;const source=CORE.identify(raw,location.href);if(!source){return showError('This destination cannot be retained safely. No learning record was created.',raw)}
 const run=appendTrace('terminal: '+source.kind);const state=loadState();const item=state.records[source.key];const receipt={id:runId(),source,reason:options.reason||'legacy-derived candidate',profile:options.profile||null,reviewMode:options.reviewMode||null,eligible:options.eligible??null,due:options.due??null,run,created:Date.now(),opened:false,graded:false};
 // Explicit preview still uses per-tab ephemeral routing metadata, never learner state.
 if(!putJSON(nativeSession,PENDING_KEY,receipt))return showError('Session storage is unavailable; no source URL was saved or sent.',raw);
 if(!preview){state.stats.presented++;saveState(state)}
 return hardNavigate(new URL('srs-review-ai.html'+(preview?'?preview=1':''),ROOT).href,true);}
function navigate(raw,replace=true){if(navigationCommitted)return null;const r=mapURL(raw);if(r.kind==='explicit-legacy')return hardNavigate(r.url,replace);if(r.kind==='invalid')return showError('Unsafe or invalid destination was not opened.',null);if(r.kind==='unknown-local')return showError('A legacy-derived local path is outside the audited AI graph. It was not opened automatically.',r.url);
 if(r.kind==='ai'){const path=thatPath(r.url);let run=appendTrace(path);let repeated=run.trace.filter(v=>v===path).length;if(run.trace.length>=20||repeated>2)return showError('A recursive route hit the AI safety hop limit. Choose a fresh route.',null);return hardNavigate(carry(r.url),replace)}
 if(preview)return deliver(r.url,{reason:'dry-run destination'});
 // No ARKAD calls or data transfer in the AI lane. A legacy link to ARKAD remains a terminal manual reference, not an AI backend.
 return deliver(r.url);
}
function open(raw,target,features){const r=mapURL(raw);if(r.kind==='explicit-legacy')return window.open(r.url,target,features);if(r.kind==='invalid'||r.kind==='unknown-local'){showError('That link is outside the audited AI route set.',r.url);return null}if(r.kind==='ai')return window.open(carry(r.url),target,features);if(preview){deliver(r.url,{reason:'dry-run destination'});return null}if(navigator.userActivation&&navigator.userActivation.isActive===false){navigate(r.url,true);return null}return window.open(r.url,target,features);}
async function registryPick(group,opts={}){try{if(!window.AllConfigFresh)throw Error('Live registry helper unavailable');const snapshot=await AllConfigFresh.load();let config=snapshot.config;const state=loadState();const chosen=CORE.pickRegistry(config,group,state,opts);if(!chosen)throw Error('No eligible source under the configured range and current exclusions.');const confirm=await AllConfigFresh.load();if(confirm.revision!==snapshot.revision)throw Error('Registry changed while choosing. Retry against the fresh revision.');return deliver(chosen.url,chosen)}catch(e){return showError(String(e?.message||e),null)}}
function choosePath(max){const state=loadState();const v=CORE.pickVersion(max,state);if(!preview){state.versionPicks[v]=(state.versionPicks[v]||0)+1;saveState(state)}return v;}
function readPending(){return getJSON(nativeSession,PENDING_KEY,null)}
function savePending(p){return putJSON(nativeSession,PENDING_KEY,p)}
function gradePending(grade,cue){const p=readPending();if(!p||preview||p.graded||!p.opened)return null;const s=loadState(),r=CORE.grade(s,p.source,grade,p.id,Date.now(),p.preRecall===true?'delayed':'study');if(!r)return null;if(typeof cue==='string')r.cue=cue.trim().slice(0,240);if(!saveState(s))return null;p.graded=true;savePending(p);return r;}
function openPending(preRecall=false){const p=readPending();if(!p||preview)return null;if(!p.opened){let s=loadState();const old=s.records[p.source.key];p.preRecall=preRecall===true&&old?.reviews>0&&Date.now()-(old.lastGradeAt||old.last)>=10*CORE.MINUTE;CORE.noteOpen(s,p.source);if(!saveState(s))return null;p.opened=true;savePending(p);}return p.source.url;}
function skipPending(unavailable=false){const p=readPending();if(p&&!preview&&!p.graded){let s=loadState();if(unavailable)CORE.markUnavailable(s,p.source);else s.stats.skipped++;saveState(s);p.graded=true;savePending(p);}return null;}
window.AISRS=Object.freeze({localStorage:local,sessionStorage:session,indexedDB:db,routeURL:raw=>mapURL(raw).url,replace:raw=>navigate(raw,true),assign:raw=>navigate(raw,false),open,deliver,registryPick,choosePath,newRun,getRun,readPending,savePending,loadState,saveState,gradePending,openPending,skipPending,showError,preview,root:ROOT.href,version:1});
// All anchors generated after startup are normalized when clicked. No hidden navigation or network collection.
document.addEventListener('click',e=>{const a=e.target?.closest?.('a[href]');if(!a||a.hasAttribute('download')||a.getAttribute('href')?.startsWith('#'))return;const r=mapURL(a.href);if(r.kind==='ai'){a.href=carry(r.url)}else if(r.kind==='unknown-local'){e.preventDefault();showError('That local path was not audited for AI routing.',r.url)}},true);
})();
