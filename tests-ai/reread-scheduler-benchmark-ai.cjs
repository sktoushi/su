// Synthetic learner and randomizer benchmark; assumptions, not actual cognition.
const candidatePath=process.argv[7]?require('node:path').resolve(process.argv[7]):require.resolve('../common/srs-engine-ai.js'),C=require(candidatePath),B=require(require('node:path').resolve(process.argv[2])),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),D=C.DAY,T=1700000000000;
const forgettingShape=Number(process.argv[8]||1.1);assert(Number.isFinite(forgettingShape)&&forgettingShape>=.55&&forgettingShape<=1.8);
const groupMode=process.argv[5]==='groups',groupOptions=[{value:'repositories',weight:1},{value:'repositories2x',weight:2},{value:'repositories3x',weight:3},{value:'repositories10x',weight:4}];
const config=groupMode?Object.fromEntries(groupOptions.map((g,i)=>[g.value,Object.fromEntries([80,480,1600].map((n,j)=>['stash'+(j+1)+(['','x2','x3','x10'][i]),{username:'example',issueStartNumber:1,issueEndNumber:Math.max(30,Math.floor(n/(i+1))),probabilityBooster:1}]))])):{repositories:Object.fromEntries([80,180,360,720,1500,3000].map((n,i)=>['stash'+(i+1),{username:'example',issueStartNumber:1,issueEndNumber:n,probabilityBooster:i===5?1.4:1}]))};
const cases=[{name:'passive',pace:24,initial:60,grade:.25,skip:.10,strength:1.2},{name:'balanced',pace:24,initial:80,grade:.70,skip:.10,strength:1.5},{name:'recall intensive',pace:36,initial:100,grade:.95,skip:.05,strength:.9},{name:'overloaded',pace:12,initial:180,grade:.75,skip:.25,strength:.8}];
function rng(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function hash(s){let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0}
function uniform(seed,key,tag,i){return hash(seed+'|'+key+'|'+tag+'|'+i)/2**32}
const modelStrength=(seed,key,base)=>base*(.6+.8*uniform(seed,key,'difficulty',0));
function run(E,c,seed,share=.55){
 const s=E.newState(),latent=new Map(),drawRng=rng(seed),initialRng=rng(seed+10000),families=new Set(),seen=new Set(),delayedSuccessful=new Set(),allGraded=new Set();let presented=0,opened=0,graded=0,delayed=0,success=0,skips=0,repeat10m=0,association=0,eligibleFail=0,reviewCount=0,debt=0,passiveRevisits=0,intendedDelayed=0,downgraded=0;
 const ranges=groupMode?groupOptions.flatMap(g=>E.rangeList(config,g.value)):E.rangeList(config),recent=new Map();
 function memory(key,now){let m=latent.get(key);if(!m){m={last:now,strength:modelStrength(seed,key,c.strength),times:0};latent.set(key,m)}return m}
 function retention(m,now){return Math.exp(-Math.pow(Math.max(0,now-m.last)/D/Math.max(.06,m.strength),forgettingShape))}
 for(let i=0;i<c.initial;i++){const r=ranges[Math.floor(initialRng()*ranges.length)],key='https://github.com/'+r.owner+'/'+r.name+'/issues/'+(1+Math.floor(initialRng()*r.end));if(latent.has(key))continue;const at=T-(1+Math.floor(initialRng()*7))*D;memory(key,at);E.noteOpen(s,E.identify(key),at);E.grade(s,E.identify(key),'good','seed-'+i,at,'study')}
 for(let day=0;day<21;day++)for(let i=0;i<c.pace;i++){
  const at=T+day*D+Math.floor(i*12*60/c.pace)*E.MINUTE,sessionIndex=day*c.pace+i,forced=uniform(seed,'clock','force',sessionIndex)<.05;
  const group=groupMode?(E.pickRegistryGroup?E.pickRegistryGroup(config,groupOptions,s,drawRng,at,!forced):E.weightedPick(groupOptions,drawRng)):'repositories';const decision=!forced?(E.globalDueDecision?E.globalDueDecision(config,s,drawRng,at):{selection:E.pickGlobalDue(config,s,drawRng,at),share:0}):{selection:null,share:0};const p=decision.selection||E.pickRegistry(config,group,s,{profile:'interleave',reviewShare:share,association:!forced,reviewGatePrior:decision.share},drawRng,at);if(!p)continue;const src=E.identify(p.key);assert(src&&E.contains(ranges,src.key));presented++;if(recent.has(src.key)&&at-recent.get(src.key)<10*E.MINUTE)repeat10m++;recent.set(src.key,at);seen.add(src.key);families.add(src.family);E.notePresented(s,src,at);
  if(p.reason==='due-review'||p.reason==='association-review'){reviewCount++;if(!s.records[src.key]||s.records[src.key].due>at)eligibleFail++;if(p.reviewMode==='debt')debt++}if(p.association)association++;if(p.reason==='passive-revisit')passiveRevisits++;
  let m=latent.get(src.key),attempt=m?.times||0;
  if(uniform(seed,src.key,'skip',attempt+sessionIndex)<c.skip){skips++;E.noteSkip?.(s,src,at);continue}
  const prior=m?retention(m,at):0,lag=m?at-m.last:0,wasKnown=!!m;
  E.noteOpen(s,src,at);opened++;
  if(!m)m=memory(src.key,at);m.times++;
  const rate=uniform(seed,src.key,'grade',m.times+sessionIndex);let g='good',evidence='study';
  const isDelayed=wasKnown&&!!s.records[src.key]?.reviews&&lag>=10*E.MINUTE&&at-s.records[src.key].lastGradeAt>=10*E.MINUTE;
  if(isDelayed){const outcome=uniform(seed,src.key,'recall',m.times);g=outcome<prior?'good':outcome<Math.min(1,prior+.15)?'hard':'again'}
  if(rate<c.grade){evidence=isDelayed?'delayed':'study';const detail={routeForced:forced,priorExposureAt:isDelayed&&wasKnown?at-lag:null};
   if(isDelayed&&uniform(seed,src.key,'rubric',m.times)<.12)detail.rubric=g==='good'?7:uniform(seed,src.key,'rubric-gaps',m.times)<.5?1:3;
   const value=E.grade(s,src,g,'grade-'+sessionIndex,at,evidence,detail);if(value){graded++;allGraded.add(src.key);if(evidence==='delayed'){intendedDelayed++;if(value.lastEvidence!=='delayed')downgraded++}if(value.lastEvidence==='delayed'){delayed++;if(g==='good'){success++;delayedSuccessful.add(src.key)}}}
  }
  // Model voluntary reading as a modest repetition benefit, and active
  // successful delayed recall as larger strengthening. No connection efficacy
  // bonus: the benchmark cannot establish that psychological transfer occurs.
  if(wasKnown){if(rate<c.grade&&isDelayed)m.strength=Math.min(60,Math.max(.06,m.strength*(g==='good'?1.12+.65*Math.min(2,lag/D/Math.max(.1,m.strength)):g==='hard'?.90:.75)));else m.strength=Math.min(60,m.strength*1.025)}
  m.last=at;
 }
 assert.equal(eligibleFail,0);const end=T+21*D,expected=[...latent.values()].reduce((n,m)=>n+retention(m,end),0);return {presented,opened,graded,delayed,success,distinctDelayedSuccess:delayedSuccessful.size,distinctPresented:seen.size,distinctGraded:allGraded.size,families:families.size,skips,repeat10m,association,reviewCount,debt,passiveRevisits,intendedDelayed,downgraded,expectedRetained:expected,modeledRetention:expected/latent.size,known:latent.size,backlog:Object.values(s.records).filter(r=>r.reviews>0&&r.due<=end).length};
}
function avg(rows){const a={};for(const key of Object.keys(rows[0]))a[key]=Math.round(1000*rows.reduce((s,r)=>s+r[key],0)/rows.length)/1000;return a}
const seedStart=Number(process.argv[3]||6200),strengthMultiplier=Number(process.argv[4]||1),candidateShare=Number(process.argv[6]||.55);assert(Number.isSafeInteger(seedStart)&&seedStart>=0&&Number.isFinite(strengthMultiplier)&&strengthMultiplier>0&&candidateShare>=.25&&candidateShare<=.75);
const seeds=Array.from({length:12},(_,i)=>seedStart+i);
const metrics=['expectedRetained','success','distinctDelayedSuccess','distinctPresented','backlog'];
function pairedStats(a,b){return Object.fromEntries(metrics.map(k=>{const deltas=a.map((x,i)=>b[i][k]-x[k]),n=deltas.length,mean=deltas.reduce((s,x)=>s+x,0)/n,sd=Math.sqrt(deltas.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)),margin=2.201*sd/Math.sqrt(n),round=x=>Math.round(x*1000)/1000;return[k,{meanDelta:round(mean),approx95Interval:[round(mean-margin),round(mean+margin)],wins:deltas.filter(x=>x>0).length,ties:deltas.filter(x=>x===0).length}]}))}
const results=cases.map(row=>({...row,strength:row.strength*strengthMultiplier})).map(c=>{const a=seeds.map(seed=>run(B,c,seed)),b=seeds.map(seed=>run(C,c,seed,candidateShare));return{scenario:c,baseline:avg(a),candidate:avg(b),paired:pairedStats(a,b)}});
console.log(JSON.stringify({kind:'21-day synthetic scheduler-plus-registry sensitivity over four assumed learner profiles; excludes nonregistry route mix; not actual retention',seeds:seeds.length,seedStart,strengthMultiplier,groupMode,candidateShare,forgettingShape,baselineHash:crypto.createHash('sha256').update(fs.readFileSync(process.argv[2])).digest('hex'),candidateHash:crypto.createHash('sha256').update(fs.readFileSync(candidatePath)).digest('hex'),results},null,2));
