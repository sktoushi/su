const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,u=C.identify('https://example.invalid/lesson/1');
function histories(){const a=C.newState(),b=C.newState();C.grade(a,u,'good','one',T-3*D,'study');C.grade(a,u,'good','two',T-2*D,'delayed');C.grade(a,u,'again','three',T-D,'delayed');C.grade(b,u,'hard','four',T,'study');return{a,b}}
test('divergent backup histories preserve witnessed unique review counts while keeping the newer schedule',()=>{
 const {a,b}=histories(),backup=C.backupState(b,false,T+1),m=C.mergeBackup(a,backup,T+1),r=m.records[u.key],n=b.records[u.key];
 assert.equal(r.reviews,4);assert.equal(r.delayedAttempts,2);assert.equal(r.delayedSuccesses,1);assert.equal(r.studyChecks,2);assert.equal(r.lapses,1);
 for(const k of ['due','interval','stability','ease','difficulty','lastGradeAt','lastScheduledGrade'])assert.equal(r[k],n[k]);
 assert.equal(m.events.length,4);assert.deepEqual(C.mergeBackup(m,backup,T+1),m);
});
test('overlapping receipt IDs are never summed; independent events are counted as lower bounds',()=>{
 const {a}=histories(),b=C.sanitizeState(a,C.MAX_RECORDS,T);
 C.grade(b,u,'hard','four',T,'study');const m=C.mergeBackup(a,C.backupState(b,false,T+1),T+1);
 assert.equal(m.records[u.key].reviews,4);assert.equal(m.records[u.key].delayedAttempts,2);assert.equal(m.events.length,4);
});
test('after-last-grade event cannot raise per-record counts during backup merge',()=>{
 const {a,b}=histories();b.events.push({...b.events[0],id:'after-last-grade',at:T+1000});const r=C.mergeBackup(a,C.backupState(b,false,T+2000),T+2000).records[u.key];
 assert.equal(r.reviews,4);assert.equal(r.studyChecks,2);
});
