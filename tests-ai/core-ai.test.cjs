const {test}=require('node:test');const assert=require('node:assert/strict');const C=require('../common/srs-engine-ai.js'),L=require('../common/srs-lane-router-ai.js');const cfg=require('../config/all.json');
function seed(n=1){return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
const loc='https://sktoushi.github.io/su/all503020-scheduler.html';const q=x=>new URLSearchParams(x);const D=C.DAY;
test('exact top-level split over all uint32 quarters and boundary points',()=>{for(const [n,lane] of [[0,'ai'],[0x3fffffff,'ai'],[0x40000000,'legacy'],[0xffffffff,'legacy']])assert.equal(L.decide(q('max=11'),'',loc,()=>n).lane,lane)});
test('forced test modes do not consume random words',()=>{for(const mode of ['ai','legacy'])assert.deepEqual(L.decide(q('mode='+mode),'',loc,()=>{throw Error('must not draw')}),{kind:'forced',lane:mode})});
test('legacy recursion stays legacy; AI forced override wins',()=>{for(const caller of L.recursive){assert.equal(L.decide(q('max=4'),'https://sktoushi.github.io/su/'+caller,loc,()=>0).lane,'legacy')}assert.equal(L.decide(q('mode=ai'),'https://sktoushi.github.io/su/skyway-scheduler.html',loc,()=>0xffffffff).lane,'ai')});
test('100000 seeded auto decisions approximate intended 75/25',()=>{let r=seed(345),ai=0;for(let i=0;i<100000;i++)ai+=L.decide(q('max=11'),'',loc,()=>Math.floor(r()*4294967296)).lane==='ai';assert(Math.abs(ai/100000-.25)<.005,ai)});
test('forced and recursive counters are separate from automatic counts',()=>{const m=new Map(),s={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};for(const kind of ['auto','forced','recursive'])L.record(s,{kind,lane:'ai'});assert.deepEqual(JSON.parse(m.get('srs-ai-v1:lane-counts')),{auto_ai:1,forced_ai:1,recursive_ai:1})});
test('invalid random fails closed to legacy',()=>assert.equal(L.decide(q(''),'',loc,()=>-1).lane,'legacy'));
test('source key keeps issue comment identity and strips tracking',()=>{const a=C.identify('https://github.com/sktoushi/stash12/issues/17?utm_source=abc#issuecomment-123');assert(a.key.endsWith('/17#issuecomment-123'));assert.equal(a.family,'sktoushi/stash12');assert.notEqual(a.key,C.identify('https://github.com/sktoushi/stash12/issues/17').key)});
test('signed, credential, javascript and oversized references never enter review',()=>{for(const u of ['https://private-user-images.githubusercontent.com/a?jwt=foo','https://x.com/a?token=abc','https://x.com/a?X-Amz-Signature=x','javascript:alert(1)','https://user:pass@example.org/a','https://x.com/'+ 'z'.repeat(1800)])assert.equal(C.identify(u),null,u)});
test('dynamic image galleries and Tatoeba cannot be graded as a stable source',()=>{const state=C.newState();for(const u of ['https://tatoeba.org/en/sentences/show/jpn','https://sktoushi.github.io/img12/all.html','https://sktoushi.github.io/loop/looptube7.html?roll=1']){const a=C.identify(u);assert.equal(a.gradable,false);assert.equal(C.grade(state,a,'good','x'),null)}});
test('opening and skipping never count as successful recall',()=>{const state=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1');let r=C.noteOpen(state,src,1000);assert.equal(r.reviews,0);assert.equal(C.reviewPriority(r,1000),0);assert.equal(state.stats.graded,0)});
test('grade receipt idempotence and interval ordering',()=>{const values={};for(const g of C.GRADES){const state=C.newState(),a=C.identify('https://github.com/a/stash1/issues/1');C.noteOpen(state,a,1000);let r=C.grade(state,a,g,'same',1000);values[g]=r.interval;assert.equal(C.grade(state,a,g,'same',2000),null);assert.equal(state.stats.graded,1)}assert(values.again<values.hard&&values.hard<values.good&&values.good<values.easy)});
test('due priority only from explicit graded review and cooldown',()=>{const s=C.newState(),a=C.identify('https://github.com/a/stash1/issues/1'),n=100000;C.noteOpen(s,a,n);assert.equal(C.reviewPriority(s.records[a.key],n+D),0);const r=C.grade(s,a,'again','q',n);assert.equal(C.reviewPriority(r,n+1),0);assert(C.reviewPriority(r,r.due)>0);C.markUnavailable(s,a,n+1);assert.equal(C.reviewPriority(r,n+D),0)});
test('live registry ranges have valid configured membership; no issue below start/above end',()=>{for(const g of ['repositories','repositories2x','repositories3x','repositories10x']){const state=C.newState(),r=C.rangeList(cfg,g),rng=seed(99);for(let i=0;i<500;i++){const p=C.pickRegistry(cfg,g,state,{},rng,1000);assert(p&&C.contains(r,p.key));C.noteOpen(state,C.identify(p.url),1000)}}});
test('recent active family weighted windows match live registry limits dynamically',()=>{const group=cfg.repositories10x;const highest=Math.max(...Object.keys(group).filter(x=>/^stash\d+$/.test(x)).map(x=>Number(x.slice(5))));const windows={'':75,x2:45,x3:32,x10:10};const r=C.rangeList(cfg,'repositories10x',{activeOnly:true,windowBySuffix:windows,weightBySuffix:{'':1,x2:2,x3:3,x10:10}});for(const a of r){assert(new RegExp('^stash'+highest+'(?:x2|x3|x10)?$').test(a.name));const suffix=a.name.match(/x(?:2|3|10)$/)?.[0]||'',v=group[a.name];assert.equal(a.count,Math.min(windows[suffix],Number(v.issueEndNumber)-Number(v.issueStartNumber??1)+1));}});
test('review lane can choose due exact issue, and exploration never leaves configured range',()=>{const state=C.newState(),c={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:100}}},n=1000,src=C.identify('https://github.com/a/stash1/issues/42');C.noteOpen(state,src,n);const r=C.grade(state,src,'good','abc',n);state.recent=[];const p=C.pickRegistry(c,'repositories',state,{},()=>0,r.due+1);assert.equal(p.reason,'due-review');assert.equal(p.key,src.key);const other=C.pickRegistry(c,'repositories',state,{reviewShare:.25},()=>.9,r.due+1);assert(C.contains(C.rangeList(c),other.key))});
test('unknown or blocked ranges never fabricate a source',()=>{assert.throws(()=>C.rangeList({repositories:{bad:{username:'../bad',issueStartNumber:1,issueEndNumber:5}}}));const s=C.newState(),c={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:1}}},src=C.identify('https://github.com/a/stash1/issues/1');C.markUnavailable(s,src,1000);assert.equal(C.pickRegistry(c,'repositories',s,{},()=>0,1001),null)});
test('local AI route mapping isolates internal paths and respects external boundaries',()=>{const map={'allv1.html':'allv1-ai.html','all503020-scheduler.html':'all503020-scheduler-ai.html'};assert.equal(C.routeLocal('allv1.html?x=1',map,loc).url,'https://sktoushi.github.io/su/allv1-ai.html?x=1');assert.equal(C.routeLocal('https://sktoushi.github.io/img12/all.html',map,loc).kind,'external');assert.equal(C.routeLocal('unknown.html',map,loc).kind,'unknown-local');assert.equal(C.routeLocal('javascript:alert(1)',map,loc).kind,'invalid');assert.equal(C.routeLocal('allv1-ai.html',map,loc).kind,'ai')});
test('corrupt state sanitizes within bounded history and storage',()=>{const s=C.newState();s.records={bad:{due:'INVALID'}};s.recent=Array.from({length:100},(_,i)=>'https://example.invalid/recent/'+i);s.stats.opened=-9;s.prefs.reviewShare=999;const a=C.sanitizeState(s);assert.equal(a.recent.length,32);assert.equal(Object.keys(a.records).length,0);assert.equal(a.stats.opened,0);assert.equal(a.prefs.reviewShare,.75)});

test('explicit legacy links remain legacy inside AI screens',()=>{assert.equal(C.routeLocal('all503020-scheduler.html?mode=legacy',{'all503020-scheduler.html':'all503020-scheduler-ai.html'},loc).kind,'explicit-legacy')});
test('PDF pages remain distinct, relative links become absolute',()=>{const a=C.identify('https://example.com/book.pdf#page=25'),b=C.identify('https://example.com/book.pdf#page=26');assert.notEqual(a.key,b.key);assert.equal(C.identify('thing.pdf',loc).url,'https://sktoushi.github.io/su/thing.pdf')});
test('recent again item becomes eligible after actual due time',()=>{const s=C.newState(),g={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:100}}},src=C.identify('https://github.com/a/stash1/issues/42');C.noteOpen(s,src,1000);const r=C.grade(s,src,'again','r1',1000);assert.equal(C.pickRegistry(g,'repositories',s,{},()=>0,r.due+1).key,src.key)});
test('fresh comprehension checks do not masquerade as delayed retention',()=>{const s=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1'),t=5000;C.noteOpen(s,src,t);const r=C.grade(s,src,'easy','study',t,'study');assert.equal(r.interval,C.DAY);assert.equal(r.lastEvidence,'study');assert.equal(s.stats.delayedSuccesses,0);C.grade(s,src,'good','delay',r.due,'delayed');assert.equal(r.lastEvidence,'delayed');assert.equal(s.stats.delayedSuccesses,1)});
test('risk index increases with elapsed time and cannot imply measured mastery',()=>{const s=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1');const r=C.grade(s,src,'good','a',10000);assert.equal(C.recallRisk(r,10000),0);assert(C.recallRisk(r,r.due)>.09);assert(C.recallRisk(r,r.due+C.DAY)>C.recallRisk(r,r.due))});
test('global due selection uses the union only, with exploration available',()=>{const s=C.newState(),c={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:100}},repositories2x:{stash1x2:{username:'a',issueStartNumber:1,issueEndNumber:30}}},n=1000,src=C.identify('https://github.com/a/stash1x2/issues/17');C.noteOpen(s,src,n);const r=C.grade(s,src,'good','global',n);assert.equal(C.pickGlobalDue(c,s,()=>0,r.due+1).key,src.key);assert.equal(C.pickGlobalDue(c,s,()=>.99,r.due+1),null);assert.equal(C.pickGlobalDue({repositories:c.repositories},s,()=>0,r.due+1),null)});
test('review debt raises but bounds review share, recovery lane can select a fresh lapse',()=>{const s=C.newState();assert(C.dueShare(s,100,.55)>C.dueShare(s,1,.55));assert(C.dueShare(s,1e9,.75)<=.85);let a=C.identify('https://github.com/a/stash1/issues/1');C.noteOpen(s,a,1000);let r=C.grade(s,a,'again','loss',1000);assert.equal(C.selectDue([r],s,r.due+1,()=>0).mode,'recovery')});
test('ungraded re-opening cannot refresh a prior recall timestamp or risk estimate',()=>{const s=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1'),n=10000;const r=C.grade(s,src,'good','r',n);const later=n+C.DAY;const risk=C.recallRisk(r,later);C.noteOpen(s,src,later);assert.equal(r.lastGradeAt,n);assert.equal(C.recallRisk(r,later),risk);assert.equal(r.due,later)});
test('persisted corrupt unsafe source URLs cannot become dashboard links',()=>{const s=C.newState(),good=C.identify('https://github.com/a/stash1/issues/1').key;s.records[good]={last:100,due:200,url:'javascript:alert(1)',reviews:1};s.records['javascript:alert(2)']={last:100,due:200,url:'https://other.example'};const clean=C.sanitizeState(s);assert.equal(Object.keys(clean.records).length,1);assert.equal(clean.records[good].url,good)});
test('dynamic tools cannot be mistaken for stable content, exact language/PDF can',()=>{for(const u of ['https://www.google.com/search?q=example&udm=2','https://example.com/randomizer.html','https://example.com/view-now.html?fileName=x.pdf','https://tatoeba.org/en/sentences/show/jpn'])assert.equal(C.identify(u).gradable,false,u);for(const u of ['https://tatoeba.org/en/sentences/show/12345','https://example.com/view-now.html?fileName=x.pdf&page=43','https://github.com/a/randomizer/issues/22'])assert.equal(C.identify(u).gradable,true,u)});
test('presentations affect repeat suppression without recording mastery',()=>{let s=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1');C.notePresented(s,src);assert.equal(s.stats.presented,1);assert.equal(s.stats.opened,0);assert.equal(s.stats.graded,0);assert.equal(Object.keys(s.records).length,0);assert.equal(s.recentPresented[0],src.key);assert.equal(C.sanitizeState(s).recentPresented[0],src.key)});
test('practice plan from explicit evidence, not manufactured source insight',()=>{let source=C.identify('https://github.com/a/stash1/issues/2'),s=C.newState();assert.equal(C.practicePlan(source,null).id,'discover');let r=C.grade(s,source,'again','q1',1000);assert.equal(C.practicePlan(source,r).id,'reconstruct');C.grade(s,source,'hard','q2',1000);assert.equal(C.practicePlan(source,r).id,'contrast');C.grade(s,source,'good','q3',1000);assert(['transfer','contrast','teach'].includes(C.practicePlan(source,r).id));assert.equal(C.practicePlan(source,r,'boundary').id,'boundary');assert.equal(C.practicePlan(C.identify('https://www.google.com/search?q=example'),r,'teach').id,'observation')});
test('delayed stability model orders grades and closer retention target shortens interval',()=>{const src=C.identify('https://github.com/a/stash1/issues/1'),n=100000,s=C.newState();C.grade(s,src,'good','seed',n,'study');const t=n+C.DAY,ints={};for(const g of C.GRADES){const z=C.sanitizeState(s);ints[g]=C.grade(z,src,g,g,t,'delayed').interval}assert(ints.again<ints.hard&&ints.hard<ints.good&&ints.good<ints.easy,JSON.stringify(ints));const a=C.sanitizeState(s),b=C.sanitizeState(s);a.prefs.targetRetention=.85;b.prefs.targetRetention=.95;assert(C.grade(a,src,'good','a',t,'delayed').interval>C.grade(b,src,'good','b',t,'delayed').interval)});
test('explicit delayed calibration observes prediction before grade, never from study',()=>{const s=C.newState(),src=C.identify('https://github.com/a/stash1/issues/1'),t=100000;C.grade(s,src,'good','study',t,'study');let p=C.prediction(s.records[src.key],t+C.DAY);C.grade(s,src,'again','delay',t+C.DAY,'delayed');assert.equal(s.events[0].predicted,null);assert.equal(s.events[1].predicted,p);assert.equal(C.calibration(s,t+C.DAY).n,1);assert.equal(C.calibration(s,t+C.DAY).factor,1);const clean=C.sanitizeState(s);assert.equal(clean.events[1].predicted,p)});
test('fallback calibration reports overconfidence but rejects single-source correction and ignores immediate study',()=>{const s=C.newState(),now=1000000,key='https://github.com/a/stash1/issues/1';for(let i=0;i<60;i++)s.events.push({id:'e'+i,key,at:now-i,grade:'again',evidence:'delayed',predicted:.99});s.events.push({id:'study',key,at:now,grade:'easy',evidence:'study',predicted:.01});const m=C.calibration(s,now);assert.equal(m.n,60);assert.equal(m.actual,0);assert.equal(m.factor,1);assert.equal(m.sources,1);assert(Math.abs(m.effective-4)<1e-9);assert(m.brier>.9)});
test('backup omits cues by default, merge deduplicates explicit receipts and preserves newest graded schedule',()=>{const src=C.identify('https://github.com/a/stash1/issues/1'),a=C.newState(),n=1000;C.grade(a,src,'good','one',n,'study');a.records[src.key].cue='my private cue';a.records[src.key].topic='my topic';const b=C.backupState(a);assert.equal(b.state.records[src.key].cue,'');assert.equal(b.state.records[src.key].topic,'');assert.equal(C.backupState(a,true).state.records[src.key].cue,'my private cue');const later=C.sanitizeState(a);C.grade(later,src,'easy','two',n+C.DAY,'delayed');later.prefs.targetRetention=.95;const merged=C.mergeBackup(later,b);assert.equal(merged.records[src.key].lastGradeAt,n+C.DAY);assert.equal(merged.events.length,2);assert.equal(merged.prefs.targetRetention,.95);assert.equal(merged.records[src.key].cue,'my private cue');assert.equal(C.mergeBackup(merged,C.backupState(merged,true)).events.length,2);assert.throws(()=>C.mergeBackup(a,{schema:'wrong'}))});
test('dynamic open is not stored as a durable card; recent evidence reports self-rated days',()=>{const s=C.newState(),dynamic=C.identify('https://www.google.com/search?q=example&udm=2');C.noteOpen(s,dynamic,1000);assert.equal(s.stats.opened,1);assert.equal(Object.keys(s.records).length,0);const src=C.identify('https://github.com/a/stash1/issues/1'),n=Date.UTC(2027,0,1);C.grade(s,src,'good','study',n,'study');C.grade(s,src,'easy','later',n+C.DAY,'delayed');assert.deepEqual(C.recentEvidence(s,n+C.DAY,7),{days:7,grades:2,study:1,delayed:1,delayedGood:1,unique:1,historyFull:false})});
test('record eviction prioritizes explicit graded evidence over recent unguided browsing',()=>{const s=C.newState(),key='https://github.com/a/stash1/issues/1';s.records[key]={last:1,lastGradeAt:1,due:10000,interval:10000,reviews:1};for(let i=2;i<=5005;i++)s.records['https://github.com/a/stash1/issues/'+i]={last:i,due:i,interval:0,reviews:0};const clean=C.sanitizeState(s);assert.equal(Object.keys(clean.records).length,C.MAX_RECORDS);assert(clean.records[key]);});
test('exact eligible selection finds a remaining issue beyond the old bounded prefix',()=>{const s=C.newState(),cfg={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:100}}},n=1700000000000;for(let i=1;i<100;i++)C.markUnavailable(s,C.identify('https://github.com/a/stash1/issues/'+i),n);const p=C.pickRegistry(cfg,'repositories',s,{},()=>0,n+1);assert.equal(p.key,'https://github.com/a/stash1/issues/100')});
test('exploration excludes graded future items exactly, rather than retrying then choosing them',()=>{const s=C.newState(),cfg={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:10}}},n=1700000000000;for(let i=1;i<10;i++)C.grade(s,C.identify('https://github.com/a/stash1/issues/'+i),'good','r'+i,n,'study');const p=C.pickRegistry(cfg,'repositories',s,{},()=>0,n+1);assert.equal(p.key,'https://github.com/a/stash1/issues/10');assert.equal(p.reason,'new-or-ungraded')});
test('explicit throughput adapts to a debt measured in study-days, bounded by 85 percent',()=>{const s=C.newState(),n=1700000000000;for(let i=0;i<20;i++)s.events.push({at:n-6*C.DAY+i*10000,evidence:'study'});const debt=C.dueShare(s,20,.55,n);const none=C.dueShare(C.newState(),20,.55,n);assert(debt>none);assert(debt<=.85);assert.equal(C.dueShare(s,0,.55,n),0)});
test('exhausted novel range returns explicit early-practice or no eligible pick',()=>{const s=C.newState(),cfg={repositories:{stash1:{username:'a',issueStartNumber:1,issueEndNumber:1}}},n=1700000000000,u=C.identify('https://github.com/a/stash1/issues/1');C.grade(s,u,'good','r',n,'study');assert.equal(C.pickRegistry(cfg,'repositories',s,{},()=>0,n+1).reason,'early-practice');C.noteOpen(s,u,n+2);assert.equal(C.pickRegistry(cfg,'repositories',s,{},()=>0,n+3),null)});
test('graded capacity does not silently evict prior evidence when a new source is rated',()=>{const s=C.newState(),n=1700000000000;const base=C.identify('https://github.com/a/stash1/issues/1');const seed=C.grade(s,base,'good','initial',n,'study');for(let i=2;i<=C.MAX_RECORDS;i++){const key='https://github.com/a/stash1/issues/'+i;s.records[key]={...seed,key,url:key}}const src=C.identify('https://github.com/a/stash1/issues/'+(C.MAX_RECORDS+1));assert.equal(C.grade(s,src,'good','new',n+1,'study'),null);assert.equal(Object.keys(s.records).length,C.MAX_RECORDS);assert(s.records[base.key]);assert(C.grade(s,base,'good','existing',n+2,'study'))});
test('backup merge fails visibly rather than dropping graded cards when union exceeds cap',()=>{const s=C.newState(),b=C.newState(),n=1700000000000;const base=C.identify('https://github.com/a/stash1/issues/1');const seed=C.grade(s,base,'good','initial',n,'study');for(let i=2;i<=C.MAX_RECORDS;i++){const key='https://github.com/a/stash1/issues/'+i;s.records[key]={...seed,key,url:key}}C.grade(b,C.identify('https://github.com/a/stash1/issues/'+(C.MAX_RECORDS+1)),'good','new',n,'study');assert.throws(()=>C.mergeBackup(s,C.backupState(b)),/graded-record limit/);assert.equal(Object.keys(s.records).length,C.MAX_RECORDS)});
test('confidence is only stored for a real delayed grade, while optional comprehension flags are separate',()=>{const s=C.newState(),n=1700000000000,u=C.identify('https://github.com/a/stash1/issues/1');C.grade(s,u,'good','one',n,'study',{confidence:.9,rubric:3});assert.equal(s.events.at(-1).confidence,null);assert.equal(s.events.at(-1).rubric,3);C.grade(s,u,'again','two',n+C.DAY,'delayed',{confidence:.9,rubric:0});assert.equal(s.events.at(-1).confidence,.9);assert.equal(s.events.at(-1).rubric,0);assert(s.records[u.key].calibrationGap>0);const c=C.selfCalibration(s,n+C.DAY);assert.equal(c.n,1);assert.equal(c.overconfidentMisses,1);assert.equal(C.comprehensionEvidence(s,n+C.DAY).n,2);const safe=C.sanitizeState(s);assert.equal(safe.events.at(-1).confidence,.9);assert.equal(safe.records[u.key].lastRubric,0)});
test('comprehension flags guide the next practice without overriding an explicit preference',()=>{const u=C.identify('https://github.com/a/stash1/issues/1');const r={reviews:3,lastGrade:'good',lastRubric:1};assert.equal(C.practicePlan(u,r).id,'transfer');assert.equal(C.practicePlan(u,{...r,lastRubric:3}).id,'boundary');assert.equal(C.practicePlan(u,{...r,lastRubric:0}).id,'reconstruct');assert.equal(C.practicePlan(u,r,'teach').id,'teach')});
test('missing confidence/rubric are never interpreted as failure; invalid values ignored',()=>{const s=C.newState(),n=1700000000000,u=C.identify('https://github.com/a/stash1/issues/1');C.grade(s,u,'good','one',n,'study',{confidence:'0.9',rubric:8});assert.equal(C.selfCalibration(s,n).n,0);assert.equal(C.comprehensionEvidence(s,n).n,0);assert.equal(s.records[u.key].lastRubric,null)});
test('adaptive version weights keep all routes eligible, damp recent repeats, and use only adequate unforced delayed evidence',()=>{const s=C.newState(),now=1700000000000;const base=C.versionWeights(11,s,now);assert(base.every(x=>x.weight>0));s.recentVersions=[1,1,1];assert(C.versionWeights(11,s,now)[0].weight<base[0].weight);s.recentVersions=[];for(let i=0;i<7;i++)s.events.push({at:now,evidence:'delayed',routeVersion:2,routeForced:true,grade:'again'});assert.equal(C.versionWeights(11,s,now)[1].weight,base[1].weight);for(let i=0;i<7;i++)s.events.push({at:now,key:'https://example.invalid/route-test/'+i,evidence:'delayed',routeVersion:3,routeForced:false,grade:'again'});assert(C.versionWeights(11,s,now)[2].weight>base[2].weight);const evidence=C.routeEvidence(s,now);assert.equal(evidence[1].forced,7);assert.equal(evidence[1].delayed,0);assert.equal(evidence[2].delayed,7)});
test('expanded capacity supports over five thousand graded records while a normal store refuses oversized backups',()=>{const n=1700000000000,s=C.newState(C.EXPANDED_RECORDS),u=C.identify('https://github.com/a/stash1/issues/1'),seed=C.grade(s,u,'good','base',n,'study');for(let i=2;i<=5001;i++){const key='https://github.com/a/stash1/issues/'+i;s.records[key]={...seed,key,url:key}}const b=C.backupState(s);assert.equal(Object.keys(b.state.records).length,5001);assert.throws(()=>C.mergeBackup(C.newState(),b),/more graded records/);const merged=C.mergeBackup(C.newState(C.EXPANDED_RECORDS),b);assert.equal(Object.keys(merged.records).length,5001);assert.equal(merged.capacity,50000)});
test('indexed membership merges overlapping grouped registry ranges and preserves exact comment-anchor membership',()=>{const ranges=[{family:'a/stash1',start:2,end:10},{family:'a/stash1',start:8,end:12},{family:'a/stash1',start:20,end:21},{family:'a/stash2',start:1,end:5}];const idx=C.rangeIndex(ranges);assert.deepEqual(idx.get('a/stash1'),[[2,12],[20,21]]);assert(C.containsIndexed(idx,'https://github.com/A/stash1/issues/12#issuecomment-33'));assert(!C.containsIndexed(idx,'https://github.com/a/stash1/issues/13'));assert(!C.containsIndexed(idx,'https://evil.example/a/stash1/issues/2'))});
test('50k due selection remains bounded and eligible',()=>{const s=C.newState(C.EXPANDED_RECORDS),now=1700000000000,rows=[];for(let i=0;i<50000;i++)rows.push({key:'https://github.com/a/stash1/issues/'+(i+1),family:'a/stash1',reviews:1,lastGrade:'good',lastGradeAt:now-C.DAY,last:now-C.DAY,due:now-i*1000,interval:C.DAY,stability:C.DAY,lapses:0});const item=C.selectDue(rows,s,now,()=>.5);assert(item&&rows.includes(item.record))});
test('bounded study goals count only unique explicit grades, never skips or preview',()=>{const n=1700000000000;let s=C.newStudySession('fixture-session-1',5,'mixed',3,n);s=C.settleStudySession(s,'skip1','skip',n+1);assert.equal(s.completed,0);assert.equal(s.skipped,1);for(let i=0;i<5;i++)s=C.settleStudySession(s,'grade'+i,'grade',n+i+2);assert.equal(s.completed,5);assert.equal(s.done,true);assert.equal(C.settleStudySession(s,'extra','grade',n+10).completed,5);const p=C.newStudySession('preview-fixture',5,'due',11,n,true);assert.equal(C.settleStudySession(p,'fake','grade',n+1).completed,0);assert.equal(C.sanitizeStudySession(s,n+49*60*60000),null)});
test('known-due mode can review an explicitly rated stable source beyond the registry but never a new item',()=>{const s=C.newState(),n=1700000000000,u=C.identify('https://example.invalid/reading/lesson');assert.equal(C.pickKnownDue(s,()=>0,n),null);C.grade(s,u,'good','known',n,'study');assert.equal(C.pickKnownDue(s,()=>0,n),null);const pick=C.pickKnownDue(s,()=>0,n+2*C.DAY);assert.equal(pick.key,u.key);assert.equal(pick.reason,'due-review')});
function forgettingFixtures(state,now,seed=42,drift=false){let rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;for(let i=0;i<136;i++){const ratio=[.4,1,2,4,8,12,20][i%7],scale=drift&&i>=102?.60:1.6,success=rng()<C.curveProbability(ratio,scale);state.events.push({at:now-(136-i)*1000,key:'https://github.com/a/stash1/issues/'+(i%13+1),evidence:'delayed',grade:success?'good':'again',lagRatio:ratio,predicted:C.curveProbability(ratio,1)})}}
test('personal forgetting model needs adequate actual delayed lag evidence and validates on later attempts',()=>{const s=C.newState(),n=1700000000000;assert.equal(C.forgettingCurve(s,n).accepted,false);forgettingFixtures(s,n,42);const fit=C.forgettingCurve(s,n);assert.equal(fit.accepted,true);assert(fit.scale>1);assert(fit.validatedBrier<fit.baselineBrier);assert(fit.holdoutN>=10);const r={key:'fixture',reviews:3,stability:C.DAY,lastGradeAt:n-C.DAY,last:n-C.DAY,rateScale:fit.scale};assert(C.prediction(r,n)<.9)});
test('when later recall evidence contradicts the training fit, decline personalization',()=>{const s=C.newState(),n=1700000000000;forgettingFixtures(s,n,42,true);const fit=C.forgettingCurve(s,n);assert.equal(fit.accepted,false);assert.equal(fit.scale,1)});
test('lag ratio and rate correction remain bounded, only delayed grade events get model evidence',()=>{const s=C.newState(),n=1700000000000,u=C.identify('https://github.com/a/stash1/issues/1');C.grade(s,u,'good','first',n,'study');assert.equal(s.events.at(-1).lagRatio,null);C.grade(s,u,'good','second',n+C.DAY,'delayed');assert(Number.isFinite(s.events.at(-1).lagRatio));assert.equal(C.sanitizeState(s).events.at(-1).lagRatio,s.events.at(-1).lagRatio);assert.equal(s.records[u.key].rateScale,1)});
test('topic profile counts only graded owner-labelled records and exact topic focus never admits an unrelated due item',()=>{const s=C.newState(),n=1700000000000;for(const [i,t] of [[1,'Risk'],[2,'Japanese'],[3,'risk']]){const u=C.identify('https://github.com/a/stash1/issues/'+i),r=C.grade(s,u,'good','g'+i,n,'study');r.topic=t;r.cue='A fixture cue '+i}const p=C.topicProfile(s,n+2*C.DAY);assert.equal(p.find(t=>t.topic==='Risk').graded,2);assert.equal(p.find(t=>t.topic==='Risk').due,2);assert.equal(C.pickKnownDue(s,()=>0,n+2*C.DAY,'japanese').key,'https://github.com/a/stash1/issues/2');assert.equal(C.pickKnownDue(s,()=>0,n+2*C.DAY,'nonexistent'),null)});
test('contrast and cross-topic challenge draw only actual explicit cue/topic pairs, never claim a connection',()=>{const s=C.newState(),n=1700000000000;assert.equal(C.connectionPair(s),null);for(const [key,topic,cue] of [['https://github.com/a/stash1/issues/1','risk','Define loss'],['https://github.com/a/stash2/issues/2','risk','Explain uncertainty'],['https://github.com/a/stash3/issues/3','management','What is a bottleneck?']]){const r=C.grade(s,C.identify(key),'good','g'+key,n,'study');r.topic=topic;r.cue=cue}const c=C.connectionPair(s,'contrast',()=>0,n+2*C.DAY);assert.equal(c.first.topic,c.second.topic);assert.notEqual(c.first.key,c.second.key);assert.match(c.prompt,/distinction/);const t=C.connectionPair(s,'transfer',()=>0,n+2*C.DAY);assert.notEqual(t.first.topic,t.second.topic);assert.match(t.prompt,/No connection is assumed/);assert.equal(C.connectionPair(s,'unsupported'),null)});
test('playlist containers and explicit image search are ungraded discovery, stable individual media stays eligible',()=>{assert.equal(C.identify('https://music.youtube.com/playlist?list=example').gradable,false);assert.equal(C.identify('https://www.youtube.com/watch?v=abc&list=xyz').gradable,true);const image=C.identify('https://www.google.com/search?q=car&udm=2');assert.equal(image.kind,'visual');assert.equal(image.gradable,false)});
test('same-host HTTP legacy link is upgraded to guarded HTTPS AI, external origins remain external',()=>{const map={'a.html':'a-ai.html'},base='https://sktoushi.github.io/su/b-ai.html';const r=C.routeLocal('http://sktoushi.github.io/su/a.html',map,base);assert.equal(r.kind,'ai');assert.equal(r.url,'https://sktoushi.github.io/su/a-ai.html');assert.equal(C.routeLocal('https://other.github.io/su/a.html',map,base).kind,'external')});

test('self-authored answer keys remain local, capped, and absent from default backups',()=>{
 const s=C.newState(),src=C.identify('https://github.com/example/notes/issues/1');C.grade(s,src,'good','g1',1000,'study');
 s.records[src.key].cue='What is the causal mechanism?';s.records[src.key].answerKey='A bounded reference answer';s.records[src.key].topic='synthetic';
 assert.equal(C.sanitizeState(s).records[src.key].answerKey,'A bounded reference answer');
 assert.equal(C.backupState(s).state.records[src.key].answerKey,'');
 assert.equal(C.backupState(s,true).state.records[src.key].answerKey,'A bounded reference answer');
 const merged=C.mergeBackup(s,C.backupState(s));assert.equal(merged.records[src.key].answerKey,'A bounded reference answer');
 const transferred=C.mergeBackup(C.newState(),C.backupState(s,true));assert.equal(transferred.records[src.key].answerKey,'A bounded reference answer');
 s.records[src.key].answerKey='x'.repeat(650);assert.equal(C.sanitizeState(s).records[src.key].answerKey.length,600);
 assert(!JSON.stringify(C.practicePlan(src,s.records[src.key])).includes('x'.repeat(100)));
});
test('sensitive key fragments and spoofed media hostnames are recognized correctly',()=>{
 for(const u of ['https://example.org/callback#code=opaque','https://example.org/a#x-amz-signature=secret','https://example.org/a#api%5Fkey=secret'])assert.equal(C.identify(u),null);
 assert(C.identify('https://example.org/tutorial#code'));
 assert.equal(C.identify('https://notyoutube.com/watch?v=1').kind,'reference');
 assert.equal(C.identify('https://music.youtube.com/watch?v=1').kind,'media');
});
test('early assisted success cannot compress or postpone a mature independent review',()=>{
 const s=C.newState(),src=C.identify('https://github.com/example/notes/issues/3'),n=10*D;
 C.grade(s,src,'good','a',n,'study');C.grade(s,src,'easy','b',n+D,'delayed');
 const r=s.records[src.key],due=r.due,stability=r.stability,interval=r.interval;
 assert(due>n+D+6*C.MINUTE);
 C.grade(s,src,'good','c',n+D+C.MINUTE,'study');
 assert.equal(r.due,due);assert.equal(r.stability,stability);assert.equal(r.interval,interval);
 assert.equal(r.lastScheduledGrade,'easy');assert.equal(r.lastGrade,'good');assert.equal(r.lastEvidence,'study');assert.equal(r.delayedAttempts,1);assert.equal(r.studyChecks,2);
});
test('assisted success before a failed card is due retains its repair signal',()=>{
 const s=C.newState(),src=C.identify('https://github.com/example/notes/issues/4'),n=10*D;
 const r=C.grade(s,src,'again','a',n,'study'),due=r.due;
 C.grade(s,src,'good','b',n+C.MINUTE,'study');assert.equal(r.due,due);assert.equal(r.lastScheduledGrade,'again');assert.equal(C.practicePlan(src,r).id,'reconstruct');
 assert.equal(C.sanitizeState(s).records[src.key].lastScheduledGrade,'again');
});
test('early assisted failure can bring review forward but never move an existing earlier due date later',()=>{
 const s=C.newState(),src=C.identify('https://github.com/example/notes/issues/5'),n=10*D;
 const r=C.grade(s,src,'again','a',n,'study'),due=r.due;C.grade(s,src,'hard','b',n+C.MINUTE,'study');assert.equal(r.due,due);
 const s2=C.newState(),v=C.grade(s2,src,'easy','a',n,'study'),before=v.due;
 C.grade(s2,src,'again','b',n+C.MINUTE,'study');assert(v.due<before);assert.equal(v.lastScheduledGrade,'again');
});
test('seven-day workload partitions unique graded sources exactly once; unavailable sources are separate',()=>{
 const s=C.newState(),n=10*D;const rows=[[-8*D,0],[-C.MINUTE,0],[C.MINUTE,0],[D,0],[D+C.MINUTE,0],[7*D,0],[7*D+C.MINUTE,0],[-D,2*D]];
 for(let i=0;i<rows.length;i++){const a=C.identify('https://github.com/example/notes/issues/'+(50+i)),r=C.grade(s,a,'good','work-'+i,n-D,'study');r.due=n+rows[i][0];r.blockedUntil=rows[i][1]?n+rows[i][1]:0}
 const w=C.reviewWorkload(s,n);assert.equal(w.dueNow,2);assert.equal(w.olderDebt,1);assert.equal(w.blocked,1);assert.equal(w.later,1);assert.deepEqual(w.buckets.map(x=>x.count),[2,1,0,0,0,0,1]);assert.equal(w.graded,8);assert.equal(w.dueNow+w.blocked+w.later+w.buckets.reduce((t,x)=>t+x.count,0),w.graded);
});
test('dashboard atlas is an audited AI-only local utility route',()=>{
 const r=C.routeLocal('srs-route-atlas-ai.html',{},'https://sktoushi.github.io/su/srs-dashboard-ai.html');assert.equal(r.kind,'ai');
});
test('gap-focused review uses only explicit latest comprehension assessments and exact dimension',()=>{
 const s=C.newState(),n=10*D,rows=[null,1,2,4,7,0];
 for(let i=0;i<rows.length;i++){const a=C.identify('https://github.com/example/notes/issues/'+(100+i)),r=C.grade(s,a,'again','g-'+i,n-D,'study',{rubric:rows[i]});r.due=n-C.MINUTE}
 const profile=C.gapProfile(s,n);assert.deepEqual(profile.map(x=>x.known),[5,5,5]);assert.deepEqual(profile.map(x=>x.due),[3,3,3]);
 for(const bit of [1,2,4])for(let i=0;i<30;i++){const out=C.pickKnownDue(s,seed(i+1),n,'',bit),r=s.records[out.key];assert.notEqual(r.lastRubric,null);assert.equal(r.lastRubric&bit,0)}
 assert.equal(C.pickKnownDue(s,()=>0,n,'',8),null);assert.equal(C.gapPractice(2),'transfer');
 const session=C.newStudySession('fixture-gap-123',5,'gap',3,n,false,'',4);assert.equal(session.gapBit,4);assert.equal(C.settleStudySession(session,'r1','grade',n).gapBit,4);
 assert.equal(C.newStudySession('fixture-gap-123',5,'gap',3,n,false,'',8),null);
});
test('local history search normalizes cues and topics, pages deterministically, and never searches or reveals answer keys',()=>{
 const s=C.newState(),n=10*D;for(let i=0;i<25;i++){const src=C.identify('https://github.com/example/notes/issues/'+(200+i));const r=C.grade(s,src,'good','history-'+i,n-D+i*C.MINUTE,'study');r.cue=i===10?'区別：危機とリスク':'Risk and application';r.topic=i===10?'日本語':'Ｐｒｏｊｅｃｔ planning';r.answerKey='SECRET fixture';r.due=i%2?n+D:n-C.MINUTE}
 const ungraded=C.identify('https://github.com/example/notes/issues/500');C.noteOpen(s,ungraded,n);
 const norm=C.searchLearned(s,'PROJECT planning',{limit:20},n);assert.equal(norm.total,24);assert.equal(norm.items.length,20);assert.equal(C.searchLearned(s,'PROJECT planning',{limit:20,offset:20},n).items.length,4);
 assert.equal(C.searchLearned(s,'危機').items[0].key,'https://github.com/example/notes/issues/210');
 assert.equal(C.searchLearned(s,'SECRET fixture').total,0);assert(!JSON.stringify(norm).includes('SECRET fixture'));assert.equal(C.searchLearned(s,'500').total,0);
 assert.equal(C.searchLearned(s,'',{dueOnly:true},n).total,13);
 assert.equal(C.searchLearned(s,'https://github.com/example/notes/issues/210').items[0].key,'https://github.com/example/notes/issues/210');
});
test('cached local search uses the same exact results, excludes reference answers and evaluates due at query time',()=>{
 const s=C.newState(),n=10*D,src=C.identify('https://github.com/example/notes/issues/991'),r=C.grade(s,src,'good','cache',n,'study');r.cue='Mechanism';r.topic='risk';r.answerKey='fixture answer';r.due=n+C.MINUTE;
 const index=C.learnedSearchIndex(s);assert(!JSON.stringify(index).includes('fixture answer'));
 assert.deepEqual(C.searchLearnedIndex(index,'risk',{},n),C.searchLearned(s,'risk',{},n));
 assert.equal(C.searchLearnedIndex(index,'risk',{dueOnly:true},n).total,0);
 assert.equal(C.searchLearnedIndex(index,'risk',{dueOnly:true},n+C.MINUTE).total,1);
});
test('explicit weighted source pool preserves configured membership, due evidence and discovery weighting',()=>{
 const s=C.newState(),n=10*D,a='https://github.com/example/notes/issues/1',b='https://github.com/example/notes/issues/2',pdf='https://example.org/view-now.html?fileName=notes.pdf';
 const entries=[a,b,{url:pdf,weight:3}];let count=0,r=seed(515);
 for(let i=0;i<20000;i++){const p=C.pickExplicit(entries,s,{},r,n);assert([a,b,pdf].includes(p.url));count+=p.url===pdf;}
 assert(Math.abs(count/20000-.6)<.015);
 const known=C.grade(s,C.identify(a),'again','rec',n-D,'study');known.due=n-C.MINUTE;assert.equal(C.pickExplicit(entries,s,{},()=>0,n).url,a);assert.equal(C.pickExplicit(entries,s,{},()=>0,n).reason,'due-review');
 known.blockedUntil=n+D;for(let i=0;i<20;i++)assert.notEqual(C.pickExplicit(entries,s,{},seed(i),n).url,a);
 assert.equal(C.identify(pdf).gradable,false);assert.equal(C.grade(s,C.identify(pdf),'good','no',n),null);
});

test('early successful assisted checks preserve the risk forecast for an unchanged schedule',()=>{
 const s=C.newState(),src=C.identify('https://example.test/learning/card'),n=20*D;
 C.grade(s,src,'good','first',n,'study'); C.grade(s,src,'easy','independent',n+D,'delayed');
 const r=s.records[src.key],originalDue=r.due,at=n+D+30*C.MINUTE,forecast=C.prediction(r,originalDue);
 assert(at<originalDue);
 C.grade(s,src,'good','assisted',at,'study');
 assert.equal(r.lastGradeAt,at);assert.equal(r.due,originalDue);
 assert.equal(C.prediction(r,originalDue),forecast);
 assert.equal(C.prediction(C.sanitizeState(s).records[src.key],originalDue),forecast);
});
test('a delayed answer after early assisted study is counted but not used to calibrate an unchanged schedule',()=>{
 const s=C.newState(),src=C.identify('https://example.test/learning/assisted'),n=20*D;
 C.grade(s,src,'good','initial',n,'study'); C.grade(s,src,'good','repeat',n+C.MINUTE,'study');
 const r=s.records[src.key];assert.equal(r.lastScheduleAt,n);assert.equal(r.lastGradeAt,n+C.MINUTE);
 C.grade(s,src,'good','later-attempt',n+D,'delayed');
 assert.equal(s.stats.delayedAttempts,1);assert.equal(s.stats.delayedSuccesses,1);
 assert.equal(s.events.at(-1).predicted,null);assert.equal(s.events.at(-1).lagRatio,null);
 assert.equal(r.lastScheduleAt,n+D);assert.equal(C.calibration(s,n+D).n,0);
 C.grade(s,src,'good','independent-again',n+2*D,'delayed');assert.equal(C.calibration(s,n+2*D).n,1);
});

test('at full graded capacity a new exposure never expands or evicts any review record',()=>{
 const s=C.newState(),now=1700000000000,seed=C.grade(s,C.identify('https://example.test/card/0'),'good','seed',now,'study');
 for(let i=1;i<C.MAX_RECORDS;i++){const key='https://example.test/card/'+i;s.records[key]={...seed,key,url:key}}
 const novice=C.identify('https://example.test/card/new');const oldKeys=Object.keys(s.records);
 assert.equal(C.noteOpen(s,novice,now+1),null);assert.deepEqual(Object.keys(s.records),oldKeys);assert.equal(s.stats.opened,1);
 assert.equal(C.markUnavailable(s,novice,now+2),false);assert.equal(s.stats.unavailable,0);assert.deepEqual(Object.keys(s.records),oldKeys);
 assert(C.markUnavailable(s,C.identify(oldKeys[0]),now+3));assert.equal(s.stats.unavailable,1);
});
test('full mixed capacity evicts only an ungraded record to make room for another exposure',()=>{
 const s=C.newState(),now=1700000000000,seed=C.grade(s,C.identify('https://example.test/card/0'),'good','seed',now,'study');
 for(let i=1;i<C.MAX_RECORDS-1;i++){const key='https://example.test/card/'+i;s.records[key]={...seed,key,url:key}}
 const old=C.identify('https://example.test/card/old'),fresh=C.identify('https://example.test/card/new');C.noteOpen(s,old,now+2);
 assert(C.noteOpen(s,fresh,now+3));assert.equal(Object.keys(s.records).length,C.MAX_RECORDS);assert(!s.records[old.key]);assert(s.records[fresh.key]);assert.equal(Object.values(s.records).filter(x=>x.reviews>0).length,C.MAX_RECORDS-1);
});

test('delayed calibration and interval growth depend on pre-reveal recall time, not time spent reading',()=>{
 const n=1700000000000,source=C.identify('https://example.test/cards/evidence-time'),base=C.newState();
 C.grade(base,source,'good','first',n,'study');
 const a=C.sanitizeState(base),b=C.sanitizeState(base),reveal=n+C.DAY,settle=reveal+6*60*C.MINUTE;
 const expected=C.prediction(a.records[source.key],reveal);
 C.grade(a,source,'good','a',reveal,'delayed',{recallAt:reveal});
 C.grade(b,source,'good','b',settle,'delayed',{recallAt:reveal});
 assert.equal(b.events.at(-1).predicted,expected);assert.equal(b.events.at(-1).lagRatio,a.events.at(-1).lagRatio);
 assert.equal(b.records[source.key].interval,a.records[source.key].interval);assert.equal(b.records[source.key].due-a.records[source.key].due,settle-reveal);
 assert.equal(b.events.at(-1).observedAt,reveal);assert.equal(C.sanitizeState(b).events.at(-1).observedAt,reveal);
});
test('supplied invalid or impossibly early recall timestamps cannot manufacture independent delayed evidence',()=>{
 const n=1700000000000,source=C.identify('https://example.test/cards/time-validation'),s=C.newState();C.grade(s,source,'good','first',n,'study');
 for(const bad of [n-1,n+1,n+2*C.DAY,NaN,null,'1700000000000']){const a=C.sanitizeState(s);C.grade(a,source,'good','bad',n+C.DAY,'delayed',{recallAt:bad});assert.equal(a.stats.delayedAttempts,0);assert.equal(a.events.at(-1).predicted,null)}
});
test('model fitting cannot use other grades settled after the observed recall time',()=>{
 const n=1700000000000,source=C.identify('https://example.test/cards/causal-fit'),base=C.newState();C.grade(base,source,'good','first',n,'study');
 const reveal=n+2*C.DAY,settle=reveal+6*60*C.MINUTE,a=C.sanitizeState(base),b=C.sanitizeState(base);
 for(let i=0;i<80;i++)b.events.push({id:'other'+i,key:'https://example.test/cards/other'+i,at:reveal+i+1,evidence:'delayed',grade:'again',predicted:.99,lagRatio:1});
 assert(C.calibration(b,settle).factor<1);assert.equal(C.calibration(b,reveal).n,0);
 C.grade(a,source,'good','a',settle,'delayed',{recallAt:reveal});C.grade(b,source,'good','b',settle,'delayed',{recallAt:reveal});
 assert.equal(b.records[source.key].interval,a.records[source.key].interval);assert.equal(b.records[source.key].stability,a.records[source.key].stability);
});

test('an old overdue source just presented but not opened is cooled down across all adaptive due pools',()=>{
 const n=1700000000000,s=C.newState(),cfg={repositories:{stash1:{username:'example',issueStartNumber:1,issueEndNumber:2}}},a=C.identify('https://github.com/example/stash1/issues/1'),b=C.identify('https://github.com/example/stash1/issues/2');
 C.grade(s,a,'again','a',n-3*C.DAY,'study');C.grade(s,b,'again','b',n-3*C.DAY,'study');C.notePresented(s,a,n);
 const restored=C.sanitizeState(s),at=n+1;
 assert.equal(C.pickKnownDue(restored,()=>0,at).key,b.key);assert.equal(C.pickGlobalDue(cfg,restored,()=>0,at).key,b.key);
 assert.equal(C.pickRegistry(cfg,'repositories',restored,{},()=>0,at).key,b.key);assert.equal(C.pickExplicit([a.url,b.url],restored,{},()=>0,at).key,b.key);
 assert.equal(C.pickKnownDue(restored,()=>0,n+11*C.MINUTE).key,a.key);
});
test('opening an old due source cools down its immediate repeat without changing recall evidence or due date',()=>{
 const n=1700000000000,s=C.newState(),a=C.identify('https://example.test/card/1'),b=C.identify('https://example.test/card/2');
 C.grade(s,a,'again','a',n-C.DAY,'study');C.grade(s,b,'again','b',n-C.DAY,'study');const prior=s.records[a.key].due;C.noteOpen(s,a,n);
 assert.equal(C.pickKnownDue(s,()=>0,n+1).key,b.key);assert.equal(s.records[a.key].due,prior);assert.equal(s.stats.graded,2);
});
test('a rapid due-only draw cycle presents twelve distinct overdue cards, then stops until cooldown expiry',()=>{
 const n=1700000000000,s=C.newState();for(let i=0;i<12;i++)C.grade(s,C.identify('https://example.test/cycle/'+i),'again','initial'+i,n-C.DAY,'study');
 const presented=[];for(let i=0;i<12;i++){const picked=C.pickKnownDue(s,()=>0,n+i);assert(picked);presented.push(picked.key);C.notePresented(s,C.identify(picked.url),n+i)}
 assert.equal(new Set(presented).size,12);assert.equal(C.pickKnownDue(s,()=>0,n+12),null);assert(C.pickKnownDue(s,()=>0,n+11*C.MINUTE));assert.equal(s.stats.graded,12);
});
test('presentation timestamps are bounded and exact backup merge preserves newest cooling evidence',()=>{
 const n=1700000000000,a=C.newState(),b=C.newState(),s=C.identify('https://example.test/card/repeated');C.notePresented(a,s,n);C.notePresented(b,s,n+100);
 const merged=C.mergeBackup(a,C.backupState(b));assert.equal(merged.presentationTimes.find(x=>x.key===s.key).at,n+100);
 for(let i=0;i<60;i++)C.notePresented(merged,C.identify('https://example.test/card/'+i),n+200+i);assert.equal(merged.presentationTimes.length,32);assert.equal(C.sanitizeState(merged).presentationTimes.length,32);
});
test('due exposure cooldown remains effective after the short novelty list advances',()=>{
 const s=C.newState(),n=1700000000000,first=C.identify('https://example.test/queue/first'),second=C.identify('https://example.test/queue/second');
 C.grade(s,first,'again','first',n-C.DAY,'study');C.grade(s,second,'again','second',n-C.DAY,'study');C.noteOpen(s,first,n);
 for(let i=0;i<12;i++)C.noteOpen(s,C.identify('https://example.test/browse/'+i),n+i+1);
 assert.equal(C.pickKnownDue(s,()=>0,n+20).key,second.key);
 assert.equal(C.pickKnownDue(s,()=>0,n+11*C.MINUTE).key,first.key);
});

test('a retained grade event rejects duplicate grade even after the shorter receipt list evicts it',()=>{
 const s=C.newState(),n=1700000000000,source=C.identify('https://example.test/receipt/card');C.grade(s,source,'good','original',n,'study');s.receipts=Array.from({length:400},(_,i)=>'skip'+i);
 assert.equal(C.grade(s,source,'easy','original',n+C.DAY,'delayed'),null);assert.equal(s.stats.graded,1);assert.equal(s.events.length,1);
});
test('an oversize or blank receipt cannot create learning evidence or advance a study goal',()=>{
 const n=1700000000000,s=C.newState(),source=C.identify('https://example.test/receipt/long');const session=C.newStudySession('receipt-fixture-session',5,'due',3,n);
 for(const id of [' '.repeat(3),'x'.repeat(101),'']){assert.equal(C.grade(s,source,'good',id,n,'study'),null);assert.equal(C.settleStudySession(session,id,'grade',n).completed,0)}assert.equal(s.stats.graded,0);assert.equal(Object.keys(s.records).length,0);
});
test('a long focused session cannot re-count an earlier grade after many skip receipts',()=>{
 const n=1700000000000;let s=C.newStudySession('receipt-fixture-long',5,'mixed',11,n);
 s=C.settleStudySession(s,'first-grade','grade',n);for(let i=0;i<160;i++)s=C.settleStudySession(s,'skip'+i,'skip',n+i+1);
 assert.equal(s.completed,1);assert.equal(s.skipped,160);s=C.sanitizeStudySession(s,n+1000);assert.equal(C.settleStudySession(s,'first-grade','grade',n+1001).completed,1);
});
test('an older personal backup cannot resurrect intentionally cleared cue, answer key or topic',()=>{
 const t=1700000000000,src=C.identify('https://example.invalid/clear-fields'),local=C.newState();
 const rec=C.grade(local,src,'good','original',t,'study');
 Object.assign(rec,{cue:'old cue',answerKey:'old key',topic:'old topic'});
 const old=C.backupState(local,true,t);
 C.grade(local,src,'good','cleared',t+C.DAY,'study');
 Object.assign(rec,{cue:'',answerKey:'',topic:''});
 const merged=C.mergeBackup(local,old);
 for(const k of ['cue','answerKey','topic'])assert.equal(merged.records[src.key][k],'');
});
test('redacted backup never imports source-authored personal fields even if payload contains them',()=>{
 const t=1700000000000,src=C.identify('https://example.invalid/redacted-fields'),s=C.newState();
 const r=C.grade(s,src,'good','redacted',t,'study');r.cue='private cue';r.answerKey='private key';r.topic='private topic';
 const b=C.backupState(s,true);b.includes_cues=false;
 const merged=C.mergeBackup(C.newState(),b);
 for(const k of ['cue','answerKey','topic'])assert.equal(merged.records[src.key][k],'');
});
test('explicit field edits carry independent clocks through sanitized backups and later unrelated grades',()=>{
 const t=1700000000000,src=C.identify('https://example.invalid/field-clocks'),a=C.newState();
 const ar=C.grade(a,src,'good','initial-fields',t,'study');
 C.updatePersonalFields(ar,{cue:'first',answerKey:'initial',topic:'shared'},t);
 const remote=C.sanitizeState(a),rr=remote.records[src.key];
 C.grade(remote,src,'good','remote-edit',t+2*C.DAY,'study');
 C.updatePersonalFields(rr,{cue:'',answerKey:'remote answer'},t+2*C.DAY);
 C.grade(a,src,'good','local-edit',t+3*C.DAY,'study');
 C.updatePersonalFields(ar,{topic:'local topic'},t+3*C.DAY);
 const merged=C.mergeBackup(a,C.backupState(remote,true));
 assert.equal(merged.records[src.key].cue,'');
 assert.equal(merged.records[src.key].answerKey,'remote answer');
 assert.equal(merged.records[src.key].topic,'local topic');
 assert.equal(merged.records[src.key].lastGradeAt,t+3*C.DAY);
 // A redacted import cannot clear resident fields or transfer metadata.
 const r=C.mergeBackup(merged,C.backupState(remote));
 assert.deepEqual(r.records[src.key].personalEditedAt,merged.records[src.key].personalEditedAt);
 assert.equal(r.records[src.key].answerKey,'remote answer');
 const blank=C.mergeBackup(C.newState(),C.backupState(remote));
 assert.deepEqual(blank.records[src.key].personalEditedAt,{});
 assert.equal(blank.records[src.key].answerKey,'');
});
test('unchanged cue on a later grade does not overwrite its independent edit clock',()=>{
 const t=1700000000000,s=C.newState(),src=C.identify('https://example.invalid/unchanged-cue'),r=C.grade(s,src,'good','cue-one',t,'study');
 C.updatePersonalFields(r,{cue:'original cue'},t);
 C.grade(s,src,'good','cue-two',t+C.DAY,'study');
 C.updatePersonalFields(r,{cue:'original cue'},t+C.DAY);
 assert.equal(r.personalEditedAt.cue,t);
});
test('backup cannot use a malformed future personal field clock to override a valid local edit',()=>{
 const t=1700000000000,s=C.newState(),src=C.identify('https://example.invalid/future-clock'),r=C.grade(s,src,'good','clock-local',t,'study');C.updatePersonalFields(r,{cue:'local'},t);
 const b=C.backupState(s,true);b.state.records[src.key].cue='untrusted';b.state.records[src.key].personalEditedAt.cue=t+100*C.DAY;
 assert.equal(C.mergeBackup(s,b).records[src.key].cue,'local');
});
test('credential-like cloud signed URL parameters and OAuth aliases are refused before local retention',()=>{
 for(const q of ['X-Goog-Signature=x','X-Goog-Credential=x','AWSAccessKeyId=x','accessToken=x','id_token=x','refresh_token=x','client_secret=x','sessionid=x','oauth_token=x']){
   assert.equal(C.identify('https://example.invalid/file?'+q),null,q);
   assert.equal(C.identify('https://example.invalid/file#'+q),null,q);
 }
 assert(C.identify('https://example.invalid/read?page=2'));
});
test('old stored unsafe recent references do not survive sanitization or default backups',()=>{
 const s=C.newState(),safe=C.identify('https://example.invalid/ordinary').key,unsafe='https://example.invalid/file?accessToken=opaque';
 s.recent=[safe,unsafe];s.recentPresented=[unsafe,safe];const b=C.backupState(s);
 assert.deepEqual(b.state.recent,[safe]);assert.deepEqual(b.state.recentPresented,[safe]);
});
test('a densely repeated single source cannot calibrate the entire archive despite a nominally large sample',()=>{
 const n=1700000000000,s=C.newState();let seed=0;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(let i=0;i<136;i++){const lag=[.4,1,2,4,8,12,20][i%7],key='https://example.invalid/item/'+(i%25<3?i%25+2:1);s.events.push({at:n-(136-i)*1000,key,evidence:'delayed',grade:rng()<C.curveProbability(lag,1.65)?'good':'again',lagRatio:lag,predicted:C.curveProbability(lag)})}
 const fit=C.forgettingCurve(s,n);assert.equal(fit.n,136);assert.equal(fit.accepted,false);assert.equal(fit.scale,1);
});
test('a family rate is validated on strictly later rows than its frozen global prior',()=>{
 const n=1700000000000,s=C.newState();let seed=0;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(let i=0;i<140;i++){const family=i%2===0?'a':'b',key='https://example.invalid/'+family+'/'+(Math.floor(i/2)%17),lag=[.4,1,2,4,8,12,20][i%7];s.records[key]={family};s.events.push({at:n-(140-i)*1000,key,evidence:'delayed',grade:rng()<C.curveProbability(lag,family==='a'?2:.45)?'good':'again',lagRatio:lag,predicted:C.curveProbability(lag)})}
 const global=C.forgettingCurve(s,n),family=C.forgettingCurve(s,n,'a');
 assert.equal(family.scope,'family');assert.equal(family.accepted,true);assert(family.scale>global.scale);
 assert.equal(family.priorN,s.events.filter(e=>e.at<family.priorCutoff).length);
 assert.equal(family.holdoutN,s.events.filter(e=>e.at>=family.priorCutoff&&s.records[e.key].family==='a').length);
 assert(family.validatedBrier<family.baselineBrier);
});
test('same-time events alone do not manufacture chronological validation',()=>{
 const n=1700000000000,s=C.newState();forgettingFixtures(s,n,42);
 for(const e of s.events)e.at=n;
 assert.equal(C.forgettingCurve(s,n).accepted,false);
});
test('assisted explanation cannot erase an independently observed comprehension gap',()=>{
 const n=1700000000000,s=C.newState(),u=C.identify('https://example.invalid/independent-gap');
 C.grade(s,u,'good','first',n,'study',{rubric:7});
 const r=C.grade(s,u,'good','independent',n+C.DAY,'delayed',{rubric:1});
 const due=r.due;C.grade(s,u,'good','assisted-full',n+C.DAY+C.MINUTE,'study',{rubric:7});
 assert.equal(r.due,due);assert.equal(r.lastRubric,7);
 assert.equal(r.lastDelayedRubric,1);
 const profile=C.gapProfile(s,due+1);assert.equal(profile.find(x=>x.bit===2).missing,1);assert.equal(profile.find(x=>x.bit===2).delayedMissing,1);
 assert.equal(C.practicePlan(u,r).id,'transfer');
 const roll=C.pickKnownDue(s,()=>0,due+1,'',2);assert.equal(roll.key,u.key);
 C.grade(s,u,'good','independent-repair',due+C.DAY,'delayed',{rubric:7});assert.equal(C.gapProfile(s,due+C.DAY).find(x=>x.bit===2).missing,0);
});
test('dashboard comprehension metrics distinguish independent and assisted self-assessment',()=>{
 const n=1700000000000,s=C.newState(),u=C.identify('https://example.invalid/comprehension-metrics');
 C.grade(s,u,'good','first',n,'study',{rubric:7});
 C.grade(s,u,'hard','delayed',n+C.DAY,'delayed',{rubric:1});
 const p=C.comprehensionEvidence(s,n+C.DAY);
 assert.equal(p.n,2);assert.deepEqual(p.delayed,{n:1,core:1,transfer:0,boundary:0});assert.deepEqual(p.study,{n:1,core:1,transfer:1,boundary:1});
});
test('legacy snapshot backfills independent rubric only from exact retained delayed event, not study-only flags',()=>{
 const n=1700000000000,a=C.newState(),u=C.identify('https://example.invalid/old-rubric');
 C.grade(a,u,'good','initial',n,'study',{rubric:7});const r=C.grade(a,u,'good','independent-legacy',n+C.DAY,'delayed',{rubric:3});C.grade(a,u,'good','after-study',n+C.DAY+C.MINUTE,'study',{rubric:7});
 delete r.lastDelayedRubric;delete r.lastDelayedRubricAt;
 const clean=C.sanitizeState(a);assert.equal(clean.records[u.key].lastDelayedRubric,3);assert.equal(clean.records[u.key].lastDelayedRubricAt,n+C.DAY);
 a.events=a.events.filter(e=>e.evidence==='study');const unknown=C.sanitizeState(a);
 assert.equal(unknown.records[u.key].lastDelayedRubric,null);assert.equal(C.gapProfile(unknown,n+2*C.DAY)[0].provisionalKnown,1);
});
test('backup preserves independent comprehension observation across newer unassessed schedule changes',()=>{
 const n=1700000000000,a=C.newState(),u=C.identify('https://example.invalid/merge-rubric');
 C.grade(a,u,'good','initial',n,'study');const remote=C.sanitizeState(a);
 C.grade(remote,u,'good','remote-independent',n+C.DAY,'delayed',{rubric:1});
 C.grade(a,u,'good','later-unassessed',n+2*C.DAY,'delayed');
 const merged=C.mergeBackup(a,C.backupState(remote));
 assert.equal(merged.records[u.key].lastDelayedRubric,1);assert.equal(merged.records[u.key].lastGradeAt,n+2*C.DAY);
 // No retained event and a forged time beyond the stored grade cannot count.
 const r=a.records[u.key];r.lastDelayedRubric=0;r.lastDelayedRubricAt=n+3*C.DAY;
 assert.equal(C.sanitizeState(a).records[u.key].lastDelayedRubric,null);
});
test('a period of max=1 does not count as an avoidable preference when max expands',()=>{
 const t=1700000000000,s=C.newState();s.versionPicks[1]=10000;s.recentVersions=Array(8).fill(1);
 s.routeDraws=Array.from({length:96},(_,i)=>({id:'route-'+i,at:t+i,max:1,version:1}));
 const weights=C.versionWeights(11,s,t+1000),share=weights[0].weight/weights.reduce((a,x)=>a+x.weight,0);
 assert(share>=.085&&share<=.095,share);assert(weights.every(x=>x.weight>0));
});
test('a route with huge legacy exposure still has a substantial positive opportunity floor',()=>{
 const s=C.newState();s.versionPicks[1]=10000000;const weights=C.versionWeights(11,s);
 const p=weights[0].weight/weights.reduce((a,x)=>a+x.weight,0);
 assert(p>=.25/11,p);
});
test('automatic route records retain context and deduplicate bounded backup history',()=>{
 const t=1700000000000,s=C.newState();
 for(let i=0;i<140;i++)assert(C.noteRouteDraw(s,5,1+i%5,'route-'+i,t+i));
 assert.equal(s.routeDraws.length,96);assert.equal(s.routeDraws[0].id,'route-44');
 assert(!C.noteRouteDraw(s,5,1,'route-139',t+141));assert(!C.noteRouteDraw(s,2,5,'wrong',t+140));
 const newer=C.sanitizeState(s);C.noteRouteDraw(newer,11,10,'route-new',t+200);
 const merged=C.mergeBackup(newer,C.backupState(s));
 assert.equal(merged.routeDraws.length,96);assert.equal(merged.routeDraws.at(-1).id,'route-new');assert.equal(new Set(merged.routeDraws.map(x=>x.id)).size,96);
 assert.equal(merged.versionPicks[10],1);
});
test('avoidably repeated route has lower weight while every eligible route retains the explicit opportunity floor',()=>{
 const t=1700000000000,s=C.newState();
 for(let i=0;i<40;i++)C.noteRouteDraw(s,4,1,'biased-'+i,t+i);
 const w=C.versionWeights(4,s,t+100);
 assert(w[0].weight<w[1].weight);assert(w.every(x=>x.weight/w.reduce((sum,y)=>sum+y.weight,0)>=.25/4));
});
