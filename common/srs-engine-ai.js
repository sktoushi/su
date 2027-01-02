/* SRS AI lane — transparent, local-only review scheduling. No external AI calls. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSCore=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION=1, DAY=86400000, MINUTE=60000, MAX_RECORDS=5000, EXPANDED_RECORDS=50000, RECENT_LIMIT=32, GRADES=['again','hard','good','easy'], REPO=/^[a-z\d][a-z\d._-]{0,99}$/i, OWNER=/^[a-z\d][a-z\d-]{0,38}$/i;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=(n,def=0)=>Number.isFinite(Number(n))?Number(n):def;
const validConfidence=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1?x:null;
const validRubric=x=>Number.isInteger(x)&&x>=0&&x<=7?x:null;
const validGap=x=>[1,2,4].includes(x)?x:null;
const gapLabel=bit=>({1:'Core mechanism',2:'Application',4:'Boundary / counterexample'})[bit]||'';
const gapPractice=bit=>({1:'reconstruct',2:'transfer',4:'boundary'})[bit]||'adaptive';
const validDelayedAssessment=v=>validRubric(v?.lastDelayedRubric)!==null&&typeof v.lastDelayedRubricAt==='number'&&Number.isFinite(v.lastDelayedRubricAt)&&v.lastDelayedRubricAt>0&&v.lastDelayedRubricAt<=finite(v.lastGradeAt,v.last) ;
const effectiveRubric=r=>validRubric(r?.lastDelayedRubric)??validRubric(r?.lastRubric);
const hasGap=(r,bit)=>validGap(bit)!==null&&effectiveRubric(r)!==null&&!(effectiveRubric(r)&bit);
const validRoute=x=>Number.isInteger(x)&&x>=1&&x<=11?x:null;
const PERSONAL_FIELDS=['cue','answerKey','topic'], PERSONAL_LIMITS={cue:240,answerKey:600,topic:60};
function cleanPersonalEdits(raw,max=Infinity){const out={};for(const k of PERSONAL_FIELDS)if(typeof raw?.[k]==='number'&&Number.isFinite(raw[k])&&raw[k]>0&&raw[k]<=max)out[k]=raw[k];return out}
function updatePersonalFields(record,values,at){
 if(!record||!Number.isFinite(at)||at<=0)return record;
 const edits=record.personalEditedAt=cleanPersonalEdits(record.personalEditedAt);
 for(const k of PERSONAL_FIELDS){if(typeof values?.[k]!=='string')continue;const next=values[k].trim().slice(0,PERSONAL_LIMITS[k]);if(next!==record[k]){record[k]=next;edits[k]=at}}
 return record;
}
function mergePersonalFields(l,r,include){
 const fields={},edits={};for(const k of PERSONAL_FIELDS){
   // A field's explicit edit timestamp, not an unrelated review, establishes
   // which value is newer. Untimestamped legacy conflicts favor the local
   // copy: an empty value might be an intentional deletion.
   const lt=l?.personalEditedAt?.[k],rt=r?.personalEditedAt?.[k];
   const takeRemote=include&&r&&(!l||(Number.isFinite(rt)&&rt>(lt??l.lastGradeAt??0)));
   const src=takeRemote?r:l;fields[k]=src?.[k]||'';const clock=src?.personalEditedAt?.[k];if(clock>0)edits[k]=clock;
 }return {...fields,personalEditedAt:edits};
}
const validReceipt=x=>typeof x==='string'&&x.length<=100&&!!x.trim();
const validStudyId=x=>typeof x==='string'&&/^[a-z0-9-]{8,80}$/i.test(x)?x:null;
function receiptSettled(state,id){return !validReceipt(id)||(state.receipts||[]).includes(id)||(state.events||[]).some(e=>e.id===id)}
function randomUnit(crypto=globalThis.crypto){const w=new Uint32Array(2);crypto.getRandomValues(w);return (w[0]*2097152+(w[1]>>>11))/9007199254740992}
function randomInt(bound,crypto=globalThis.crypto){if(!Number.isSafeInteger(bound)||bound<1||bound>0x100000000)throw RangeError('Invalid random bound');let w=new Uint32Array(1),limit=0x100000000-(0x100000000%bound);do{crypto.getRandomValues(w)}while(w[0]>=limit);return w[0]%bound}
function weightedPick(items,rng=randomUnit){const a=items.filter(x=>finite(x.weight)>0),total=a.reduce((sum,x)=>sum+finite(x.weight),0);if(!a.length||!Number.isFinite(total)||total<=0)return null;let p=clamp(rng(),0,1-Number.EPSILON)*total;for(const x of a){p-=finite(x.weight);if(p<0)return x.value}return a[a.length-1].value}
function stateCapacity(state){return state?.capacity===EXPANDED_RECORDS?EXPANDED_RECORDS:MAX_RECORDS}
function newState(capacity=MAX_RECORDS){return {version:VERSION,capacity:capacity===EXPANDED_RECORDS?EXPANDED_RECORDS:MAX_RECORDS,records:{},recent:[],recentPresented:[],presentationTimes:[],skipTimes:[],associationPairs:[],receipts:[],openedReceipts:[],events:[],versionPicks:{},recentVersions:[],routeDraws:[],familyPicks:{},prefs:{reviewShare:.55,fast:false,practice:'adaptive',targetRetention:.90},stats:{presented:0,opened:0,graded:0,delayedAttempts:0,delayedSuccesses:0,studyChecks:0,skipped:0,unavailable:0}}}
function cleanPresentationTimes(rows){
 const newest=new Map();if(Array.isArray(rows))for(const row of rows.slice(-256)){if(!row||typeof row.key!=='string'||row.key.length>1500||identify(row.key)?.key!==row.key||!Number.isFinite(row.at)||row.at<0)continue;newest.set(row.key,Math.max(newest.get(row.key)||0,row.at))}
 return [...newest].map(([key,at])=>({key,at})).sort((a,b)=>a.at-b.at).slice(-RECENT_LIMIT);
}
// This history records displayed optional comparisons, never grades. It is
// deliberately device-local and bounded; unordered keys suppress reversals.
const ASSOCIATION_COOLDOWN=7*DAY;
function comparisonPairId(a,b){return JSON.stringify([a,b].sort())}
function cleanAssociationPairs(rows){
 const latest=new Map();
 if(Array.isArray(rows))for(const x of rows.slice(-256)){
   if(!x||typeof x.a!=='string'||typeof x.b!=='string'||x.a===x.b||!Number.isFinite(x.at)||x.at<0||!identify(x.a)?.gradable||!identify(x.b)?.gradable||identify(x.a)?.key!==x.a||identify(x.b)?.key!==x.b)continue;
   const id=comparisonPairId(x.a,x.b),old=latest.get(id);
   if(!old||old.at<x.at){const [a,b]=[x.a,x.b].sort();latest.set(id,{a,b,at:x.at})}
 }
 return [...latest.values()].sort((a,b)=>a.at-b.at).slice(-64);
}
// A source may dominate optional comparisons even when every pair is new.
 // Count actual offered endpoints, not presumed knowledge; keep an explicit
 // positive minimum so a useful familiar anchor is never permanently barred.
function associationAnchorWeights(state,now,kind=null){
 const counts=new Map(),votes=new Map(),recentExact=new Map(),recentPages=new Map();
 for(const x of state.associationPairs||[])if(x.at<=now&&now-x.at<ASSOCIATION_COOLDOWN){
  const keys=[x.a,x.b];for(const key of keys)counts.set(key,(counts.get(key)||0)+1);
  // A different comment anchor on the same page can recreate the same
  // familiar material. Count sibling page offers for only the last day,
  // never change exact receipt history or apply one comment's feedback to another.
  if(now-x.at<DAY){
   for(const key of keys)recentExact.set(key,(recentExact.get(key)||0)+1);
   for(const page of new Set(keys.map(githubPageIdentity).filter(Boolean)))recentPages.set(page,(recentPages.get(page)||0)+1);
  }
 }
 // An unsuccessful pair is not evidence that its anchor is poor. Require
 // repeat explicit judgments across different counterparts in this kind.
 if(kind)for(const x of cleanComparisonFeedback(state.comparisonFeedback))if(x.kind===kind&&x.at<=now&&x.at>=now-60*DAY){
  const m=votes.get(x.anchor)||new Map();
  // Count independent counterpart pages, not several comments from one page.
  // Feedback itself remains tied to the exact owner-rated receipt and anchor.
  const counterpart=githubPageIdentity(x.target);m.set(counterpart?'page:'+counterpart:'key:'+x.target,x.vote);votes.set(x.anchor,m);
 }
 const weights=new Map();
 for(const [key,m] of votes)if(m.size>=3){const posterior=(2+[...m.values()].filter(v=>v==='helpful').length)/(4+m.size),support=clamp((m.size-2)/3,0,1);weights.set(key,clamp(1+.30*support*(2*posterior-1),.85,1.15))}
 return key=>{
  const page=recentPages.size?githubPageIdentity(key):null;
  const siblingOffers=page?Math.max(0,(recentPages.get(page)||0)-(recentExact.get(key)||0)):0;
  return Math.max(.25,Math.max(.25,1/(1+.60*((counts.get(key)||0)+siblingOffers)))*(weights.get(key)||1));
 };
}
// Exact comparisons retain the existing week-long cooldown. Alternate
// comment anchors on an already compared issue page get only one day of
// separation: distinct comments can still become useful later.
function comparisonPagePairId(a,b){
 const pa=githubPageIdentity(a),pb=githubPageIdentity(b);
 return pa||pb?'page:'+JSON.stringify([pa?'page:'+pa:'key:'+a,pb?'page:'+pb:'key:'+b].sort()):null;
}
function comparisonPairRecentlySeen(seen,a,b){
 if(!seen.size)return false;
 if(seen.has(comparisonPairId(a,b)))return true;
 const page=comparisonPagePairId(a,b);
 return page!==null&&seen.has(page);
}
function recentAssociationPairSet(state,now=Date.now()){
 const result=new Set();
 for(const x of state.associationPairs||[]){const age=now-x.at;if(age<0||age>=ASSOCIATION_COOLDOWN)continue;
  result.add(comparisonPairId(x.a,x.b));const page=age<DAY?comparisonPagePairId(x.a,x.b):null;if(page!==null)result.add(page);
 }
 return result;
}
function associationPairSeen(state,a,b,now=Date.now()){
 return !a||!b||a===b||comparisonPairRecentlySeen(recentAssociationPairSet(state,now),a,b);
}
function noteAssociationPair(state,a,b,now=Date.now()){
 if(associationPairSeen(state,a,b,now)||!identify(a)?.gradable||!identify(b)?.gradable||identify(a)?.key!==a||identify(b)?.key!==b||!Number.isFinite(now)||now<0)return false;
 state.associationPairs=cleanAssociationPairs([...(state.associationPairs||[]),{a,b,at:now}]);return true;
}
function cleanRouteDraws(rows){
 const unique=new Map();if(Array.isArray(rows))for(const e of rows.slice(-384)){if(!e||!validReceipt(e.id)||validRoute(e.max)===null||validRoute(e.version)===null||e.version>e.max||typeof e.at!=='number'||!Number.isFinite(e.at)||e.at<0||unique.has(e.id))continue;unique.set(e.id,{id:e.id,at:e.at,max:e.max,version:e.version})}
 return [...unique.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).slice(-96);
}
function noteRouteDraw(state,max,version,id,now=Date.now()){
 if(validRoute(max)===null||validRoute(version)===null||version>max||!validReceipt(id)||!Number.isFinite(now)||now<0)return false;
 const routeDraws=cleanRouteDraws(state.routeDraws);if(routeDraws.some(e=>e.id===id))return false;
 state.versionPicks[version]=(state.versionPicks[version]||0)+1;
 state.recentVersions=(state.recentVersions||[]).concat(version).slice(-8);
 state.routeDraws=cleanRouteDraws([...routeDraws,{id,at:now,max,version}]);return true;
}
// Protect active access decisions and witnessed spaced passive history
// consistently whether making room for a new opening or merging a backup.
function retentionTier(record,now,excludedDynamic=record?.excludedDynamic===true){
 if(!record||excludedDynamic)return 0;
 if(Number.isFinite(record.blockedUntil)&&record.blockedUntil>now)return 2;
 return Number.isFinite(record.exposures)&&record.exposures>0&&passiveSpacedOpenCount(record)>=2&&record.last<=now&&record.last>=now-60*DAY?1:0;
}
function retentionTime(record,tier){return tier===2?record.blockedUntil:Math.max(record.last,finite(record.lastAvailabilityAt,0))}
function sanitizeState(raw,capacity=MAX_RECORDS,now=Date.now()){let s=newState(capacity);if(!raw||raw.version!==VERSION||typeof raw.records!=='object')return s;
 // Validate persisted records individually; corrupted storage cannot poison probabilities.
 const entries=[];
 for(const [k,v] of Object.entries(raw.records)){
  if(typeof k!=='string'||k.length>1500||!v||typeof v!=='object'||!Number.isFinite(v.due)||!Number.isFinite(v.last)||v.due<0||v.last<0)continue;
  const source=identify(k);if(source?.key===k)entries.push([k,v,source.gradable===false,source.family]);
 }
 const ordinaryOrder=(a,b)=>Number(b[1].reviews>0)-Number(a[1].reviews>0)||b[1].last-a[1].last;
 if(entries.length>s.capacity){
  const ranked=entries.map(entry=>({entry,grade:entry[1].reviews>0,tier:retentionTier(entry[1],now,entry[2])}));
  ranked.sort((a,b)=>Number(b.grade)-Number(a.grade)||(a.grade&&b.grade?ordinaryOrder(a.entry,b.entry):b.tier-a.tier||retentionTime(b.entry[1],b.tier)-retentionTime(a.entry[1],a.tier)||a.entry[0].localeCompare(b.entry[0])));
  entries.length=0;for(const x of ranked.slice(0,s.capacity))entries.push(x.entry);
 }
 entries.sort(ordinaryOrder);
 for(const [k,v,excludedDynamic,family] of entries){s.records[k]={key:k,url:k,...(excludedDynamic?{excludedDynamic:true}:{}),last:v.last,lastGradeAt:Math.max(0,finite(v.lastGradeAt,v.reviews>0?v.last:0)),lastScheduleAt:Math.max(0,Math.min(finite(v.lastScheduleAt,v.lastGradeAt??(v.reviews>0?v.last:0)),finite(v.lastGradeAt,v.last))),due:v.due,interval:clamp(finite(v.interval),0,365*DAY),stability:clamp(finite(v.stability,v.interval),0,365*DAY),difficulty:clamp(finite(v.difficulty,5),1,10),ease:clamp(finite(v.ease,2.3),1.3,3.2),reviews:Math.max(0,Math.floor(finite(v.reviews))),lapses:Math.max(0,Math.floor(finite(v.lapses))),exposures:Math.max(0,Math.floor(finite(v.exposures))),passiveSpacedOpens:passiveSpacedOpenCount(v),lastGrade:GRADES.includes(v.lastGrade)?v.lastGrade:null,lastScheduledGrade:GRADES.includes(v.lastScheduledGrade)?v.lastScheduledGrade:GRADES.includes(v.lastGrade)?v.lastGrade:null,delayedAttempts:Math.max(0,Math.floor(finite(v.delayedAttempts))),delayedSuccesses:Math.max(0,Math.min(Math.floor(finite(v.delayedAttempts)),Math.floor(finite(v.delayedSuccesses)))),studyChecks:Math.max(0,Math.floor(finite(v.studyChecks))),lastEvidence:['delayed','study','legacy-explicit'].includes(v.lastEvidence)?v.lastEvidence:null,blockedUntil:Math.max(0,finite(v.blockedUntil)),...(typeof v.lastAvailabilityAt==='number'&&Number.isFinite(v.lastAvailabilityAt)&&v.lastAvailabilityAt>=0?{lastAvailabilityAt:v.lastAvailabilityAt}:{}),...(Number.isInteger(v.availabilityStreak)&&v.availabilityStreak>=1&&v.availabilityStreak<=3?{availabilityStreak:v.availabilityStreak}:{}),cue:typeof v.cue==='string'?v.cue.slice(0,240):'',answerKey:typeof v.answerKey==='string'?v.answerKey.slice(0,600):'',topic:typeof v.topic==='string'?v.topic.trim().slice(0,60):'',personalEditedAt:cleanPersonalEdits(v.personalEditedAt,Math.max(0,finite(v.lastGradeAt,v.reviews>0?v.last:0))),lastPractice:typeof v.lastPractice==='string'?v.lastPractice.slice(0,40):'',lastConfidence:validConfidence(v.lastConfidence),lastRubric:validRubric(v.lastRubric),lastDelayedRubric:validDelayedAssessment(v)?v.lastDelayedRubric:null,lastDelayedRubricAt:validDelayedAssessment(v)?v.lastDelayedRubricAt:0,calibrationGap:clamp(finite(v.calibrationGap),0,1),rateScale:clamp(finite(v.rateScale,1),.80,1.25),family}}
 s.recent=Array.isArray(raw.recent)?raw.recent.filter(x=>typeof x==='string'&&x.length<=1500&&identify(x)?.key===x).slice(-RECENT_LIMIT):[];
 s.recentPresented=Array.isArray(raw.recentPresented)?raw.recentPresented.filter(x=>typeof x==='string'&&x.length<=1500&&identify(x)?.key===x).slice(-RECENT_LIMIT):[];
 s.presentationTimes=cleanPresentationTimes(raw.presentationTimes);
 s.skipTimes=cleanPresentationTimes(raw.skipTimes).filter(x=>identify(x.key)?.gradable);
 s.associationPairs=cleanAssociationPairs(raw.associationPairs);
 const feedback=cleanComparisonFeedback(raw.comparisonFeedback);if(feedback.length)s.comparisonFeedback=feedback;
 s.recentVersions=Array.isArray(raw.recentVersions)?raw.recentVersions.filter(x=>Number.isInteger(x)&&x>=1&&x<=11).slice(-8):[];
 s.routeDraws=cleanRouteDraws(raw.routeDraws);
 s.receipts=Array.isArray(raw.receipts)?raw.receipts.filter(validReceipt).slice(-400):[];
 s.openedReceipts=Array.isArray(raw.openedReceipts)?raw.openedReceipts.filter(validReceipt).slice(-400):[];
 if(Array.isArray(raw.events)){const ids=new Set(),valid=[];
  for(const e of raw.events){if(!e||!validReceipt(e.id)||!Number.isFinite(e.at)||e.at<0||!GRADES.includes(e.grade)||!['delayed','study','legacy-explicit'].includes(e.evidence)||ids.has(e.id))continue;
   const src=identify(e.key);if(src?.key!==e.key)continue;ids.add(e.id);valid.push({e,excludedDynamic:src.gradable===false});
  }
  s.events=valid.sort((a,b)=>a.e.at-b.e.at).slice(-512).map(({e,excludedDynamic})=>({id:e.id,key:e.key,...(excludedDynamic?{excludedDynamic:true}:{}),at:e.at,studyId:validStudyId(e.studyId),observedAt:e.evidence==='delayed'&&typeof e.observedAt==='number'&&Number.isFinite(e.observedAt)&&e.observedAt>=0&&e.observedAt<=e.at?e.observedAt:null,grade:e.grade,evidence:e.evidence,...(e.evidence==='delayed'&&e.afterReexposure===true?{afterReexposure:true}:{}),predicted:!(e.evidence==='delayed'&&e.afterReexposure===true)&&e.predicted!=null&&Number.isFinite(e.predicted)?clamp(e.predicted,0,1):null,confidence:e.evidence==='delayed'?validConfidence(e.confidence):null,rubric:validRubric(e.rubric),routeVersion:validRoute(e.routeVersion),routeForced:e.routeForced===true,...(e.routeScoped===true?{routeScoped:true}:{}),lagRatio:!(e.evidence==='delayed'&&e.afterReexposure===true)&&typeof e.lagRatio==='number'&&Number.isFinite(e.lagRatio)&&e.lagRatio>=0?clamp(e.lagRatio,0,100):null}));}
 // Backfill old snapshots only from retained exact delayed events, never
 // from a latest rubric whose independent/assisted origin is unknown.
 for(const e of s.events){const r=s.records[e.key];if(r&&!e.excludedDynamic&&e.evidence==='delayed'&&validRubric(e.rubric)!==null&&e.at<=r.lastGradeAt&&e.at>=(r.lastDelayedRubricAt||0)){r.lastDelayedRubric=e.rubric;r.lastDelayedRubricAt=e.at}}
 for(const key of ['versionPicks','familyPicks']){if(raw[key]&&typeof raw[key]==='object')for(const [k,v] of Object.entries(raw[key]).slice(0,200)){if(k!=='__proto__'&&k!=='constructor')s[key][k]=Math.max(0,Math.floor(finite(v)))}}
 if(raw.prefs&&typeof raw.prefs==='object'){s.prefs.reviewShare=clamp(finite(raw.prefs.reviewShare,.55),.25,.75);s.prefs.fast=raw.prefs.fast===true;s.prefs.targetRetention=clamp(finite(raw.prefs.targetRetention,.9),.85,.95);s.prefs.practice=['adaptive','discover','reconstruct','contrast','transfer','boundary','teach'].includes(raw.prefs.practice)?raw.prefs.practice:'adaptive';}
 for(const k of Object.keys(s.stats))s.stats[k]=Math.max(0,Math.floor(finite(raw.stats?.[k])));return s;
}
function backupState(state,includePersonal=false,now=Date.now()){
 const s=sanitizeState(state,stateCapacity(state),now);
 // Transient postponements are device-local, not portable learning evidence.
 s.skipTimes=[];s.associationPairs=[];delete s.comparisonFeedback;
 if(!includePersonal)for(const r of Object.values(s.records)){r.cue='';r.answerKey='';r.topic='';r.personalEditedAt={};}
 return {schema:'srs-ai-learning-backup-v1',exported_at:now,includes_cues:!!includePersonal,state:s};
}
// Recent arrays describe ordered encounters on a device, not set membership.
 // Keep the local tail (including actual repeats), use unfamiliar imported
 // history only as an older prefix, and preserve a fresh restore verbatim.
function mergeEncounterTail(local,remote,limit=RECENT_LIMIT){
 if(!local.length)return remote.slice(-limit);
 const known=new Set(local);
 return [...remote.filter(key=>!known.has(key)),...local].slice(-limit);
}
// A drifting device clock can make a record unreviewable for months or
// fabricate future receipts. Reject a materially future observed timestamp
// atomically, rather than discarding memory or silently moving its date.
function validateBackupClock(backup,now){
 if(!Number.isFinite(now)||now<0)throw Error('Learning clock unavailable; backup not merged');
 const latest=now+5*MINUTE,future=x=>typeof x==='number'&&Number.isFinite(x)&&x>latest,state=backup.state;
 for(const r of Object.values(state.records)){
  if(!r||typeof r!=='object')continue;
  if(['last','lastGradeAt','lastScheduleAt','lastAvailabilityAt','lastDelayedRubricAt'].some(k=>future(r[k]))||Object.values(r.personalEditedAt||{}).some(future))throw Error('Backup contains future-dated observations. Check the device clock and retry; no records were merged');
 }
 for(const field of ['events','presentationTimes','routeDraws'])if(Array.isArray(state[field])&&state[field].some(e=>future(e?.at)||field==='events'&&future(e?.observedAt)))throw Error('Backup contains future-dated observations. Check the device clock and retry; no records were merged');
}
function mergeBackup(current,backup,now=Date.now()){
 if(!backup||backup.schema!=='srs-ai-learning-backup-v1'||backup.state?.version!==VERSION||!backup.state.records||typeof backup.state.records!=='object'||Array.isArray(backup.state.records))throw Error('Unrecognized SRS backup format');
 validateBackupClock(backup,now);
 const capacity=stateCapacity(current);if(Object.values(backup.state.records).filter(r=>r?.reviews>0).length>capacity)throw Error('Backup has more graded records than this local learning store can hold; no records were merged');
 const a=sanitizeState(current,capacity,now),b=sanitizeState(backup.state,capacity,now),merged=newState(capacity),include=backup.includes_cues===true;
 for(const key of new Set([...Object.keys(a.records),...Object.keys(b.records)])){
   const l=a.records[key],r=b.records[key];if(!l||!r){merged.records[key]={...(l||r),...mergePersonalFields(l,r,include)};continue}
   // Latest actual grade wins descriptive evidence. A successful early
   // assisted check can preserve an older schedule, so scheduling has its
   // own clock and must not be rolled back by that newer observation.
   const newer=(r.lastGradeAt||0)>(l.lastGradeAt||0)||(r.lastGradeAt||0)===(l.lastGradeAt||0)&&r.reviews>l.reviews?r:l;
   const ls=l.lastScheduleAt||0,rs=r.lastScheduleAt||0,schedule=rs>ls?r:ls>rs?l:newer;
   const scheduleFields=Object.fromEntries(['due','interval','stability','ease','difficulty','rateScale','lastScheduleAt','lastScheduledGrade'].map(k=>[k,schedule[k]]));
   const independent=(r.lastDelayedRubricAt||0)>(l.lastDelayedRubricAt||0)?r:l;
   const rightAvailability=availabilityStamp(r)>availabilityStamp(l),availability=rightAvailability?r:l;
   merged.records[key]={...newer,...scheduleFields,blockedUntil:availability.blockedUntil,...(Number.isFinite(availability.lastAvailabilityAt)?{lastAvailabilityAt:availability.lastAvailabilityAt}:{lastAvailabilityAt:undefined}),availabilityStreak:availability.availabilityStreak,lastDelayedRubric:independent.lastDelayedRubric,lastDelayedRubricAt:independent.lastDelayedRubricAt,last:Math.max(l.last,r.last),exposures:Math.max(l.exposures,r.exposures),passiveSpacedOpens:Math.max(passiveSpacedOpenCount(l),passiveSpacedOpenCount(r)),reviews:Math.max(l.reviews,r.reviews),lapses:Math.max(l.lapses,r.lapses),delayedAttempts:Math.max(l.delayedAttempts,r.delayedAttempts),delayedSuccesses:Math.max(l.delayedSuccesses,r.delayedSuccesses),studyChecks:Math.max(l.studyChecks,r.studyChecks),...mergePersonalFields(l,r,include)};
 }
 if(Object.values(merged.records).filter(r=>r.reviews>0).length>capacity)throw Error('Merged backup would exceed the graded-record limit. No records were discarded or merged.');
 // Receipt identity is immutable: an existing local receipt wins a conflicting
 // imported payload. Order by actual time before trimming the bounded window.
 merged.events=[...new Map([...(b.events||[]),...(a.events||[])].map(e=>[e.id,e])).values()].sort((x,y)=>x.at-y.at).slice(-512);
 // The latest schedule is authoritative, but it need not carry the largest
 // evidence totals when two devices have diverged. Distinct retained receipt
 // identities provide a conservative per-source lower bound; do not sum
 // overlapping aggregate histories or infer attempts beyond the last grade.
 const witnessed=new Map();
 for(const e of merged.events){
  const r=merged.records[e.key];if(!r||!r.reviews||e.excludedDynamic||e.at>r.lastGradeAt||e.at>now)continue;
  let x=witnessed.get(e.key);if(!x){x={reviews:0,lapses:0,delayedAttempts:0,delayedSuccesses:0,studyChecks:0};witnessed.set(e.key,x)}
  x.reviews++;x.lapses+=Number(e.grade==='again');if(e.evidence==='delayed'){x.delayedAttempts++;x.delayedSuccesses+=Number(e.grade==='good'||e.grade==='easy')}else if(e.evidence==='study')x.studyChecks++;
 }
 for(const [key,x] of witnessed){const r=merged.records[key];for(const field of Object.keys(x))r[field]=Math.max(r[field],x[field])}
 merged.recent=mergeEncounterTail(a.recent,b.recent);merged.recentPresented=mergeEncounterTail(a.recentPresented,b.recentPresented);merged.presentationTimes=cleanPresentationTimes([...a.presentationTimes,...b.presentationTimes]);merged.skipTimes=a.skipTimes;merged.associationPairs=a.associationPairs;if(a.comparisonFeedback?.length)merged.comparisonFeedback=a.comparisonFeedback;
 merged.receipts=[...new Set([...b.receipts,...a.receipts,...merged.events.map(e=>e.id)])].slice(-400);
 merged.openedReceipts=[...new Set([...b.openedReceipts,...a.openedReceipts])].slice(-400);
 // Without receipt IDs in this legacy tail, concatenation can fabricate
 // repeated draws on self-import. RouteDraws below merges exact receipts.
 merged.recentVersions=(a.recentVersions.length?a.recentVersions:b.recentVersions).slice(-8);
 merged.routeDraws=cleanRouteDraws([...a.routeDraws,...b.routeDraws]);
 for(const k of Object.keys(merged.stats))merged.stats[k]=Math.max(a.stats[k]||0,b.stats[k]||0);
 // Totals are conservative under overlapping device histories; recorded event
 // identities supply lower bounds, not speculative summed usage.
 merged.stats.graded=Math.max(merged.stats.graded,merged.events.length);
 merged.stats.delayedAttempts=Math.max(merged.stats.delayedAttempts,merged.events.filter(e=>e.evidence==='delayed').length);
 merged.stats.delayedSuccesses=Math.max(merged.stats.delayedSuccesses,merged.events.filter(e=>e.evidence==='delayed'&&['good','easy'].includes(e.grade)).length);
 merged.stats.studyChecks=Math.max(merged.stats.studyChecks,merged.events.filter(e=>e.evidence==='study').length);
 for(const bucket of ['versionPicks','familyPicks'])for(const k of new Set([...Object.keys(a[bucket]),...Object.keys(b[bucket])]))merged[bucket][k]=Math.max(a[bucket][k]||0,b[bucket][k]||0);
 merged.prefs=a.prefs;return sanitizeState(merged,capacity,now);
}
function recentEvidence(state,now=Date.now(),days=7){
 const window=clamp(finite(days,7),1,60)*DAY,all=(state.events||[]).filter(e=>e.at<=now&&e.at>=now-window),events=all.filter(e=>!e.excludedDynamic),delayed=events.filter(e=>e.evidence==='delayed');
 return {days,grades:events.length,study:events.filter(e=>e.evidence==='study').length,delayed:delayed.length,delayedGood:delayed.filter(e=>['good','easy'].includes(e.grade)).length,unique:new Set(events.map(e=>e.key)).size,historyFull:all.length===512,...(all.length>events.length?{excludedDynamic:all.length-events.length}:{})};
}
// Full destination is not uploaded. Refuse to retain signed or credential-like URLs.
function identify(raw,base='https://sktoushi.github.io/su/'){let u;try{u=new URL(String(raw),base)}catch{return null}if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.href.length>1500)return null;
 const protectedKeys=/^(?:jwt|token|access_?token|id_?token|refresh_?token|oauth_?token|auth|authorization|signature|sig|key|api_?key|x-amz-.+|x-goog-.+|awsaccesskeyid|client_?secret|session_?id|code|password)$/i;
 if([...u.searchParams.keys()].some(k=>protectedKeys.test(k))||(u.hash.includes('=')&&[...new URLSearchParams(u.hash.slice(1)).keys()].some(k=>protectedKeys.test(k))))return null;
 if(/(?:private-user-images\.githubusercontent\.com|accounts\.google\.com|login\.microsoftonline\.com)$/i.test(u.hostname))return null;
 const originalUrl=u.href;const commentAnchor=/^#(?:issuecomment-\d+|discussion_r\d+|issue-\d+)$/.test(u.hash)?u.hash:'';const readingAnchor=/^#(?:page=\d+|t=\d+(?:s)?|[A-Za-z][A-Za-z0-9_-]{0,80})$/.test(u.hash)?u.hash:'';u.hash=readingAnchor;for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||['fbclid','gclid','si','drli','usp'].includes(k))u.searchParams.delete(k);
 u.searchParams.sort();let family=u.hostname,kind='reference';const issue=u.hostname==='github.com'&&u.pathname.match(/^\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)\/?$/i);
 const validIssueNumber=issue&&Number.isSafeInteger(Number(issue[3]))&&Number(issue[3])>0;const githubIssueContainer=u.hostname==='github.com'&&/^\/[\w.-]+\/[\w.-]+\/issues(?:\/|$)/i.test(u.pathname)&&!validIssueNumber;
 if(issue){family=issue[1].toLowerCase()+'/'+issue[2].toLowerCase();kind='issue';u.search='';if(validIssueNumber)u.pathname='/'+issue[1]+'/'+issue[2]+'/issues/'+Number(issue[3]);u.hash=commentAnchor;}
 else if(/(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(u.hostname)){family='media';kind='media'}else if(/\.pdf(?:$|&)/i.test(u.pathname+u.search)){kind='reading';family='reading/'+u.hostname}else if(/\.(?:jpg|jpeg|png|webp|gif|mp3|mp4)$/i.test(u.pathname)||/image|img/i.test(u.pathname)){kind='visual';family='visual/'+u.hostname}else if(u.hostname==='tatoeba.org'){kind='language';family='language'}
 if(/(^|\.)google\.[a-z.]+$/i.test(u.hostname)&&/search/.test(u.pathname)&&(u.searchParams.get('tbm')==='isch'||u.searchParams.get('udm')==='2')){kind='visual';family='visual/'+u.hostname}
 const playlistContainer=(/(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(u.hostname)&&(/\/playlist\/?$/.test(u.pathname)||u.searchParams.has('list')&&!u.searchParams.has('v')&&u.hostname!=='youtu.be'&&!/\/(?:shorts|live)\//.test(u.pathname)))||u.hostname==='open.spotify.com'&&u.pathname.startsWith('/playlist/');
 const stableLanguage=u.hostname==='tatoeba.org'&&/\/sentences\/show\/\d+\/?$/.test(u.pathname);const searchEngine=/(^|\.)(?:google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(u.hostname)&&/search/.test(u.pathname);const randomRoute=/(?:^|[\/_-])(?:all(?:\.html|v\d+)|random(?:izer)?|picker|piker|roll|scheduler)(?:[\/_.-]|$)/i.test(u.pathname)||/randomizer|scheduler/i.test(u.pathname)||u.searchParams.get('roll')==='1';const viewerUnpaged=kind==='reading'&&/viewer|view-now/i.test(u.pathname)&&!u.searchParams.has('page')&&!u.hash.startsWith('#page=');const fixedReading=kind==='reading'&&(u.searchParams.has('page')||u.hash.startsWith('#page='));const stableAdapter=u.hostname==='sktoushi.github.io'&&!u.search&&((u.pathname==='/su/flashcards-ai.html'&&/^#card-[a-f0-9]{64}$/.test(u.hash))||(u.pathname==='/su/political_capital_study_lab-ai.html'&&u.hash==='#card-adapter'));const localNavigation=!stableAdapter&&u.hostname==='sktoushi.github.io'&&u.pathname.startsWith('/su/')&&/\.(?:html?|js)$/i.test(u.pathname)&&!fixedReading;const dynamic=playlistContainer||githubIssueContainer||localNavigation||kind==='visual'||kind==='language'&&!stableLanguage||searchEngine||kind!=='issue'&&(randomRoute||viewerUnpaged);return {key:u.href,url:originalUrl,family,kind,gradable:!dynamic};
}
function recordFor(state,source,now,purpose='open'){let r=state.records[source.key];if(!r){
 // A full store is not a reason to delete a graded memory. A new exposure can
 // still be counted without allocating a record; unavailable marks need room.
 const capacity=stateCapacity(state),size=Object.keys(state.records).length;
 if(size>=capacity){
  const needed=size-capacity+1,evictable=[];
  const compare=(a,b)=>a.tier-b.tier||a.time-b.time||a.record.key.localeCompare(b.record.key);
  let least=null;
  for(const record of Object.values(state.records)){
   if(record.reviews>0)continue;
   const tier=retentionTier(record,now);
   if(tier===2&&purpose==='open')continue;
   const entry={record,tier,time:retentionTime(record,tier)};
   // At a normally full capacity just one slot is required. Find the
   // identical minimum without sorting or retaining a 50,000-item array.
   if(needed===1){if(!least||compare(entry,least)<0)least=entry}
   else evictable.push(entry);
  }
  if(needed===1){if(!least)return null;evictable.push(least)}
  else {evictable.sort(compare);if(evictable.length<needed)return null}
  for(const {record:x} of evictable.slice(0,needed)){delete state.records[x.key];(state._pruned||(state._pruned=[])).push(x.key)}
 }
 r={key:source.key,url:source.key,family:source.family,last:now,lastGradeAt:0,lastScheduleAt:0,due:now,interval:0,stability:0,difficulty:5,ease:2.3,reviews:0,lapses:0,exposures:0,passiveSpacedOpens:0,lastGrade:null,lastScheduledGrade:null,delayedAttempts:0,delayedSuccesses:0,studyChecks:0,lastEvidence:null,blockedUntil:0,cue:'',answerKey:'',topic:'',personalEditedAt:{},lastPractice:'',lastConfidence:null,lastRubric:null,lastDelayedRubric:null,lastDelayedRubricAt:0,calibrationGap:0,rateScale:1};state.records[source.key]=r}
 r.family=source.family;return r}
const SKIP_DELAY=30*MINUTE;
function noteSkip(state,source,now=Date.now()){
 if(!source?.gradable||!identify(source.key)?.gradable||identify(source.key)?.key!==source.key||!Number.isFinite(now)||now<0)return false;
 state.skipTimes=cleanPresentationTimes([...(state.skipTimes||[]).filter(x=>x.at<=now&&now-x.at<SKIP_DELAY),{key:source.key,at:now}]);return true;
}
function notePresented(state,source,now=Date.now()){if(!source||!Number.isFinite(now)||now<0||identify(source.key)?.key!==source.key)return false;state.stats.presented++;state.recentPresented=(state.recentPresented||[]).concat(source.key).slice(-RECENT_LIMIT);state.presentationTimes=cleanPresentationTimes([...(state.presentationTimes||[]),{key:source.key,at:now}])}
function noteOpen(state,source,now=Date.now()){const canonical=source&&identify(source.key);if(!canonical||!Number.isFinite(now)||now<0||canonical.key!==source.key)return null;const explicitlyDynamic=source.gradable===false;source=canonical;const existing=state.records[source.key];if(existing&&now<Math.max(existing.last||0,existing.lastGradeAt||0,existing.lastAvailabilityAt||0))return null;let r=explicitlyDynamic||!source.gradable?null:recordFor(state,source,now);if(r){if(!r.reviews){const prior=passiveSpacedOpenCount(r);r.passiveSpacedOpens=prior===0?1:Math.min(5,prior+Number(now>=r.last&&now-r.last>=passiveRevisitGap(prior)))}r.exposures++;r.last=now}state.stats.opened++;state.recent.push(source.key);state.recent=state.recent.slice(-RECENT_LIMIT);if(source.family!=='__proto__'&&source.family!=='constructor')state.familyPicks[source.family]=Math.max(0,finite(Object.prototype.hasOwnProperty.call(state.familyPicks,source.family)?state.familyPicks[source.family]:0))+1;return r}
// A transparent local stability heuristic, not an externally trained memory model.
// Stability is the interval at which the model predicts 90% recall.
function prediction(r,now=Date.now()){
 if(!r||r.excludedDynamic||r.reviews<1)return null;
 const S=Math.max(10*MINUTE,finite(r.stability,r.interval)||r.interval||DAY);
 const elapsed=Math.max(0,now-(r.lastScheduleAt||r.lastGradeAt||r.last));
 return clamp(Math.exp(Math.log(.9)*elapsed/S*clamp(finite(r.rateScale,1),.80,1.25)),.001,1);
}
// Physical GitHub issue pages are verifiable identity groups, even when
// distinct recall cards point to different comments. For archive-wide model
// fitting only, cap their aggregate influence. Unknown provenance stays
// independent; a similarly named or nearby issue is never assumed related.
const modelEvidenceKey=key=>githubPageIdentity(key)||key;
function calibration(state,now=Date.now()){
 const observations=(state.events||[]).filter(x=>!x.excludedDynamic&&x.evidence==='delayed'&&Number.isFinite(x.predicted)&&x.predicted!==null&&x.at<=now&&now-x.at<=60*DAY);
 // Forced routes still grade the individual item, but cannot bias the
 // archive-wide model. Cap each verifiable physical source at four observations.
 const forcedExcluded=observations.filter(x=>x.routeForced).length,scopedExcluded=observations.filter(x=>!x.routeForced&&x.routeScoped).length;
 const scopeNotice=scopedExcluded?{scopedExcluded}:{};
 const e=observations.filter(x=>!x.routeForced&&!x.routeScoped).sort((a,b)=>a.at-b.at).slice(-80);
 if(!e.length)return {n:0,sources:0,effective:0,forcedExcluded,...scopeNotice,actual:null,predicted:null,brier:null,factor:1};
 let actual=0,predicted=0,brier=0,weightedError=0,effective=0;
 const counts=new Map(),sources=new Set();
 const keys=e.map(x=>{sources.add(x.key);const k=modelEvidenceKey(x.key);counts.set(k,(counts.get(k)||0)+1);return k});
 for(let i=0;i<e.length;i++){const x=e[i],y=Number(x.grade==='good'||x.grade==='easy'),w=Math.min(1,4/counts.get(keys[i]));actual+=y;predicted+=x.predicted;brier+=(x.predicted-y)**2;weightedError+=w*(y-x.predicted);effective+=w}
 actual/=e.length;predicted/=e.length;brier/=e.length;
 // Raw descriptive metrics remain transparent. Only diverse, source-balanced
 // evidence can adjust the fallback interval, with no correction from one card.
 const confidence=clamp((effective-12)/35,0,1)*clamp((counts.size-3)/5,0,1);
 const factor=clamp(1+confidence*(weightedError/effective)*.38,.82,1.08);
 return {n:e.length,sources:sources.size,...(sources.size!==counts.size?{pageSources:counts.size}:{}),effective,forcedExcluded,...scopeNotice,actual,predicted,brier,factor};
}
function selfCalibration(state,now=Date.now()){
 const events=(state.events||[]).filter(e=>!e.excludedDynamic&&e.evidence==='delayed'&&validConfidence(e.confidence)!==null&&e.at<=now&&e.at>=now-60*DAY);
 const n=events.length;if(!n)return {n,actual:null,predicted:null,brier:null,overconfidentMisses:0};
 let success=0,predicted=0,sq=0,overconfidentMisses=0;
 for(const e of events){const y=['good','easy'].includes(e.grade)?1:0;success+=y;predicted+=e.confidence;sq+=(e.confidence-y)**2;if(!y&&e.confidence>=.75)overconfidentMisses++}
 return {n,actual:success/n,predicted:predicted/n,brier:sq/n,overconfidentMisses};
}
function comprehensionEvidence(state,now=Date.now()){
 const empty=()=>({n:0,core:0,transfer:0,boundary:0}),all=empty(),delayed=empty(),study=empty(),legacy=empty();
 for(const e of state.events||[]){if(e.excludedDynamic||e.at>now||e.at<now-30*DAY||validRubric(e.rubric)===null)continue;
  for(const bucket of [all,e.evidence==='delayed'?delayed:e.evidence==='study'?study:legacy]){bucket.n++;bucket.core+=Number(!!(e.rubric&1));bucket.transfer+=Number(!!(e.rubric&2));bucket.boundary+=Number(!!(e.rubric&4));}
 }return {...all,delayed,study,legacy};
}
function curveProbability(ratio,scale=1){return clamp(Math.exp(Math.log(.9)*clamp(ratio,0,100)*scale),.001,1)}
function curveSplit(rows){let cut=Math.max(0,rows.length-Math.max(10,Math.floor(rows.length*.25)));while(cut>0&&rows[cut-1].at===rows[cut]?.at)cut--;return [rows.slice(0,cut),rows.slice(cut)]}
function balancedCurveSample(rows){
 const counts=new Map(),exact=new Set();
 const keys=rows.map(e=>{exact.add(e.key);const k=modelEvidenceKey(e.key);counts.set(k,(counts.get(k)||0)+1);return k});
 // Different comments on one physical page cannot manufacture independent
 // training or holdout support. Cap each physical source separately in the
 // two chronological partitions, while preserving each exact grade outcome.
 const weights=keys.map(k=>Math.min(1,4/counts.get(k)));
 const effective=weights.reduce((a,b)=>a+b,0);
 return {effective,unique:counts.size,exact:exact.size,brier:k=>effective?rows.reduce((sum,e,i)=>{const y=Number(e.grade==='good'||e.grade==='easy');return sum+weights[i]*(curveProbability(e.lagRatio,k)-y)**2},0)/effective:null};
}
function curveFit(rows,prior=1,{minSample=36,scope='global',maxAdjustment=.25}={}){
 const base={n:rows.length,accepted:false,scale:prior,scope,holdoutN:0,baselineBrier:null,validatedBrier:null};
 if(rows.length<minSample||new Set(rows.map(e=>e.key)).size<4)return base;
 const [train,test]=curveSplit(rows),tr=balancedCurveSample(train),te=balancedCurveSample(test);
 const support={effectiveTrain:Math.round(tr.effective*100)/100,effectiveHoldout:Math.round(te.effective*100)/100,trainSources:tr.unique,holdoutSources:te.unique,...(tr.exact!==tr.unique?{trainExactSources:tr.exact}:{}),...(te.exact!==te.unique?{holdoutExactSources:te.exact}:{})};
 if(tr.effective<Math.max(18,minSample*.5)-1e-8||te.effective<8-1e-8||tr.unique<4||te.unique<3||new Set(train.map(e=>Math.min(4,Math.floor(e.lagRatio)))).size<2)return {...base,...support};
 let best=prior,loss=tr.brier(prior);
 for(let k=.60;k<=1.651;k+=.05){const trial=tr.brier(k)+.006*Math.log(k/prior)**2;if(trial<loss){loss=trial;best=k}}
 const shrink=Math.min(.88,tr.effective/(tr.effective+15)),candidate=clamp(prior+(best-prior)*shrink,Math.max(.80,prior-maxAdjustment),Math.min(1.25,prior+maxAdjustment)),baseline=te.brier(prior),valid=te.brier(candidate);
 // The fitted curve must beat its prior on later and independently
 // source-balanced observations, not merely repeated attempts on one item.
 const accepted=Math.abs(candidate-prior)>=.03&&baseline-valid>=.002;
 return {...base,...support,holdoutN:test.length,baselineBrier:baseline,validatedBrier:valid,accepted,scale:accepted?candidate:prior};
}
function forgettingCurve(state,now=Date.now(),family=null){
 const rows=(state.events||[]).filter(e=>!e.excludedDynamic&&e.evidence==='delayed'&&!e.routeForced&&!e.routeScoped&&typeof e.lagRatio==='number'&&Number.isFinite(e.lagRatio)&&e.lagRatio>=0&&e.at<=now&&now-e.at<=60*DAY).sort((a,b)=>a.at-b.at).slice(-140);
 const globalFit=curveFit(rows,1);
 if(!family)return globalFit;
 const local=rows.filter(e=>state.records[e.key]?.family===family);
 if(local.length<40)return globalFit;
 const [,test]=curveSplit(local),cutoff=test[0]?.at;
 // Do not let the global prior learn from the family holdout it will
 // later be judged against. Equal-time observations stay on the held-out side.
 const frozen=curveFit(rows.filter(e=>e.at<cutoff),1);
 const scopeFit=curveFit(local,frozen.scale,{minSample:40,scope:'family',maxAdjustment:.15});
 if(!scopeFit.accepted)return globalFit;
 const candidate=clamp(scopeFit.scale,Math.max(.80,globalFit.scale-.15),Math.min(1.25,globalFit.scale+.15)),te=balancedCurveSample(test);
 const baseline=te.brier(globalFit.scale),valid=te.brier(candidate);
 if(Math.abs(candidate-globalFit.scale)<.03||baseline-valid<.002)return globalFit;
 return {...scopeFit,scale:candidate,baselineBrier:baseline,validatedBrier:valid,globalN:globalFit.n,priorN:frozen.n,priorCutoff:cutoff};
}
function consecutiveIndependentLapses(state,key,now=Date.now()){
 const events=(state.events||[]).filter(e=>e.key===key&&e.evidence==='delayed'&&e.at<=now&&e.at>=now-7*DAY).sort((a,b)=>b.at-a.at);
 let n=0;for(const event of events){if(event.routeForced||event.grade!=='again')break;n++;if(n>=2)break}return n;
}
function delayedSchedule(r,value,state,now,priorExposureAt=0){
 const before=Math.max(10*MINUTE,finite(r.stability,r.interval)||r.interval||DAY),elapsed=Math.max(0,now-Math.max(r.lastGradeAt||r.last,finite(priorExposureAt,0))),ratio=clamp(elapsed/before,0,3);
 const priorD=clamp(finite(r.difficulty,5),1,10),delta={again:1.35,hard:.55,good:-.25,easy:-.7}[value];
 const D=clamp(priorD+.04*(5-priorD)+delta,1,10),modifier=clamp(1+(5-D)*.075,.65,1.35);
 const curve=forgettingCurve(state,now,r.family);let S,interval,rateScale=curve.accepted?curve.scale:1;
 if(value==='again'){S=Math.max(2*60*MINUTE,Math.min(3*DAY,before*.35*modifier));interval=10*MINUTE;}
 else{
  if(value==='hard')S=Math.max(3*60*MINUTE,before*(.75+.10*Math.min(2,ratio))*modifier);
  else S=before*(1+(value==='easy'?1.0:.65)*Math.pow(Math.max(.04,ratio),.55)*modifier);
  S=clamp(S,6*60*MINUTE,365*DAY);
  const target=clamp(finite(state.prefs.targetRetention,.9),.85,.95);
  interval=S*(Math.log(target)/Math.log(.9))*(curve.accepted?1/rateScale:calibration(state,now).factor);
  interval=Math.max(value==='easy'?12*60*MINUTE:3*60*MINUTE,interval);
  // A single success after consecutive recent independent lapses is
  // encouraging, not proof of restored long-term stability. One additional
  // earlier confirmation is enough; the next independent success releases it.
  if(['good','easy'].includes(value)&&elapsed<=6*60*MINUTE&&(r.lastScheduledGrade||r.lastGrade)==='again'&&consecutiveIndependentLapses(state,r.key,now)>=2)interval=Math.min(interval,value==='easy'?DAY:12*60*MINUTE);
 }
 return {stability:S,difficulty:D,rateScale,interval:clamp(interval,10*MINUTE,365*DAY)};
}
function grade(state,source,value,receipt,now=Date.now(),evidence='legacy-explicit',details={}){const canonical=source&&identify(source.key);if(!canonical?.gradable||source.gradable===false||canonical.key!==source.key||!Number.isFinite(now)||now<0||!GRADES.includes(value)||receiptSettled(state,receipt))return null;source=canonical;
 const existing=state.records[source.key];if(existing&&now<Math.max(existing.last||0,existing.lastGradeAt||0,existing.lastAvailabilityAt||0))return null;
 if(!state.records[source.key]?.reviews&&Object.values(state.records).filter(r=>r.reviews>0).length>=stateCapacity(state))return null;
 let r=recordFor(state,source,now,'grade');if(!r)return null;const previous=r.interval||DAY,priorEase=r.ease;
 // Delayed evidence is observed BEFORE opening/revealing the answer. A long
 // reading session cannot increase the claimed independent recall lag. Older
 // callers without a distinct reveal time must still satisfy the minimum
 // elapsed recall interval; a stale or massed attempt is a study check.
 const suppliedRecall=Object.prototype.hasOwnProperty.call(details||{},'recallAt'),candidate=suppliedRecall?details?.recallAt:now;
 const suppliedExposure=details?.priorExposureAt,validExposure=suppliedExposure==null||typeof suppliedExposure==='number'&&Number.isFinite(suppliedExposure)&&suppliedExposure>=0&&suppliedExposure<=candidate;
 const priorExposureAt=validExposure&&Number.isFinite(suppliedExposure)&&suppliedExposure>(r.lastGradeAt||0)?suppliedExposure:0;
 const validRecall=typeof candidate==='number'&&Number.isFinite(candidate)&&candidate<=now&&validExposure&&candidate>=Math.max(r.lastGradeAt||0,priorExposureAt)+10*MINUTE;
 const isDelayed=evidence==='delayed'&&r.reviews>0&&validRecall&&!recentRelatedPage(state,source.key,candidate);const isStudy=evidence==='study'||evidence==='delayed'&&!isDelayed;
 const observedAt=isDelayed?(suppliedRecall?candidate:now):null;
 const modelPrediction=isDelayed?prediction(r,observedAt):null,lagRatio=isDelayed?clamp(Math.max(0,observedAt-(r.lastGradeAt||r.last))/Math.max(10*MINUTE,finite(r.stability,r.interval)||r.interval||DAY),0,100):null;
 const priorDue=r.due,priorStability=r.stability,priorScheduledGrade=r.lastScheduledGrade||r.lastGrade,priorScheduleAt=r.lastScheduleAt||r.lastGradeAt||r.last;
 // Assisted re-study can improve real recall but it is not an independent
 // calibration observation of the unchanged schedule. Keep observations distinct.
 const cleanCalibration=!(r.reviews>0&&(r.lastGradeAt>priorScheduleAt||priorExposureAt>priorScheduleAt));
 // Reading again is useful practice but not new evidence of long-term mastery.
 // An early successful assisted check cannot erase or postpone an existing review.
 const earlyAssisted=isStudy&&r.reviews>0&&priorDue>now;
 const keepSchedule=earlyAssisted&&['good','easy'].includes(value);

 if(isDelayed){r.delayedAttempts=(r.delayedAttempts||0)+1;state.stats.delayedAttempts++;if(['good','easy'].includes(value)){r.delayedSuccesses=(r.delayedSuccesses||0)+1;state.stats.delayedSuccesses++}}else if(isStudy){r.studyChecks=(r.studyChecks||0)+1;state.stats.studyChecks++}r.lastEvidence=isDelayed?'delayed':isStudy?'study':'legacy-explicit';
 const confidence=isDelayed?validConfidence(details?.confidence):null,rubric=validRubric(details?.rubric);
 if(confidence!==null){r.lastConfidence=confidence;const success=['good','easy'].includes(value)?1:0;r.calibrationGap=.65*(r.calibrationGap||0)+.35*Math.max(0,confidence-success)}
 if(rubric!==null){r.lastRubric=rubric;if(isDelayed){r.lastDelayedRubric=rubric;r.lastDelayedRubricAt=now}}
 if(value==='again'){r.lapses++;r.ease=clamp(priorEase-.18,1.3,3.2);r.interval=10*MINUTE;}
 else if(value==='hard'){r.ease=clamp(priorEase-.1,1.3,3.2);r.interval=r.reviews?Math.max(4*60*MINUTE,Math.min(previous*1.2,previous+DAY)):6*60*MINUTE;}
 else if(value==='good'){r.interval=r.reviews?Math.max(DAY,previous*r.ease):DAY;}
 else {r.ease=clamp(priorEase+.12,1.3,3.2);r.interval=r.reviews?Math.max(3*DAY,previous*(r.ease+.5)):3*DAY;}
 if(isDelayed){const update=delayedSchedule(r,value,state,observedAt,priorExposureAt);r.stability=update.stability;r.difficulty=update.difficulty;r.rateScale=update.rateScale;r.interval=update.interval;}else if(isStudy){r.stability=Math.min(finite(r.stability,0)||DAY,value==='again'?2*60*MINUTE:value==='hard'?6*60*MINUTE:value==='good'?12*60*MINUTE:DAY);}else r.stability=r.interval;
 if(isStudy){r.interval=Math.min(r.interval,value==='easy'?DAY:value==='good'?12*60*MINUTE:6*60*MINUTE);if(value==='good'||value==='easy')r.ease=priorEase;}
 if(keepSchedule){r.interval=previous;r.stability=priorStability;r.ease=priorEase;}

 state.skipTimes=(state.skipTimes||[]).filter(x=>x.key!==source.key);r.interval=Math.round(clamp(r.interval,10*MINUTE,365*DAY));r.last=now;r.lastGradeAt=now;r.lastScheduleAt=keepSchedule?priorScheduleAt:now;r.due=keepSchedule?priorDue:earlyAssisted?Math.min(priorDue,now+r.interval):now+r.interval;r.lastGrade=value;r.lastScheduledGrade=keepSchedule?priorScheduledGrade:value;r.reviews++;if(r.blockedUntil>0||Number.isFinite(r.lastAvailabilityAt))r.lastAvailabilityAt=now;r.blockedUntil=0;delete r.availabilityStreak;state.stats.graded++;state.events=(state.events||[]).concat({id:receipt,key:source.key,at:now,studyId:validStudyId(details?.studyId),observedAt,grade:value,evidence:r.lastEvidence,...(isDelayed&&priorExposureAt>0?{afterReexposure:true}:{}),predicted:isDelayed&&cleanCalibration?modelPrediction:null,confidence,rubric,routeVersion:validRoute(details?.routeVersion),routeForced:details?.routeForced===true,...(details?.routeScoped===true?{routeScoped:true}:{}),lagRatio:isDelayed&&cleanCalibration?lagRatio:null});if(state.events.length>1&&state.events.at(-2).at>now)state.events.sort((a,b)=>a.at-b.at);state.events=state.events.slice(-512);state.receipts.push(receipt);state.receipts=state.receipts.slice(-400);return r;}
// Access decisions have their own chronology. A link problem is not a
// witnessed reading session and must not silently restart passive spacing.
function availabilityStamp(r){return Math.max(r?.lastGradeAt||0,Number.isFinite(r?.lastAvailabilityAt)?r.lastAvailabilityAt:r?.blockedUntil>0?Math.max(0,r.blockedUntil-7*DAY):0)}
function markUnavailable(state,source,now=Date.now()){const canonical=source&&identify(source.key);if(!canonical?.gradable||source.gradable===false||canonical.key!==source.key||!Number.isFinite(now)||now<0)return false;source=canonical;const old=state.records[source.key];if(old&&now<Math.max(old.last||0,availabilityStamp(old)))return false;let r=recordFor(state,source,now,'availability');if(!r)return false;
 // A duplicate/massed report is not a second confirmed unavailable visit.
 if(r.blockedUntil>now){state.stats.unavailable++;return true}
 const prior=r.blockedUntil>0&&Number.isFinite(r.lastAvailabilityAt)&&now-r.lastAvailabilityAt<=60*DAY?r.availabilityStreak||0:0;
 r.availabilityStreak=Math.min(3,prior+1);r.blockedUntil=now+7*DAY*Math.pow(2,r.availabilityStreak-1);r.lastAvailabilityAt=now;state.stats.unavailable++;return true;}
function retryUnavailable(state,source,now=Date.now()){
 if(!source?.gradable||!identify(source.key)?.gradable||identify(source.key)?.key!==source.key||!Number.isFinite(now)||now<0)return false;
 const r=state.records[source.key];if(!r||r.blockedUntil<=now||now<Math.max(r.last||0,availabilityStamp(r)))return false;
 r.blockedUntil=0;r.lastAvailabilityAt=now;delete r.availabilityStreak;return true;
}
function blockedSources(state,now=Date.now(),limit=20){
 const rows=Object.values(state.records||{}).filter(r=>r.blockedUntil>now&&identify(r.key)?.gradable).sort((a,b)=>a.blockedUntil-b.blockedUntil||a.key.localeCompare(b.key));
 return {total:rows.length,items:rows.slice(0,clamp(Math.floor(finite(limit,20)),1,50)).map(r=>({key:r.key,family:r.family,blockedUntil:r.blockedUntil,graded:r.reviews>0}))};
}
function recallRisk(r,now=Date.now()){const p=prediction(r,now);return p==null?null:1-p}
// Old failures must not remain a permanent penalty after witnessed recovery.
// Only retained, nonforced independent outcomes count; no unknown evidence
// is inferred from exposure, cumulative opens, or assisted success.
function recentRecoveryEvidence(state,now=Date.now()){
 const rows=new Map();
 const observed=e=>Number.isFinite(e.observedAt)&&e.observedAt>=0&&e.observedAt<=e.at?e.observedAt:e.at;
 for(const e of (state.events||[]).filter(e=>!e.excludedDynamic&&e.evidence==='delayed'&&e.at<=now&&observed(e)>=now-60*DAY).sort((a,b)=>observed(b)-observed(a)||Number(b.routeForced||!['good','easy'].includes(b.grade))-Number(a.routeForced||!['good','easy'].includes(a.grade)))){
  if(rows.get(e.key)?.closed)continue;
  const entry=rows.get(e.key)||{success:0,closed:false,lastAccepted:null};
  if(e.routeForced||!['good','easy'].includes(e.grade))entry.closed=true;
  else{const at=observed(e);
   if(entry.lastAccepted===null||entry.lastAccepted-at>=12*60*MINUTE){entry.success++;entry.lastAccepted=at;if(entry.success>=3)entry.closed=true}}
  rows.set(e.key,entry);
 }
 return rows;
}
// A gap is a recent optional self-assessment, not inferred from missing
// metadata, opens, forced tests, or an assisted reading session.
function independentComprehensionGaps(state,now=Date.now()){
 const out=new Map(),seen=new Map();
 for(const e of (state.events||[]).filter(e=>!e.excludedDynamic&&e.at<=now&&e.at>=now-30*DAY).sort((a,b)=>b.at-a.at)){
  if(seen.has(e.key)){if(seen.get(e.key)===e.at)out.delete(e.key);continue}
  seen.set(e.key,e.at);
  const r=state.records[e.key];
  if(e.evidence!=='delayed'||e.routeForced||(Number.isFinite(e.observedAt)&&e.observedAt<now-30*DAY)||validRubric(e.rubric)===null||!r||r.lastEvidence!=='delayed'||r.lastGradeAt!==e.at||r.lastDelayedRubricAt!==e.at||r.lastDelayedRubric!==e.rubric)continue;
  const missing=[1,2,4].filter(bit=>!(e.rubric&bit)).length;
  if(missing)out.set(e.key,1+.12*missing);
 }
 return out;
}
function historicalLapseWeight(r,recovered){
 // Require three independently recalled successes separated by >=12h,
 // with no intervening independent failure, and a latest good schedule.
 // Retain 35% of the historical penalty and preserve all other risk terms.
 return ['good','easy'].includes(r.lastScheduledGrade||r.lastGrade)&&recovered?.success>=3?.35:1;
}
function reviewPriority(r,now=Date.now(),lapseWeight=1){if(!r||r.excludedDynamic||r.blockedUntil>now||r.reviews<1||r.due>now)return 0;const overdue=clamp((now-r.due)/Math.max(r.interval,10*MINUTE),0,5),difficulty=1+Math.min(2,r.lapses*.30)*lapseWeight+((r.lastScheduledGrade||r.lastGrade)==='again'?.8:(r.lastScheduledGrade||r.lastGrade)==='hard'?.4:0);const risk=recallRisk(r,now)||0;return (1+overdue)*difficulty*(1+risk*.8)*(1+.3*clamp(finite(r.calibrationGap),0,1));}
// Separate recovery work, time-sensitive reviews, and older debt. A long-overdue
// item must never dominate every draw simply because it has been neglected.
const PRACTICE={
 'discover':{label:'Orient',prompt:'Before opening, imagine one question. After reading, mentally summarize the central claim.'},
 'reconstruct':{label:'Repair the gap',prompt:'Mentally reconstruct what slipped last time; after checking, notice why it was easy to confuse.'},
 'contrast':{label:'Discriminate',prompt:'Think of a similar idea. What is the key difference, and when would each apply?'},
 'transfer':{label:'Apply',prompt:'Recall the principle. Imagine a new situation: what changes, and what still holds?'},
 'boundary':{label:'Find the limit',prompt:'Recall the claim. Imagine a counterexample or the condition where it stops working.'},
 'teach':{label:'Teach back',prompt:'Imagine explaining the idea to a beginner. Which step would you need to clarify?'},
 'language':{label:'Produce',prompt:'Try the expression or translation in your head before looking; imagine a second example.'},
 'observation':{label:'Observe',prompt:'Browse freely. Notice one memorable feature, if you like; this is not a stable recall item.'}
};
const LANGUAGE_GAP_PRACTICE={
 1:{label:'Reconstruct the expression',prompt:'Recall its meaning and grammar in your head. After checking the source, identify the construction that produces the meaning.'},
 2:{label:'Use it in context',prompt:'Recall the expression, then mentally make a new sentence in a different situation. Check whether the meaning and register still fit.'},
 4:{label:'Find the usage limit',prompt:'Recall the expression and mentally contrast it with a similar expression. When would the alternative fit better? Check the source before deciding.'}
};
function practicePlan(source,record,preferred='adaptive',focusedGap=null){
 let id='discover',languageGap=null;
 if(!source?.gradable)id='observation';
 else if(source.kind==='language'){
  // The focused session is an explicit owner choice. Preserve ordinary
  // language-production practice elsewhere; adapt only the requested gap.
  if(validGap(focusedGap)!==null&&preferred===gapPractice(focusedGap)){id=preferred;languageGap=LANGUAGE_GAP_PRACTICE[focusedGap]}
  else id='language';
 }
 else if(PRACTICE[preferred]&&preferred!=='observation')id=preferred;
 else if(record?.reviews>0){const schedulingGrade=record.lastScheduledGrade||record.lastGrade;if(schedulingGrade==='again')id='reconstruct';else if(schedulingGrade==='hard')id='contrast';else{
  // Start with the core mechanism, then cycle only through explicitly
  // reported remaining gaps. Repeated good/easy recalls no longer starve
  // application or boundary practice. Repair grades and explicit preferences
  // retain precedence; no extra reviews or mastery credit are created.
  const missing=[1,2,4].filter(bit=>hasGap(record,bit)).map(gapPractice);
  if(missing.length)id=missing[(missing.indexOf(record.lastPractice)+1)%missing.length];
  else{let choices=record.lastGrade==='easy'?['boundary','teach','transfer']:['transfer','contrast','teach'];id=choices[(record.reviews||0)%choices.length];if(id===record.lastPractice)id=choices[(choices.indexOf(id)+1)%choices.length]}
 }}
 const plan=languageGap||PRACTICE[id];return {id,label:plan.label,prompt:plan.prompt,cue:record?.cue||'',requiresRecall:!!record?.reviews&&source?.gradable!==false};
}
function recoveryWindow(r,now=Date.now()){
 if(!r||(r.lastScheduledGrade||r.lastGrade)!=='again')return false;
 const since=r.lastScheduleAt||r.lastGradeAt||r.last;
 return Number.isFinite(since)&&since<=now&&now-since<=4*60*MINUTE;
}
function selectDue(records,state,now=Date.now(),rng=randomUnit){
 const due=records.filter(r=>reviewPriority(r,now)>0); if(!due.length)return null;
 const recover=[],timely=[],old=[];
 for(const r of due){if(recoveryWindow(r,now))recover.push(r);if(now-r.due<=Math.max(2*r.interval,4*60*MINUTE))timely.push(r);else old.push(r)}
 let pools=[];
 // Preserve overlapping recovery/timely eligibility. When the recovery
 // queue itself is crowded, transfer at most twelve points of its existing
 // due budget; debt retains its weight and no new review draws are created.
 const nearExpiry=recover.filter(r=>now-(r.lastScheduleAt||r.lastGradeAt||r.last)>=180*MINUTE).length;
 const boost=Math.min(12,nearExpiry*2+Math.max(0,recover.length-6));
 if(recover.length)pools.push({value:{records:recover,mode:'recovery'},weight:30+boost});
 if(timely.length)pools.push({value:{records:timely,mode:'timely'},weight:50-boost});
 if(old.length)pools.push({value:{records:old,mode:'debt'},weight:20});
 let pool=weightedPick(pools,rng)||{records:due,mode:'debt'};
 const last=state.recent.slice(-5),recentFamily=new Map(),recentTopic=new Map();
 for(const k of last){const f=state.records[k]?.family;if(f)recentFamily.set(f,(recentFamily.get(f)||0)+1);const t=state.records[k]?.topic?.toLowerCase();if(t)recentTopic.set(t,(recentTopic.get(t)||0)+1)}
 const recovered=recentRecoveryEvidence(state,now),comprehension=independentComprehensionGaps(state,now);
 const weighted=pool.records.map(r=>{
  const relative=Math.max(0,(now-r.due)/Math.max(r.interval,10*MINUTE)),lapseWeight=historicalLapseWeight(r,recovered.get(r.key));
  const fair=Math.max(.32,1/(1+.22*(recentFamily.get(r.family)||0)+.32*(recentTopic.get(r.topic?.toLowerCase())||0)));
  // Preserve the early repair preference, but add a bounded urgency ramp
  // only in the final 80 minutes of the recovery window.
  let score=pool.mode==='recovery'?1/(1+(now-r.due)/(60*MINUTE))+1.2*clamp((now-r.due-150*MINUTE)/(80*MINUTE),0,1):pool.mode==='timely'?(1+.2*Math.min(3,r.lapses)*lapseWeight)/(1+.35*relative)*(1+.2*finite(r.calibrationGap)):reviewPriority(r,now,lapseWeight);
  return {value:r,weight:Math.max(.01,score*fair*(pool.mode==='recovery'?1:comprehension.get(r.key)||1))};
 });
 const picked=weightedPick(weighted,rng);return picked?{record:picked,mode:pool.mode}:null;
}
function dueShare(state,dueCount,requested,now=Date.now()){
 const target=clamp(finite(requested,state.prefs.reviewShare),.25,.75);
 if(dueCount===0)return 0;
 const baseline=target+.15*(1-Math.exp(-Math.max(0,dueCount-12)/45));
 // Once explicit review activity provides a throughput sample, estimate how many
 // study-days are represented by today's backlog. Opens are never used as capacity.
 const events=(state.events||[]).filter(e=>!e.excludedDynamic&&e.at<=now&&e.at>=now-7*DAY&&['delayed','study'].includes(e.evidence));
 if(events.length<12)return clamp(baseline,.25,.85);
 const activeSpan=Math.max(1,Math.min(7,1+(now-Math.min(...events.map(e=>e.at)))/DAY));
 const completedPerDay=events.length/activeSpan,daysDebt=dueCount/Math.max(1,completedPerDay);
 const delayed=events.filter(e=>e.evidence==='delayed');
 const successRate=delayed.length>=8?delayed.filter(e=>e.grade==='good'||e.grade==='easy').length/delayed.length:.5;
 // Avoid sacrificing breadth on the balanced setting. Strong debt pressure
 // is reserved for an explicitly recall-focused preference.
 const maxPressure=target>=.65?.25:target<=.40?.10:.16;
 const pressure=maxPressure*(1-Math.exp(-Math.max(0,daysDebt-1.1)/3))*(.65+.35*(1-successRate));
 // Bounded exploration remains at least 15% when an eligible alternative exists.
 return clamp(Math.max(baseline,target+pressure),.25,.85);
}
function rangeList(config,group='repositories',opts={}){if(!config||!config[group]||typeof config[group]!=='object'||Array.isArray(config[group]))throw Error('Missing configured registry '+group);const out=[];let highest=0;const activeBase=config.repositories&&typeof config.repositories==='object'?config.repositories:config[group];for(const n of Object.keys(activeBase))if(/^stash\d+$/.test(n)){const v=Number(n.slice(5));if(Number.isSafeInteger(v)&&v>0)highest=Math.max(highest,v)}
 const activeOwner=activeBase['stash'+highest]?.username;
 for(const [name,v] of Object.entries(config[group])){if(!v||!REPO.test(name)||!OWNER.test(v.username||''))continue;let start=Number(v.issueStartNumber??1),end=Number(v.issueEndNumber);if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start||end-start>2000000)continue;
 let weight=clamp(finite(v.probabilityBooster,1),.05,100);if(opts.activeOnly&&(!new RegExp('^stash'+highest+'(?:x2|x3|x10)?$').test(name)||!OWNER.test(activeOwner||'')||v.username.toLowerCase()!==activeOwner.toLowerCase()))continue;
 const suffix=name.match(/x(?:2|3|10)$/)?.[0]||'';const windowN=opts.windowBySuffix?.[suffix]??opts.lastN;if(windowN){const n=Number(windowN);if(!Number.isFinite(n))throw Error('Invalid configured issue window');start=Math.max(start,end-Math.max(1,Math.floor(n))+1)}if(opts.weightBySuffix?.[suffix]!=null)weight*=clamp(finite(opts.weightBySuffix[suffix],1),.05,100);if(opts.recentFraction){const f=Number(opts.recentFraction);if(!Number.isFinite(f))throw Error('Invalid configured recent fraction');start=Math.max(start,end-Math.max(1,Math.ceil((end-start+1)*Math.min(1,f)))+1)}
 out.push({owner:v.username,name,start,end,weight,count:end-start+1,family:v.username.toLowerCase()+'/'+name.toLowerCase()})}
 if(!out.length)throw Error('No valid configured issues');return out;}
function rangeIndex(ranges){const idx=new Map();for(const r of ranges){let arr=idx.get(r.family);if(!arr){arr=[];idx.set(r.family,arr)}arr.push([r.start,r.end])}for(const [key,arr] of idx){arr.sort((a,b)=>a[0]-b[0]);const merged=[];for(const current of arr){const last=merged.at(-1);if(last&&current[0]<=last[1]+1)last[1]=Math.max(last[1],current[1]);else merged.push(current)}idx.set(key,merged)}return idx}
function canonicalIssue(key){const p=typeof key==='string'&&key.match(/^https?:\/\/github\.com\/([a-z\d-]+)\/([a-z\d._-]+)\/issues\/(\d+)\/?(?:#(?:issuecomment-\d+|discussion_r\d+|issue-\d+))?$/i);if(!p)return null;const issue=Number(p[3]);return Number.isSafeInteger(issue)&&issue>0?{family:p[1].toLowerCase()+'/'+p[2].toLowerCase(),issue}:null}
// Issue bodies and comment anchors remain distinct durable identities but
// may expose each other's answers. Use only recent actual opens and grades,
// not the fact that a link was presented or a name happens to match.
function githubPageIdentity(key){const p=canonicalIssue(key);return p?p.family+'/'+p.issue:null}
function recentGitHubPages(state,now){
 const pages=new Map(),add=(key,at)=>{
  if(!Number.isFinite(at)||at>now||now-at>=10*MINUTE)return;
  const page=githubPageIdentity(key);if(!page)return;
  const set=pages.get(page)||new Set();set.add(key);pages.set(page,set);
 };
 for(const e of state.events||[])if(!e.excludedDynamic)add(e.key,e.at);
 for(const k of new Set(state.recent||[])){const r=state.records[k];if(r?.exposures>0&&r.blockedUntil<=now)add(k,r.last)}
 return pages;
}
function relatedPageSeen(pages,key){if(!pages.size)return false;const page=githubPageIdentity(key),keys=page&&pages.get(page);return !!keys&&(keys.size>1||!keys.has(key))}
function recentRelatedPage(state,key,now){return !!githubPageIdentity(key)&&relatedPageSeen(recentGitHubPages(state,now),key)}
function containsIndexed(idx,key){const p=canonicalIssue(key);if(!p)return false;return !!idx.get(p.family)?.some(([start,end])=>p.issue>=start&&p.issue<=end)}
function contains(ranges,key){return containsIndexed(rangeIndex(ranges),key)}
// Explicit graded recall competes with a healthy, nonzero exploration lane. Selection is bounded by live ranges; no content/proficiency inferred from issue numbers.
function issueParts(key){
 // Fast path for the canonical stable issue keys normally persisted by
 // identify(). The exact URL-parser fallback retains older/odd-key behavior.
 const m=typeof key==='string'&&key.match(/^https:\/\/github\.com\/([a-z\d-]+)\/([a-z\d._-]+)\/issues\/(\d+)$/i);
 if(m)return {family:m[1].toLowerCase()+'/'+m[2].toLowerCase(),issue:Number(m[3])};
 try{const u=new URL(key),p=u.pathname.match(/^\/([^/]+)\/([^/]+)\/issues\/(\d+)$/i);if(u.hostname!=='github.com'||!p||u.hash)return null;return {family:p[1].toLowerCase()+'/'+p[2].toLowerCase(),issue:Number(p[3])}}catch{return null}
}
function bound(a,target){let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>>1;if(a[m]<target)lo=m+1;else hi=m}return lo}
function availableRanges(ranges,state,recent,now,excludeGraded,excludeOpened=false,records=Object.values(state.records)){
 const blockedByFamily=new Map();
 function add(key){const p=issueParts(key);if(!p)return;let set=blockedByFamily.get(p.family);if(!set){set=new Set();blockedByFamily.set(p.family,set)}set.add(p.issue)}
 for(const k of recent)add(k);
 for(const r of records)if(r.blockedUntil>now||(excludeGraded&&r.reviews>0)||(excludeOpened&&(r.exposures>0||r.reviews>0)))add(r.key);
 const choices=[],sortedByFamily=new Map();
 // Sort each family's exclusions once; intersect exact range bounds by
 // binary search instead of repeatedly filtering and sorting all its records.
 for(const range of ranges){let sorted=sortedByFamily.get(range.family);if(!sorted){sorted=[...(blockedByFamily.get(range.family)||[])].sort((a,b)=>a-b);sortedByFamily.set(range.family,sorted)}
  const excluded=sorted.slice(bound(sorted,range.start),bound(sorted,range.end+1)),count=range.count-excluded.length;
  if(count>0)choices.push({...range,excluded,available:count})}

 return choices;
}
// The automatic novelty reserve can compensate for recent concentration
// without inferring knowledge from browsing. Count only distinct presented
// stable issues within the current eligible source ranges. This is a bounded
// current-pool heuristic, not a claim about past route opportunity.
function discoveryFamilyBalance(choices,state){
 const weights=new Map(),observed=new Map(),neutral=new Map(),idx=rangeIndex(choices);
 for(const r of choices)weights.set(r.family,(weights.get(r.family)||0)+Math.sqrt(r.available)*r.weight);
 if(weights.size<2)return neutral;
 const keys=[...new Set((state?.recentPresented?.length?state.recentPresented:state?.recent||[]).slice(-32))];
 const counted=new Set();let n=0;for(const key of keys){const p=canonicalIssue(key),id=p&&p.family+'/'+p.issue;if(!p||counted.has(id)||!containsIndexed(idx,key)||!weights.has(p.family))continue;counted.add(id);observed.set(p.family,(observed.get(p.family)||0)+1);n++}
 if(n<8)return neutral;
 const total=[...weights.values()].reduce((a,b)=>a+b,0);
 if(!(total>0))return neutral;
 for(const [family,w] of weights){const expected=n*w/total,delta=((observed.get(family)||0)-expected)/Math.sqrt(expected+2);
  neutral.set(family,clamp(Math.exp(-.35*clamp(delta,-2,2)),.60,1.35));
 }
 return neutral;
}
// For sorted unique excluded issue numbers, excluded[i]-start-i is the
// count of eligible positions before that exclusion. Find how many
// exclusions precede the selected zero-based eligible rank in O(log n).
function eligibleIssueAtRank(start,excluded,rank){
 let lo=0,hi=excluded.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(excluded[mid]-start-mid<=rank)lo=mid+1;else hi=mid}
 return start+rank+lo;
}
function chooseEligible(choices,profile,recent,rng,breadth=false,state=null){
 if(!choices.length)return null;
 const recentFamilies=new Map();for(const k of recent){const p=issueParts(k);if(p)recentFamilies.set(p.family,(recentFamilies.get(p.family)||0)+1)}
 // Interleaving mixes configured size/probability with a smaller stratified
 // family opportunity component. The stationary configured weight remains dominant.
 const useStratified=breadth||(profile==='interleave'&&rng()<.20);
 const balance=breadth?discoveryFamilyBalance(choices,state):new Map();
 const weights=choices.map(r=>{const factor=profile==='interleave'||breadth?Math.max(.45,1/(1+.18*(recentFamilies.get(r.family)||0))):1;return {value:r,weight:(useStratified?Math.sqrt(r.available):r.available)*r.weight*factor*(balance.get(r.family)||1)}});
 const range=weightedPick(weights,rng);if(!range)return null;
 const rank=Math.min(range.available-1,Math.floor(clamp(rng(),0,1-Number.EPSILON)*range.available));
 const issue=eligibleIssueAtRank(range.start,range.excluded,rank);
 if(issue>range.end)return null;return {url:'https://github.com/'+range.owner+'/'+range.name+'/issues/'+issue};
}
// Recent presentation alone is not mastery, but it should prevent the same
// old due card immediately monopolizing another draw. Keep due dates untouched.
const PASSIVE_REVIEW_COOLDOWN=60*MINUTE;
function repeatContext(state,now,passive=false){
 const recent=new Set([...(state.recent||[]).slice(-8),...(state.recentPresented||[]).slice(-8)]),cooling=new Set(),deferred=new Set();
 for(const {key,at} of state.skipTimes||[])if(at<=now&&now-at<SKIP_DELAY){deferred.add(key);cooling.add(key);recent.add(key);}
 for(const {key,at} of state.presentationTimes||[])if(at<=now&&now-at<10*MINUTE){cooling.add(key);recent.add(key)}
 // A genuine ungraded opening after the last grade is attention, not
 // evidence of retention. Give ordinary automatic selection other work for
 // a short period; don't touch the durable due date or explicit focus.
 const passiveRecent=r=>passive&&r?.reviews>0&&r.exposures>0&&r.last>r.lastGradeAt&&r.last<=now&&now-r.last<PASSIVE_REVIEW_COOLDOWN;
 if(passive)for(const k of (state.recent||[]))if(passiveRecent(state.records[k])){recent.add(k);deferred.add(k)}
 const nearbyPages=passive?recentGitHubPages(state,now):null;
 // Automatic routing avoids immediately revisiting the same issue page
 // through a different anchor. Forced/focused routing is unchanged.
 const mayReview=r=>!passiveRecent(r)&&!cooling.has(r.key)&&(!nearbyPages||!relatedPageSeen(nearbyPages,r.key))&&now-Math.max(r.lastGradeAt||0,r.last||0)>=10*MINUTE;
 return {recent,mayReview,deferred};
}
// Passive spaced re-exposure is a small part of ordinary discovery, never a
// grade or inferred recall. Existing opening counts supply conservative gaps;
// no new history is stored and a true graded item uses the real due system.
// Legacy raw opening counts carry no spacing evidence. A bounded count of
// witnessed time-separated openings is migrated conservatively from one.
function passiveSpacedOpenCount(r){
 const n=Math.max(0,Math.floor(finite(r?.exposures)));
 if(!n)return 0;
 return clamp(Number.isInteger(r.passiveSpacedOpens)?r.passiveSpacedOpens:1,1,Math.min(5,n));
}
function passiveRevisitGap(exposures){
 return [DAY,3*DAY,7*DAY,14*DAY,30*DAY][clamp(Math.floor(finite(exposures,1))-1,0,4)];
}
function passiveRevisitEligible(r,state,now=Date.now(),cooling=null){
 if(!r||r.reviews>0||!(r.exposures>0)||r.last>now||r.blockedUntil>now||now-r.last<passiveRevisitGap(passiveSpacedOpenCount(r))||!identify(r.key)?.gradable)return false;
 if(cooling)return !cooling.has(r.key);
 return !(state.presentationTimes||[]).some(x=>x.key===r.key&&x.at<=now&&now-x.at<30*MINUTE)&&!(state.skipTimes||[]).some(x=>x.key===r.key&&x.at<=now&&now-x.at<SKIP_DELAY);
}
function ordinaryDueEligible(state,r,now=Date.now()){
 return reviewPriority(r,now)>0&&repeatContext(state,now,true).mayReview(r);
}
function pickPassiveRevisit(records,state,scope,rng,now){
 const cooling=new Set((state.presentationTimes||[]).filter(x=>x.at<=now&&now-x.at<30*MINUTE).map(x=>x.key));
 for(const x of state.skipTimes||[])if(x.at<=now&&now-x.at<SKIP_DELAY)cooling.add(x.key);
 const recentFamilies=new Map();
 for(const key of new Set((state.recent||[]).slice(-8))){const p=issueParts(key)||canonicalIssue(key);if(p)recentFamilies.set(p.family,(recentFamilies.get(p.family)||0)+1)}
 const eligible=[];let gate=false;
 const pages=recentDiscoveryPages(new Set([...(state.recent||[]).slice(-8),...(state.recentPresented||[]).slice(-8),...cooling]));
 for(const r of records){
  if(!r||r.reviews>0||!(r.exposures>0)||r.last>now||r.blockedUntil>now||now-r.last<passiveRevisitGap(passiveSpacedOpenCount(r))||cooling.has(r.key)||relatedPageSeen(pages,r.key))continue;
  const weight=scope(r);if(!(weight>0)||!passiveRevisitEligible(r,state,now,cooling))continue;
  // Draw only when at least one valid candidate exists. Cold and out-of-scope
  // paths keep the same random stream and ordinary reserved novelty.
  if(!gate){if(rng()>=.15)return null;gate=true}
  const family=(issueParts(r.key)||canonicalIssue(r.key))?.family,interleave=family?Math.max(.65,1/(1+.15*Math.max(0,(recentFamilies.get(family)||0)-3))):1;
  const ratio=(now-r.last)/passiveRevisitGap(passiveSpacedOpenCount(r));
  eligible.push({value:r,timely:ratio<=1.5,weight:weight*interleave*(1+Math.min(1,ratio-1))});
 }
 // Reserve a tenth of the existing passive opportunity for timely returns
 // when older debt would otherwise dominate it. This is not another review
 // draw, and no observed opening is ever interpreted as successful recall.
 const total=eligible.reduce((n,x)=>n+x.weight,0),timely=eligible.reduce((n,x)=>n+(x.timely?x.weight:0),0);
 if(timely>0&&timely<total&&!(state.events||[]).some(e=>!e.excludedDynamic&&e.at<=now&&e.at>=now-7*DAY))for(const x of eligible)x.weight=.9*x.weight+(x.timely?.1*total*x.weight/timely:0);
 return weightedPick(eligible,rng);
}
function passiveReadiness(state,now=Date.now()){
 const stages=[0,0,0,0,0],summary={opened:0,spaced:0,ready:0,timely:0,older:0,upcoming7d:0,stages};
 const cooling=new Set((state.presentationTimes||[]).filter(x=>x.at<=now&&now-x.at<30*MINUTE).map(x=>x.key));
 for(const x of state.skipTimes||[])if(x.at<=now&&now-x.at<SKIP_DELAY)cooling.add(x.key);
 for(const r of Object.values(state.records||{})){
  if(r.reviews>0||!(r.exposures>0)||r.last>now||!identify(r.key)?.gradable)continue;
  const stage=passiveSpacedOpenCount(r),gap=passiveRevisitGap(stage);
  summary.opened++;stages[stage-1]++;if(stage>=2)summary.spaced++;
  if(passiveRevisitEligible(r,state,now,cooling)){summary.ready++;if(now-r.last<=1.5*gap)summary.timely++;else summary.older++}
  else if(r.blockedUntil<=now&&r.last+gap>now&&r.last+gap<=now+7*DAY)summary.upcoming7d++;
 }
 return summary;
}
// A comment and its parent are different recall items but one browser
// document. Ordinary discovery avoids immediately loading another section of
// a recently encountered issue when genuine alternatives exist.
function recentDiscoveryPages(recent){
 const pages=new Map();for(const key of recent){const page=githubPageIdentity(key);if(!page)continue;let keys=pages.get(page);if(!keys){keys=new Set();pages.set(page,keys)}keys.add(key)}return pages;
}
function registryDiscoveryRecent(recent,enabled){
 if(!enabled)return recent;
 const expanded=new Set(recent);
 for(const key of recent){const p=canonicalIssue(key);if(p&&key.includes('#'))expanded.add('https://github.com/'+p.family+'/issues/'+p.issue)}
 return expanded;
}
function pickRegistry(config,group,state,options={},rng=randomUnit,now=Date.now()){
 const ranges=rangeList(config,group,options),{recent,mayReview}=repeatContext(state,now,options.association===true),eligible=ranges.reduce((a,x)=>a+x.count,0);
 const records=Object.values(state.records),idx=rangeIndex(ranges);const due=records.filter(r=>!(r.blockedUntil>now||r.reviews<1||r.due>now)&&containsIndexed(idx,r.key)&&mayReview(r)&&reviewPriority(r,now)>0);
 const chooseDue=()=>{const linked=options.association===true?pickAssociationDue(due,state,rng,now):null;if(linked)return {url:linked.record.key,key:linked.record.key,reason:'association-review',reviewMode:'association',association:linked.association,group,eligible,due:due.length};const selected=selectDue(due,state,now,rng),r=selected?.record;return r?{url:r.key,key:r.key,reason:'due-review',reviewMode:selected.mode,group,eligible,due:due.length}:null};
 const target=clamp((Number.isFinite(options.reviewShare)?options.reviewShare:.55)+(state.prefs.reviewShare-.55),.25,.75);
 if(due.length&&rng()<remainingReviewShare(dueShare(state,due.length,target,now),options.reviewGatePrior)){const p=chooseDue();if(p)return p}
 const profile=options.profile||'balanced',discoveryRecent=registryDiscoveryRecent(recent,options.association===true);
 // Reserve part of discovery, not additional exposure or mastery. Ordinary
 // automatic routes already enable bounded association; forced/focused/
 // preview routes leave this flag off. Never change the existing due gate.
 // An opened but ungraded source is exposure, not successful recall.
 const breadth=options.association===true&&rng()<.25;
 let chosen=breadth?chooseEligible(availableRanges(ranges,state,discoveryRecent,now,true,true,records),profile,recent,rng,true,state):null;
 if(!chosen&&!breadth&&options.association===true){
  const weights=new Map(ranges.map(r=>[r.family,r.weight]));
  // Exact previously opened comment sections are valid passive memories
  // when their canonical parent issue is inside the configured range.
  const passive=pickPassiveRevisit(records,state,r=>{const p=issueParts(r.key)||canonicalIssue(r.key);return p&&containsIndexed(idx,r.key)?weights.get(p.family)||0:0},rng,now);
  if(passive)return {url:passive.key,key:passive.key,reason:'passive-revisit',group,eligible,due:due.length};
 }
 if(!chosen)chosen=chooseEligible(availableRanges(ranges,state,discoveryRecent,now,true,false,records),profile,recent,rng);
 // If excluding a related page emptied an otherwise valid registry, use
 // the original discovery scope rather than failing or silently switching.
 if(!chosen&&discoveryRecent.size!==recent.size)chosen=chooseEligible(availableRanges(ranges,state,recent,now,true,false,records),profile,recent,rng);
 if(chosen){const source=identify(chosen.url);if(source)return {...chosen,key:source.key,reason:state.records[source.key]?'exploration-revisit':'new-or-ungraded',group,eligible,due:due.length}}
 // All non-recent sources may already have a grade. Give due work priority
 // before allowing early practice; don't silently call reviewed items novel.
 if(due.length){const p=chooseDue();if(p)return p}
 chosen=chooseEligible(availableRanges(ranges,state,discoveryRecent,now,false,false,records),profile,recent,rng);
 if(!chosen&&discoveryRecent.size!==recent.size)chosen=chooseEligible(availableRanges(ranges,state,recent,now,false,false,records),profile,recent,rng);
 if(chosen){const source=identify(chosen.url);if(source)return {...chosen,key:source.key,reason:'early-practice',group,eligible,due:due.length}}
 return null;
}
function pickExplicit(entries,state,options={},rng=randomUnit,now=Date.now()){
 if(!Array.isArray(entries)||entries.length>10000)throw Error('Invalid explicit source pool');
 const map=new Map();
 for(const raw of entries){const source=identify(typeof raw==='string'?raw:raw?.url);const weight=typeof raw==='string'?1:finite(raw?.weight,1);if(!source||weight<=0)continue;const prior=map.get(source.key);if(prior)prior.weight+=clamp(weight,.001,10000);else map.set(source.key,{source,weight:clamp(weight,.001,10000)});}
 if(!map.size)return null;
 const {recent,mayReview,deferred}=repeatContext(state,now,options.association===true);
 const candidates=[...map.values()].filter(x=>!(state.records[x.source.key]?.blockedUntil>now));
 if(!candidates.length)return null;
 const due=candidates.filter(x=>x.source.gradable!==false).map(x=>state.records[x.source.key]).filter(r=>reviewPriority(r,now)>0&&mayReview(r));
 const result=(x,reason,mode=null)=>({url:x.source.url,key:x.source.key,reason,reviewMode:mode,eligible:candidates.length,due:due.length,group:options.group||'explicit-pool'});
 const chooseDue=()=>{const linked=options.association===true?pickAssociationDue(due,state,rng,now):null;if(linked)return {...result(map.get(linked.record.key),'association-review','association'),association:linked.association};const selection=selectDue(due,state,now,rng);return selection?result(map.get(selection.record.key),'due-review',selection.mode):null};
 const target=clamp((Number.isFinite(options.reviewShare)?options.reviewShare:.55)+(state.prefs.reviewShare-.55),.25,.75);
 if(due.length&&rng()<dueShare(state,due.length,target,now)){const x=chooseDue();if(x)return x}
 const draw=pool=>weightedPick(pool.map(x=>({value:x,weight:x.weight})),rng);
 const allFresh=candidates.filter(x=>!recent.has(x.source.key)&&!(state.records[x.source.key]?.reviews>0)),pages=options.association===true?recentDiscoveryPages(recent):null;
 const separated=pages?allFresh.filter(x=>!relatedPageSeen(pages,x.source.key)):allFresh;
 const fresh=separated.length?separated:allFresh;
 // Use the same bounded discovery reserve, within exactly this explicit
 // pool. Honor individual source weights rather than infer semantics from URLs.
 const breadth=options.association===true&&rng()<.25;
 const unopened=breadth?draw(fresh.filter(x=>x.source.gradable!==false&&!(state.records[x.source.key]?.exposures>0))):null;
 if(!breadth&&options.association===true){
  const passive=pickPassiveRevisit(candidates.map(x=>state.records[x.source.key]),state,r=>map.get(r.key)?.weight||0,rng,now);
  if(passive)return result(map.get(passive.key),'passive-revisit');
 }
 const exploration=unopened||draw(fresh);if(exploration)return result(exploration,exploration.source.gradable===false?'explicit discovery':'new-or-ungraded');
 if(due.length){const x=chooseDue();if(x)return x}
 const unpostponed=candidates.filter(x=>!deferred.has(x.source.key)),fallbackPool=unpostponed.length?unpostponed:candidates;
 const unused=fallbackPool.filter(x=>!recent.has(x.source.key)),ordinaryFallback=unused.length?unused:fallbackPool;
 const separatedFallback=pages?ordinaryFallback.filter(x=>!relatedPageSeen(pages,x.source.key)):ordinaryFallback;
 const fallback=draw(separatedFallback.length?separatedFallback:ordinaryFallback);
 return fallback?result(fallback,state.records[fallback.source.key]?.reviews>0?'early-practice':'explicit discovery'):null;
}
// A small share of the existing due-review budget can create deliberate
// juxtaposition after a genuine recent grade. No content is inferred from a
// URL, and no associative choice adds a review or changes its due date.
function recentAssociationAnchor(state,now){
 const events=(state.events||[]).filter(e=>!e.excludedDynamic&&!e.routeForced&&e.at<=now&&e.at>=now-45*MINUTE&&GRADES.includes(e.grade)).sort((a,b)=>b.at-a.at);
 const e=events[0],r=e&&state.records[e.key],source=r&&identify(r.key);
 return r?.reviews>0&&source?.gradable&&source.key===r.key&&r.blockedUntil<=now?r:null;
}
// Do not juxtapose an uncertain anchor. The record and its latest exact
// nonforced successful receipt must agree; a failed or ambiguous recall
// remains ordinary repair, not a basis for a connection.
function successfulAssociationAnchor(state,anchor,now=Date.now()){
 if(!anchor||!['good','easy'].includes(anchor.lastGrade)||anchor.blockedUntil>now)return false;
 const matches=(state.events||[]).filter(e=>e.key===anchor.key&&e.at===anchor.lastGradeAt&&e.at<=now&&e.at>=now-45*MINUTE);
 if(matches.length!==1||matches[0].routeForced||matches[0].grade!==anchor.lastGrade)return false;
 return !(state.skipTimes||[]).some(e=>e.key===anchor.key&&e.at<=now&&now-e.at<SKIP_DELAY);
}
function associationContext(anchor,target){
 if(!anchor||!target||anchor.key===target.key)return null;
 // Parent bodies and sibling comments remain distinct recall records, but
 // reading a single physical page is not a cross-source comparison.
 const page=githubPageIdentity(anchor.key);if(page&&page===githubPageIdentity(target.key))return null;
 const a=identify(anchor.key),b=identify(target.key);if(!a?.gradable||!b?.gradable||a.key!==anchor.key||b.key!==target.key)return null;
 const at=String(anchor.topic||'').normalize('NFKC').trim().toLocaleLowerCase(),bt=String(target.topic||'').normalize('NFKC').trim().toLocaleLowerCase();
 if(at&&bt&&at!==bt)return {anchorKey:anchor.key,kind:'transfer'};
 if(at&&bt&&at===bt&&a.family!==b.family)return {anchorKey:anchor.key,kind:'contrast'};
 if((!at||!bt)&&a.family!==b.family)return {anchorKey:anchor.key,kind:'variety'};
 return null;
}
// A discovery prompt is a local, optional bridge, not a semantic match or a
// changed destination. Only actual recent successful grades can anchor it.
function discoveryAssociationContext(anchor,source,candidate=null,kind='discovery'){
 if(!['discovery','spaced-discovery'].includes(kind))return null;
 if(kind==='spaced-discovery'&&(anchor?.lastEvidence!=='delayed'||!['good','easy'].includes(anchor?.lastGrade)))return null;
 if(!anchor||!source||anchor.key===source.key||anchor.reviews<1||candidate?.reviews>0)return null;
 const a=identify(anchor.key),b=identify(source.key);
 if(!a?.gradable||!b?.gradable||a.key!==anchor.key||b.key!==source.key||a.family===b.family)return null;
 return {anchorKey:anchor.key,kind};
}
function discoveryBridge(state,source,now=Date.now(),rng=randomUnit){
 const current=state.records[source?.key];
 if(!source?.gradable||current?.reviews>0||current?.exposures>0||current?.blockedUntil>now)return null;
 const anchor=recentAssociationAnchor(state,now);
 // A recent failed or superseded observation should not trigger unrelated
 // synthesis. If the recent comparison is eligible, keep the original budget.
 if(anchor){
  if(!successfulAssociationAnchor(state,anchor,now))return null;
  const hint=discoveryAssociationContext(anchor,source,current);
  if(hint&&!associationPairSeen(state,hint.anchorKey,source.key,now))return rng()<.18?hint:null;
 }
 // With no suitable immediate bridge, use a smaller discovery-only chance
 // to revisit an independently successful older source without a new grade.
 const shown=recentAssociationPairSet(state,now),anchorWeight=associationAnchorWeights(state,now,'spaced-discovery'),seen=new Set(),postponed=new Set((state.skipTimes||[]).filter(x=>x.at<=now&&now-x.at<SKIP_DELAY).map(x=>x.key)),older=[];
 for(const e of (state.events||[])){
  const age=now-e.at;if(e.excludedDynamic||e.routeForced||e.evidence!=='delayed'||!['good','easy'].includes(e.grade)||age<DAY||age>30*DAY||seen.has(e.key))continue;
  const r=state.records[e.key];if(!r||r.lastGradeAt!==e.at||r.last>now-DAY||r.blockedUntil>now||postponed.has(r.key))continue;
  const hint=discoveryAssociationContext(r,source,current,'spaced-discovery');if(!hint||comparisonPairRecentlySeen(shown,hint.anchorKey,source.key))continue;
  seen.add(e.key);older.push({value:hint,weight:(1+Math.min(2,age/(7*DAY)))*anchorWeight(r.key)});
 }
 if(older.length)return rng()<.10?weightedPick(older,rng):null;
 // No graded anchor is available. Let a genuinely spaced passive encounter
 // occasionally illuminate a novel source, without grading or asserting a link.
 return passiveDiscoveryBridge(state,source,now,rng);
}
function passiveDiscoveryContext(state,anchor,source,target,now=Date.now(),cache=null){
 if(!anchor||!source||anchor.key===source.key||anchor.reviews>0||target?.reviews>0||passiveSpacedOpenCount(anchor)<2||anchor.blockedUntil>now||anchor.last>now-DAY||anchor.last<now-60*DAY)return null;
 if(cache?cache.cooling.has(anchor.key):(state.skipTimes||[]).some(x=>x.key===anchor.key&&x.at<=now&&now-x.at<SKIP_DELAY)||(state.presentationTimes||[]).some(x=>x.key===anchor.key&&x.at<=now&&now-x.at<30*MINUTE))return null;
 const a=identify(anchor.key),b=cache?cache.targetSource:identify(source.key);
 if(!a?.gradable||!b?.gradable||a.key!==anchor.key||b.key!==source.key||a.family===b.family)return null;
 return {anchorKey:anchor.key,kind:'passive-discovery'};
}
function passiveDiscoveryBridge(state,source,now=Date.now(),rng=randomUnit){
 const target=state.records[source?.key];if(!source?.gradable||target?.reviews>0||target?.exposures>0||target?.blockedUntil>now)return null;
 const shown=recentAssociationPairSet(state,now),anchorWeight=associationAnchorWeights(state,now,'passive-discovery'),cooling=new Set((state.presentationTimes||[]).filter(x=>x.at<=now&&now-x.at<30*MINUTE).map(x=>x.key));
 for(const x of state.skipTimes||[])if(x.at<=now&&now-x.at<SKIP_DELAY)cooling.add(x.key);
 const cache={cooling,targetSource:identify(source.key)},choices=[];let gate=false;
 for(const anchor of Object.values(state.records)){
  const hint=passiveDiscoveryContext(state,anchor,source,target,now,cache);
  if(!hint||comparisonPairRecentlySeen(shown,hint.anchorKey,source.key))continue;
  if(!gate){if(rng()>=.06)return null;gate=true}
  choices.push({value:hint,weight:(1+Math.min(2,(now-anchor.last)/(14*DAY)))*anchorWeight(anchor.key)});
 }
 return weightedPick(choices,rng);
}
// Optional juxtaposition of two actual browsing encounters, not an
// independently recalled lesson or semantic claim. No grades are required.
function passiveAssociationContext(state,anchor,source,target,now=Date.now()){return passiveAssociationCandidate(state,anchor,source,target,now,null)}
function passiveAssociationCandidate(state,anchor,source,target,now,cached){
 if(!anchor||!source||!target||anchor.key===source.key||anchor.reviews>0||target.reviews>0||!(target.exposures>0)||passiveSpacedOpenCount(anchor)<2||anchor.blockedUntil>now)return null;
 if(anchor.last>now-DAY||anchor.last<now-60*DAY)return null;
 if(cached?cached.cooling.has(anchor.key):(state.skipTimes||[]).some(x=>x.key===anchor.key&&x.at<=now&&now-x.at<SKIP_DELAY)||(state.presentationTimes||[]).some(x=>x.key===anchor.key&&x.at<=now&&now-x.at<30*MINUTE))return null;
 const a=identify(anchor.key),b=cached?cached.targetSource:identify(source.key);
 if(!a?.gradable||!b?.gradable||a.key!==anchor.key||b.key!==source.key||a.family===b.family)return null;
 return {anchorKey:anchor.key,kind:'passive-connection'};
}
function passiveComparisonBridge(state,source,now=Date.now(),rng=randomUnit){
 const target=state.records[source?.key];
 if(!passiveRevisitEligible(target,state,now)||rng()>=.20)return null;
 const choices=[],shown=recentAssociationPairSet(state,now),anchorWeight=associationAnchorWeights(state,now,'passive-connection');
 const cooling=new Set((state.presentationTimes||[]).filter(x=>x.at<=now&&now-x.at<30*MINUTE).map(x=>x.key));
 for(const x of state.skipTimes||[])if(x.at<=now&&now-x.at<SKIP_DELAY)cooling.add(x.key);
 const cached={cooling,targetSource:identify(source.key)};
 for(const anchor of Object.values(state.records)){
  const hint=passiveAssociationCandidate(state,anchor,source,target,now,cached);
  if(hint&&!comparisonPairRecentlySeen(shown,hint.anchorKey,source.key))choices.push({value:hint,weight:(1+Math.min(2,(now-anchor.last)/(14*DAY)))*anchorWeight(anchor.key)});
 }
 return weightedPick(choices,rng);
}
// Short evidence-aware mental prompts. No source bodies or semantic links
// are inferred; an explicit current self-assessment may guide a focus.
const COMPARISON_PROMPTS={
 mechanism:'What cause or process explains each idea? Are those mechanisms genuinely alike?',
 transfer:'Where could one principle help you understand the other, and where would that transfer fail?',
 distinction:'What is the smallest important difference between the two ideas?',
 boundary:'Imagine a condition where one idea works and the other does not.',
 counterexample:'What counterexample would show that the apparent connection is misleading?',
 implication:'If either idea is true, what practical consequence follows? Is that consequence shared?',
 'language-usage':'Where could you use the expression naturally? Try one example silently.',
 'language-transfer':'Could a phrase from the language source express or sharpen the other idea? Try one sentence in your head.',
 'language-distinction':'Does the expression miss a distinction in the other source? Think of a closer alternative.'
};
const GENERIC_COMPARISON_PROMPTS=['mechanism','transfer','distinction','boundary','counterexample','implication'];
const COMPARISON_KINDS=['discovery','spaced-discovery','passive-discovery','passive-connection','transfer','contrast','variety'];
function cleanComparisonFeedback(rows){
 const latest=new Map();
 if(Array.isArray(rows))for(const x of rows.slice(-256)){
  if(!x||!validReceipt(x.id)||!COMPARISON_KINDS.includes(x.kind)||!Object.prototype.hasOwnProperty.call(COMPARISON_PROMPTS,x.prompt)||!['helpful','no-link'].includes(x.vote)||!Number.isFinite(x.at)||x.at<0||x.anchor===x.target||!identify(x.anchor)?.gradable||!identify(x.target)?.gradable||identify(x.anchor)?.key!==x.anchor||identify(x.target)?.key!==x.target)continue;
  const prev=latest.get(x.id);if(!prev||x.at>=prev.at)latest.set(x.id,{id:x.id,kind:x.kind,prompt:x.prompt,vote:x.vote,at:x.at,anchor:x.anchor,target:x.target});
 }
 return [...latest.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).slice(-64);
}
function noteComparisonFeedback(state,hint,target,prompt,vote,id,now=Date.now()){
 const rows=cleanComparisonFeedback(state.comparisonFeedback),old=rows.find(x=>x.id===id);
 if(old&&(old.anchor!==hint?.anchorKey||old.target!==target||old.kind!==hint?.kind||old.prompt!==prompt||old.at>now||old.vote===vote))return false;
 const next=cleanComparisonFeedback([...rows,{id,kind:hint?.kind,prompt,vote,at:now,anchor:hint?.anchorKey,target}]);
 if(!next.some(x=>x.id===id&&x.vote===vote&&x.at===now))return false;
 state.comparisonFeedback=next;return true;
}
function comparisonPromptText(kind,plan){
 if(!COMPARISON_KINDS.includes(kind)||!Object.prototype.hasOwnProperty.call(COMPARISON_PROMPTS,plan))return null;
 const label=['passive-connection','passive-discovery'].includes(kind)?'Earlier passive encounter':kind==='spaced-discovery'?'Spaced mental bridge':'Optional mental comparison';
 return {id:plan,text:label+': '+COMPARISON_PROMPTS[plan]+' No connection is assumed; no writing or rating needed.'};
}
// Use only explicit local judgments on distinct unordered pairs, never
// silence, time spent, clicks or grades. Low support uses a neutral deterministic draw.
function adaptedComparisonPrompt(state,kind,options,hash,now){
 // Avalanche the pair hash before indexing so sequential issue numbers
 // do not concentrate one prompt family through low-bit modulo patterns.
 hash=Math.imul(hash^(hash>>>16),0x7feb352d);hash=Math.imul(hash^(hash>>>15),0x846ca68b);hash=(hash^(hash>>>16))>>>0;
 const unit=hash/2**32;
 const rows=cleanComparisonFeedback(state.comparisonFeedback).filter(x=>x.kind===kind&&options.includes(x.prompt)&&x.at<=now&&x.at>=now-60*DAY);
 const unique=new Map();for(const x of rows){
  // Repeated comments from two physical pages are correlated observations,
  // not several independent examples of a preference for this wording.
  unique.set(comparisonPagePairId(x.anchor,x.target)||comparisonPairId(x.anchor,x.target),x);
 }
 if(unique.size<4||new Set([...unique.values()].map(x=>x.prompt)).size<2)return options[Math.min(options.length-1,Math.floor(unit*options.length))];
 const counts=new Map();for(const x of unique.values()){const n=counts.get(x.prompt)||{n:0,good:0};n.n++;n.good+=Number(x.vote==='helpful');counts.set(x.prompt,n)}
 return weightedPick(options.map(value=>{const x=counts.get(value)||{n:0,good:0};const posterior=(2+x.good)/(4+x.n);return{value,weight:.75+.5*posterior}}),()=>unit);
}
function mentalComparisonPrompt(state,hint,target,source,now=Date.now()){
 if(!hint||!COMPARISON_KINDS.includes(hint.kind)||typeof hint.anchorKey!=='string'||!source?.gradable||hint.anchorKey===source.key)return null;
 let plan=null;
 // Only a latest valid nonforced delayed rubric can guide a repair. No
 // optional checkbox means no inference about what is missing.
 if(target&&independentComprehensionGaps(state,now).has(target.key)){
  const rubric=target.lastDelayedRubric;
  if(!(rubric&1))plan='mechanism';else if(!(rubric&2))plan='transfer';else if(!(rubric&4))plan='boundary';
 }
 if(!plan){
  // Stable language identities are known from the source URL contract,
  // not from an assumed translation, title or inferred semantic match.
  const language=[hint.anchorKey,source.key].some(key=>{const identity=identify(key);return identity?.gradable===true&&identity.key===key&&identity.kind==='language'});
  const options=language?['language-usage','language-transfer','language-distinction']:hint.kind==='contrast'?['distinction','boundary','counterexample']:hint.kind==='transfer'?['transfer','mechanism','implication','boundary']:GENERIC_COMPARISON_PROMPTS;
  let hash=2166136261;for(const ch of hint.anchorKey+'|'+source.key+'|'+hint.kind)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  plan=adaptedComparisonPrompt(state,hint.kind,options,hash,now);
 }
 return comparisonPromptText(hint.kind,plan);
}
function pickAssociationDue(due,state,rng,now){
 if(due.length<3||due.some(r=>recoveryWindow(r,now)))return null;
 const anchor=recentAssociationAnchor(state,now);if(!successfulAssociationAnchor(state,anchor,now))return null;
 const prior=(state.events||[]).slice(-24).map(e=>e.key),pairs=new Set();
 for(let i=1;i<prior.length;i++)if(prior[i]!==prior[i-1])pairs.add(JSON.stringify([prior[i],prior[i-1]].sort()));
 const rows=due.map(record=>({record,association:associationContext(anchor,record)})).filter(x=>x.association);
 const shown=recentAssociationPairSet(state,now),fresh=rows.filter(x=>!pairs.has(comparisonPairId(anchor.key,x.record.key))&&!comparisonPairRecentlySeen(shown,anchor.key,x.record.key));
 if(!fresh.length||rng()>=.25)return null;
 // Prefer explicit user labels, then diverse source families. The
 // comparison itself is a mental prompt, never a relationship assertion.
 const recovered=recentRecoveryEvidence(state,now),comprehension=independentComprehensionGaps(state,now);
 const picked=weightedPick(fresh.map(x=>({value:x,weight:(x.association.kind==='variety'?.55:1.4)*Math.min(5,Math.max(1,reviewPriority(x.record,now,historicalLapseWeight(x.record,recovered.get(x.record.key)))))*(comprehension.get(x.record.key)||1)})),rng);
 return picked;
}
// Preserve the established due policy unless a second gate would exceed
// the combined 85% review ceiling. A missing/invalid prior is neutral.
function remainingReviewShare(target,prior){
 if(!Number.isFinite(prior)||prior<=0||prior>=1)return target;
 return Math.min(target,clamp((.85-prior)/(1-prior),0,1));
}
function reviewGatePrior(run,revision,now=Date.now()){
 const gate=run?.globalReviewGate;
 if(!gate||run.max!==11||run.preview||run.forced||run.scoped||typeof revision!=='string'||!(/^[a-f0-9]{64}$/.test(revision))||gate.revision!==revision||!Number.isFinite(gate.at)||gate.at>now||gate.at<now-2*MINUTE||!Number.isFinite(run.started)||gate.at<run.started||!Number.isFinite(gate.share)||gate.share<=0||gate.share>.65)return 0;
 return gate.share;
}
function globalDueDecision(config,state,rng=randomUnit,now=Date.now()){
 const names=['repositories','repositories2x','repositories3x','repositories10x'];
 const ranges=names.flatMap(n=>{try{return rangeList(config,n)}catch{return []}});
 const {recent,mayReview}=repeatContext(state,now,true);
 const idx=rangeIndex(ranges);const due=Object.values(state.records).filter(r=>!(r.blockedUntil>now||r.reviews<1||r.due>now)&&containsIndexed(idx,r.key)&&mayReview(r)&&reviewPriority(r,now)>0);
 // For automatic scheduler actions only, honor a robust exploration floor;
 // forced per-version testing is completely unaffected.
 const share=Math.min(.65,dueShare(state,due.length,state.prefs.reviewShare,now)*.8);
 if(!due.length)return {share:0,selection:null};if(rng()>=share)return {share,selection:null};
 const bridge=pickAssociationDue(due,state,rng,now);if(bridge)return {share,selection:{url:bridge.record.key,key:bridge.record.key,reason:'association-review',reviewMode:'association',association:bridge.association,group:'registry-union',due:due.length}};
 const selection=selectDue(due,state,now,rng);if(!selection)return {share:0,selection:null};
 return {share,selection:{url:selection.record.key,key:selection.record.key,reason:'due-review',reviewMode:selection.mode,group:'registry-union',due:due.length}};
}
function pickGlobalDue(config,state,rng=randomUnit,now=Date.now()){return globalDueDecision(config,state,rng,now).selection}
function routeEvidence(state,now=Date.now()){
 const rows=Array.from({length:11},(_,i)=>({version:i+1,draws:state.versionPicks[i+1]||0,delayed:0,success:0,study:0,forced:0,eligibleDraws:0,recentDraws:0,expectedDraws:0,distinctDelayed:0,distinctPageDelayed:0,effectiveDelayed:0,effectiveSuccess:0}));
 const samples=Array.from({length:11},()=>new Map());
 for(const e of cleanRouteDraws(state.routeDraws))if(e.at<=now){rows[e.version-1].recentDraws++;for(let i=0;i<e.max;i++){rows[i].eligibleDraws++;rows[i].expectedDraws+=1/e.max}}
 for(const event of state.events||[]){const version=validRoute(event.routeVersion);if(!version||event.excludedDynamic||event.at>now||event.at<now-60*DAY)continue;const row=rows[version-1];if(event.routeForced){row.forced++;continue}if(event.routeScoped){row.scoped=(row.scoped||0)+1;continue}if(event.evidence==='delayed'){row.delayed++;const ok=['good','easy'].includes(event.grade);if(ok)row.success++;
   if(typeof event.key==='string'&&identify(event.key)?.key===event.key){const map=samples[version-1],entry=map.get(event.key)||{n:0,success:0};entry.n++;entry.success+=Number(ok);map.set(event.key,entry);}
  }else if(event.evidence==='study')row.study++}
 // Exact anchors remain distinct learner records, but several comments on
 // one GitHub issue are correlated evidence for route-wide difficulty.
 // Preserve exact/raw counts, and cap each physical page at two effective
 // observations without discarding its observed success proportion.
 for(let i=0;i<rows.length;i++){
  const row=rows[i],map=samples[i],pages=new Map();row.distinctDelayed=map.size;
  for(const [key,v] of map){const page=githubPageIdentity(key)||key,entry=pages.get(page)||{n:0,success:0};entry.n+=v.n;entry.success+=v.success;pages.set(page,entry)}
  row.distinctPageDelayed=pages.size;
  for(const v of pages.values()){const weight=Math.min(1,2/v.n);row.effectiveDelayed+=v.n*weight;row.effectiveSuccess+=v.success*weight}
 }
 return rows;
}
function versionWeights(max,state,now=Date.now()){
 max=clamp(Math.floor(finite(max,2)),1,11);const recent=state.recentVersions||[],evidence=routeEvidence(state,now);
 const history=cleanRouteDraws(state.routeDraws).filter(e=>e.at<=now);
 const opportunity=(rows,v)=>{let expected=0,seen=0;for(const e of rows){if(e.max>=v){expected+=1/e.max;if(e.version===v)seen++}}return {expected,seen}};
 const raw=evidence.slice(0,max).map(row=>{
   const support=clamp((row.effectiveDelayed-4)/8,0,1)*clamp((row.distinctPageDelayed-2)/4,0,1);
   const posterior=(row.effectiveDelayed-row.effectiveSuccess+2)/(row.effectiveDelayed+4);
   const gap=.5+support*(posterior-.5);
   const repair=.90+.20*gap;
   let balance,recency;
   if(history.length){
     // A draw from max=1 is a necessary exposure, not a preference.
     // Compare realized draws to each version's actual eligible opportunities.
     const all=opportunity(history,row.version),near=opportunity(history.slice(-8),row.version);
     const deviation=(all.seen-all.expected)/Math.sqrt(all.expected+2);
     balance=Math.exp(-.55*clamp(deviation,-2,2));
     recency=1/(1+.28*Math.max(0,near.seen-near.expected));
   }else{
     // Old history lacks opportunity denominators; use only a bounded
     // correction and avoid permanently starving a previously popular route.
     balance=1/Math.sqrt(1+Math.log1p(row.draws));
     recency=1/(1+.28*recent.filter(v=>v===row.version).length);
   }
   return {value:row.version,weight:repair*recency*balance};
 });
 const average=raw.reduce((sum,x)=>sum+x.weight,0)/max;
 // Reserve 25% uniform route opportunity in the adaptive selection itself.
 // This is separate from the legacy/AI allocation and cannot select an
 // out-of-range version or override forced routing.
 return raw.map(x=>({...x,weight:.75*x.weight+.25*average}));
}
function pickVersion(max,state,rng=randomUnit,now=Date.now()){return weightedPick(versionWeights(max,state,now),rng)}
function sanitizeStudySession(raw,now=Date.now()){
 if(!raw||typeof raw.id!=='string'||!/^[a-z0-9-]{8,80}$/i.test(raw.id)||![5,10,20].includes(raw.goal)||!['mixed','due','topic','gap'].includes(raw.mode)||(raw.mode==='topic'&&!String(raw.topic||'').trim())||(raw.mode==='gap'&&validGap(raw.gapBit)===null)||!Number.isFinite(raw.started)||raw.started>now||now-raw.started>48*60*MINUTE)return null;
 const seen=Array.isArray(raw.settled)?[...new Set(raw.settled.filter(validReceipt))].slice(-128):[];
 const completed=clamp(Math.floor(finite(raw.completed)),0,raw.goal),gradeReceipts=Array.isArray(raw.gradeReceipts)?[...new Set(raw.gradeReceipts.filter(validReceipt))].slice(0,completed):[];
 return {id:raw.id,goal:raw.goal,mode:raw.mode,topic:raw.mode==='topic'?String(raw.topic||'').trim().slice(0,60):'',gapBit:raw.mode==='gap'?raw.gapBit:null,max:clamp(Math.floor(finite(raw.max,11)),1,11),started:raw.started,completed,skipped:Math.max(0,Math.floor(finite(raw.skipped))),settled:seen,gradeReceipts,done:completed>=raw.goal,preview:raw.preview===true};
}
function newStudySession(id,goal=10,mode='mixed',max=11,now=Date.now(),preview=false,topic='',gapBit=null){return sanitizeStudySession({id,goal,mode,topic,gapBit,max,started:now,completed:0,skipped:0,settled:[],preview},now)}
function settleStudySession(raw,receipt,kind,now=Date.now()){
 const s=sanitizeStudySession(raw,now);if(!s||s.done||s.preview||!validReceipt(receipt)||s.settled.includes(receipt)||s.gradeReceipts.includes(receipt)||!['grade','skip'].includes(kind))return s;
 s.settled.push(receipt);s.settled=s.settled.slice(-128);if(kind==='grade'){s.completed++;s.gradeReceipts.push(receipt)}else s.skipped++;s.done=s.completed>=s.goal;return s;
}
function pickKnownDue(state,rng=randomUnit,now=Date.now(),topic='',gapBit=null){const label=String(topic||'').trim().toLocaleLowerCase();
 const {recent,mayReview}=repeatContext(state,now);
 const due=Object.values(state.records).filter(r=>reviewPriority(r,now)>0&&(!label||String(r.topic||'').trim().toLocaleLowerCase()===label)&&(gapBit===null||hasGap(r,gapBit))&&mayReview(r)&&identify(r.key)?.gradable);
 const picked=selectDue(due,state,now,rng);return picked?{url:picked.record.key,key:picked.record.key,reason:'due-review',reviewMode:picked.mode,group:'known-records',due:due.length}:null;
}
const normalizeSearch=x=>String(x||'').normalize('NFKC').trim().toLocaleLowerCase();
function learnedSearchIndex(state){
 const index=[];
 for(const r of Object.values(state.records||{})){
  if(!(r.reviews>0)||!identify(r.key)?.gradable)continue;
  const key=normalizeSearch(r.key),cue=normalizeSearch(r.cue),topic=normalizeSearch(r.topic),family=normalizeSearch(r.family);
  // Only cue, topic and canonical URL are indexed. The reference answer is not a searchable field.
  index.push({key:r.key,family:r.family,cue:r.cue||'',topic:r.topic||'',lastGrade:r.lastGrade||null,lastGradeAt:r.lastGradeAt||0,reviews:r.reviews,dueAt:r.due,blockedUntil:r.blockedUntil||0,searchKey:key,searchCue:cue,searchTopic:topic,searchHay:[key,cue,topic,family].join(' ')});
 }
 return index;
}
function searchLearnedIndex(index,query='',options={},now=Date.now()){
 const q=normalizeSearch(String(query||'').slice(0,200)),tokens=q.split(/\s+/u).filter(Boolean).slice(0,12),rows=[];
 const dueOnly=options.dueOnly===true;
 for(const r of index){
  const blocked=r.blockedUntil>now,due=!blocked&&r.dueAt<=now;if(dueOnly&&!due)continue;
  if(tokens.some(t=>!r.searchHay.includes(t)))continue;
  let score=0;if(q){score=(r.searchKey===q?10:0)+(r.searchTopic===q?6:0)+(r.searchCue.includes(q)?4:0)+(r.searchTopic.includes(q)?3:0)+(r.searchKey.includes(q)?2:0)+tokens.reduce((n,t)=>n+Number(r.searchCue.includes(t))+Number(r.searchTopic.includes(t)),0);}
  rows.push({r,due,blocked,score});
 }
 rows.sort((a,b)=>b.score-a.score||b.r.lastGradeAt-a.r.lastGradeAt||a.r.key.localeCompare(b.r.key));
 const limit=clamp(Math.floor(finite(options.limit,20)),1,50),offset=clamp(Math.floor(finite(options.offset)),0,rows.length);
 return {total:rows.length,offset,limit,items:rows.slice(offset,offset+limit).map(({r,due,blocked})=>({key:r.key,family:r.family,cue:r.cue,topic:r.topic,lastGrade:r.lastGrade,lastGradeAt:r.lastGradeAt,reviews:r.reviews,dueAt:r.dueAt,due,blocked}))};
}
function searchLearned(state,query='',options={},now=Date.now()){return searchLearnedIndex(learnedSearchIndex(state),query,options,now)}
function gapProfile(state,now=Date.now()){
 const items=[1,2,4].map(bit=>({bit,label:gapLabel(bit),known:0,missing:0,due:0,delayedKnown:0,delayedMissing:0,provisionalKnown:0,provisionalMissing:0}));
 for(const r of Object.values(state.records||{})){
  if(!(r.reviews>0)||effectiveRubric(r)===null||!identify(r.key)?.gradable)continue;
  const independent=validRubric(r.lastDelayedRubric)!==null;
  for(const x of items){x.known++;x[independent?'delayedKnown':'provisionalKnown']++;if(hasGap(r,x.bit)){x.missing++;x[independent?'delayedMissing':'provisionalMissing']++;if(reviewPriority(r,now)>0)x.due++;}}
 }
 return items;
}
function reviewWorkload(state,now=Date.now()){
 const buckets=Array.from({length:7},(_,i)=>({day:i+1,count:0}));let dueNow=0,blocked=0,later=0,graded=0,olderDebt=0;
 for(const r of Object.values(state.records||{})){
  if(!(r.reviews>0)||!identify(r.key)?.gradable||!Number.isFinite(r.due))continue;graded++;
  if(r.blockedUntil>now){blocked++;continue}
  if(r.due<=now){dueNow++;if(r.due<=now-7*DAY)olderDebt++;continue}
  const day=Math.ceil((r.due-now)/DAY);if(day<=7)buckets[day-1].count++;else later++;
 }
 const events=(state.events||[]).filter(e=>!e.excludedDynamic&&e.at>=now-7*DAY&&e.at<=now&&['study','delayed'].includes(e.evidence));
 const limited=(state.events||[]).length>=512&&state.events[0]?.at>=now-7*DAY;
 return {graded,dueNow,blocked,later,olderDebt,buckets,recentGrades:events.length,pace:events.length/7,limited};
}
function topicProfile(state,now=Date.now()){const map=new Map();for(const r of Object.values(state.records)){const topic=String(r.topic||'').trim(),norm=topic.toLocaleLowerCase();if(!topic||!r.reviews||!identify(r.key)?.gradable)continue;let x=map.get(norm);if(!x){x={topic,graded:0,due:0,cued:0};map.set(norm,x)}x.graded++;if(reviewPriority(r,now)>0)x.due++;if(String(r.cue||'').trim())x.cued++}return [...map.values()].sort((a,b)=>b.due-a.due||b.graded-a.graded||a.topic.localeCompare(b.topic))}
function connectionPair(state,mode='transfer',rng=randomUnit,now=Date.now()){
 if(!['transfer','contrast'].includes(mode))return null;
 const groups=new Map(),recent=new Set((state.recent||[]).slice(-5));
 for(const r of Object.values(state.records)){const topic=String(r.topic||'').trim().toLocaleLowerCase();if(!r.reviews||!topic||!String(r.cue||'').trim()||!identify(r.key)?.gradable||r.blockedUntil>now)continue;let list=groups.get(topic);if(!list){list=[];groups.set(topic,list)}list.push(r)}
 if(mode==='transfer'&&groups.size<2)return null;
 const playable=[...groups].filter(([,r])=>mode==='transfer'||r.length>=2);if(!playable.length)return null;
 const chooseGroup=items=>weightedPick(items.map(([tag,list])=>({value:[tag,list],weight:Math.sqrt(1+list.length)*(1+Math.min(.5,list.filter(r=>reviewPriority(r,now)>0).length/Math.max(1,list.length)))})),rng);
 const pickRecall=list=>weightedPick(list.map(r=>({value:r,weight:(1+.25*Math.min(3,reviewPriority(r,now)))*(recent.has(r.key)?.5:1)})),rng);
 const group=chooseGroup(playable),first=pickRecall(group[1]);if(!first)return null;let candidates;
 if(mode==='transfer'){const other=chooseGroup(playable.filter(([tag])=>tag!==group[0]));candidates=other?.[1]||[]}else{candidates=group[1].filter(r=>r.key!==first.key);const distinctFamily=candidates.filter(r=>r.family!==first.family);if(distinctFamily.length)candidates=distinctFamily}
 const second=pickRecall(candidates);if(!second||first.key===second.key)return null;
 const card=r=>({key:r.key,url:r.key,cue:r.cue,topic:r.topic});
 return {mode,first:card(first),second:card(second),prompt:mode==='contrast'?'Answer both from memory. What distinction makes one principle apply where the other would fail? Verify both sources before committing.':'Answer both from memory. Is there a genuine shared mechanism across your two topics? Name one transferable principle and one boundary where the analogy fails. No connection is assumed.'};
}
function routeLocal(raw,map,baseURL,rootPath='/su/'){let u;try{u=new URL(String(raw),baseURL)}catch{return {kind:'invalid',url:null}}if(!['https:','http:','file:'].includes(u.protocol)||u.username||u.password)return {kind:'invalid',url:null};const base=new URL(baseURL);if(u.hostname===base.hostname&&base.protocol==='https:'&&u.protocol==='http:'&&!u.port)u.protocol='https:';if(u.origin!==base.origin)return {kind:'external',url:u.href};let path=u.pathname.startsWith(rootPath)?decodeURIComponent(u.pathname.slice(rootPath.length)):null;if(path===null)return {kind:'external',url:u.href};if(path==='all503020-scheduler.html'&&u.searchParams.get('mode')==='legacy')return {kind:'explicit-legacy',url:u.href};if(Object.prototype.hasOwnProperty.call(map,path)){u.pathname=rootPath+map[path];return {kind:'ai',url:u.href}}if(Object.values(map).includes(path)||/^srs-(?:review|dashboard|diagnostics|guided|route-atlas|insight)-ai\.html$/.test(path))return {kind:'ai',url:u.href};if(/\.html?$/i.test(path))return {kind:'unknown-local',url:u.href};return {kind:'external',url:u.href};}
return {VERSION,DAY,MINUTE,MAX_RECORDS,EXPANDED_RECORDS,stateCapacity,GRADES,practicePlan,prediction,calibration,forgettingCurve,curveProbability,selfCalibration,comprehensionEvidence,delayedSchedule,consecutiveIndependentLapses,updatePersonalFields,backupState,mergeBackup,recentEvidence,recallRisk,recoveryWindow,selectDue,dueShare,pickGlobalDue,globalDueDecision,remainingReviewShare,reviewGatePrior,randomUnit,randomInt,weightedPick,newState,sanitizeState,identify,notePresented,noteSkip,SKIP_DELAY,PASSIVE_REVIEW_COOLDOWN,noteOpen,grade,markUnavailable,retryUnavailable,blockedSources,reviewPriority,recentRecoveryEvidence,historicalLapseWeight,independentComprehensionGaps,recentAssociationAnchor,successfulAssociationAnchor,associationContext,discoveryAssociationContext,discoveryBridge,passiveDiscoveryBridge,passiveDiscoveryContext,passiveAssociationContext,passiveComparisonBridge,mentalComparisonPrompt,comparisonPromptText,noteComparisonFeedback,associationPairSeen,noteAssociationPair,rangeList,rangeIndex,containsIndexed,contains,discoveryFamilyBalance,eligibleIssueAtRank,passiveSpacedOpenCount,passiveRevisitGap,passiveRevisitEligible,ordinaryDueEligible,pickPassiveRevisit,passiveReadiness,pickRegistry,pickExplicit,pickVersion,versionWeights,noteRouteDraw,routeEvidence,newStudySession,sanitizeStudySession,settleStudySession,receiptSettled,pickKnownDue,searchLearned,learnedSearchIndex,searchLearnedIndex,gapProfile,gapLabel,gapPractice,reviewWorkload,topicProfile,connectionPair,routeLocal};
});
