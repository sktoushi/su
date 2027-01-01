// Synthetic mechanism check, not a human recall or cognition experiment.
const C=require('../common/srs-engine-ai.js'),assert=require('node:assert/strict');
const T=1700000000000,N=40,M=120;
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const cfg={repositories:Object.fromEntries(Array.from({length:5},(_,i)=>['stash'+(i+1),{username:'example',issueStartNumber:1,issueEndNumber:300}]))};
function run(seed){const s=C.newState(),pick=rand(seed),prompt=rand(seed^0x8465),before=[],after=[];let n=0,eligible=0,hints=0,invalid=0;
 for(let i=0;i<M;i++){const now=T+i*20*C.MINUTE,p=C.pickRegistry(cfg,'repositories',s,{association:true},pick,now);if(!p)continue;const src=C.identify(p.url),prior=s.records[src.key],eligibleHint=p.reason==='new-or-ungraded'?C.discoveryBridge(s,src,now,()=>0):null;
  const beforeState=JSON.stringify(s);before.push(src.key);const hint=p.reason==='new-or-ungraded'?C.discoveryBridge(s,src,now,prompt):null;after.push(src.key);assert.equal(JSON.stringify(s),beforeState);
  if(eligibleHint)eligible++;if(hint){hints++;if(!eligibleHint||hint.anchorKey===src.key||hint.anchorKey!==eligibleHint.anchorKey)invalid++}
  C.notePresented(s,src,now);C.noteOpen(s,src,now);C.grade(s,src,i%6===0?'again':'good','grade-'+i,now,prior?.reviews?'delayed':'study');n++;
 }assert.deepEqual(after,before);return {n,eligible,hints,invalid}}
const rows=Array.from({length:N},(_,i)=>run(5200+i)),total=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((a,b)=>a+b[k],0)]));
console.log(JSON.stringify({kind:'synthetic destination invariance and prompt cadence; no demonstrated human learning gain',seeds:N,drawsPerSeed:M,...total,eligibleHintFraction:total.hints/total.eligible,allDestinationsIdentical:true},null,2));
