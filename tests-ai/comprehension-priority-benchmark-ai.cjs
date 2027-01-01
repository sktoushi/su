const C=require('../common/srs-engine-ai.js'),assert=require('node:assert/strict'),path=require('node:path'),B=require(path.resolve(process.argv[2])),T=1700000000000,D=C.DAY;
function random(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function fixture(E,scenario){let s=E.newState(),records=[];
 for(let i=0;i<120;i++){
 const group=['all assessed','one gap','three gaps','unknown'][Math.floor(i/30)],key='https://example.invalid/lesson/'+i,rubric=[7,3,0,null][Math.floor(i/30)],at=T-5*D;
 const r={key,group,lastGrade:'good',lastScheduledGrade:'good',reviews:4,lapses:0,interval:D,stability:D,due:T-(scenario==='debt'?4*D:0),lastGradeAt:at,lastDelayedRubricAt:at,lastDelayedRubric:rubric,lastEvidence:scenario==='assisted only'?'study':'delayed',last:at,blockedUntil:0};
 s.records[key]=r;records.push(r);
 if(scenario!=='no assessment')s.events.push({id:'event'+i,key,at,grade:'good',evidence:r.lastEvidence,rubric,routeForced:scenario==='forced only'});
 }
 return{s,records}
}
function run(E,scenario){const counts={'all assessed':0,'one gap':0,'three gaps':0,unknown:0},modes={timely:0,debt:0,recovery:0},choices=[];
 for(let i=0;i<50;i++){const rng=random(187234+i),{s,records}=fixture(E,scenario);for(let j=0;j<200;j++){const p=E.selectDue(records,s,T,rng);assert(p&&p.record.due<=T);counts[p.record.group]++;modes[p.mode]++;choices.push(p.record.key)}}
 return{counts,modes,choices}
}
const results=['timely','debt','no assessment','assisted only','forced only'].map(scenario=>{const b=run(B,scenario),c=run(C,scenario);assert.deepEqual(b.modes,c.modes);if(['timely','debt'].includes(scenario)){assert(c.counts['three gaps']>b.counts['three gaps']);assert(c.counts['three gaps']>c.counts['one gap']);}else assert.deepEqual(b.choices,c.choices);return{scenario,draws:c.choices.length,baseline:b.counts,candidate:c.counts,samePoolAllocation:true,exactUnchanged:b.choices.every((x,i)=>x===c.choices[i])}});
console.log(JSON.stringify({kind:'synthetic review allocation; self-report is not measured learning outcome',results},null,2));
