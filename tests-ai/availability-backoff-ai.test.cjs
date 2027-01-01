const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const src=C.identify('https://github.com/example/stash12/issues/1');
test('new unavailable reports only escalate after an existing hold expires; bound at 28 days',()=>{
 const s=C.newState();C.markUnavailable(s,src,T);let r=s.records[src.key];assert.equal(r.blockedUntil,T+7*D);assert.equal(r.availabilityStreak,1);
 C.markUnavailable(s,src,T+D);assert.equal(r.blockedUntil,T+7*D);assert.equal(r.availabilityStreak,1);
 C.markUnavailable(s,src,T+7*D);assert.equal(r.blockedUntil,T+21*D);assert.equal(r.availabilityStreak,2);
 C.markUnavailable(s,src,T+21*D);assert.equal(r.blockedUntil,T+49*D);assert.equal(r.availabilityStreak,3);
 C.markUnavailable(s,src,T+49*D);assert.equal(r.blockedUntil,T+77*D);assert.equal(r.availabilityStreak,3);
 assert.equal(r.reviews,0);assert.equal(r.exposures,0);
});
test('manual retry, valid grade and stale prior report restore first-hold duration',()=>{
 for(const kind of ['retry','grade','stale']){
 const s=C.newState();C.markUnavailable(s,src,T);C.markUnavailable(s,src,T+7*D);
 if(kind==='retry')assert(C.retryUnavailable(s,src,T+8*D));else if(kind==='grade')assert(C.grade(s,src,'good','accessible',T+8*D,'study'));
 const now=kind==='stale'?T+100*D:T+9*D;assert(C.markUnavailable(s,src,now));assert.equal(s.records[src.key].availabilityStreak,1);assert.equal(s.records[src.key].blockedUntil,now+7*D,kind)}
});
test('bounded availability stage survives backup; newer explicit retry does not resurrect it',()=>{
 const s=C.newState();C.markUnavailable(s,src,T);C.markUnavailable(s,src,T+7*D);
 const r=C.mergeBackup(C.newState(),C.backupState(s));assert.equal(r.records[src.key].availabilityStreak,2);
 const after=C.sanitizeState(r);C.retryUnavailable(after,src,T+8*D);const merged=C.mergeBackup(r,C.backupState(after));assert.equal(merged.records[src.key].blockedUntil,0);assert.equal(merged.records[src.key].availabilityStreak,undefined);
});
