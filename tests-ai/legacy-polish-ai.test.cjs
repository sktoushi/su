const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),proof=require('./legacy-polish-proof-ai.json');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function beforePerf(f, s=read(f)) {
 const h=proof.performance.edits[f]||[];
 if (!h.length) return s;
 let chars=[...s];
 for(const e of [...h].reverse()){
  const inserted=[...e.after],removed=[...e.before];
  assert.equal(chars.slice(e.afterOffset,e.afterOffset+inserted.length).join(''),e.after,f+' unexpected performance hunk');
  chars=chars.slice(0,e.afterOffset).concat(removed,chars.slice(e.afterOffset+inserted.length));
 }
 return chars.join('');
}
function original(f){let s=beforePerf(f);if(f==='ls2027.html'){const ls=require('./ls2027-inventory-proof-ai.json');assert.equal(s.split(ls.after).length,2,'LS2027 differs outside approved inventory expansion');s=s.replace(ls.after,ls.before);assert.equal(s.split(ls.legacyDraw.after).length,2,'LS2027 differs outside approved allocation');s=s.replace(ls.legacyDraw.after,ls.legacyDraw.before)}for(const e of [...(proof.edits[f]||[])].reverse()){assert.equal(s.split(e.after).length,2,f+' changed outside registered edit');s=s.replace(e.after,e.before)}return s}
function inline(s){return [...s.matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(x=>!x[1].includes('src=')&&x[2].trim()).map(x=>x[2])}
test('all 333 legacy sources retain exact bytes outside authorized navigation, mobile and LS2027 inventory edits',()=>{assert.equal(Object.keys(proof.mappedSourceHashes).length,333);assert.equal(Object.keys(proof.edits).length,24);for(const [f,h] of Object.entries(proof.mappedSourceHashes))assert.equal(hash(original(f)),h,f);for(const f of Object.keys(proof.edits))for(const script of inline(read(f)))new Function(script)});
test('17 fixed-target adapters perform one automatic replacement, retain exact noscript and recover the same target on synchronous failure',()=>{assert.equal(proof.fixedTargets.length,17);for(const f of proof.fixedTargets){const s=read(f),old=original(f),target=old.match(/http-equiv=["']refresh["'][^>]*content=["']0;\s*url=([^"']+)/i)[1];assert(s.includes('<noscript>'));assert.equal((s.match(/http-equiv=["']refresh["']/gi)||[]).length,1);const script=inline(s).at(-1);for(const fail of [false,true]){const moves=[],metas=[],context={window:{location:{replace(u){moves.push(u);if(fail)throw Error('synthetic refusal')}}},document:{createElement:tag=>({tag}),head:{appendChild(el){metas.push(el)}}}};vm.runInNewContext(script,context);assert.deepEqual(moves,[target]);assert.equal(metas.length,fail?1:0);if(fail){assert.equal(metas[0].httpEquiv,'refresh');assert.equal(metas[0].content,'0; url='+target)}}}});
test('heavy loader navigation locks first selected URL and preserves it as manual link even when navigation throws',()=>{for(const f of proof.heavyScreens){const helper=proof.edits[f].find(e=>e.after.includes('let legacyRedirectCommitted'));assert(helper);for(const fail of [false,true]){const moves=[],link={hidden:true},status={};const c={window:{location:{replace(u){moves.push(u);if(fail)throw Error('synthetic refusal')}}},document:{getElementById(id){return id==='status'?status:link}}};vm.runInNewContext(helper.after+'\nlegacyRedirectOnce("https://example.invalid/a");legacyRedirectOnce("https://example.invalid/b");',c);assert.deepEqual(moves,['https://example.invalid/a']);assert.equal(link.href,'https://example.invalid/a');assert.equal(link.hidden,false);if(fail)assert.match(status.textContent,/Continue to the selected destination/)}const html=read(f);assert.match(html,/min-height: calc\(100svh - 2rem\)/);assert.match(html,/\.progress-bar-fill \{ animation: none; transition: none; \}/);assert.match(html,/prefers-reduced-motion/)}});
function store(){const map=new Map;return {getItem:key=>map.get(key)||null,setItem:(key,value)=>map.set(key,String(value)),removeItem:key=>map.delete(key),snapshot:()=>Object.fromEntries(map)}}
async function launch(f,s,seed,max,failCache=false,failNav=false,ai=false){let x=seed>>>0,draws=0;const moves=[],links=[],listeners=[],timers=[],elements=new Map,el=id=>{if(!elements.has(id))elements.set(id,{id,style:{},textContent:'',href:'',hidden:true,classList:{add(){}}});return elements.get(id)},local=store(),session=store();
 const rand={getRandomValues(a){for(let i=0;i<a.length;i++){x=(Math.imul(x,1664525)+1013904223)>>>0;a[i]=x;draws++}return a}};
 const location={search:'?max='+max,replace(u){moves.push(String(u));if(failNav)throw Error('synthetic refusal')}};
 class FakeCache{constructor(k,gen){this.gen=gen}prewarm(){return Promise.resolve()}async getURLWithTimeout(){if(failCache)throw Error('synthetic cache failure');return this.gen()}}
 class FixedDate extends Date{static now(){return 1800000000000}}
 const doc={readyState:'loading',getElementById:el,addEventListener(type,cb){listeners.push(cb)},createElement:tag=>({tag}),body:{appendChild(n){links.push(n);}},head:{appendChild(n){links.push(n)}}};
 const c={location,URLSearchParams,URL,Date:FixedDate,crypto:rand,localStorage:local,sessionStorage:session,FailoverCache:FakeCache,document:doc,console:{error(){},log(){},warn(){}},setTimeout(cb){timers.push(cb)},clearTimeout(){},__SRS_AI_SELECTED__:ai};c.window=c;c.globalThis=c;
 for(const js of inline(s))vm.runInNewContext(js,c);
 await new Promise(setImmediate);
 for(const fn of listeners)fn();
 for(const fn of timers)fn();
 return {moves,draws,local:local.snapshot(),session:session.snapshot(),links,chosen:el('target-link').href,continue:el('legacy-selected-link').href};
}
test('seeded real legacy scheduler, v1, v3 and v7 selection outputs and storage are identical across 1,000 paired cases',async()=>{const files=['all503020-scheduler.html','all503020v1.html','all503020v3.html','all503020v7.html'];for(const f of files){const old=original(f),next=read(f);for(let i=0;i<250;i++){const args=[i*7919+123,[1,3,11,29][i%4],i%5===0],a=await launch(f,old,...args),b=await launch(f,next,...args);assert.deepEqual(b.moves,a.moves,f+' '+i);assert.equal(b.draws,a.draws,f+' RNG '+i);assert.deepEqual(b.local,a.local);assert.deepEqual(b.session,a.session)}}const a=await launch(files[0],read(files[0]),42,11,false,false,true);assert.equal(a.draws,0);assert.deepEqual(a.moves,[])});
test('selected manual fallback stays exact when the browser refuses a legacy navigation',async()=>{for(const f of ['all503020v1.html','all503020v3.html','all503020v7.html','all503020-scheduler.html']){const a=await launch(f,read(f),42,11,false,true);assert.equal(a.moves.length,1);const observed=f.endsWith('v1.html')?a.chosen:f.endsWith('scheduler.html')?a.continue:a.links[0]?.href;assert.equal(observed,a.moves[0],f)}});

test('all 333 sources match the dated backup exactly after reversing approved performance hunks',()=>{
 const p=proof.performance;assert.equal(Object.keys(p.sourceHashes).length,333);
 for(const [f,h] of Object.entries(p.sourceHashes)){
  assert.equal(hash(beforePerf(f)),h,f+' reconstructed baseline');
  assert.equal(hash(read(f)),p.afterHashes[f],f+' tested outcome');
 }
 assert.equal(Object.keys(p.edits).length,221);
});
function executableScripts(html){return [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(x=>!(/\bsrc\s*=/.test(x[1]))&&!(/type\s*=\s*["'](?:application\/json|application\/ld\+json|text\/plain)/i.test(x[1]))).map(x=>x[2]);}
test('all modified executable scripts parse at least as well as baseline; rendering-only patches retain exact CSS and noscript links',()=>{
 const p=proof.performance;let js=0;
 for(const f of Object.keys(p.edits)){
  const old=beforePerf(f),now=read(f);
  if(f.endsWith('.js')){new vm.Script(now);js++;continue}
  const a=executableScripts(old),b=executableScripts(now);assert.equal(a.length,b.length,f);
  for(let i=0;i<a.length;i++){if(a[i]===b[i])continue;let valid=true;try{new vm.Script(a[i]);}catch{valid=false}if(valid){new vm.Script(b[i]);js++;}else assert.fail(f+' modified script previously not canonical JavaScript');}
 }
 assert(js>50);
 for(const f of p.categories.render){const now=read(f),old=beforePerf(f);const link=old.match(/<link rel="stylesheet" href="(?:\.\.\/)?common\/srs-route-dark\.css\?v=20270102-35">/)[0];assert(now.includes(link.replace('rel="stylesheet"','rel="stylesheet" media="print" onload="this.media=\'all\'"')+'<noscript>'+link+'</noscript>'),f);assert(now.includes('GitHub dark first paint'),f);}
});
function queueRuntime(html,seed,config,max){
 let word=seed>>>0,draws=0;const local=store(),session=store(),progress=[];
 const rand={getRandomValues(a){for(let i=0;i<a.length;i++){word=(Math.imul(word,1664525)+1013904223)>>>0;a[i]=word;draws++;}return a;}};
 class FixedDate extends Date{static now(){return 1800000000000}}
 const main=executableScripts(html).find(s=>s.includes('async function preloadUrls'));
 const begin=main.indexOf('const DEFAULT_MAX'),end=main.indexOf('// Main execution');assert(begin>=0&&end>begin);
 const ui={style:{},textContent:'',innerHTML:''}; const c={crypto:rand,Date:FixedDate,location:{search:'?max='+max},URLSearchParams,localStorage:local,sessionStorage:session,Map,console:{error(){},log(){}},document:{getElementById(){return ui}},AllConfigFresh:{fetch(){throw Error('unexpected fetch')}},__legacyPerfRngWord0:new Uint32Array(1),__legacyPerfRngWord1:new Uint32Array(1),__legacyPerfRngWord2:new Uint32Array(1),__legacyPerfRngWord3:new Uint32Array(1)};
 c.window=c;vm.createContext(c);vm.runInContext(main.slice(begin,end)+'\nthis.runQueue = preloadUrls;',c);
 return async()=>{const urls=await c.runQueue(100,{config});return {urls:[...urls],draws,local:local.snapshot(),session:session.snapshot()}};
}
test('all three 100-draw cache builders preserve exact destinations, RNG count and storage across seeded current-registry fixtures',async()=>{
 const config=require('../config/all.json');
 for(const f of ['all503020v4.html','all503020v5.html','all503020v6.html'])for(let i=0;i<8;i++){
  const seed=123+i*7919,max=[1,3,11,29][i%4];
  // Two consecutive queue refills, same storage and random stream.
  const a=queueRuntime(beforePerf(f),seed,config,max),b=queueRuntime(read(f),seed,config,max);
  for(let j=0;j<2;j++)assert.deepEqual(await b(),await a(),f+' seed '+seed+' refill '+j);
 }
});
function fakeIDB(){let attempts=0,fail=false;const dbs=[];const api={get attempts(){return attempts},get dbs(){return dbs},rejectNext(){fail=true},open(){attempts++;const req={};const failThis=fail;fail=false;queueMicrotask(()=>{if(failThis){req.error=Error('fixture open failed');req.onerror();return;}const db={closed:false,close(){this.closed=true},objectStoreNames:{contains:()=>true}};dbs.push(db);req.result=db;req.onsuccess();});return req;}};return api;}
function cacheType(source,idb){const c={module:{exports:{}},indexedDB:idb,console:{error(){},log(){},warn(){}},setTimeout,clearTimeout,Promise,Date};vm.runInNewContext(source,c);return c.module.exports;}
test('legacy failover shares opens, releases version-changed connections, retries failed opens, and avoids only unchanged full cache writes',async()=>{
 const fake=fakeIDB(),Type=cacheType(read('common/failover-cache.js'),fake),cache=new Type('fixture',()=> 'https://example.invalid/source');
 const dbs=await Promise.all([cache.openDB(),cache.openDB(),cache.openDB()]);assert.equal(fake.attempts,1);assert.equal(dbs[0],dbs[1]);assert.equal(dbs[1],dbs[2]);
 dbs[0].onversionchange();assert.equal(dbs[0].closed,true);fake.rejectNext();await assert.rejects(cache.openDB());const after=await cache.openDB();assert.notEqual(after,dbs[0]);assert.equal(fake.attempts,3);after.onclose();await cache.openDB();assert.equal(fake.attempts,4);
 let saves=0,generates=0,data={urls:['a','b'],totalGenerated:2,lastReset:100};const c=new Type('fixture',()=>{generates++;return 'c'});c.getCache=async()=>structuredClone(data);c.saveCache=async x=>{saves++;data=structuredClone(x)};await c.backgroundRefill();assert.equal(saves,0);assert.equal(generates,0);data.urls=['a'];await c.backgroundRefill();assert.deepEqual(data.urls,['a','c']);assert.equal(saves,1);assert.equal(generates,1);
});
function seedBootstrap(html,existing,seeds,mode='soft',oldSig='fixed'){
 const text=executableScripts(html).find(x=>x.includes('async function bootstrapDB'));
 const begin=text.indexOf('async function bootstrapDB'),end=text.indexOf('\n    }',begin)+6;assert(end>begin);
 const seed={items:seeds},writes=[],metaWrites=[],data=new Map(existing.map(r=>[r.url,structuredClone(r)]));
 const c={RAW_SEED:seed,SEED_SIG:'fixed',KEY_SEED_SIG:'signature',KEY_WILDCARD_LIST:'wildcards',SEED_SYNC_MODE:mode,document:{getElementById(){return{textContent:JSON.stringify(seed)}}},safeParseSeed:()=>seed,SkywayUtils:{safeParseSeed:()=>seed,canonicalSeedString:()=>'',fnv1aHex:()=> 'fixed'},getAll:async()=>[...data.values()].map(x=>structuredClone(x)),putMany:async(db,rows)=>{writes.push(rows.length);for(const row of rows)data.set(row.url,structuredClone(row));},metaGet:async(db,k)=>k==='signature'?oldSig:[],metaSet:async(db,k,v)=>{metaWrites.push([k,v]);},Map,Math,Number,Object,JSON,Array,console};
 vm.createContext(c);vm.runInContext(text.slice(begin,end)+'\nthis.run=bootstrapDB;',c);return async()=>{const result=await c.run({});return {rows:JSON.parse(JSON.stringify(result)),stored:JSON.parse(JSON.stringify([...data.values()])),writes,metaWrites};};
}
test('six actual seed bootstrap functions retain ordered weights, records and user ratings while eliminating unchanged writes',async()=>{
 for(const f of proof.performance.categories.seed){
  const seeds=[{url:'https://example.invalid/1',probabilityWeight:4},{url:'https://example.invalid/2',probabilityWeight:8}];const rows=[{url:seeds[0].url,baseWeight:4,delta:2,effectiveWeight:6,lastRatedAt:12,timesShown:3,lastShownAt:210},{url:seeds[1].url,baseWeight:8,delta:0,effectiveWeight:8,lastRatedAt:0,timesShown:0,lastShownAt:0},{url:'https://example.invalid/3',baseWeight:1,delta:0,effectiveWeight:1,lastRatedAt:0,timesShown:0,lastShownAt:0}];
  for(const mode of ['soft','hard'])for(const changed of [false,true]){const active=structuredClone(seeds);if(changed){active[0].probabilityWeight=7;active.push({url:'https://example.invalid/new',probabilityWeight:2});}
  const a=await seedBootstrap(beforePerf(f),rows,active,mode,changed?'old':'fixed')(),b=await seedBootstrap(read(f),rows,active,mode,changed?'old':'fixed')();assert.deepEqual(b.rows,a.rows,f);assert.deepEqual(b.stored,a.stored,f);if(!changed){assert.equal(b.writes.reduce((x,y)=>x+y,0),0,f);}else assert(b.writes.reduce((x,y)=>x+y,0)<=a.writes.reduce((x,y)=>x+y,0),f);}
 }
});

test('buffer reuse keeps each direct cryptographic draw, value conversion and all other executable text exact',()=>{
 const p=proof.performance;let verified=0;
 for(const f of p.categories.rng){if(f.endsWith('.js'))continue;
  if(p.categories.delay.includes(f)||p.categories.queue.includes(f)||p.categories.seed.includes(f))continue;
  const old=executableScripts(beforePerf(f)),now=executableScripts(read(f));
  for(let i=0;i<old.length;i++){
   if(old[i]===now[i])continue;
   const re=/\nconst (__legacyPerfRngWord\d+) = new Uint32Array\(1\);\n/;const m=now[i].match(re);assert(m,f);
   const reconstructed=now[i].replace(re,'').replaceAll('crypto.getRandomValues('+m[1]+')[0]','crypto.getRandomValues(new Uint32Array(1))[0]');assert.equal(reconstructed,old[i],f);verified++;
  }
 }
 assert(verified>50);
 let calls=0,word=123;const c={window:{crypto:{getRandomValues(a){calls++;word=(Math.imul(word,1664525)+1013904223)>>>0;a[0]=word;return a}}}};vm.createContext(c);
 const a=read('common/random-utils.js').match(/const __legacyPerfSharedRngWord[\s\S]*?\n\}/)[0];vm.runInContext(a,c);
 let expected=123;for(let i=0;i<48415;i++){expected=(Math.imul(expected,1664525)+1013904223)>>>0;assert.equal(c.getSecureRandomNumber(),expected/4294967296);}assert.equal(calls,48415);
});
test('cosmetic delays vanish while chosen destination fallback, actual timeout budgets and AI lane guard are retained',()=>{
 const s=read('all503020-scheduler.html');assert(!s.includes('}, 500);'));assert(s.includes('legacyRedirectOnce(targetUrl);'));assert(s.includes('if (window.__SRS_AI_SELECTED__ === true) return;'));
 for(const f of ['game-theory-randomizer-stash2to3.html','project-management-randomizer-stash2to5.html'])assert(read(f).includes('setTimeout(() => window.location.replace(first), 0);'));
 const cache=read('common/failover-cache.js');for(const fragment of ['options.slowLoadTimeout || 3000','Math.min(150, waitMs)','options.cacheSize || 2','options.maxTotalCached || 50','options.resetThreshold || 100'])assert(cache.includes(fragment));
});
