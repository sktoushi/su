const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const src=C.identify('https://github.com/example/stash12/issues/1');
test('an unavailable mark does not replace actual exposure time or delay a later passive stage',()=>{
 const s=C.newState();for(const days of [40,39,36,29])C.noteOpen(s,src,T-days*D);const r=s.records[src.key],last=r.last,stage=r.passiveSpacedOpens;assert.equal(stage,4);
 assert(C.markUnavailable(s,src,T));assert.equal(r.last,last);assert.equal(r.passiveSpacedOpens,stage);assert.equal(r.lastAvailabilityAt,T);assert.equal(C.passiveRevisitEligible(r,s,T+D),false);assert.equal(C.passiveRevisitEligible(r,s,T+7*D),true);
});
test('retry clears only the explicit access block and never manufactures an opening, grade, or schedule',()=>{
 const s=C.newState();C.grade(s,src,'good','initial',T-D,'study');C.markUnavailable(s,src,T);const r=s.records[src.key],before=JSON.parse(JSON.stringify(r)),stats=JSON.stringify(s.stats),events=JSON.stringify(s.events);
 assert.deepEqual(C.blockedSources(s,T).items,[{key:src.key,family:src.family,blockedUntil:T+7*D,graded:true}]);
 assert.equal(C.retryUnavailable(s,src,T-1),false);assert(C.retryUnavailable(s,src,T+1));assert.equal(C.blockedSources(s,T+1).total,0);delete before.availabilityStreak;assert.deepEqual(r,{...before,blockedUntil:0,lastAvailabilityAt:T+1});assert.equal(JSON.stringify(s.stats),stats);assert.equal(JSON.stringify(s.events),events);
 assert.equal(C.noteOpen(s,src,T),null);assert.equal(C.grade(s,src,'good','old',T,'study'),null);
});
test('backup merge preserves newer access status independently of grade schedule in either direction',()=>{
 const core=C.newState();C.grade(core,src,'good','initial',T-D,'study');const blocked=C.sanitizeState(core);C.markUnavailable(blocked,src,T);
 for(const [a,b] of [[core,blocked],[blocked,core]])assert.equal(C.mergeBackup(a,C.backupState(b)).records[src.key].blockedUntil,T+7*D);
 const retry=C.sanitizeState(blocked);C.retryUnavailable(retry,src,T+1);
 for(const [a,b] of [[blocked,retry],[retry,blocked]]){const result=C.mergeBackup(a,C.backupState(b));assert.equal(result.records[src.key].blockedUntil,0);assert.equal(result.records[src.key].due,core.records[src.key].due);assert.equal(result.records[src.key].reviews,1)}
});
