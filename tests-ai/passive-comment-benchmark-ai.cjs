const assert=require('node:assert/strict'),path=require('node:path'),B=require(path.resolve(process.argv[2])),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
function rng(s){return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32)}
const config={repositories:{stash12:{username:'example',issueStartNumber:1,issueEndNumber:100,probabilityBooster:1}}},root='https://github.com/example/stash12/issues/',n=10000;
const result={draws:n,baselineCommentRevisits:0,candidateCommentRevisits:0,unrelatedControlsExact:0,forcedControlsExact:0,invalidChoices:0};
function state(E,comment){const s=E.newState();for(let i=1;i<=20;i++)E.noteOpen(s,E.identify(root+i+(comment?'#issuecomment-'+i:'')),T-8*D+i);return s}
const a=state(B,true),b=state(C,true),x=state(B,false),y=state(C,false);
for(let i=0;i<n;i++){
 const p=B.pickRegistry(config,'repositories',a,{association:true},rng(i+11111),T),q=C.pickRegistry(config,'repositories',b,{association:true},rng(i+11111),T);
 result.baselineCommentRevisits+=Number(p.reason==='passive-revisit'&&p.key.includes('#'));result.candidateCommentRevisits+=Number(q.reason==='passive-revisit'&&q.key.includes('#'));
 result.invalidChoices+=Number(!C.contains(C.rangeList(config),q.key));
 assert.deepStrictEqual(B.pickRegistry(config,'repositories',x,{association:true},rng(i+11111),T),C.pickRegistry(config,'repositories',y,{association:true},rng(i+11111),T));result.unrelatedControlsExact++;
 assert.deepStrictEqual(B.pickRegistry(config,'repositories',a,{},rng(i+11111),T),C.pickRegistry(config,'repositories',b,{},rng(i+11111),T));result.forcedControlsExact++;
}
assert.equal(result.invalidChoices,0);assert.equal(result.baselineCommentRevisits,0);assert(result.candidateCommentRevisits>500&&result.candidateCommentRevisits<1700);console.log(JSON.stringify(result,null,2))
