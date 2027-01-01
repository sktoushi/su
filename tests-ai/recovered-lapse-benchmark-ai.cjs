const C=require('../common/srs-engine-ai.js'),assert=require('node:assert/strict'),path=require('node:path'),B=require(path.resolve(process.argv[2])),T=1700000000000,D=C.DAY;
function random(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function fixture(engine,scenario){const s=engine.newState(),records=[];
 for(let i=0;i<120;i++){
  const group=i<40?'recovered':i<80?'currently struggling':'ordinary',key='https://example.invalid/lesson/'+i;
  const grade=group==='currently struggling'?'hard':'good',lapses=group==='ordinary'?0:8;
  records.push({key,group,family:'fixture',reviews:20,lapses,interval:D,stability:D,due:T-(scenario==='debt'?4*D:0),blockedUntil:0,lastGrade:grade,lastScheduledGrade:grade,lastGradeAt:T-(scenario==='debt'?5*D:D),last:T-5*D});
  if(group==='recovered'&&scenario!=='no qualifying evidence')for(let j=0;j<3;j++)s.events.push({id:i+'-'+j,key,at:T-(5+j*2)*D,grade:'good',evidence:'delayed'});
 }
 return {s,records};
}
function run(E,scenario){let result={recovered:0,'currently struggling':0,ordinary:0},modes={timely:0,debt:0,recovery:0},choices=[];
 for(let i=0;i<60;i++){const {s,records}=fixture(E,scenario),rng=random(19383+i);for(let j=0;j<200;j++){const p=E.selectDue(records,s,T,rng);assert(p&&p.record.due<=T);choices.push(p.record.key);result[p.record.group]++;modes[p.mode]++}}
 return{results:result,modes,choices}
}
const scenarios=['timely','debt','no qualifying evidence'],results=scenarios.map(scenario=>{const base=run(B,scenario),candidate=run(C,scenario);assert.deepEqual(base.modes,candidate.modes);if(scenario==='no qualifying evidence')assert.deepEqual(base.choices,candidate.choices);else assert(candidate.results['currently struggling']>base.results['currently struggling']);return{scenario,draws:base.choices.length,baseline:base.results,candidate:candidate.results,samePoolAllocation:true,exactUnchanged:base.choices.every((x,i)=>x===candidate.choices[i])}});
console.log(JSON.stringify({kind:'synthetic allocation, not retention improvement',results},null,2));
