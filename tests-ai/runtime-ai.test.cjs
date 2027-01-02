const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..'),origin='https://sktoushi.github.io/su/';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
class Store{constructor(items=[]){this.map=new Map(items)}get length(){return this.map.size}getItem(k){return this.map.get(String(k))??null}setItem(k,v){this.map.set(String(k),String(v))}removeItem(k){this.map.delete(String(k))}key(i){return [...this.map.keys()][i]??null}clear(){this.map.clear()}}
function page(pathname,local=new Store(),session=new Store(),extras={}){
 const location=new URL(pathname,origin),moves=[],handles={};location.replace=u=>moves.push(String(u));location.assign=location.replace;
 const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',addEventListener:(name,fn)=>handles[name]=fn};
 const sandbox={URL,URLSearchParams,Date,Math,Map,Set,Proxy,console,location,document:doc,crypto:webcrypto,localStorage:local,sessionStorage:session,navigator:{},indexedDB:{open:n=>n,deleteDatabase:n=>n},...extras};
 sandbox.window=sandbox; const context=vm.createContext(sandbox);
 const exec=(code)=>vm.runInContext(code,context);
 return {exec,context,moves,local,session,handles}
}
function boot(p){p.exec(read('common/srs-engine-ai.js'));p.exec(read('common/srs-route-map-ai.js'));p.exec(read('common/srs-router-ai.js'));return p.context.AISRS}
test('route guard and isolated storage in simulated page context',()=>{let p=page('allv3-ai.html',new Store([['legacy','intact']]));let a=boot(p);a.localStorage.setItem('history','ai');assert.equal(p.local.getItem('history'),null);assert.equal(a.localStorage.getItem('history'),'ai');assert.equal(a.indexedDB.open('deck'),'srs-ai-v1:db:deck');a.localStorage.clear();assert.equal(p.local.getItem('legacy'),'intact');assert.equal(a.localStorage.getItem('history'),null);});
test('nested automatic navigation targets AI counterpart; only first navigation wins',()=>{let p=page('all503020v3-ai.html');let a=boot(p);a.newRun({max:11});a.replace('allv-2x-12.html?x=1');a.replace('allv1.html');assert.deepEqual(p.moves,[origin+'allv-2x-12-ai.html?x=1'])});
test('preview does not write local learner or cloned caches; explicit run still transports safe receipt',()=>{let p=page('allv3-ai.html?preview=1');let a=boot(p);a.localStorage.setItem('history','trace');a.newRun({max:11,preview:true});a.deliver('https://github.com/sktoushi/stash12/issues/1');assert.equal(p.local.length,0);assert.equal(new URL(p.moves[0]).pathname,'/su/srs-review-ai.html');assert.equal(new URL(p.moves[0]).searchParams.get('preview'),'1');assert(a.readPending().source.key.endsWith('/1'));assert.equal(a.openPending(),null);assert.equal(a.gradePending('good'),null)});
test('cross-page receipt is explicit, grade idempotent, normal legacy storage untouched',()=>{const local=new Store([['legacy','unchanged']]),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p);a.newRun({max:11});a.deliver('https://github.com/sktoushi/stash12/issues/1');assert.equal(new URL(p.moves[0]).pathname,'/su/srs-review-ai.html');p=page('srs-review-ai.html',local,session);a=boot(p);assert.equal(a.gradePending('good'),null);assert(a.openPending().endsWith('/1'));assert(a.gradePending('good','cue'));assert.equal(a.gradePending('easy'),null);assert.equal(a.loadState().stats.graded,1);assert.equal(local.getItem('legacy'),'unchanged');});
test('root preview force works without storing telemetry; force works even when local storage write fails',()=>{let p=page('all503020-scheduler.html?mode=ai&max=11&preview=1');p.exec(read('common/srs-lane-router-ai.js'));assert.equal(p.local.length,0);assert(p.moves[0].includes('mode=ai'));assert(p.moves[0].includes('preview=1'));p=page('all503020-scheduler.html?mode=ai',new Store());Object.defineProperty(p.context,'localStorage',{get(){throw Error('No storage')}});p.exec(read('common/srs-lane-router-ai.js'));assert.equal(p.context.__SRS_AI_SELECTED__,true);assert(p.moves[0].includes('scheduler-ai'))});
test('forced legacy explicit route is not intercepted',()=>{let p=page('srs-review-ai.html');let a=boot(p);a.replace('all503020-scheduler.html?max=11&mode=legacy');assert.deepEqual(p.moves,[origin+'all503020-scheduler.html?max=11&mode=legacy'])});
const registry=read('config/all.json');
function fullPage(pathname,local=new Store(),session=new Store()){
 const els=new Map(),doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',readyState:'complete',body:{replaceChildren(){throw Error('unexpected safety pause')}},addEventListener(){},getElementById(id){if(!els.has(id))els.set(id,{textContent:'',hidden:false,href:'',classList:{add(){}}});return els.get(id)}};
 const p=page(pathname,local,session,{document:doc,TextEncoder,Response,AbortController,setTimeout,clearTimeout,fetch:async u=>{assert(String(u).includes('/config/all.json'));return new Response(registry,{status:200})},console:{log(){},warn(){},error(){}}});
 p.context.window=p.context;return p;
}
function actualScripts(p,filename){const html=read(filename),scriptRE=/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi;for(const m of html.matchAll(scriptRE)){const src=m[1].match(/\bsrc=["']([^"']+)["']/);if(src){const url=new URL(src[1],origin);if(url.origin==='https://sktoushi.github.io'){p.context.document.currentScript={src:url.href};p.exec(read(url.pathname.slice(4)))}}else if(m[2].trim())p.exec(m[2])}}
async function awaitMove(p){for(let i=0;i<120&&!p.moves.length;i++)await new Promise(r=>setTimeout(r,10));return p.moves[0]}
test('all eleven forced entry scheduler parameters execute the actual routing script',async()=>{for(let n=1;n<=11;n++){const p=fullPage('all503020-scheduler-ai.html?max=11&mode=ai&entry=1&version='+n+'&preview=1');actualScripts(p,'all503020-scheduler-ai.html');const target=await awaitMove(p);assert(target, 'version '+n);assert.equal(new URL(target).pathname,'/su/all503020v'+n+'-ai.html');assert(new URL(target).searchParams.has('preview'));assert.equal(p.local.length,0)}});
test('actual first-tier route scripts 1–11 reach an AI route or guarded external terminal',async()=>{for(let n=1;n<=11;n++){const fname='all503020v'+n+'-ai.html',p=fullPage(fname+'?preview=1');actualScripts(p,fname);const target=await awaitMove(p);assert(target,'version '+n+' did not navigate');const url=new URL(target);assert.equal(url.origin,'https://sktoushi.github.io');assert.match(url.pathname,/-ai\.html$/);assert.equal(url.searchParams.get('preview'),'1');assert.equal(p.local.length,0);if(url.pathname.includes('srs-review-ai'))assert(p.context.AISRS.readPending().source.url)}})
test('known card with a real pre-open attempt is stored as delayed evidence; ignored checkbox is study evidence',()=>{const local=new Store(),session=new Store(),src='https://github.com/sktoushi/stash12/issues/7';let p=page('allv3-ai.html',local,session),a=boot(p);a.newRun({max:11});a.deliver(src);p=page('srs-review-ai.html',local,session);a=boot(p);a.openPending(true);let first=a.gradePending('good');assert.equal(first.lastEvidence,'study');const saved=a.loadState(),r=saved.records[src];r.lastGradeAt=Date.now()-C_MINUTES(20);r.last=r.lastGradeAt;r.due=Date.now()-1;a.saveState(saved);p=page('allv3-ai.html',local,session);a=boot(p);a.newRun({max:11});a.deliver(src);p=page('srs-review-ai.html',local,session);a=boot(p);a.openPending(true);let second=a.gradePending('good');assert.equal(second.lastEvidence,'delayed');assert.equal(a.loadState().stats.delayedSuccesses,1)});
function C_MINUTES(x){return x*60000}
test('preview IndexedDB creates ephemeral stores, supports get/put/index/cursor and never calls native IndexedDB',async()=>{
 let nativeCalls=0;const p=page('allrecent100-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone,indexedDB:{open(){nativeCalls++;throw Error('must not touch native DB')}}}),a=boot(p),req=a.indexedDB.open('settings',1);
 req.onupgradeneeded=e=>{const db=e.target.result;db.createObjectStore('prefs');const cards=db.createObjectStore('cards',{keyPath:'id'});cards.createIndex('tag','tag')};
 const result=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 const db=await result(req),tx=db.transaction(['prefs','cards'],'readwrite'),prefs=tx.objectStore('prefs'),cards=tx.objectStore('cards');
 await result(prefs.put(10,'minutes'));assert.equal(await result(db.transaction('prefs').objectStore('prefs').get('minutes')),10);
 await result(cards.put({id:'a',tag:'lang'}));await result(cards.put({id:'b',tag:'other'}));
 assert.equal((await result(db.transaction('cards').objectStore('cards').index('tag').get('lang'))).id,'a');
 const cursorReq=db.transaction('cards').objectStore('cards').openCursor(),keys=[];await new Promise((res,rej)=>{cursorReq.onsuccess=()=>{const cur=cursorReq.result;if(cur){keys.push(cur.key);cur.continue()}else res()};cursorReq.onerror=()=>rej(cursorReq.error)});
 assert.deepEqual(keys,['a','b']);assert.equal(nativeCalls,0);assert.equal(p.local.length,0);
 const p2=page('allrecent100-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone});const a2=boot(p2);assert.equal((await a2.indexedDB.databases()).length,0);
});

test('history back can resume the exact prior receipt after another review is presented',()=>{const local=new Store(),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p);a.newRun({max:11});a.deliver('https://github.com/sktoushi/stash12/issues/1');const first=p.moves[0];p=page(first,local,session);a=boot(p);assert(a.openPending().endsWith('/1'));assert(a.gradePending('good'));p=page('allv3-ai.html',local,session);a=boot(p);a.newRun({max:11});a.deliver('https://github.com/sktoushi/stash12/issues/2');const second=p.moves[0];assert.notEqual(first,second);p=page(first,local,session);a=boot(p);assert(a.readPending().source.key.endsWith('/1'));assert.equal(a.gradePending('easy'),null);p=page(second,local,session);a=boot(p);assert(a.readPending().source.key.endsWith('/2'));assert.equal(a.readPending().graded,false)});
test('guided handoff validates live registry and never passes private prose',async()=>{const raw='https://github.com/sktoushi/stash12/issues/1';const p=fullPage('srs-guided-ai.html#'+new URLSearchParams({source:raw}));p.context.history={replaceState(){p.context.location.hash=''}};actualScripts(p,'srs-guided-ai.html');const target=await awaitMove(p);assert(target&&new URL(target).pathname==='/su/srs-review-ai.html');const r=p.context.AISRS.readPending();assert.equal(r.source.key,raw);assert.equal(r.reason,'arkad-guided');assert(!target.includes('stash12'));const bad=fullPage('srs-guided-ai.html#'+new URLSearchParams({source:'https://github.com/sktoushi/stash12/issues/99999999'}));bad.context.history={replaceState(){bad.context.location.hash=''}};actualScripts(bad,'srs-guided-ai.html');await new Promise(r=>setTimeout(r,40));assert.equal(bad.moves.length,0);assert.match(bad.context.document.getElementById('status').textContent,/configured registry/)});
test('recent AI routes use current configured ranges and do not force a modal or IDB setup',async()=>{for(const f of ['allrecent-ai.html','allrecent100-ai.html']){const p=fullPage(f+'?preview=1');actualScripts(p,f);const target=await awaitMove(p);assert(target&&new URL(target).pathname==='/su/srs-review-ai.html');assert.equal(p.local.length,0);const pending=p.context.AISRS.readPending();assert(pending.source.key.startsWith('https://github.com/'));assert.equal(p.context.SRSCore.contains(p.context.SRSCore.rangeList(JSON.parse(registry)),pending.source.key),true)}});
test('optional visual break chooses only accredited img10+ destinations and stays ungraded in preview',async()=>{for(let i=0;i<12;i++){const name='all503020v10-ai.html',p=fullPage(name+'?intent=break&preview=1');actualScripts(p,name);const url=await awaitMove(p);assert(url.includes('srs-review-ai.html'));const r=p.context.AISRS.readPending();assert.match(r.source.url,/^https:\/\/[a-z\d-]+\.github\.io\/img(?:[1-9]\d+)\/all\.html$/);assert.equal(r.source.gradable,false);assert.equal(p.local.length,0)}});
function serialLock(){let chain=Promise.resolve();return {request(_key,_opts,fn){const p=chain.then(async()=>{await new Promise(r=>setTimeout(r,2));return fn()});chain=p.catch(()=>{});return p}}}
test('two tabs serialize presentation, opening, and explicit grades without losing either source',async()=>{
 const local=new Store(),locks=serialLock(),aSession=new Store(),bSession=new Store();
 let p=page('allv3-ai.html',local,aSession,{navigator:{locks}}),q=page('allv3-ai.html',local,bSession,{navigator:{locks}}),a=boot(p),b=boot(q);a.newRun({max:11});b.newRun({max:11});
 await Promise.all([a.deliver('https://github.com/sktoushi/stash12/issues/1'),b.deliver('https://github.com/sktoushi/stash12/issues/2')]);
 assert.equal(a.loadState().stats.presented,2);
 p=page(p.moves[0],local,aSession,{navigator:{locks}});q=page(q.moves[0],local,bSession,{navigator:{locks}});a=boot(p);b=boot(q);
 await Promise.all([a.openPendingLocked(),b.openPendingLocked()]);assert.equal(a.loadState().stats.opened,2);
 const grades=await Promise.all([a.gradePendingLocked('good'),b.gradePendingLocked('hard')]);assert(grades.every(Boolean));assert.equal(a.loadState().stats.graded,2);
});
test('copied receipt cannot double-count opening, grading or skipping across tabs',async()=>{
 const local=new Store(),locks=serialLock(),session=new Store();let p=page('allv3-ai.html',local,session,{navigator:{locks}}),a=boot(p);await a.deliver('https://github.com/sktoushi/stash12/issues/1');
 const duplicate=new Store([...session.map]);let q=page(p.moves[0],local,duplicate,{navigator:{locks}});p=page(p.moves[0],local,session,{navigator:{locks}});a=boot(p);let b=boot(q);
 await Promise.all([a.openPendingLocked(),b.openPendingLocked()]);assert.equal(a.loadState().stats.opened,1);
 const grades=await Promise.all([a.gradePendingLocked('good'),b.gradePendingLocked('easy')]);assert.equal(grades.filter(Boolean).length,1);assert.equal(a.loadState().stats.graded,1);assert.equal(await b.skipPendingLocked(false),false);
});
test('preference and grade read-modify-write do not overwrite one another',async()=>{
 const local=new Store(),locks=serialLock(),session=new Store();let p=page('allv3-ai.html',local,session,{navigator:{locks}}),a=boot(p);await a.deliver('https://github.com/sktoushi/stash12/issues/1');p=page(p.moves[0],local,session,{navigator:{locks}});a=boot(p);await a.openPendingLocked();const q=page('srs-dashboard-ai.html',local,new Store(),{navigator:{locks}}),b=boot(q);const result=await Promise.all([a.gradePendingLocked('good'),b.updateState(s=>{s.prefs.reviewShare=.7;return s})]);assert(result.every(Boolean));assert.equal(a.loadState().prefs.reviewShare,.7);assert.equal(a.loadState().stats.graded,1)
});
test('confidence is frozen before reveal and preserved only for actual delayed self-rating',()=>{
 const local=new Store(),session=new Store(),src='https://github.com/sktoushi/stash12/issues/7';let p=page('allv3-ai.html',local,session),a=boot(p);a.deliver(src);p=page('srs-review-ai.html',local,session);a=boot(p);a.openPending(true,.9);a.gradePending('good','','','discover',3);assert.equal(a.loadState().events.at(-1).confidence,null);const s=a.loadState();s.records[src].lastGradeAt=Date.now()-20*60000;s.records[src].last=s.records[src].lastGradeAt;a.saveState(s);
 p=page('allv3-ai.html',local,session);a=boot(p);a.deliver(src);p=page('srs-review-ai.html',local,session);a=boot(p);a.openPending(true,.75);a.openPending(true,.25);assert.equal(a.readPending().confidence,.75);a.gradePending('hard','','','contrast',1);const e=a.loadState().events.at(-1);assert.equal(e.evidence,'delayed');assert.equal(e.confidence,.75);assert.equal(e.rubric,1)
});
test('expanded migration is opt-in, exact, durable and does not overwrite the old local snapshot',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),memPage=page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone});const mem=boot(memPage).indexedDB;
 const local=new Store(),locks=serialLock(),session=new Store(),extras={setTimeout,structuredClone,indexedDB:mem,navigator:{locks},SRSStorage:Storage};
 let p=page('srs-dashboard-ai.html',local,session,extras),a=boot(p);const initial=a.loadState();const u=p.context.SRSCore.identify('https://github.com/acme/stash1/issues/1');p.context.SRSCore.grade(initial,u,'good','fixture-1',Date.now(),'study');assert.equal(a.saveState(initial),true);const old=local.getItem('srs-ai-v1:learning');
 const activated=await a.enableExpanded();assert.equal(activated.ok,true);assert.equal(a.storageMode(),'expanded');const migrated=await a.loadStateAsync();assert.equal(migrated.capacity,50000);assert.equal(migrated.stats.graded,1);assert.equal(local.getItem('srs-ai-v1:learning'),old);assert.equal(a.saveState(initial),false);
 p=page('allv3-ai.html',local,session,extras);a=boot(p);await a.deliver('https://github.com/acme/stash1/issues/2');p=page(p.moves[0],local,session,extras);a=boot(p);assert(await a.openPendingLocked());assert(await a.gradePendingLocked('hard'));assert.equal((await a.loadStateAsync()).stats.graded,2);assert.equal(local.getItem('srs-ai-v1:learning'),old);
 const v=await Storage.load(mem,'srs-ai-v1:db:learning-expanded-v1');const next=v.state;next.prefs.reviewShare=.7;assert.equal(await Storage.save(mem,'srs-ai-v1:db:learning-expanded-v1',next,v.revision),v.revision+1);await assert.rejects(()=>Storage.save(mem,'srs-ai-v1:db:learning-expanded-v1',next,v.revision),/changed in another tab/);
 assert.equal((await a.loadStateAsync()).prefs.reviewShare,.7);
});
test('preview and missing cross-tab locks never activate persistent expanded storage',async()=>{let opens=0;const local=new Store(),fake={open(){opens++;throw Error('unexpected')}};for(const path of ['srs-dashboard-ai.html?preview=1','srs-dashboard-ai.html']){const p=page(path,local,new Store(),{indexedDB:fake}),a=boot(p);const result=await a.enableExpanded();assert.equal(result.ok,false)}assert.equal(opens,0);assert.equal(local.getItem('srs-ai-v1:learning-storage-mode'),null)});
test('expanded storage rejects incomplete changed-key updates and retains every old record on incremental write',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),C=require('../common/srs-engine-ai.js'),p=page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone}),idb=boot(p).indexedDB,name='delta-fixture',t=1700000000000,s=C.newState();const first=C.identify('https://example.invalid/fixture/1');C.grade(s,first,'good','one',t,'study');await Storage.activate(idb,name,s);const loaded=await Storage.load(idb,name),second=C.identify('https://example.invalid/fixture/2');C.grade(loaded.state,second,'hard','two',t+1,'study');await assert.rejects(()=>Storage.save(idb,name,loaded.state,loaded.revision,[]),/record count changed|grade receipt missing/);let verified=await Storage.load(idb,name);assert.equal(verified.revision,loaded.revision);assert.equal(Object.keys(verified.state.records).length,1);await Storage.save(idb,name,loaded.state,loaded.revision,[second.key]);verified=await Storage.load(idb,name);assert.equal(verified.state.records[first.key].lastGrade,'good');assert.equal(verified.state.records[second.key].lastGrade,'hard');assert.equal(verified.state.stats.graded,2);verified.state.prefs.reviewShare=.7;await Storage.save(idb,name,verified.state,verified.revision,[]);const done=await Storage.load(idb,name);assert.equal(done.state.prefs.reviewShare,.7);assert.equal(Object.keys(done.state.records).length,2)
});
test('a focused archive session preserves max through receipts and only increments after real grade/skip settlement',()=>{const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p);const study=a.startStudySession(5,'mixed',3);assert(study?.id);a.newRun({max:11,studyId:study.id});assert.equal(a.getRun().max,3);a.deliver('https://github.com/sktoushi/stash12/issues/1');p=page(p.moves[0],local,session);a=boot(p);assert.equal(a.readPending().run.studyId,study.id);assert.equal(a.getStudySession(study.id).completed,0);a.openPending();assert.equal(a.getStudySession(study.id).completed,0);assert(a.gradePending('good'));assert.equal(a.getStudySession(study.id).completed,1);assert.equal(a.gradePending('easy'),null);assert.equal(a.getStudySession(study.id).completed,1);p=page('allv3-ai.html',local,session);a=boot(p);a.newRun({max:11,studyId:study.id});a.deliver('https://github.com/sktoushi/stash12/issues/2');p=page(p.moves[0],local,session);a=boot(p);assert(a.skipPending());assert.equal(a.getStudySession(study.id).skipped,1);assert.equal(a.getStudySession(study.id).completed,1)});
test('actual due-only scheduler selects an exact known due record and stops honestly when exhausted',async()=>{const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p);let s=a.loadState(),u=p.context.SRSCore.identify('https://example.invalid/reading/lesson');const n=Date.now()-2*86400000;p.context.SRSCore.grade(s,u,'good','known',n,'study');a.saveState(s);const study=a.startStudySession(5,'due',3);p=fullPage('all503020-scheduler-ai.html?mode=ai&entry=1&study='+study.id,local,session);actualScripts(p,'all503020-scheduler-ai.html');const moved=await awaitMove(p);assert(moved.includes('srs-review-ai'));assert.equal(p.context.AISRS.readPending().source.key,u.key);assert.equal(p.context.AISRS.readPending().run.max,3);
 const emptyLocal=new Store(),emptySession=new Store();p=page('srs-dashboard-ai.html',emptyLocal,emptySession);a=boot(p);const empty=a.startStudySession(5,'due',3);p=fullPage('all503020-scheduler-ai.html?mode=ai&entry=1&study='+empty.id,emptyLocal,emptySession);actualScripts(p,'all503020-scheduler-ai.html');await new Promise(r=>setTimeout(r,50));assert.equal(p.moves.length,0);assert.match(p.context.document.getElementById('status').textContent,/No eligible due records/)});
test('return link from a deep practice route keeps active session and max without counting deck practice',()=>{const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p);const study=a.startStudySession(10,'mixed',7);a.newRun({studyId:study.id,max:11});p=page('flashcards-ai.html?target=fixture.csv',local,session);a=boot(p);const u=new URL(a.resumeRoute());assert.equal(u.searchParams.get('max'),'7');assert.equal(u.searchParams.get('study'),study.id);assert.equal(a.getStudySession(study.id).completed,0)});
test('topic-focused session keeps its private label in tab state and selects only exact labeled due source',async()=>{const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState();const n=Date.now()-2*86400000;for(const [i,t] of [[1,'risk'],[2,'management']]){const u=p.context.SRSCore.identify('https://github.com/a/stash1/issues/'+i),r=p.context.SRSCore.grade(s,u,'good','topic'+i,n,'study');r.topic=t;}a.saveState(s);const study=a.startStudySession(5,'topic',11,'management');assert(study.id);p=fullPage('all503020-scheduler-ai.html?mode=ai&entry=1&study='+study.id,local,session);actualScripts(p,'all503020-scheduler-ai.html');const moved=await awaitMove(p);assert(moved.includes('srs-review-ai'));assert(!moved.includes('management'));assert.equal(p.context.AISRS.readPending().source.key,'https://github.com/a/stash1/issues/2')});
test('malformed local snapshot is surfaced and never overwritten by a normal grade or draw; preview remains read-only',()=>{const key='srs-ai-v1:learning',raw='{invalid JSON',local=new Store([[key,raw]]),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p);assert.throws(()=>a.loadState(),/not valid JSON/);assert.equal(a.recoverySnapshot(),raw);assert.equal(a.choosePathLocked(3),null);assert.match(a.lastStateError(),/not valid JSON/);assert.equal(local.getItem(key),raw);p=page('allv3-ai.html?preview=1',local,new Store());a=boot(p);assert.equal(a.loadState().stats.graded,0);assert.equal(local.getItem(key),raw)});
test('a valid-looking snapshot with invalid graded records is blocked instead of pruned',()=>{const raw=JSON.stringify({version:1,records:{'https://example.invalid/lesson':{reviews:2,last:'invalid',due:1000}}}),local=new Store([['srs-ai-v1:learning',raw]]),a=boot(page('srs-dashboard-ai.html',local));assert.throws(()=>a.loadState(),/graded records/);assert.equal(a.recoverySnapshot(),raw)});

test('optional answer key is written only with the explicit grade, without appearing in the route receipt',()=>{
 const local=new Store(),session=new Store(),source='https://github.com/example/notes/issues/2';
 let p=page('allv3-ai.html',local,session),a=boot(p);a.newRun({max:11});a.deliver(source);
 p=page(p.moves[0],local,session);a=boot(p);assert.equal(a.gradePending('good','Cue','topic','discover',null,'private fixture answer'),null);
 assert(![...session.map.values()].some(v=>v.includes('private fixture answer')));
 assert(a.openPending());let result=a.gradePending('good','Cue','topic','discover',null,'private fixture answer');
 assert.equal(result.answerKey,'private fixture answer');assert.equal(a.loadState().records[source].answerKey,'private fixture answer');
 assert(![...session.map.values()].some(v=>v.includes('private fixture answer')));
 assert.equal(a.gradePending('good','Cue','topic','discover',null,'different answer'),null);assert.equal(a.loadState().records[source].answerKey,'private fixture answer');
 p=page('allv3-ai.html',local,session);a=boot(p);a.deliver(source);p=page(p.moves[0],local,session);a=boot(p);assert(a.openPending());assert(a.gradePending('hard','Cue','topic','discover',null,''));assert.equal(a.loadState().records[source].answerKey,'');
});
test('review answer key starts hidden and is populated only by source-open handling',()=>{
 const html=read('srs-review-ai.html');assert.match(html,/<details id="answer-key-details" hidden>/);assert.match(html,/let keyInitialized=false;const enable=\(\)=>\{[\s\S]*?\$\('answer-key'\)\.value=r\?\.answerKey\|\|''[\s\S]*?\$\('answer-key-details'\)\.hidden=false/);
 assert.match(html,/null,\$\('answer-key'\)\.value\)/);
});
test('quota failure in path selection cannot silently count an unsaved route',()=>{
 const local=new Store();local.setItem=()=>{throw Error('quota')};const p=page('all503020-scheduler-ai.html',local,new Store());const a=boot(p);assert.equal(a.choosePath(11),null);assert.match(a.lastStateError(),/storage could not save/);assert.equal(local.length,0);
});
test('paused session resumes most recent valid unfinished tab session, excluding completed and preview states',()=>{
 const session=new Store(),local=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p);
 assert.equal(a.activeStudySession(),null);
 const first=a.startStudySession(10,'mixed',3);assert.equal(a.activeStudySession().id,first.id);
 const second=a.startStudySession(5,'topic',7,'Synthetic');assert.equal(a.activeStudySession().id,second.id);
 a.newRun({max:7,studyId:second.id});assert.equal(a.activeStudySession().id,second.id);
 p=page('srs-dashboard-ai.html?preview=1',local,session);a=boot(p);assert.equal(a.activeStudySession(),null);
 p=page('srs-dashboard-ai.html',local,session);a=boot(p);assert.equal(a.activeStudySession().id,second.id);
 const exactKey=[...session.map.keys()].find(k=>k.endsWith(second.id));assert(exactKey);
 const completed=JSON.parse(session.getItem(exactKey));completed.completed=completed.goal;session.setItem(exactKey,JSON.stringify(completed));
 assert.equal(a.activeStudySession().id,first.id);
});
test('a source seen moments ago cannot be counted as independent delayed recall even if the last grade is old',()=>{
 const local=new Store(),session=new Store(),src='https://github.com/example/notes/issues/8';
 let p=page('allv3-ai.html',local,session),a=boot(p);a.deliver(src);
 p=page(p.moves[0],local,session);a=boot(p);assert(a.openPending());assert(a.gradePending('good'));
 let s=a.loadState();s.records[src].lastGradeAt=Date.now()-60*60000;s.records[src].last=Date.now()-60000;a.saveState(s);
 p=page('allv3-ai.html',local,session);a=boot(p);a.deliver(src);p=page(p.moves[0],local,session);a=boot(p);
 assert(a.openPending(true,.9));assert.equal(a.readPending().preRecall,false);
 assert.equal(a.gradePending('good').lastEvidence,'study');assert.equal(a.loadState().stats.delayedAttempts,0);
});
test('invalid explicitly forced route halts rather than silently drawing another version',async()=>{
 const p=fullPage('all503020-scheduler-ai.html?max=3&version=4&preview=1');actualScripts(p,'all503020-scheduler-ai.html');await new Promise(r=>setTimeout(r,30));
 assert.equal(p.moves.length,0);assert.match(p.context.document.getElementById('status').textContent,/integer from 1 to 3/);
});
test('restricted max keeps mixed adaptive selection on its original first-tier route family',async()=>{
 const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p);
 const src=p.context.SRSCore.identify('https://github.com/sktoushi/stash12/issues/1'),state=a.loadState();p.context.SRSCore.grade(state,src,'again','initial',Date.now()-86400000,'study');a.saveState(state);
 p=fullPage('all503020-scheduler-ai.html?max=3&mode=ai&entry=1',local,session);actualScripts(p,'all503020-scheduler-ai.html');const target=await awaitMove(p);assert.match(new URL(target).pathname,/all503020v[1-3]-ai\.html$/);
});
test('actual scheduler honors exact comprehension-gap session and does not select unknown evidence',async()=>{
 const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState();
 for(const [i,rubric] of [[1,null],[2,7],[3,1]]){const src=p.context.SRSCore.identify('https://github.com/example/notes/issues/'+i),rec=p.context.SRSCore.grade(s,src,'again','g'+i,Date.now()-86400000,'study',{rubric});rec.due=Date.now()-60000}
 a.saveState(s);const focus=a.startStudySession(5,'gap',3,'',2);assert.equal(focus.gapBit,2);
 p=fullPage('all503020-scheduler-ai.html?max=3&mode=ai&entry=1&study='+focus.id,local,session);actualScripts(p,'all503020-scheduler-ai.html');const url=await awaitMove(p);
 assert(new URL(url).pathname.endsWith('srs-review-ai.html'));const receipt=p.context.AISRS.readPending();assert(receipt.source.key.endsWith('/3'));assert.equal(receipt.run.max,3);
});
test('intentional learned-source receipt does not increment automatic route-selection evidence',()=>{
 const local=new Store(),session=new Store(),key='https://github.com/example/notes/issues/811';let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState();
 p.context.SRSCore.grade(s,p.context.SRSCore.identify(key),'good','first',Date.now()-86400000,'study');a.saveState(s);a.deliver(key,{reason:'manual-known-review'});
 p=page(p.moves[0],local,session);a=boot(p);assert.equal(a.readPending().reason,'manual-known-review');assert.equal(a.readPending().source.key,key);assert.equal(Object.keys(a.loadState().versionPicks).length,0);
});
test('independent dashboard recall cannot accidentally increment a paused focused session',()=>{
 const local=new Store(),session=new Store(),key='https://github.com/example/notes/issues/911';let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState();
 p.context.SRSCore.grade(s,p.context.SRSCore.identify(key),'good','first',Date.now()-86400000,'study');a.saveState(s);
 const paused=a.startStudySession(5,'gap',3,'',2);a.newRun({max:3,studyId:paused.id});a.reviewIndependently(key,{reason:'manual-known-review',max:7});
 p=page(p.moves[0],local,session);a=boot(p);assert.equal(a.readPending().run.studyId,null);assert.equal(a.readPending().run.max,7);assert.equal(a.activeStudySession().id,paused.id);
 assert(a.openPending());assert(a.gradePending('good'));assert.equal(a.getStudySession(paused.id).completed,0);
});
test('exact static AI clones deliver a guarded preview receipt without learning writes',async()=>{
 for(const file of ['stash-wisdom-randomizer-ai.html','subliminal-psychology-randomizer-ai.html','ls2027-ai.html']){
  const p=fullPage(file+'?preview=1');actualScripts(p,file);const target=await awaitMove(p);assert(target,file);assert.equal(new URL(target).pathname,'/su/srs-review-ai.html');assert.equal(new URL(target).searchParams.get('preview'),'1');assert.equal(p.local.length,0);
 }
});

test('full learning store still opens a new source but refuses to falsely save its unavailable marker',()=>{
 const local=new Store(),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p);const C=p.context.SRSCore,s=C.newState(),now=Date.now(),seed=C.grade(s,C.identify('https://example.test/card/0'),'good','seed',now,'study');
 for(let i=1;i<C.MAX_RECORDS;i++){const key='https://example.test/card/'+i;s.records[key]={...seed,key,url:key}}
 assert(a.saveState(s));a.newRun({max:11});a.deliver('https://example.test/card/new');p=page('srs-review-ai.html',local,session);a=boot(p);
 assert(a.openPending().endsWith('/new'));assert.equal(Object.keys(a.loadState().records).length,C.MAX_RECORDS);
 assert.equal(a.skipPending(true),false);assert.match(a.lastStateError(),/all learning slots/);assert.equal(a.readPending().graded,false);assert.equal(a.loadState().stats.unavailable,0);
 assert(a.skipPending(false));assert.equal(a.readPending().graded,true);assert.equal(a.loadState().stats.skipped,1);assert.equal(Object.keys(a.loadState().records).length,C.MAX_RECORDS);
});

test('review receipt calibrates at the pre-source recall time rather than the eventual grade click',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const local=new Store(),session=new Store(),src='https://example.test/cards/reveal-timing';
 let p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p);a.newRun({max:11});a.deliver(src);
 p=page('srs-review-ai.html',local,session,{Date:SimDate});a=boot(p);a.openPending(false);assert(a.gradePending('good'));
 tick+=24*60*60000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.newRun({max:11});a.deliver(src);
 p=page('srs-review-ai.html',local,session,{Date:SimDate});a=boot(p);const expected=p.context.SRSCore.prediction(a.loadState().records[src],tick),openTime=tick;
 a.openPending(true);tick+=6*60*60000;assert(a.gradePending('good'));const e=a.loadState().events.at(-1);
 assert.equal(e.evidence,'delayed');assert.equal(e.observedAt,openTime);assert.equal(e.at,tick);assert.equal(e.predicted,expected);
});

test('a persisted grade is reconciled to its exact focused session if settlement was interrupted',()=>{
 const local=new Store(),session=new Store(),src='https://example.test/receipt/crash';let p=page('srs-dashboard-ai.html',local,session),a=boot(p),study=a.startStudySession(5,'mixed',3);a.newRun({max:3,studyId:study.id});a.deliver(src);
 p=page(p.moves[0],local,session);a=boot(p);a.openPending(false);const pending=a.readPending(),s=a.loadState();
 // Simulate interruption after durable learning state committed but before receipt/session bookkeeping.
 assert(p.context.SRSCore.grade(s,pending.source,'good',pending.id,Date.now(),'study'));assert(a.saveState(s));assert.equal(a.getStudySession(study.id).completed,0);
 assert.equal(a.gradePending('good'),null);assert.equal(a.loadState().stats.graded,1);assert.equal(a.readPending().graded,true);assert.equal(a.getStudySession(study.id).completed,1);
});

test('scheduler reconciles all durable session-linked grades before deciding a goal is unfinished',async()=>{
 const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p),study=a.startStudySession(5,'mixed',3),s=a.loadState(),now=Date.now();
 for(let i=0;i<5;i++)assert(p.context.SRSCore.grade(s,p.context.SRSCore.identify('https://example.test/interrupted/'+i),'good','durable-'+i,now,'study',{studyId:study.id}));
 assert(a.saveState(s));assert.equal(a.getStudySession(study.id).completed,0);
 p=fullPage('all503020-scheduler-ai.html?max=3&mode=ai&entry=1&study='+study.id+'&version=2',local,session);actualScripts(p,'all503020-scheduler-ai.html');
 await new Promise(r=>setTimeout(r,225));assert.equal(p.moves.length,0);assert.equal(p.context.AISRS.getStudySession(study.id).completed,5);assert.match(p.context.document.getElementById('status').textContent,/Session complete/);
});

test('durable grade recovery never credits an independent or different focused session',()=>{
 const local=new Store(),session=new Store(),p=page('srs-dashboard-ai.html',local,session),a=boot(p),one=a.startStudySession(5,'mixed',3),two=a.startStudySession(5,'mixed',3),s=a.loadState(),C=p.context.SRSCore,now=Date.now();
 C.grade(s,C.identify('https://example.test/recovery/one'),'good','one',now,'study',{studyId:one.id});C.grade(s,C.identify('https://example.test/recovery/two'),'good','two',now,'study',{studyId:two.id});C.grade(s,C.identify('https://example.test/recovery/independent'),'good','independent',now,'study');assert(a.saveState(s));a.loadState();a.loadState();
 assert.equal(a.getStudySession(one.id).completed,1);assert.equal(a.getStudySession(two.id).completed,1);assert.equal(a.loadState().stats.graded,3);
});

test('new router remains functional if an earlier AI core was cached',()=>{
 const local=new Store(),session=new Store();function oldCoreBoot(p){p.exec(read('common/srs-engine-ai.js'));p.exec('delete SRSCore.receiptSettled');p.exec(read('common/srs-route-map-ai.js'));p.exec(read('common/srs-router-ai.js'));return p.context.AISRS}
 let p=page('allv3-ai.html',local,session),a=oldCoreBoot(p);a.newRun({max:11});a.deliver('https://example.test/cached-core');p=page('srs-review-ai.html',local,session);a=oldCoreBoot(p);assert(a.openPending());assert(a.gradePending('good'));assert.equal(a.loadState().stats.graded,1);
});
test('actual receipt saves a deletion timestamp independently and an older personal backup cannot restore the deleted answer',()=>{
 const local=new Store(),session=new Store(),src='https://example.invalid/edited-answer';
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 let p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p);a.deliver(src);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);assert(a.openPending());
 assert(a.gradePending('good','Cue','topic','discover',null,'synthetic answer'));
 const older=p.context.SRSCore.backupState(a.loadState(),true);
 tick+=86400000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.deliver(src);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);assert(a.openPending());assert(a.gradePending('good','Cue','topic','recall',null,''));
 const current=a.loadState(),r=current.records[src];assert.equal(r.answerKey,'');assert.equal(r.personalEditedAt.answerKey,tick);assert.equal(r.personalEditedAt.cue,tick-86400000);
 assert.equal(p.context.SRSCore.mergeBackup(current,older).records[src].answerKey,'');
});
test('actual automatic route selection records max context; preview and forced scheduler do not',async()=>{
 const local=new Store(),session=new Store();let p=page('all503020-scheduler-ai.html',local,session),a=boot(p);
 const picked=await a.choosePathLocked(3),state=a.loadState();assert(picked>=1&&picked<=3);
 assert.equal(state.routeDraws.length,1);assert.equal(state.routeDraws[0].max,3);assert.equal(state.routeDraws[0].version,picked);
 p=page('all503020-scheduler-ai.html?preview=1',local,session);a=boot(p);assert(await a.choosePathLocked(11));assert.equal(a.loadState().routeDraws.length,1);
 const q=fullPage('all503020-scheduler-ai.html?max=11&mode=ai&entry=1&version=5',local,session);actualScripts(q,'all503020-scheduler-ai.html');await awaitMove(q);
 assert.equal(q.context.AISRS.loadState().routeDraws.length,1);
});
test('association context survives actual receipt only for validated distinct local due source pair, never preview',()=>{
 const local=new Store(),session=new Store(),aKey='https://example.invalid/a',bKey='https://example.invalid/b';let p=page('allv3-ai.html',local,session),a=boot(p),C=p.context.SRSCore,now=Date.now(),s=C.newState();
 for(const [key,topic] of [[aKey,'capacity'],[bKey,'risk']]){const r=C.grade(s,C.identify(key),'good','grade-'+topic,now-2*C.DAY,'study');r.topic=topic;r.due=now-C.MINUTE}
 C.grade(s,C.identify(aKey),'good','recent-anchor',now-5*C.MINUTE,'delayed');
 a.saveState(s);a.deliver(bKey,{reason:'association-review',association:{anchorKey:aKey,kind:'transfer'}});p=page(p.moves[0],local,session);a=boot(p);assert.equal(a.readPending().association.anchorKey,aKey);assert.equal(a.readPending().reason,'association-review');
 p=page('allv3-ai.html?preview=1',local,session);a=boot(p);a.deliver(bKey,{reason:'association-review',association:{anchorKey:aKey,kind:'transfer'}});assert.equal(a.readPending().association,null);assert.equal(a.readPending().reason,'due-review');
 p=page('allv3-ai.html',local,session);a=boot(p);a.deliver(bKey,{reason:'association-review',association:{anchorKey:bKey,kind:'transfer'}});assert.equal(a.readPending().association,null);assert.equal(a.readPending().reason,'due-review');
});
test('local explicit selector uses associative due route only for ordinary non-preview non-forced runs',async()=>{
 const now=Date.now(),local=new Store(),keys=[1,2,3,4,5].map(n=>'https://github.com/example/stash'+n+'/issues/1');
 const crypto={getRandomValues(a){a.fill(0);return a},randomUUID(){return webcrypto.randomUUID()}};
 for(const forced of [null,3]){
  const session=new Store(),p=page('allv3-ai.html',local,session,{crypto}),a=boot(p),C=p.context.SRSCore,s=C.newState();
  keys.forEach((key,i)=>{const r=C.grade(s,C.identify(key),'good','seed-'+i,now-2*C.DAY,'study');r.due=now-C.MINUTE;r.topic='topic '+i});
  C.grade(s,C.identify(keys[0]),'good','anchor',now-5*C.MINUTE,'delayed');a.saveState(s);a.newRun({max:11,forced});
  await a.explicitPick(keys.slice(1),{association:true});
  const receipt=a.readPending();assert(receipt);assert.equal(receipt.reason,forced?'due-review':'association-review');assert.equal(receipt.association?.anchorKey,forced?undefined:keys[0]);assert(keys.slice(1).includes(receipt.source.key));
 }
});
test('forced route rejects directly supplied associative receipt hints',()=>{
 const p=page('allv3-ai.html'),a=boot(p),C=p.context.SRSCore,now=Date.now(),s=C.newState(),aKey='https://example.invalid/a',bKey='https://example.invalid/b';
 for(const [key,topic] of [[aKey,'one'],[bKey,'two']]){const r=C.grade(s,C.identify(key),'good','grade-'+topic,now-2*C.DAY,'study');r.topic=topic;r.due=now-C.MINUTE}
 a.saveState(s);a.newRun({max:11,forced:3});a.deliver(bKey,{reason:'association-review',association:{anchorKey:aKey,kind:'transfer'}});assert.equal(a.readPending().association,null);assert.equal(a.readPending().reason,'due-review');
});
test('ordinary new explicit selections may get discovery prompts without altering source; preview and forced cannot',async()=>{
 const now=Date.now(),aKey='https://github.com/example/stash1/issues/1',bKey='https://github.com/example/stash2/issues/1';
 const crypto={getRandomValues(a){a.fill(0);return a},randomUUID(){return webcrypto.randomUUID()}};
 for(const [forced,preview] of [[null,false],[3,false],[null,true]]){
  const p=page('allv3-ai.html'+(preview?'?preview=1':''),new Store(),new Store(),{crypto}),a=boot(p),C=p.context.SRSCore,s=C.newState();
  C.grade(s,C.identify(aKey),'good','anchor',now-5*C.MINUTE,'study');a.saveState(s);a.newRun({max:11,forced,preview});
  await a.explicitPick([bKey]);const r=a.readPending();assert(r);assert.equal(r.source.key,bKey);assert.equal(r.association?.kind,!forced&&!preview?'discovery':undefined);
 }
});
test('real skip records transient deferral without a grade only in unforced ordinary review',()=>{
 for(const forced of [null,3]){
  const p=page('allv3-ai.html'),a=boot(p),C=p.context.SRSCore,key='https://example.invalid/skip',now=Date.now(),s=C.newState();C.grade(s,C.identify(key),'good','old',now-2*C.DAY,'study');s.records[key].due=now-C.MINUTE;a.saveState(s);a.newRun({max:11,forced});a.deliver(key);assert(a.skipPending(false));const result=a.loadState();assert.equal(result.stats.graded,1);assert.equal(result.stats.skipped,1);assert.equal(result.skipTimes.length,forced?0:1);assert.equal(result.records[key].due,s.records[key].due)
 }
});
test('spaced discovery bridge survives ordinary actual receipt but remains absent in preview',async()=>{
 const now=Date.now(),aKey='https://github.com/example/stash1/issues/40',bKey='https://github.com/example/stash2/issues/40';
 const crypto={getRandomValues(a){a.fill(0);return a},randomUUID(){return webcrypto.randomUUID()}};
 for(const preview of [false,true]){const p=page('allv3-ai.html'+(preview?'?preview=1':''),new Store(),new Store(),{crypto}),a=boot(p),C=p.context.SRSCore,s=C.newState();C.grade(s,C.identify(aKey),'good','seed',now-4*C.DAY,'study');C.grade(s,C.identify(aKey),'good','older-delayed',now-3*C.DAY,'delayed');a.saveState(s);a.newRun({max:11,preview});await a.explicitPick([bKey]);const r=a.readPending();assert.equal(r.source.key,bKey);assert.equal(r.association?.kind,preview?undefined:'spaced-discovery');}
});
test('atomic receipt revalidation removes a selected association after the anchor is superseded or the target is graded',()=>{
 for(const scenario of ['anchor-failed','other-anchor','target-graded','target-skipped']){
  const p=page('allv3-ai.html'),a=boot(p),C=p.context.SRSCore,now=Date.now(),s=C.newState(),aKey='https://example.invalid/a',bKey='https://example.invalid/b',cKey='https://example.invalid/c';
  for(const [k,topic] of [[aKey,'one'],[bKey,'two'],[cKey,'three']]){const r=C.grade(s,C.identify(k),'good','old-'+topic,now-3*C.DAY,'study');r.topic=topic;r.due=now-C.MINUTE}
  C.grade(s,C.identify(aKey),'good','anchor',now-30*C.MINUTE,'delayed');
  if(scenario==='anchor-failed')C.grade(s,C.identify(aKey),'again','failed',now-10*C.MINUTE,'delayed');
  if(scenario==='other-anchor')C.grade(s,C.identify(cKey),'good','newer',now-C.MINUTE,'delayed');
  if(scenario==='target-graded')C.grade(s,C.identify(bKey),'good','graded',now-C.MINUTE,'delayed');
  if(scenario==='target-skipped')C.noteSkip(s,C.identify(bKey),now-C.MINUTE);
  a.saveState(s);a.deliver(bKey,{reason:'association-review',association:{anchorKey:aKey,kind:'transfer'}});const r=a.readPending();assert.equal(r.source.key,bKey);assert.equal(r.association,null);assert.equal(r.reason,scenario==='target-graded'?'early-practice':'due-review');
 }
});
test('passive revisit receipt is only labeled when latest local evidence still qualifies',()=>{
 for(const scenario of ['eligible','recent-open','graded','skipped','forced','preview']){
  const preview=scenario==='preview',p=page('allv3-ai.html'+(preview?'?preview=1':'')),a=boot(p),C=p.context.SRSCore,now=Date.now(),s=C.newState(),src=C.identify('https://example.invalid/x');
  C.noteOpen(s,src,now-2*C.DAY);
  if(scenario==='recent-open')C.noteOpen(s,src,now-C.MINUTE);
  if(scenario==='graded')C.grade(s,src,'good','already',now-C.MINUTE,'study');
  if(scenario==='skipped')C.noteSkip(s,src,now-C.MINUTE);
  a.saveState(s);a.newRun({max:11,forced:scenario==='forced'?3:null,preview});a.deliver(src.key,{reason:'passive-revisit'});
  const r=a.readPending();assert.equal(r.source.key,src.key);assert.equal(r.reason,scenario==='eligible'?'passive-revisit':scenario==='graded'?'early-practice':preview?'new-or-ungraded':'exploration-revisit');assert.equal(a.loadState().stats.graded,s.stats.graded);
 }
});
test('actual receipt carries a passive comparison only after verified automatic passive re-exposure',()=>{
 const crypto={getRandomValues(a){a.fill(0);return a},randomUUID(){return webcrypto.randomUUID()}};
 for(const [forced,preview] of [[null,false],[3,false],[null,true]]){
  const p=page('allv3-ai.html'+(preview?'?preview=1':''),new Store(),new Store(),{crypto}),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now(),anchor=C.identify('https://github.com/example/stash1/issues/11'),target=C.identify('https://github.com/example/stash2/issues/12');
  C.noteOpen(s,anchor,now-8*C.DAY);C.noteOpen(s,anchor,now-5*C.DAY);C.noteOpen(s,target,now-2*C.DAY);a.saveState(s);a.newRun({max:11,forced,preview});a.deliver(target.key,{reason:'passive-revisit'});
  const r=a.readPending();assert.equal(r.source.key,target.key);assert.equal(r.association?.kind,!forced&&!preview?'passive-connection':undefined);assert.equal(r.association?.anchorKey,!forced&&!preview?anchor.key:undefined);assert.equal(a.loadState().stats.graded,0);
 }
});
test('actual ordinary receipt records offered pair locally; preview and forced do not write pair history',()=>{
 const crypto={getRandomValues(a){a.fill(0);return a},randomUUID(){return webcrypto.randomUUID()}};
 for(const [forced,preview] of [[null,false],[3,false],[null,true]]){
  const p=page('allv3-ai.html'+(preview?'?preview=1':''),new Store(),new Store(),{crypto}),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now(),anchor=C.identify('https://github.com/example/stash1/issues/11'),target=C.identify('https://github.com/example/stash2/issues/12');
  C.noteOpen(s,anchor,now-8*C.DAY);C.noteOpen(s,anchor,now-5*C.DAY);C.noteOpen(s,target,now-2*C.DAY);a.saveState(s);a.newRun({max:11,forced,preview});a.deliver(target.key,{reason:'passive-revisit'});
  const state=a.loadState();assert.equal(state.associationPairs.length,!forced&&!preview?1:0);assert.equal(C.backupState(state).state.associationPairs.length,0);assert.equal(state.stats.graded,0);
 }
});
test('expanded automatic selection makes one mutable receipt copy, not two full-state copies',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),mem=boot(page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone})).indexedDB;
 let fullCopies=0;const countClone=value=>{if(value&&value.records&&value.version===1)fullCopies++;return structuredClone(value)};
 const p=page('allv3-ai.html',new Store(),new Store(),{setTimeout,structuredClone:countClone,indexedDB:mem,navigator:{locks:serialLock()},SRSStorage:Storage}),a=boot(p),C=p.context.SRSCore,s=C.newState();C.grade(s,C.identify('https://example.invalid/old'),'good','old',Date.now()-C.DAY,'study');a.saveState(s);assert((await a.enableExpanded()).ok);await a.loadStateAsync();fullCopies=0;
 await a.explicitPick(['https://example.invalid/fresh']);assert.equal(a.readPending().source.key,'https://example.invalid/fresh');assert.equal(fullCopies,1);const saved=await a.loadStateAsync();assert.equal(saved.stats.graded,1);assert.equal(saved.stats.presented,1);
});
test('external expanded mutation callback and returned grade cannot subsequently alter committed cached state',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),mem=boot(page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone})).indexedDB,p=page('allv3-ai.html',new Store(),new Store(),{setTimeout,structuredClone,indexedDB:mem,navigator:{locks:serialLock()},SRSStorage:Storage}),a=boot(p);assert((await a.enableExpanded()).ok);let alias;
 assert(await a.updateState(s=>{alias=s;s.prefs.reviewShare=.65;return s},[]));alias.prefs.reviewShare=.25;assert.equal((await a.loadStateAsync()).prefs.reviewShare,.65);
 await a.explicitPick(['https://example.invalid/fresh']);await a.openPendingLocked();const graded=await a.gradePendingLocked('good','','','adaptive');const key=graded.key;graded.ease=1.3;assert.notEqual((await a.loadStateAsync()).records[key].ease,1.3);
});
test('actual router refuses an earlier device time before source opening or grade settlement',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const key='https://example.invalid/time-check',local=new Store(),session=new Store();
 let p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);assert(a.openPending());assert(a.gradePending('good'));
 tick+=86400000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);
 const before=a.loadState();tick-=2*86400000;assert.equal(a.openPending(),null);assert.match(a.lastStateError(),/Device clock/);assert.equal(a.loadState().records[key].last,before.records[key].last);
 tick+=3*86400000;assert(a.openPending());const opened=a.loadState();tick-=60000;assert.equal(a.gradePending('again'),null);assert.match(a.lastStateError(),/Device clock/);assert.equal(a.loadState().records[key].due,opened.records[key].due);assert.equal(a.loadState().stats.graded,opened.stats.graded);
});
test('actual router respects later access timestamps and reports the exact repeated hold',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const key='https://example.invalid/access-check',local=new Store(),session=new Store();
 let p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);assert(a.openPending());assert(a.gradePending('good'));
 tick+=86400000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);
 assert(a.skipPending(true));const first=a.readPending();assert.equal(first.unavailableUntil,tick+7*86400000);
 const before=a.loadState();tick+=7*86400000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);assert(a.skipPending(true));assert.equal(a.readPending().unavailableUntil,tick+14*86400000);
 assert.equal(a.loadState().records[key].last,before.records[key].last);
 tick+=14*86400000;p=page('allv3-ai.html',local,session,{Date:SimDate});a=boot(p);a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);tick-=15*86400000;assert.equal(a.openPending(),null);assert.match(a.lastStateError(),/Device clock/);
});
test('preview draw and session caps cannot evict real receipts or overwrite active real session',()=>{
 const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p),study=a.startStudySession(5,'mixed',7);a.newRun({max:7,studyId:study.id});a.deliver('https://example.invalid/real');const realURL=p.moves[0],realPending=a.readPending(),realId=realPending.id;
 const realSessionKeys=Array.from({length:session.length},(_,i)=>session.key(i)).filter(k=>!k.includes(':preview:')),before=realSessionKeys.map(k=>[k,session.getItem(k)]);
 for(let i=0;i<40;i++){p=page('allv3-ai.html?preview=1',local,session);a=boot(p);a.startStudySession(5,'mixed',2);a.newRun({max:2});a.deliver('https://example.invalid/preview/'+i);assert(a.readPending().run.preview)}
 assert.deepEqual(realSessionKeys.map(k=>[k,session.getItem(k)]),before);
 p=page(realURL,local,session);a=boot(p);assert.equal(a.readPending().id,realId);assert.equal(a.activeStudySession().id,study.id);assert.equal(a.getRun().max,7);assert(a.openPending());assert(a.gradePending('good'));assert.equal(a.getStudySession(study.id).completed,1);
});
test('removing preview parameter from a dry-run receipt cannot produce a real grade or opening',()=>{
 const local=new Store(),session=new Store();let p=page('allv3-ai.html?preview=1',local,session),a=boot(p);a.deliver('https://example.invalid/dry');const url=new URL(p.moves[0]),pending=a.readPending();assert(pending.run.preview);
 url.searchParams.delete('preview');p=page(url.href,local,session);a=boot(p);assert.equal(a.readPending(),null);assert.equal(a.openPending(),null);assert.equal(a.gradePending('good'),null);assert.equal(a.loadState().stats.graded,0);assert.equal(a.loadState().stats.opened,0);
 // Explicitly copied legacy preview metadata remains ungradable in real mode.
 session.setItem('srs-ai-v1:receipt:'+pending.id,JSON.stringify(pending));assert.equal(a.readPending(),null);
});
test('settled receipts leave bounded tab history before an older unfinished review',()=>{
 const local=new Store(),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p);a.deliver('https://example.invalid/unfinished');const original=p.moves[0],id=a.readPending().id;
 for(let i=0;i<40;i++){p=page('allv3-ai.html',local,session);a=boot(p);a.deliver('https://example.invalid/settled/'+i);p=page(p.moves[0],local,session);a=boot(p);assert(a.skipPending())}
 p=page(original,local,session);a=boot(p);assert.equal(a.readPending().id,id);assert(!a.readPending().graded);assert(a.openPending());assert(a.gradePending('good'));assert.equal(a.loadState().stats.graded,1);
 assert.equal(JSON.parse(session.getItem('srs-ai-v1:receipts-in-tab')).length,32);
});
test('completed or expired study sessions leave first; an older unfinished session remains resumable',()=>{
 const local=new Store(),session=new Store();let p=page('srs-dashboard-ai.html',local,session),a=boot(p),unfinished=a.startStudySession(5,'mixed',7);
 for(let i=0;i<12;i++){const done=a.startStudySession(5,'mixed',2),key='srs-ai-v1:study-session:'+done.id;
 session.setItem(key,JSON.stringify({...done,completed:5,done:true,gradeReceipts:[]}))}
 assert(a.getStudySession(unfinished.id));assert.equal(a.getStudySession(unfinished.id).completed,0);assert.equal(JSON.parse(session.getItem('srs-ai-v1:study-sessions')).length,8);
});
test('manual and focused receipts are scoped while mixed sessions remain ordinary',()=>{
 const key='https://github.com/example/stash/issues/7';
 for(const mode of ['manual','due','mixed','topic']){
 const local=new Store(),session=new Store();let p=page('allv3-ai.html',local,session),a=boot(p),C=p.context.SRSCore;
 const state=C.newState();C.grade(state,C.identify(key),'good','seed',Date.now()-2*C.DAY,'study');a.saveState(state);
 if(mode==='manual')a.reviewIndependently(key);else{const study=a.startStudySession(5,mode,7,mode==='topic'?'fixture':'');a.newRun({max:7,studyId:study.id});a.deliver(key)}
 p=page(p.moves[0],local,session);a=boot(p);assert(a.openPending(true));assert(a.gradePending('good'));const e=a.loadState().events.at(-1);assert.equal(e.evidence,'delayed');assert.equal(!!e.routeScoped,mode!=='mixed',mode);
 }
});
test('guided handoff passes only the canonical verified issue URL and marks the selected review scoped',async()=>{
 const raw='https://github.com/sktoushi/stash12/issues/1?utm_source=synthetic&context=private-fixture',p=fullPage('srs-guided-ai.html#'+new URLSearchParams({source:raw}));p.context.history={replaceState(){p.context.location.hash=''}};actualScripts(p,'srs-guided-ai.html');const target=await awaitMove(p);assert(target);const r=p.context.AISRS.readPending();assert.equal(r.source.url,'https://github.com/sktoushi/stash12/issues/1');assert.equal(r.source.key,r.source.url);assert.equal(r.run.scoped,true);assert(!JSON.stringify(r).includes('private-fixture'));
});

test('global review budget is a tab-local handoff bound to exact registry revision and scope',async()=>{
 const local=new Store(),session=new Store(),revision='a'.repeat(64);let p=page('all503020-scheduler-ai.html?max=11',local,session),a=boot(p);
 a.newRun({max:11});assert(a.markGlobalReviewGate(.55,revision));assert.equal(p.context.SRSCore.reviewGatePrior(a.getRun(),revision,Date.now()),.55);assert.equal(local.length,0);
 // A separate document in the same tab preserves the run; no external URL carries it.
 p=page('all503020v11-ai.html',local,session);a=boot(p);assert.equal(p.context.SRSCore.reviewGatePrior(a.getRun(),revision,Date.now()),.55);
 let actualPrior=null;const core=p.context.SRSCore,source='https://github.com/example/stash1/issues/1';
 core.pickRegistry=(config,group,state,options)=>{actualPrior=options.reviewGatePrior;return{url:source,key:source,reason:'new-or-ungraded'}};
 p.context.AllConfigFresh={load:async()=>({config:{},revision})};await a.registryPick('repositories');assert.equal(actualPrior,.55);const m=new URL(p.moves[0]);assert.equal(m.pathname,'/su/srs-review-ai.html');assert(!m.searchParams.has('reviewGatePrior'));assert(!m.href.includes(revision));
 // New runs, other scope, different revision and preview cannot reuse the gate.
 p=page('all503020v11-ai.html',local,session);a=boot(p);a.newRun({max:11,forced:11});assert(!a.markGlobalReviewGate(.55,revision));assert.equal(p.context.SRSCore.reviewGatePrior(a.getRun(),revision,Date.now()),0);
 p=page('all503020v11-ai.html?preview=1',local,session);a=boot(p);a.newRun({max:11});assert(!a.markGlobalReviewGate(.55,revision));
});

test('real max-11 scheduler records a declined global gate for a subsequent registry route',async()=>{
 const p=fullPage('all503020-scheduler-ai.html?max=11&entry=1'),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now();
 const source=C.identify('https://github.com/example/stash1/issues/1');C.grade(s,source,'good','seed',now-20*C.DAY,'study');assert(a.saveState(s));
 const revision='c'.repeat(64);p.context.AllConfigFresh={load:async()=>({config:{},revision})};
 let observed=0;C.globalDueDecision=()=>{observed++;return{selection:null,share:.55}};
 const inline=[...read('all503020-scheduler-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());assert(inline);p.exec(inline[2]);assert(await awaitMove(p));assert.equal(observed,1);assert.equal(C.reviewGatePrior(a.getRun(),revision,Date.now()),.55);
});

test('actual reveal retains prior reread time and excludes it from long-gap model calibration',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const local=new Store(),session=new Store(),key='https://github.com/example/stash/issues/1';let p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p),C=p.context.SRSCore,s=C.newState();
 C.grade(s,C.identify(key),'good','seed',tick,'study');tick+=3*C.DAY-20*C.MINUTE;C.noteOpen(s,C.identify(key),tick);assert(a.saveState(s));tick+=20*C.MINUTE;a.deliver(key);p=page(p.moves[0],local,session,{Date:SimDate});a=boot(p);
 assert(a.openPending(true,.9));assert.equal(a.readPending().priorExposureAt,tick-20*C.MINUTE);assert(a.readPending().preRecall);assert(a.gradePending('good'));const e=a.loadState().events.at(-1);assert.equal(e.evidence,'delayed');assert.equal(e.afterReexposure,true);assert.equal(e.predicted,null);assert.equal(e.lagRatio,null);assert.equal(e.confidence,.9);
});
test('an intervening reveal in another tab downgrades unsettled older grade to study',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const local=new Store(),session1=new Store(),session2=new Store(),key='https://github.com/example/stash/issues/1';let p=page('allv3-ai.html',local,session1,{Date:SimDate}),a=boot(p),C=p.context.SRSCore,s=C.newState();C.grade(s,C.identify(key),'good','seed',tick,'study');assert(a.saveState(s));tick+=C.DAY;
 a.deliver(key);p=page(p.moves[0],local,session1,{Date:SimDate});a=boot(p);assert(a.openPending(true));assert(a.readPending().preRecall);
 tick+=2*C.MINUTE;let q=page('allv3-ai.html',local,session2,{Date:SimDate}),b=boot(q);b.deliver(key);q=page(q.moves[0],local,session2,{Date:SimDate});b=boot(q);assert(b.openPending(false));
 tick+=C.MINUTE;assert(a.gradePending('good'));assert.equal(a.loadState().events.at(-1).evidence,'study');
});

test('ordinary passive discovery handoff records an optional bridge without grading or modifying destination',()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const local=new Store(),session=new Store(),p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p),C=p.context.SRSCore,s=C.newState(),anchor=C.identify('https://github.com/example/stash1/issues/2'),target=C.identify('https://github.com/example/stash2/issues/3');C.noteOpen(s,anchor,tick-4*C.DAY);C.noteOpen(s,anchor,tick-2*C.DAY);assert(a.saveState(s));
 const real=C.discoveryBridge;C.discoveryBridge=(state,source)=>real(state,source,tick,()=>0);a.newRun({max:11});a.deliver(target.url,{reason:'new-or-ungraded'});const receipt=a.readPending();assert.equal(receipt.source.key,target.key);assert.equal(receipt.association.kind,'passive-discovery');assert.equal(receipt.association.anchorKey,anchor.key);const after=a.loadState();assert.equal(after.stats.graded,0);assert.equal(after.associationPairs.length,1);assert(!after.records[target.key]);
});

test('explicit comparison anchor reopening is local, idempotent and never a grade',async()=>{
 let tick=1700000000000;class SimDate extends Date{static now(){return tick}}
 const local=new Store(),session=new Store(),p=page('allv3-ai.html',local,session,{Date:SimDate}),a=boot(p),C=p.context.SRSCore,s=C.newState(),anchor=C.identify('https://github.com/example/stash1/issues/2'),target=C.identify('https://github.com/example/stash2/issues/3');C.noteOpen(s,anchor,tick-4*C.DAY);C.grade(s,anchor,'good','seed',tick-4*C.DAY,'study');C.grade(s,anchor,'good','delayed',tick-2*C.DAY,'delayed');assert(a.saveState(s));
 const real=C.discoveryBridge;C.discoveryBridge=(state,source)=>real(state,source,tick,()=>0);a.newRun({max:11});a.deliver(target.url,{reason:'new-or-ungraded'});const receipt=a.readPending();assert.equal(receipt.association.kind,'spaced-discovery');
 let q=page(p.moves[0],local,session,{Date:SimDate}),b=boot(q),before=b.loadState();assert(await b.recordComparisonOpenLocked());const after=b.loadState();assert.equal(after.records[anchor.key].last,tick);assert.equal(after.records[anchor.key].exposures,before.records[anchor.key].exposures+1);assert.equal(after.records[anchor.key].due,before.records[anchor.key].due);assert.equal(after.stats.graded,before.stats.graded);assert.equal(after.events.length,before.events.length);assert.equal(after.stats.opened,before.stats.opened+1);assert(!after.records[target.key]);
 assert(!await b.recordComparisonOpenLocked());q=page(p.moves[0],local,session,{Date:SimDate});b=boot(q);assert(!await b.recordComparisonOpenLocked());assert.equal(b.loadState().stats.opened,after.stats.opened);
 // Preview and a receipt without a comparison cannot create an opening.
 q=page('allv3-ai.html?preview=1',local,session,{Date:SimDate});b=boot(q);assert(!await b.recordComparisonOpenLocked());
 q=page('allv3-ai.html',local,session,{Date:SimDate});b=boot(q);b.newRun({max:11});b.deliver('https://example.invalid/other');q=page(q.moves[0],local,session,{Date:SimDate});b=boot(q);assert(!await b.recordComparisonOpenLocked());
});

test('expanded comparison reopening serializes duplicate requests and leaves original snapshot intact',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),mem=boot(page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone})).indexedDB,local=new Store(),session=new Store(),locks=serialLock(),extras={setTimeout,structuredClone,indexedDB:mem,navigator:{locks},SRSStorage:Storage};
 let p=page('allv3-ai.html',local,session,extras),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now(),anchor=C.identify('https://github.com/example/stash1/issues/2'),target=C.identify('https://github.com/example/stash2/issues/3');C.noteOpen(s,anchor,now-4*C.DAY);C.noteOpen(s,anchor,now-2*C.DAY);assert(a.saveState(s));const raw=local.getItem('srs-ai-v1:learning');assert((await a.enableExpanded()).ok);
 const real=C.discoveryBridge;C.discoveryBridge=(state,source)=>real(state,source,Date.now(),()=>0);await a.deliver(target.url,{reason:'new-or-ungraded'});assert.equal(a.readPending().association.kind,'passive-discovery');
 const q=page(p.moves[0],local,session,extras),b=boot(q),before=await b.loadStateAsync(),results=await Promise.all(Array.from({length:50},()=>b.recordComparisonOpenLocked()));assert.equal(results.filter(Boolean).length,1);const after=await b.loadStateAsync();assert.equal(after.stats.opened,before.stats.opened+1);assert.equal(after.stats.graded,0);assert.equal(after.records[anchor.key].exposures,before.records[anchor.key].exposures+1);assert.equal(after.records[anchor.key].due,before.records[anchor.key].due);assert.equal(local.getItem('srs-ai-v1:learning'),raw);assert(!after.records[target.key]);
});

test('actual review direct link logs an assisted opening without delaying the browser link or inflating recall',async()=>{
 for(const preview of [false,true]){
  const local=new Store(),session=new Store(),p=page('allv3-ai.html'+(preview?'?preview=1':''),local,session),a=boot(p),C=p.context.SRSCore,key='https://github.com/example/stash/issues/1';
  if(!preview){const s=C.newState();C.grade(s,C.identify(key),'good','seed',Date.now()-C.DAY,'study');assert(a.saveState(s))}
  a.deliver(key);const url=p.moves[0],elements=new Map(),mk=id=>({id,href:'',hidden:false,disabled:false,checked:false,value:'',textContent:'',handlers:{},addEventListener(type,fn){this.handlers[type]=fn},append(){},querySelectorAll(){return[]},setAttribute(){},removeAttribute(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,mk(id));return elements.get(id)},good=mk('grade-good');good.dataset={grade:'good'};
  const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',getElementById:el,querySelectorAll:s=>s==='[data-grade]'?[good]:[],createElement:()=>mk('created'),addEventListener(){}};
  const q=page(url,local,session,{document:doc,addEventListener(){},setTimeout,clearTimeout}),b=boot(q);const source=el('source'),inline=[...read('srs-review-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());assert(inline);await q.exec(inline[2]);assert.equal(source.href,key);assert.equal(typeof source.handlers.click,'function');assert(el('continue-passive').hidden);
  let prevented=0;const event={type:'click',button:0,defaultPrevented:false,preventDefault(){prevented++}};await source.handlers.click(event);await source.handlers.click(event);assert.equal(prevented,0);const state=b.loadState();
  if(preview){assert.equal(local.length,0);assert(!b.readPending().opened);assert(el('continue-passive').hidden);continue}
  assert.equal(state.stats.opened,1);assert(b.readPending().opened);assert(!b.readPending().preRecall);const next=el('continue-passive');assert(!next.hidden);assert.equal(new URL(next.href).pathname,'/su/all503020-scheduler-ai.html');assert.equal(new URL(next.href).searchParams.get('mode'),'ai');const beforeContinue=JSON.stringify(b.loadState());await next.handlers.click();assert.equal(JSON.stringify(b.loadState()),beforeContinue);assert.match(el('status').textContent,/assisted study/);assert.equal(state.stats.graded,1);assert(!good.disabled);assert(b.gradePending('good'));assert.equal(b.loadState().events.at(-1).evidence,'study');
 }
});

test('actual one-tap comparison feedback waits for opening, freezes wording, changes no grades and allows correction',async()=>{
 const local=new Store(),session=new Store(),p=page('allv3-ai.html',local,session),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now(),anchor=C.identify('https://github.com/example/stash1/issues/2'),target=C.identify('https://github.com/example/stash2/issues/3');C.noteOpen(s,anchor,now-4*C.DAY);C.noteOpen(s,anchor,now-2*C.DAY);assert(a.saveState(s));const real=C.discoveryBridge;C.discoveryBridge=(state,source)=>real(state,source,now,()=>0);a.deliver(target.url,{reason:'new-or-ungraded'});const receipt=a.readPending();assert(receipt.comparisonPrompt);
 const elements=new Map(),mk=id=>({id,href:'',hidden:false,disabled:false,checked:false,value:'',textContent:'',handlers:{},attrs:{},addEventListener(type,fn){this.handlers[type]=fn},append(){},querySelectorAll(){return[]},setAttribute(k,v){this.attrs[k]=v},removeAttribute(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,mk(id));return elements.get(id)},good=mk('grade-good');good.dataset={grade:'good'};
 const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',getElementById:el,querySelectorAll:s=>s==='[data-grade]'?[good]:[],createElement:()=>mk('created'),addEventListener(){}};
 const q=page(p.moves[0],local,session,{document:doc,addEventListener(){},setTimeout,clearTimeout}),b=boot(q),core=q.context.SRSCore,inline=[...read('srs-review-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());await q.exec(inline[2]);assert.equal(el('association-text').textContent,core.comparisonPromptText(receipt.association.kind,receipt.comparisonPrompt).text);assert(!await b.recordComparisonFeedbackLocked('helpful'));assert(el('association-feedback').hidden);
 await el('source').handlers.click({type:'click',button:0,defaultPrevented:false});assert(!el('association-feedback').hidden);await el('comparison-helpful').handlers.click();let after=b.loadState();assert.equal(after.comparisonFeedback.length,1);assert.equal(after.comparisonFeedback[0].vote,'helpful');assert.equal(el('comparison-helpful').attrs['aria-pressed'],'true');assert.equal(after.stats.graded,0);assert.equal(after.stats.opened,3);assert(!await b.recordComparisonFeedbackLocked('helpful'));await el('comparison-no-link').handlers.click();after=b.loadState();assert.equal(after.comparisonFeedback.length,1);assert.equal(after.comparisonFeedback[0].vote,'no-link');assert.equal(after.comparisonFeedback[0].prompt,receipt.comparisonPrompt);assert.equal(el('comparison-no-link').attrs['aria-pressed'],'true');assert.equal(after.stats.graded,0);
});

test('expanded optional comparison feedback commits once, permits correction, and does not touch records',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),mem=boot(page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone})).indexedDB,local=new Store(),session=new Store(),locks=serialLock(),extras={setTimeout,structuredClone,indexedDB:mem,navigator:{locks},SRSStorage:Storage};
 const p=page('allv3-ai.html',local,session,extras),a=boot(p),C=p.context.SRSCore,s=C.newState(),now=Date.now(),anchor=C.identify('https://github.com/example/stash1/issues/2'),target=C.identify('https://github.com/example/stash2/issues/3');C.noteOpen(s,anchor,now-4*C.DAY);C.noteOpen(s,anchor,now-2*C.DAY);assert(a.saveState(s));const raw=local.getItem('srs-ai-v1:learning');assert((await a.enableExpanded()).ok);const real=C.discoveryBridge;C.discoveryBridge=(state,source)=>real(state,source,Date.now(),()=>0);await a.deliver(target.url,{reason:'new-or-ungraded'});
 const q=page(p.moves[0],local,session,extras),b=boot(q);assert(await b.openPendingLocked(false));const before=await b.loadStateAsync();const results=await Promise.all(Array.from({length:20},()=>b.recordComparisonFeedbackLocked('helpful')));assert.equal(results.filter(Boolean).length,1);assert(await b.recordComparisonFeedbackLocked('no-link'));const after=await b.loadStateAsync();assert.equal(after.comparisonFeedback.length,1);assert.equal(after.comparisonFeedback[0].vote,'no-link');assert.deepEqual(after.records,before.records);assert.deepEqual(after.stats,before.stats);assert.equal(local.getItem('srs-ai-v1:learning'),raw);
});
test('expanded delta refuses an omitted same-count first grade or regrade before changing metadata',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),C=require('../common/srs-engine-ai.js'),p=page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone}),idb=boot(p).indexedDB,name='same-count-grade-fixture',t=1700000000000;
 const s=C.newState(),src=C.identify('https://example.invalid/lesson/1');C.noteOpen(s,src,t);await Storage.activate(idb,name,s);
 let old=await Storage.load(idb,name);C.grade(old.state,src,'good','first-grade',t+10*C.MINUTE,'study');
 await assert.rejects(()=>Storage.save(idb,name,old.state,old.revision,[]),/grade receipt missing/);
 let check=await Storage.load(idb,name);assert.equal(check.revision,old.revision);assert.equal(check.state.records[src.key].reviews,0);assert.equal(check.state.events.length,0);
 await Storage.save(idb,name,old.state,old.revision,[src.key]);old=await Storage.load(idb,name);assert.equal(old.state.records[src.key].reviews,1);
 C.grade(old.state,src,'hard','second-grade',t+20*C.MINUTE,'study');
 await assert.rejects(()=>Storage.save(idb,name,old.state,old.revision,[]),/grade receipt missing/);
 check=await Storage.load(idb,name);assert.equal(check.revision,old.revision);assert.equal(check.state.records[src.key].reviews,1);assert.equal(check.state.events.length,1);
 await Storage.save(idb,name,old.state,old.revision,[src.key]);check=await Storage.load(idb,name);assert.equal(check.state.records[src.key].reviews,2);assert.equal(check.state.events.length,2);
});
test('expanded delta verifies graded-count transitions before issuing record writes',async()=>{
 const Storage=require('../common/srs-storage-ai.js'),C=require('../common/srs-engine-ai.js'),p=page('fixture-ai.html?preview=1',new Store(),new Store(),{setTimeout,structuredClone}),idb=boot(p).indexedDB,name='graded-count-fixture',t=1700000000000;
 const s=C.newState(),a=C.identify('https://example.invalid/k/1'),b=C.identify('https://example.invalid/k/2');C.noteOpen(s,a,t);C.noteOpen(s,b,t);await Storage.activate(idb,name,s);
 const old=await Storage.load(idb,name);old.state.records[a.key].reviews=1;old.state.records[a.key].lastGradeAt=t;old.state.records[b.key].cue='unchanged storage';
 await assert.rejects(()=>Storage.save(idb,name,old.state,old.revision,[b.key]),/graded record count changed/);
 const check=await Storage.load(idb,name);assert.equal(check.revision,old.revision);assert.equal(check.state.records[a.key].reviews,0);assert.equal(check.state.records[b.key].cue,'');
});
test('passive continuation is prominent after an exact section opens and leaves focused-session progress unchanged',async()=>{
 const key='https://github.com/example/stash12/issues/17#issuecomment-123',local=new Store(),session=new Store(),p=page('allv3-ai.html',local,session),a=boot(p);
 const study=a.startStudySession(5,'mixed',7);a.newRun({max:7,studyId:study.id});a.deliver(key,{reason:'passive-revisit'});
 const elements=new Map(),mk=id=>({id,href:'',hidden:false,disabled:false,checked:false,value:'',textContent:'',handlers:{},attrs:{},addEventListener(type,fn){this.handlers[type]=fn},append(){},querySelectorAll(){return[]},setAttribute(k,v){this.attrs[k]=v},removeAttribute(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,mk(id));return elements.get(id)},good=mk('grade-good');good.dataset={grade:'good'};
 const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',getElementById:el,querySelectorAll:s=>s==='[data-grade]'?[good]:[],createElement:()=>mk('created'),addEventListener(){}};
 const q=page(p.moves[0],local,session,{document:doc,addEventListener(){},setTimeout,clearTimeout}),b=boot(q),inline=[...read('srs-review-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());await q.exec(inline[2]);
 const next=el('continue-passive');assert(next.hidden);assert.match(el('title').textContent,/exact section/);assert.equal(el('source').href,key);
 await el('source').handlers.click({type:'click',button:0,defaultPrevented:false});assert(!next.hidden);
 const u=new URL(next.href);assert.equal(u.searchParams.get('max'),'7');assert.equal(u.searchParams.get('study'),study.id);
 const before=JSON.stringify(b.loadState()),sessionBefore=JSON.stringify(b.getStudySession(study.id));await next.handlers.click();assert.equal(JSON.stringify(b.loadState()),before);assert.equal(JSON.stringify(b.getStudySession(study.id)),sessionBefore);assert.equal(b.getStudySession(study.id).completed,0);assert.equal(b.getStudySession(study.id).skipped,0);
 await good.handlers.click();assert(next.hidden);assert.equal(b.getStudySession(study.id).completed,1);
});
test('actual AI due scheduler presents rotated mental practice and persists it only after grade',async()=>{
 const local=new Store(),session=new Store(),key='https://github.com/example/notes/issues/2718';
 let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState(),C=p.context.SRSCore;
 const now=Date.now(),r=C.grade(s,C.identify(key),'good','seed-rotation',now-C.DAY,'study',{rubric:0});r.lastPractice='reconstruct';r.due=now-60000;assert(a.saveState(s));
 const study=a.startStudySession(5,'due',11);assert(study);
 p=fullPage('all503020-scheduler-ai.html?max=11&mode=ai&entry=1&study='+study.id,local,session);actualScripts(p,'all503020-scheduler-ai.html');const url=await awaitMove(p);assert(url.includes('srs-review-ai.html'));
 assert.equal(p.context.AISRS.readPending().source.key,key);
 const elements=new Map(),mk=id=>({id,href:'',hidden:false,disabled:false,checked:false,value:'',textContent:'',handlers:{},addEventListener(type,fn){this.handlers[type]=fn},append(){},querySelectorAll(){return[]},setAttribute(){},removeAttribute(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,mk(id));return elements.get(id)},good=mk('grade-good');good.dataset={grade:'good'};
 const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',getElementById:el,querySelectorAll:s=>s==='[data-grade]'?[good]:[],createElement:()=>mk('created'),addEventListener(){}};
 const q=page(url,local,session,{document:doc,addEventListener(){},setTimeout,clearTimeout}),b=boot(q),inline=[...read('srs-review-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());
 await q.exec(inline[2]);assert.match(el('prompt').textContent,/^Apply:/);assert.equal(b.loadState().records[key].lastPractice,'reconstruct');assert.equal(b.loadState().stats.graded,1);
 await el('source').handlers.click({type:'click',button:0,defaultPrevented:false});assert.equal(b.loadState().records[key].lastPractice,'reconstruct');
 await good.handlers.click();const after=b.loadState();assert.equal(after.records[key].lastPractice,'transfer');assert.equal(after.stats.graded,2);assert.equal(b.getStudySession(study.id).completed,1);assert.equal(q.context.SRSCore.practicePlan(q.context.SRSCore.identify(key),after.records[key]).id,'boundary');
});
test('actual gap-session scheduler and review render the requested language dimension, without mandatory writing',async()=>{
 for(const [gap,expected,id] of [[1,/^Reconstruct the expression:/,'reconstruct'],[2,/^Use it in context:/,'transfer'],[4,/^Find the usage limit:/,'boundary']]){
  const local=new Store(),session=new Store(),key='https://tatoeba.org/en/sentences/show/2718';
  let p=page('srs-dashboard-ai.html',local,session),a=boot(p),s=a.loadState(),C=p.context.SRSCore;
  const now=Date.now(),r=C.grade(s,C.identify(key),'good','seed-lang-focus',now-C.DAY,'study',{rubric:0});r.due=now-60000;assert(a.saveState(s));
  const study=a.startStudySession(5,'gap',11,'',gap);assert(study);
  p=fullPage('all503020-scheduler-ai.html?max=11&mode=ai&entry=1&study='+study.id,local,session);actualScripts(p,'all503020-scheduler-ai.html');const url=await awaitMove(p);assert(url.includes('srs-review-ai.html'));
  assert.equal(p.context.AISRS.readPending().source.key,key);
  const elements=new Map(),mk=id=>({id,href:'',hidden:false,disabled:false,checked:false,value:'',textContent:'',handlers:{},addEventListener(type,fn){this.handlers[type]=fn},append(){},querySelectorAll(){return[]},setAttribute(){},removeAttribute(){},focus(){}}),el=id=>{if(!elements.has(id))elements.set(id,mk(id));return elements.get(id)},good=mk('grade-good');good.dataset={grade:'good'};
  const doc={currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',getElementById:el,querySelectorAll:s=>s==='[data-grade]'?[good]:[],createElement:()=>mk('created'),addEventListener(){}};
  const q=page(url,local,session,{document:doc,addEventListener(){},setTimeout,clearTimeout}),b=boot(q),inline=[...read('srs-review-ai.html').matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim());
  await q.exec(inline[2]);assert.match(el('prompt').textContent,expected);assert.equal(b.loadState().stats.graded,1);
  await el('source').handlers.click({type:'click',button:0,defaultPrevented:false});await good.handlers.click();
  const after=b.loadState();assert.equal(after.records[key].lastPractice,id);assert.equal(after.stats.graded,2);assert.equal(b.getStudySession(study.id).completed,1);assert.equal(after.records[key].cue,'');
 }
});
