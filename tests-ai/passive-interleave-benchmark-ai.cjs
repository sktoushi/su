const assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),B=require(require('node:path').resolve(process.argv[2]||'../wave81-baseline.cjs')),T=1700000000000,D=C.DAY;
const s=C.newState();for(let f=1;f<=3;f++)for(let i=1;i<=60;i++)C.noteOpen(s,C.identify('https://github.com/example/stash'+f+'/issues/'+i),T-3*D);
s.recent=[];for(let i=61;i<=68;i++)C.noteOpen(s,C.identify('https://github.com/example/stash1/issues/'+i),T);
const records=Object.values(s.records),before=JSON.stringify(s),counts={old:{},next:{}};
const roll=(E,seed,state=s)=>{let i=0;return E.pickPassiveRevisit(records,state,()=>1,()=>i++===0?0:((seed*499)%12001)/12001,T)};
for(let i=0;i<12000;i++)for(const [E,k] of [[B,'old'],[C,'next']]){const r=roll(E,i);counts[k][r.family]=(counts[k][r.family]||0)+1}
let controls=0;const cold={...s,recent:[]};for(let i=0;i<1000;i++){assert.equal(roll(B,i,cold).key,roll(C,i,cold).key);controls++}assert.equal(JSON.stringify(s),before);
console.log(JSON.stringify({draws:12000,counts,unconcentratedControlsExact:controls,stateUnchanged:true},null,2));
