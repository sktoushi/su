const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,u=C.identify('https://example.invalid/lesson/1');
function fixture(){const s=C.newState();C.grade(s,u,'easy','seed',T,'legacy-explicit');const a=C.sanitizeState(s),b=C.sanitizeState(s);C.grade(a,u,'good','new-schedule',T+D,'delayed');C.grade(b,u,'good','later-assisted',T+2*D,'study');return{a,b}}
const fields=['due','interval','stability','ease','difficulty','rateScale','lastScheduleAt','lastScheduledGrade'];
test('later assisted review from an older device cannot roll back a newer genuine schedule',()=>{
 const {a,b}=fixture(),newerSchedule=a.records[u.key],laterObservation=b.records[u.key];assert(newerSchedule.lastScheduleAt>laterObservation.lastScheduleAt);assert(laterObservation.lastGradeAt>newerSchedule.lastGradeAt);
 for(const [x,y] of [[a,b],[b,a]]){const m=C.mergeBackup(x,C.backupState(y,false,T+3*D),T+3*D),r=m.records[u.key];for(const f of fields)assert.equal(r[f],newerSchedule[f],f);assert.equal(r.lastGradeAt,laterObservation.lastGradeAt);assert.equal(r.lastEvidence,'study');assert.equal(r.reviews,3);assert.equal(r.delayedAttempts,1);assert.deepEqual(C.mergeBackup(m,C.backupState(y,false,T+3*D),T+3*D),m);}
});
test('a genuinely newer schedule still wins regardless of import direction',()=>{
 const {a,b}=fixture();C.grade(b,u,'hard','latest-schedule',T+3*D,'delayed');const expected=b.records[u.key];
 for(const [x,y] of [[a,b],[b,a]]){const r=C.mergeBackup(x,C.backupState(y,false,T+4*D),T+4*D).records[u.key];for(const f of fields)assert.equal(r[f],expected[f],f)}
});
