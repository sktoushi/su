const assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2])),T=1700000000000;
let oldWrong=0,newWrong=0,controls=0,validMutation=0;
for(let i=1;i<=1000;i++){const url='https://github.com/example/stash'+(i%20+1)+'/issues/'+i,src=B.identify(url),normal=B.newState();B.grade(normal,src,'good','seed-'+i,T,'study');assert.deepEqual(B.sanitizeState(normal),C.sanitizeState(normal));controls++;
 const raw=JSON.parse(JSON.stringify(normal));raw.records[url].family='example/incorrect';if(B.sanitizeState(raw).records[url].family!==src.family)oldWrong++;if(C.sanitizeState(raw).records[url].family!==src.family)newWrong++;
 const x=B.newState(),y=C.newState();B.noteOpen(x,src,T);C.noteOpen(y,src,T);B.grade(x,src,'good','g',T,'study');C.grade(y,src,'good','g',T,'study');assert.deepEqual(x,y);validMutation++;
}
const state=C.newState(C.EXPANDED_RECORDS),key='https://github.com/example/stash/issues/1',base=C.grade(state,C.identify(key),'good','seed',T,'study');
for(let i=2;i<=50000;i++){const key=i%100===0?'https://sktoushi.github.io/su/route-'+i+'.html':'https://github.com/example/stash/issues/'+i;state.records[key]={...base,key,url:key,family:C.identify(key).family,last:T-i,due:T+1000-i}};
const baselineMs=[],candidateMs=[];for(let i=0;i<6;i++){let a,b,t=performance.now(),m;if(i%2){b=C.sanitizeState(state,C.EXPANDED_RECORDS);m=performance.now();a=B.sanitizeState(state,B.EXPANDED_RECORDS);candidateMs.push(m-t);baselineMs.push(performance.now()-m)}else{a=B.sanitizeState(state,B.EXPANDED_RECORDS);m=performance.now();b=C.sanitizeState(state,C.EXPANDED_RECORDS);baselineMs.push(m-t);candidateMs.push(performance.now()-m)}assert.deepStrictEqual(a,b)}
const avg=a=>Math.round(a.reduce((s,x)=>s+x,0)/a.length*100)/100;
console.log(JSON.stringify({kind:'synthetic canonical source metadata repair; no actual user data or cognition measurement',oldWrong,newWrong,controls,validMutation,largeValid:{records:50000,exactTrials:6,baselineMeanMs:avg(baselineMs),candidateMeanMs:avg(candidateMs)}},null,2));
