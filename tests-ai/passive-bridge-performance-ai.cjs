const assert=require('node:assert/strict'),path=require('path'),{performance}=require('perf_hooks'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave74-before-engine.cjs')),T=1700000000000,D=C.DAY;
const s=C.newState(C.EXPANDED_RECORDS),first=C.identify('https://github.com/example/stash1/issues/1'),target=C.identify('https://github.com/example/stash2/issues/1');
C.noteOpen(s,first,T-10*D);C.noteOpen(s,first,T-5*D);C.noteOpen(s,target,T-2*D);
const r=s.records[first.key];for(let i=2;i<=49999;i++){const key='https://github.com/example/stash1/issues/'+i;s.records[key]={...r,key,url:key}}
s.presentationTimes=Array.from({length:32},(_,i)=>({key:'https://github.com/example/stash1/issues/'+(i+2),at:T-C.MINUTE}));
s.skipTimes=Array.from({length:32},(_,i)=>({key:'https://github.com/example/stash1/issues/'+(i+34),at:T-C.MINUTE}));
const before=JSON.stringify(s),sample=(E,i)=>{let n=0;return E.passiveComparisonBridge(s,target,T,()=>n++===0?0:((i*97)%1009)/1009)};
for(let i=0;i<2;i++){sample(C,i);sample(B,i)}
const old=[],next=[];for(let i=0;i<20;i++){const start=performance.now(),x=sample(B,i);old.push(performance.now()-start);const mid=performance.now(),y=sample(C,i);next.push(performance.now()-mid);assert.deepStrictEqual(x,y)}
assert.equal(JSON.stringify(s),before);const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
console.log(JSON.stringify({syntheticRecords:Object.keys(s.records).length,pairedSelections:20,pairedExactlyEqual:20,stateUnchanged:true,meanBeforeMs:Math.round(mean(old)*100)/100,meanAfterMs:Math.round(mean(next)*100)/100},null,2));
