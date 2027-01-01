const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
function fixture(scoped){const s=C.newState();for(let i=0;i<60;i++){const key='https://github.com/example/stash/issues/'+(i%15+1);s.events.push({id:'e'+i,key,at:T-i*1000,grade:'again',evidence:'delayed',routeVersion:3,predicted:.99,lagRatio:1,confidence:.9,rubric:1,...(scoped?{routeScoped:true}:{})})}return s}
test('scoped delayed evidence cannot change global calibration, curve fitting or adaptive route weight',()=>{
 const s=fixture(true),ordinary=fixture(false),cold=C.newState();
 assert.equal(C.calibration(s,T).factor,1);assert.equal(C.calibration(s,T).n,0);assert.equal(C.calibration(s,T).scopedExcluded,60);
 assert(C.calibration(ordinary,T).factor<1);assert.equal(C.forgettingCurve(s,T).n,0);assert.equal(C.routeEvidence(s,T)[2].scoped,60);assert.deepEqual(C.versionWeights(11,s,T),C.versionWeights(11,cold,T));
 assert.equal(C.selfCalibration(s,T).n,60);assert.equal(C.comprehensionEvidence(s,T).n,60);
});
test('scoped recall updates its own schedule and survives exact backup without altering global samples',()=>{
 const s=C.newState(),src=C.identify('https://github.com/example/stash/issues/1');C.grade(s,src,'good','seed',T-D,'study');
 const before=s.records[src.key].reviews,r=C.grade(s,src,'good','manual',T,'delayed',{routeScoped:true,routeVersion:3,confidence:.9,rubric:7});assert.equal(r.reviews,before+1);assert.equal(r.delayedAttempts,1);assert.equal(s.stats.delayedSuccesses,1);assert.equal(C.calibration(s,T).n,0);
 const restored=C.mergeBackup(C.newState(),C.backupState(s,true));assert.equal(restored.events.find(e=>e.id==='manual').routeScoped,true);assert.equal(restored.records[src.key].reviews,r.reviews);
});
