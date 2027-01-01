// Synthetic exercise-pair diversity. Does not measure real insight quality.
const C=require('../common/srs-engine-ai.js'),I=require('../common/srs-insight-ai.js'),t=1700000000000;
const seeds=Array.from({length:40},(_,i)=>6100+i),scenarios=[{count:8,topics:2,draws:60},{count:30,topics:6,draws:60},{count:120,topics:12,draws:60}];
function setup(n,topics){const s=C.newState();for(let i=0;i<n;i++){const src=C.identify('https://example.invalid/concept/'+i),r=C.grade(s,src,'good','fixture-'+i,t,'study');r.cue='Synthetic cue '+i;r.topic='topic-'+(i%topics)}return s}
function run(scenario,seed,modern){const s=setup(scenario.count,scenario.topics),rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296,recent=[],pairs=new Set(),sources=new Set();let repeats=0,invalid=0;
 for(let i=0;i<scenario.draws;i++){const p=modern?I.choosePair(s,{mode:'transfer',recentPairs:recent},rng,t+C.DAY):C.connectionPair(s,'transfer',rng,t+C.DAY);if(!p||p.first.topic===p.second.topic||p.first.key===p.second.key){invalid++;continue}const key=JSON.stringify([p.first.key,p.second.key].sort());if(recent.includes(key))repeats++;pairs.add(key);sources.add(p.first.key);sources.add(p.second.key);recent.push(key);if(recent.length>12)recent.shift()}
 return {distinctPairs:pairs.size,sources:sources.size,repeatWithinLast12:repeats,invalid};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((a,x)=>a+x[k],0)/rows.length*100)/100]));
console.log(JSON.stringify({kind:'synthetic pair diversity; no human insight quality measured',seeds,results:scenarios.map(scenario=>({scenario,previous:avg(seeds.map(seed=>run(scenario,seed,false))),newLab:avg(seeds.map(seed=>run(scenario,seed,true)))}))},null,2));
