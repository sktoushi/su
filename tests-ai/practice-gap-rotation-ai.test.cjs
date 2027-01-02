const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js');
const n=1700000000000,source=C.identify('https://example.invalid/practice/fixture');
test('persistent multi-gap observations rotate mental practice rather than starve later dimensions',()=>{
 const s=C.newState();let r=C.grade(s,source,'good','initial',n,'study',{rubric:0});
 const seen=[];
 for(let i=0;i<6;i++){
  const plan=C.practicePlan(source,r);
  seen.push(plan.id);
  r=C.grade(s,source,'good','grade-'+i,n+(i+1)*C.DAY,'delayed',{rubric:0});
  r.lastPractice=plan.id;
 }
 assert.deepEqual(seen,['reconstruct','transfer','boundary','reconstruct','transfer','boundary']);
});
test('rotation respects independent flags after assisted full explanation and does not reintroduce resolved gaps',()=>{
 const r={reviews:4,lastGrade:'good',lastScheduledGrade:'good',lastDelayedRubric:0,lastRubric:7,lastPractice:'reconstruct'};
 assert.equal(C.practicePlan(source,r).id,'transfer');
 assert.equal(C.practicePlan(source,{...r,lastDelayedRubric:1,lastPractice:'transfer'}).id,'boundary');
 assert.equal(C.practicePlan(source,{...r,lastDelayedRubric:3,lastPractice:'boundary'}).id,'boundary');
});
test('rotation retains failure recovery, override, unknown rubric, single gap and normal language semantics',()=>{
 const r={reviews:4,lastGrade:'good',lastScheduledGrade:'again',lastRubric:0,lastPractice:'reconstruct'};
 assert.equal(C.practicePlan(source,r).id,'reconstruct');
 assert.equal(C.practicePlan(source,{...r,lastScheduledGrade:'hard'}).id,'contrast');
 assert.equal(C.practicePlan(source,{...r,lastScheduledGrade:'good'},'teach').id,'teach');
 assert.equal(C.practicePlan(source,{...r,lastScheduledGrade:'good',lastRubric:3}).id,'boundary');
 assert(['transfer','contrast','teach'].includes(C.practicePlan(source,{...r,lastScheduledGrade:'good',lastRubric:null}).id));
 assert.equal(C.practicePlan({...source,kind:'language'},{...r,lastScheduledGrade:'good'}).id,'language');
});
