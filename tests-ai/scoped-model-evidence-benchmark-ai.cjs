const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave80-before-engine.cjs')),T=1700000000000;
let beforeAdjust=0,afterAdjust=0,beforeRoute=0,afterRoute=0,ordinaryExact=0;
for(let i=0;i<200;i++){
 const s=C.newState();
 for(let j=0;j<60;j++){const key='https://github.com/example/stash/issues/'+(i*100+j%15+1);s.events.push({key,id:'e'+j,at:T-j*1000,evidence:'delayed',grade:'again',predicted:.99,routeVersion:3,lagRatio:1,routeScoped:true})}
 const cold=C.newState();beforeAdjust+=Number(B.calibration(s,T).factor!==1);afterAdjust+=Number(C.calibration(s,T).factor!==1);beforeRoute+=Number(B.versionWeights(s.recentVersions.length||11,s,T)[2].weight!==B.versionWeights(11,cold,T)[2].weight);afterRoute+=Number(C.versionWeights(11,s,T)[2].weight!==C.versionWeights(11,cold,T)[2].weight);
 const ordinary={...s,events:s.events.map(e=>{const {routeScoped,...rest}=e;return rest})};for(const f of ['calibration','forgettingCurve','routeEvidence','versionWeights']){if(f==='versionWeights')assert.deepStrictEqual(B[f](11,ordinary,T),C[f](11,ordinary,T));else assert.deepStrictEqual(B[f](ordinary,T),C[f](ordinary,T))}ordinaryExact++;
}
assert.equal(afterAdjust,0);assert.equal(afterRoute,0);
console.log(JSON.stringify({scopedFixtureCount:200,eventsPerFixture:60,globalAdjustmentBefore:beforeAdjust,globalAdjustmentAfter:afterAdjust,routeWeightAdjustmentBefore:beforeRoute,routeWeightAdjustmentAfter:afterRoute,ordinaryControlsExact:ordinaryExact},null,2));
