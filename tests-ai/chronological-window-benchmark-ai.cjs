const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave67-before-engine.cjs')),t=1700000000000;
let newestLostBefore=0,newestLostAfter=0,cleanExact=0;
for(let trial=0;trial<200;trial++){
 const state=C.newState(),key='https://example.invalid/lesson/'+trial;
 for(let i=0;i<512;i++)state.events.push({id:'event'+i,key,at:t+i,grade:'good',evidence:'study'});
 assert.deepStrictEqual(B.sanitizeState(state),C.sanitizeState(state));cleanExact++;
 const target=state.events.at(-1);state.events=[target,...state.events.slice(0,-1),{id:'old',key,at:t-1,grade:'again',evidence:'study'}];
 if(!B.sanitizeState(state).events.some(e=>e.id===target.id))newestLostBefore++;
 if(!C.sanitizeState(state).events.some(e=>e.id===target.id))newestLostAfter++;
}
assert.equal(newestLostAfter,0);
console.log(JSON.stringify({fixtures:200,newestLostBefore,newestLostAfter,chronologicalControlsExactlyEqual:cleanExact},null,2));
