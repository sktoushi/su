const {performance}=require('node:perf_hooks'),path=require('node:path'),assert=require('node:assert/strict'),B=require(path.resolve(process.argv[2])),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const n=C.EXPANDED_RECORDS,root='https://github.com/example/stash/issues/';
function fixture(){const s=C.newState(n),base={last:T-2*D,due:T-2*D,lastGradeAt:0,lastScheduleAt:0,interval:0,reviews:0,exposures:1,passiveSpacedOpens:1,blockedUntil:0,family:'example/stash'};for(let i=n;i>=1;i--){const key=root+i;s.records[key]={...base,key,url:key,last:T-2*D+(Math.imul(i,2654435761)>>>0)%1000,...(i%5===0?{reviews:1}:i%5===1?{exposures:2,passiveSpacedOpens:2}:i%5===2?{blockedUntil:T+D+i}: {})}}return s}
const a=fixture(),b=fixture(),N=80,oldMs=[],newMs=[];let equal=0;
function step(E,s,i){const u=E.identify(root+(n+i+1)),t=performance.now(),r=E.noteOpen(s,u,T+i);assert(r);return performance.now()-t}
for(let i=0;i<N;i++){if(i%2){newMs.push(step(C,b,i));oldMs.push(step(B,a,i))}else{oldMs.push(step(B,a,i));newMs.push(step(C,b,i))}assert.equal(a._pruned.at(-1),b._pruned.at(-1));equal++}
assert.deepStrictEqual(a,b);
const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)],avg=x=>x.reduce((a,b)=>a+b,0)/x.length;
console.log(JSON.stringify({records:n,pairedInsertions:N,identicalEvictions:equal,exactFinalState:true,baselineMeanMs:+avg(oldMs).toFixed(2),candidateMeanMs:+avg(newMs).toFixed(2),baselineMedianMs:+median(oldMs).toFixed(2),candidateMedianMs:+median(newMs).toFixed(2)},null,2));
