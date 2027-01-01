const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave69-before-engine.cjs')),T=1700000000000;
const id=(E,f,i)=>E.identify('https://github.com/example/stash'+f+'/issues/'+i);
function rng(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function run(E,seed,passive,history=true){const s=E.newState(),anchors=Array.from({length:12},(_,i)=>id(E,1,i+1)),r=rng(seed);
 for(const a of anchors){if(passive){E.noteOpen(s,a,T-10*E.DAY);E.noteOpen(s,a,T-5*E.DAY)}else{E.grade(s,a,'good','seed'+a.key,T-10*E.DAY,'study');E.grade(s,a,'good','recall'+a.key,T-5*E.DAY,'delayed')}}
 const counts=new Map();for(let i=0;i<24;i++){const target=id(E,2,i+1);if(passive)E.noteOpen(s,target,T-2*E.DAY);let n=0;const result=(passive?E.passiveComparisonBridge:E.discoveryBridge)(s,target,T+i*1000,()=>n++===0?0:r());assert(result);counts.set(result.anchorKey,(counts.get(result.anchorKey)||0)+1);if(history)assert(E.noteAssociationPair(s,result.anchorKey,target.key,T+i*1000))}
 return {distinct:counts.size,max:Math.max(...counts.values()),concentration:[...counts.values()].reduce((v,n)=>v+(n/24)**2,0)};
}
let controls=0;const rows=[];
for(const passive of [true,false]){const totals={old:{distinct:0,max:0,concentration:0},next:{distinct:0,max:0,concentration:0}};for(let seed=1;seed<=100;seed++){const a=run(B,seed,passive),b=run(C,seed,passive);for(const k of Object.keys(a)){totals.old[k]+=a[k]/100;totals.next[k]+=b[k]/100}if(seed<=10){assert.deepStrictEqual(run(B,seed,passive,false),run(C,seed,passive,false));controls++}}rows.push({mode:passive?'passive':'older-graded',...totals})}
console.log(JSON.stringify({seedsPerMode:100,comparisonsPerSeed:24,controlsExact:controls,rows},null,2));
