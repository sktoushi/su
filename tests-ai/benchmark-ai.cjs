// Deterministic schedule simulation. Synthetic recall model, not a measurement of real people.
const C=require('../common/srs-engine-ai.js');
const cfg=require('../config/all.json');
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
const opts={profile:'interleave',reviewShare:.65},group='repositories',ranges=C.rangeList(cfg,group),T0=Date.UTC(2027,0,1);
const population=ranges.reduce((n,r)=>n+r.count,0);
function simulation(seed,policy){const r=rng(seed),out={policy,total:0,unique:0,dueServed:0,repeatTooSoon:0,delayedGood:0,delayed:0,missing:0};const known=new Map(),s=C.newState();
 const pickLegacy=()=>{const k=C.weightedPick(ranges.map(x=>({weight:x.weight*x.count,value:x})),r);const n=k.start+Math.floor(r()*k.count);return {url:'https://github.com/'+k.owner+'/'+k.name+'/issues/'+n}};
 // Seed 100 graded sources uniformly; the same synthetic histories are used for both policies.
 for(let i=0;i<100;i++){const src=C.identify(pickLegacy().url);if(known.has(src.key))continue;const at=T0-(1+Math.floor(r()*6))*C.DAY,grade=r()<.2?'again':'good';known.set(src.key,{last:at,strength:grade==='again'?.3:2,seen:1});C.noteOpen(s,src,at);C.grade(s,src,grade,'seed'+i,at,'study')}
 for(let day=0;day<30;day++)for(let i=0;i<20;i++){const now=T0+day*C.DAY+i*15*C.MINUTE,selected=policy==='adaptive'?C.pickRegistry(cfg,group,s,opts,r,now):pickLegacy();if(!selected){out.missing++;continue}
 const src=C.identify(selected.url),past=known.get(src.key),record=s.records[src.key],isDue=record&&C.reviewPriority(record,now)>0;
 if(isDue)out.dueServed++;
 if(past&&now-past.last<10*C.MINUTE)out.repeatTooSoon++;
 let grade='good';
 if(past){out.delayed++;const recallProb=Math.exp(-(now-past.last)/C.DAY/Math.max(.1,past.strength));let u=r();if(u<recallProb){grade='good';out.delayedGood++}else grade=u<recallProb+.15?'hard':'again';past.strength=grade==='good'?Math.min(30,past.strength*1.7):grade==='hard'?Math.max(.4,past.strength*.95):Math.max(.3,past.strength*.55);past.last=now;past.seen++}
 else known.set(src.key,{last:now,strength:1,seen:1});
 C.noteOpen(s,src,now);C.grade(s,src,grade,'i'+day+'-'+i,now,past?'delayed':'study');out.total++}
 out.unique=known.size;out.dueQueue=Object.values(s.records).filter(x=>C.reviewPriority(x,T0+30*C.DAY)>0).length;
 return out}
const trials=Array.from({length:8},(_,i)=>[simulation(1000+i,'adaptive'),simulation(1000+i,'weighted-uniform comparator')]);
const aggregate=policy=>{let a={policy};for(const key of Object.keys(trials[0][0]).filter(k=>k!=='policy'))a[key]=Math.round(trials.flat().filter(x=>x.policy===policy).reduce((sum,x)=>sum+x[key],0)/trials.length*10)/10;return a}
console.log(JSON.stringify({population,workload:'8 paired simulations · 600 draws each over 30 synthetic days, 100 initial synthetic items',model:'Synthetic exponential decay; simulated self-grades. Comparator is weighted uniform registry draw, not every legacy branch. Not an experimental finding about people.',adaptive:aggregate('adaptive'),comparator:aggregate('weighted-uniform comparator')},null,2))
