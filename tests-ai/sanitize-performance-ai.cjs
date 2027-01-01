const assert=require('node:assert/strict'),path=require('path'),{performance}=require('perf_hooks'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave75-before-engine.cjs')),T=1700000000000;
const raw=C.newState(C.EXPANDED_RECORDS),source=C.identify('https://github.com/example/stash/issues/1'),r=C.grade(raw,source,'good','seed',T,'study');
for(let i=2;i<=50000;i++){const key=i%100===0?'https://sktoushi.github.io/su/route-'+i+'.html':'https://github.com/example/stash/issues/'+i;raw.records[key]={...r,key,url:key,last:T-i,due:T+1000-i,exposures:i%4,topic:'fixture',lastAvailabilityAt:T-i,blockedUntil:i%4===0?T+10000:0}}
for(let i=0;i<511;i++){const key='https://github.com/example/stash/issues/'+(i+1);raw.events.push({id:'fixture'+i,key,at:T-i,evidence:'study',grade:'good'})}
raw.records['https://example.invalid/?token=synthetic']={...r};raw.records['not-canonical']={...r};raw.records['https://example.invalid/bad']={...r,due:NaN};
const before=JSON.stringify(raw),old=[],next=[];
for(let i=0;i<8;i++){let a,b,start,mid;if(i%2===0){start=performance.now();a=B.sanitizeState(raw,B.EXPANDED_RECORDS);mid=performance.now();b=C.sanitizeState(raw,C.EXPANDED_RECORDS);old.push(mid-start);next.push(performance.now()-mid)}else{start=performance.now();b=C.sanitizeState(raw,C.EXPANDED_RECORDS);mid=performance.now();a=B.sanitizeState(raw,B.EXPANDED_RECORDS);next.push(mid-start);old.push(performance.now()-mid)}assert.deepStrictEqual(a,b)}
assert.equal(JSON.stringify(raw),before);const mean=x=>Math.round(x.reduce((s,n)=>s+n,0)/x.length*100)/100;
console.log(JSON.stringify({records:50000,invalidExtraRecords:3,retainedEvents:512,pairedExact:8,rawStateUnchanged:true,meanBeforeMs:mean(old),meanAfterMs:mean(next)},null,2));
