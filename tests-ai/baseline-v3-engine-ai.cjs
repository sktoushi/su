/* SRS AI lane — transparent, local-only review scheduling. No external AI calls. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSCore=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION=1, DAY=86400000, MINUTE=60000, MAX_RECORDS=5000, RECENT_LIMIT=32, GRADES=['again','hard','good','easy'], REPO=/^[a-z\d][a-z\d._-]{0,99}$/i, OWNER=/^[a-z\d][a-z\d-]{0,38}$/i;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=(n,def=0)=>Number.isFinite(Number(n))?Number(n):def;
function randomUnit(crypto=globalThis.crypto){const w=new Uint32Array(2);crypto.getRandomValues(w);return (w[0]*2097152+(w[1]>>>11))/9007199254740992}
function randomInt(bound,crypto=globalThis.crypto){if(!Number.isSafeInteger(bound)||bound<1||bound>0x100000000)throw RangeError('Invalid random bound');let w=new Uint32Array(1),limit=0x100000000-(0x100000000%bound);do{crypto.getRandomValues(w)}while(w[0]>=limit);return w[0]%bound}
function weightedPick(items,rng=randomUnit){const a=items.filter(x=>finite(x.weight)>0),total=a.reduce((sum,x)=>sum+finite(x.weight),0);if(!a.length||!Number.isFinite(total)||total<=0)return null;let p=clamp(rng(),0,1-Number.EPSILON)*total;for(const x of a){p-=finite(x.weight);if(p<0)return x.value}return a[a.length-1].value}
function newState(){return {version:VERSION,records:{},recent:[],recentPresented:[],receipts:[],versionPicks:{},familyPicks:{},prefs:{reviewShare:.55,fast:false,practice:'adaptive'},stats:{presented:0,opened:0,graded:0,delayedAttempts:0,delayedSuccesses:0,studyChecks:0,skipped:0,unavailable:0}}}
function sanitizeState(raw){let s=newState();if(!raw||raw.version!==VERSION||typeof raw.records!=='object')return s;
 // Validate persisted records individually; corrupted storage cannot poison probabilities.
 const entries=Object.entries(raw.records).filter(([k,v])=>typeof k==='string'&&k.length<=1500&&identify(k)?.key===k&&v&&typeof v==='object'&&Number.isFinite(v.due)&&Number.isFinite(v.last)&&v.due>=0&&v.last>=0).sort((a,b)=>b[1].last-a[1].last).slice(0,MAX_RECORDS);
 for(const [k,v] of entries){s.records[k]={key:k,url:k,last:v.last,lastGradeAt:Math.max(0,finite(v.lastGradeAt,v.reviews>0?v.last:0)),due:v.due,interval:clamp(finite(v.interval),0,365*DAY),ease:clamp(finite(v.ease,2.3),1.3,3.2),reviews:Math.max(0,Math.floor(finite(v.reviews))),lapses:Math.max(0,Math.floor(finite(v.lapses))),exposures:Math.max(0,Math.floor(finite(v.exposures))),lastGrade:GRADES.includes(v.lastGrade)?v.lastGrade:null,delayedAttempts:Math.max(0,Math.floor(finite(v.delayedAttempts))),delayedSuccesses:Math.max(0,Math.min(Math.floor(finite(v.delayedAttempts)),Math.floor(finite(v.delayedSuccesses)))),studyChecks:Math.max(0,Math.floor(finite(v.studyChecks))),lastEvidence:['delayed','study','legacy-explicit'].includes(v.lastEvidence)?v.lastEvidence:null,blockedUntil:Math.max(0,finite(v.blockedUntil)),cue:typeof v.cue==='string'?v.cue.slice(0,240):'',topic:typeof v.topic==='string'?v.topic.trim().slice(0,60):'',lastPractice:typeof v.lastPractice==='string'?v.lastPractice.slice(0,40):'',family:typeof v.family==='string'?v.family.slice(0,120):''}}
 s.recent=Array.isArray(raw.recent)?raw.recent.filter(x=>typeof x==='string'&&x.length<=1500).slice(-RECENT_LIMIT):[];
 s.recentPresented=Array.isArray(raw.recentPresented)?raw.recentPresented.filter(x=>typeof x==='string'&&x.length<=1500).slice(-RECENT_LIMIT):[];
 s.receipts=Array.isArray(raw.receipts)?raw.receipts.filter(x=>typeof x==='string').slice(-400):[];
 for(const key of ['versionPicks','familyPicks']){if(raw[key]&&typeof raw[key]==='object')for(const [k,v] of Object.entries(raw[key]).slice(0,200)){if(k!=='__proto__'&&k!=='constructor')s[key][k]=Math.max(0,Math.floor(finite(v)))}}
 if(raw.prefs&&typeof raw.prefs==='object'){s.prefs.reviewShare=clamp(finite(raw.prefs.reviewShare,.55),.25,.75);s.prefs.fast=raw.prefs.fast===true;s.prefs.practice=['adaptive','discover','reconstruct','contrast','transfer','boundary','teach'].includes(raw.prefs.practice)?raw.prefs.practice:'adaptive';}
 for(const k of Object.keys(s.stats))s.stats[k]=Math.max(0,Math.floor(finite(raw.stats?.[k])));return s;
}
// Full destination is not uploaded. Refuse to retain signed or credential-like URLs.
function identify(raw,base='https://sktoushi.github.io/su/'){let u;try{u=new URL(String(raw),base)}catch{return null}if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.href.length>1500)return null;
 const protectedKeys=/^(?:jwt|token|access_token|auth|authorization|signature|sig|key|api_key|x-amz-.+|code|password)$/i;
 if([...u.searchParams.keys()].some(k=>protectedKeys.test(k))||/(?:^|[&#?])(?:jwt|token|access_token|auth|authorization|signature|sig|api_key|password)=/i.test(u.hash))return null;
 if(/(?:private-user-images\.githubusercontent\.com|accounts\.google\.com|login\.microsoftonline\.com)$/i.test(u.hostname))return null;
 const originalUrl=u.href;const commentAnchor=/^#(?:issuecomment-\d+|discussion_r\d+|issue-\d+)$/.test(u.hash)?u.hash:'';const readingAnchor=/^#(?:page=\d+|t=\d+(?:s)?|[A-Za-z][A-Za-z0-9_-]{0,80})$/.test(u.hash)?u.hash:'';u.hash=readingAnchor;for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||['fbclid','gclid','si','drli','usp'].includes(k))u.searchParams.delete(k);
 u.searchParams.sort();let family=u.hostname,kind='reference';const issue=u.hostname==='github.com'&&u.pathname.match(/^\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)\/?$/i);
 if(issue){family=issue[1].toLowerCase()+'/'+issue[2].toLowerCase();kind='issue';u.search='';u.pathname='/'+issue[1]+'/'+issue[2]+'/issues/'+Number(issue[3]);u.hash=commentAnchor;}
 else if(/(?:youtube\.com|youtu\.be)$/i.test(u.hostname)){family='media';kind='media'}else if(/\.pdf(?:$|&)/i.test(u.pathname+u.search)){kind='reading';family='reading/'+u.hostname}else if(/\.(?:jpg|jpeg|png|webp|gif|mp3|mp4)$/i.test(u.pathname)||/image|img/i.test(u.pathname)){kind='visual';family='visual/'+u.hostname}else if(u.hostname==='tatoeba.org'){kind='language';family='language'}
 const stableLanguage=u.hostname==='tatoeba.org'&&/\/sentences\/show\/\d+\/?$/.test(u.pathname);const searchEngine=/(^|\.)(?:google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(u.hostname)&&/search/.test(u.pathname);const randomRoute=/(?:^|[\/_-])(?:all(?:\.html|v\d+)|random(?:izer)?|picker|piker|roll|scheduler)(?:[\/_.-]|$)/i.test(u.pathname)||/randomizer|scheduler/i.test(u.pathname)||u.searchParams.get('roll')==='1';const viewerUnpaged=kind==='reading'&&/viewer|view-now/i.test(u.pathname)&&!u.searchParams.has('page')&&!u.hash.startsWith('#page=');const dynamic=kind==='visual'||kind==='language'&&!stableLanguage||searchEngine||kind!=='issue'&&(randomRoute||viewerUnpaged);return {key:u.href,url:originalUrl,family,kind,gradable:!dynamic};
}
function recordFor(state,source,now){let r=state.records[source.key];if(!r){r={key:source.key,url:source.key,family:source.family,last:now,lastGradeAt:0,due:now,interval:0,ease:2.3,reviews:0,lapses:0,exposures:0,lastGrade:null,delayedAttempts:0,delayedSuccesses:0,studyChecks:0,lastEvidence:null,blockedUntil:0,cue:'',topic:'',lastPractice:''};state.records[source.key]=r}
 if(Object.keys(state.records).length>MAX_RECORDS){let xs=Object.values(state.records).sort((a,b)=>a.last-b.last);for(const x of xs.slice(0,xs.length-MAX_RECORDS))if(x.key!==source.key)delete state.records[x.key]}
 return r}
function notePresented(state,source){if(!source)return;state.stats.presented++;state.recentPresented=(state.recentPresented||[]).concat(source.key).slice(-RECENT_LIMIT)}
function noteOpen(state,source,now=Date.now()){if(!source)return;let r=recordFor(state,source,now);r.exposures++;r.last=now;state.stats.opened++;state.recent.push(source.key);state.recent=state.recent.slice(-RECENT_LIMIT);state.familyPicks[source.family]=(state.familyPicks[source.family]||0)+1;return r}
function grade(state,source,value,receipt,now=Date.now(),evidence='legacy-explicit'){if(!source||source.gradable===false||!GRADES.includes(value)||typeof receipt!=='string'||!receipt||state.receipts.includes(receipt))return null;
 let r=recordFor(state,source,now),previous=r.interval||DAY,priorEase=r.ease;
 const isDelayed=evidence==='delayed'&&r.reviews>0;const isStudy=evidence==='study'||evidence==='delayed'&&!isDelayed;
 if(isDelayed){r.delayedAttempts=(r.delayedAttempts||0)+1;state.stats.delayedAttempts++;if(['good','easy'].includes(value)){r.delayedSuccesses=(r.delayedSuccesses||0)+1;state.stats.delayedSuccesses++}}else if(isStudy){r.studyChecks=(r.studyChecks||0)+1;state.stats.studyChecks++}r.lastEvidence=isDelayed?'delayed':isStudy?'study':'legacy-explicit';
 if(value==='again'){r.lapses++;r.ease=clamp(priorEase-.18,1.3,3.2);r.interval=10*MINUTE;}
 else if(value==='hard'){r.ease=clamp(priorEase-.1,1.3,3.2);r.interval=r.reviews?Math.max(4*60*MINUTE,Math.min(previous*1.2,previous+DAY)):6*60*MINUTE;}
 else if(value==='good'){r.interval=r.reviews?Math.max(DAY,previous*r.ease):DAY;}
 else {r.ease=clamp(priorEase+.12,1.3,3.2);r.interval=r.reviews?Math.max(3*DAY,previous*(r.ease+.5)):3*DAY;}
 if(isStudy){r.interval=Math.min(r.interval,value==='easy'?DAY:value==='good'?12*60*MINUTE:6*60*MINUTE);if(value==='good'||value==='easy')r.ease=priorEase;}
 r.interval=Math.round(clamp(r.interval,10*MINUTE,365*DAY));r.last=now;r.lastGradeAt=now;r.due=now+r.interval;r.lastGrade=value;r.reviews++;r.blockedUntil=0;state.stats.graded++;state.receipts.push(receipt);state.receipts=state.receipts.slice(-400);return r;}
function markUnavailable(state,source,now=Date.now()){if(!source)return;let r=recordFor(state,source,now);r.blockedUntil=now+7*DAY;r.last=now;state.stats.unavailable++;}
function recallRisk(r,now=Date.now()){if(!r||r.reviews<1||r.interval<=0)return null;const elapsed=Math.max(0,now-(r.lastGradeAt||r.last));return clamp(1-Math.exp(Math.log(.9)*elapsed/r.interval),0,1)}
function reviewPriority(r,now=Date.now()){if(!r||r.blockedUntil>now||r.reviews<1||r.due>now)return 0;const overdue=clamp((now-r.due)/Math.max(r.interval,10*MINUTE),0,5),difficulty=1+Math.min(2,r.lapses*.30)+(r.lastGrade==='again'?.8:r.lastGrade==='hard'?.4:0);const risk=recallRisk(r,now)||0;return (1+overdue)*difficulty*(1+risk*.8);}
// Separate recovery work, time-sensitive reviews, and older debt. A long-overdue
// item must never dominate every draw simply because it has been neglected.
const PRACTICE={
 'discover':{label:'Orient',prompt:'Before opening, state one question you want the source to answer. Afterwards, restate the central claim in your own words.'},
 'reconstruct':{label:'Repair the gap',prompt:'Try to reconstruct the exact point you forgot last time. After checking, explain why the wrong or missing answer was tempting.'},
 'contrast':{label:'Discriminate',prompt:'Name a similar idea that could be confused with this one. After checking, explain the key distinction and when each applies.'},
 'transfer':{label:'Apply',prompt:'Recall the principle before reading. Then apply it to a new situation that was not in the source. State what changes and what stays true.'},
 'boundary':{label:'Find the limit',prompt:'State the claim and one condition under which it stops being useful. Look for a counterexample, not just supporting examples.'},
 'teach':{label:'Teach back',prompt:'Explain the idea aloud in 30–60 seconds to an intelligent beginner, with one concrete example. Check for missing steps.'},
 'language':{label:'Produce',prompt:'Attempt the expression or translation before looking. Construct a new original example and compare with the source.'},
 'observation':{label:'Observe',prompt:'Identify one feature or observation worth remembering. Browse freely; this changing destination is not a stable recall item.'}
};
function practicePlan(source,record,preferred='adaptive'){
 let id='discover';
 if(!source?.gradable)id='observation';
 else if(source.kind==='language')id='language';
 else if(PRACTICE[preferred]&&preferred!=='observation')id=preferred;
 else if(record?.reviews>0){if(record.lastGrade==='again')id='reconstruct';else if(record.lastGrade==='hard')id='contrast';else{let choices=record.lastGrade==='easy'?['boundary','teach','transfer']:['transfer','contrast','teach'];id=choices[(record.reviews||0)%choices.length];if(id===record.lastPractice)id=choices[(choices.indexOf(id)+1)%choices.length]}}
 const plan=PRACTICE[id];return {id,label:plan.label,prompt:plan.prompt,cue:record?.cue||'',requiresRecall:!!record?.reviews&&source?.gradable!==false};
}
function selectDue(records,state,now=Date.now(),rng=randomUnit){
 const due=records.filter(r=>reviewPriority(r,now)>0); if(!due.length)return null;
 const recover=due.filter(r=>r.lastGrade==='again'&&now-(r.lastGradeAt||r.last)<=4*60*MINUTE);
 const timely=due.filter(r=>now-r.due<=Math.max(2*r.interval,4*60*MINUTE));
 const old=due.filter(r=>!timely.includes(r));
 let pools=[];
 if(recover.length)pools.push({value:{records:recover,mode:'recovery'},weight:30});
 if(timely.length)pools.push({value:{records:timely,mode:'timely'},weight:50});
 if(old.length)pools.push({value:{records:old,mode:'debt'},weight:20});
 let pool=weightedPick(pools,rng)||{records:due,mode:'debt'};
 const last=state.recent.slice(-5),recentFamily=new Map(),recentTopic=new Map();
 for(const k of last){const f=state.records[k]?.family;if(f)recentFamily.set(f,(recentFamily.get(f)||0)+1);const t=state.records[k]?.topic?.toLowerCase();if(t)recentTopic.set(t,(recentTopic.get(t)||0)+1)}
 const weighted=pool.records.map(r=>{
  const relative=Math.max(0,(now-r.due)/Math.max(r.interval,10*MINUTE));
  const fair=Math.max(.32,1/(1+.22*(recentFamily.get(r.family)||0)+.32*(recentTopic.get(r.topic?.toLowerCase())||0)));
  let score=pool.mode==='recovery'?1/(1+(now-r.due)/(60*MINUTE)):pool.mode==='timely'?(1+.2*Math.min(3,r.lapses))/(1+.35*relative):reviewPriority(r,now);
  return {value:r,weight:Math.max(.01,score*fair)};
 });
 const picked=weightedPick(weighted,rng);return picked?{record:picked,mode:pool.mode}:null;
}
function dueShare(state,dueCount,requested){
 const target=clamp(finite(requested,state.prefs.reviewShare),.25,.75);
 if(dueCount===0)return 0;
 // Avoid admitting new items at the same rate when review demand grows.
 const backlog=Math.max(0,dueCount-12);
 return clamp(target+.15*(1-Math.exp(-backlog/45)),.25,.85);
}
function rangeList(config,group='repositories',opts={}){if(!config||typeof config[group]!=='object')throw Error('Missing configured registry '+group);const out=[];let highest=0;for(const n of Object.keys(config[group]))if(/^stash\d+$/.test(n))highest=Math.max(highest,Number(n.slice(5)));
 for(const [name,v] of Object.entries(config[group])){if(!v||!REPO.test(name)||!OWNER.test(v.username||''))continue;let start=Number(v.issueStartNumber??1),end=Number(v.issueEndNumber);if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start||end-start>2000000)continue;
 let weight=clamp(finite(v.probabilityBooster,1),.05,100);if(opts.activeOnly&&!new RegExp('^stash'+highest+'(?:x2|x3|x10)?$').test(name))continue;
 const suffix=name.match(/x(?:2|3|10)$/)?.[0]||'';const windowN=opts.windowBySuffix?.[suffix]??opts.lastN;if(windowN){start=Math.max(start,end-Math.max(1,Number(windowN))+1)}if(opts.weightBySuffix?.[suffix]!=null)weight*=clamp(finite(opts.weightBySuffix[suffix],1),.05,100);if(opts.recentFraction){start=Math.max(start,end-Math.max(1,Math.ceil((end-start+1)*opts.recentFraction))+1)}
 out.push({owner:v.username,name,start,end,weight,count:end-start+1,family:v.username.toLowerCase()+'/'+name.toLowerCase()})}
 if(!out.length)throw Error('No valid configured issues');return out;}
function contains(ranges,key){let u;try{u=new URL(key)}catch{return false}const p=u.pathname.match(/^\/([^/]+)\/([^/]+)\/issues\/(\d+)$/i);return u.hostname==='github.com'&&p&&ranges.some(r=>r.owner.toLowerCase()===p[1].toLowerCase()&&r.name.toLowerCase()===p[2].toLowerCase()&&Number(p[3])>=r.start&&Number(p[3])<=r.end)}
// Explicit graded recall competes with a healthy, nonzero exploration lane. Selection is bounded by live ranges; no content/proficiency inferred from issue numbers.
function pickRegistry(config,group,state,options={},rng=randomUnit,now=Date.now()){const ranges=rangeList(config,group,options),recent=new Set([...(state.recent||[]).slice(-8),...(state.recentPresented||[]).slice(-8)]);let due=Object.values(state.records).filter(r=>contains(ranges,r.key)&&reviewPriority(r,now)>0&&(!recent.has(r.key)||now-(r.lastGradeAt||r.last)>=10*MINUTE));let share=dueShare(state,due.length,options.reviewShare);
 if(due.length&&rng()<share){const selected=selectDue(due,state,now,rng),r=selected?.record;if(r)return {url:r.key,key:r.key,reason:'due-review',reviewMode:selected.mode,group,eligible:ranges.reduce((a,x)=>a+x.count,0),due:due.length};}
 let profile=options.profile||'balanced';let weights=ranges.map(r=>{let balance=profile==='interleave'?Math.max(.3,1/Math.sqrt(1+(state.familyPicks[r.family]||0))):1;return {value:r,weight:r.count*r.weight*balance}});
 let selected=null;for(let tries=0;tries<24;tries++){let r=weightedPick(weights,rng);let issue=r.start+Math.min(r.count-1,Math.floor(clamp(rng(),0,1-Number.EPSILON)*r.count));let url=`https://github.com/${r.owner}/${r.name}/issues/${issue}`,s=identify(url);if(!s)continue;const rec=state.records[s.key];if(rec?.blockedUntil>now||recent.has(s.key))continue;if(rec?.reviews&&rec.due>now&&tries<16)continue;selected={url,key:s.key,reason:rec?'exploration-revisit':'new-or-ungraded',group,eligible:ranges.reduce((a,x)=>a+x.count,0),due:due.length};break;}
 if(!selected){ // bounded fallback: never fabricate an unavailable source, use a checked eligible candidate or report no pick.
  for(const r of ranges){for(let i=r.start;i<=Math.min(r.end,r.start+64);i++){let url=`https://github.com/${r.owner}/${r.name}/issues/${i}`,s=identify(url);if(s&&!recent.has(s.key)&&!(state.records[s.key]?.blockedUntil>now)){selected={url,key:s.key,reason:'bounded-fallback',group,eligible:ranges.reduce((a,x)=>a+x.count,0),due:due.length};break}}if(selected)break}
 }
 return selected;
}
function pickGlobalDue(config,state,rng=randomUnit,now=Date.now()){
 const names=['repositories','repositories2x','repositories3x','repositories10x'];
 const ranges=names.flatMap(n=>{try{return rangeList(config,n)}catch{return []}});
 const recent=new Set([...(state.recent||[]).slice(-8),...(state.recentPresented||[]).slice(-8)]);
 const due=Object.values(state.records).filter(r=>contains(ranges,r.key)&&reviewPriority(r,now)>0&&(!recent.has(r.key)||now-(r.lastGradeAt||r.last)>=10*MINUTE));
 // For automatic scheduler actions only, honor a robust exploration floor;
 // forced per-version testing is completely unaffected.
 const share=Math.min(.65,dueShare(state,due.length,state.prefs.reviewShare)*.8);
 if(!due.length||rng()>=share)return null;
 const selection=selectDue(due,state,now,rng);if(!selection)return null;
 return {url:selection.record.key,key:selection.record.key,reason:'due-review',reviewMode:selection.mode,group:'registry-union',due:due.length};
}
function pickVersion(max,state,rng=randomUnit){max=clamp(Math.floor(finite(max,2)),1,11);const counts=state.versionPicks,items=Array.from({length:max},(_,i)=>({value:i+1,weight:1/Math.sqrt(1+(counts[i+1]||0))}));return weightedPick(items,rng);}
function routeLocal(raw,map,baseURL,rootPath='/su/'){let u;try{u=new URL(String(raw),baseURL)}catch{return {kind:'invalid',url:null}}if(!['https:','http:','file:'].includes(u.protocol)||u.username||u.password)return {kind:'invalid',url:null};const base=new URL(baseURL);if(u.origin!==base.origin&&!(u.hostname==='sktoushi.github.io'&&base.hostname==='sktoushi.github.io'))return {kind:'external',url:u.href};let path=u.pathname.startsWith(rootPath)?decodeURIComponent(u.pathname.slice(rootPath.length)):null;if(path===null)return {kind:'external',url:u.href};if(path==='all503020-scheduler.html'&&u.searchParams.get('mode')==='legacy')return {kind:'explicit-legacy',url:u.href};if(Object.prototype.hasOwnProperty.call(map,path)){u.pathname=rootPath+map[path];return {kind:'ai',url:u.href}}if(Object.values(map).includes(path)||/^srs-(?:review|dashboard|diagnostics|guided)-ai\.html$/.test(path))return {kind:'ai',url:u.href};if(/\.html?$/i.test(path))return {kind:'unknown-local',url:u.href};return {kind:'external',url:u.href};}
return {VERSION,DAY,MINUTE,MAX_RECORDS,GRADES,practicePlan,recallRisk,selectDue,dueShare,pickGlobalDue,randomUnit,randomInt,weightedPick,newState,sanitizeState,identify,notePresented,noteOpen,grade,markUnavailable,reviewPriority,rangeList,contains,pickRegistry,pickVersion,routeLocal};
});
