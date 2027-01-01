const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave68-before-engine.cjs')),T=1700000000000;
let oldFalseDelayed=0,newFalseDelayed=0,controlExact=0,oldSiblingDue=0,newSiblingDue=0;
for(let i=0;i<1000;i++){
 const base='https://github.com/example/stash12/issues/'+(i+1);
 function run(E,related){
  const s=E.newState(),child=E.identify(base+'#issuecomment-123'),source=E.identify(related?base:'https://github.com/example/stash12/issues/'+(i+1001));
  E.grade(s,child,'good','seed',T-2*E.DAY,'study');E.noteOpen(s,source,T-E.MINUTE);
  const due=E.ordinaryDueEligible(s,s.records[child.key],T);
  E.grade(s,child,'good','attempt',T,'delayed',{recallAt:T});return{s,due};
 }
 const a=run(B,true),b=run(C,true),x=run(B,false),y=run(C,false);oldFalseDelayed+=a.s.stats.delayedAttempts;newFalseDelayed+=b.s.stats.delayedAttempts;oldSiblingDue+=Number(a.due);newSiblingDue+=Number(b.due);assert.deepStrictEqual(x,y);controlExact++;
}
assert.equal(newFalseDelayed,0);assert.equal(newSiblingDue,0);
console.log(JSON.stringify({relatedPageCases:1000,oldFalseDelayed,newFalseDelayed,oldSiblingDue,newSiblingDue,unrelatedControlsExact:controlExact},null,2));
