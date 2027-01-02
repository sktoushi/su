const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,M=C.MINUTE,src=C.identify('https://example.invalid/study/1');
function fixture(){const s=C.newState();C.grade(s,src,'easy','seed',T,'legacy-explicit');return s}
test('future record clocks, observed receipts and route draws fail before any live state mutation',()=>{
 const s=fixture(),before=JSON.stringify(s);for(const mode of ['last','lastGradeAt','lastScheduleAt','lastAvailabilityAt','lastDelayedRubricAt','personal','event','observedAt','presentation','route']){
  const b=C.backupState(fixture(),true,T),r=b.state.records[src.key];
  if(mode==='personal')r.personalEditedAt.cue=T+D;
  else if(mode==='event')b.state.events[0].at=T+D;
  else if(mode==='observedAt')b.state.events[0].observedAt=T+D;
  else if(mode==='presentation')b.state.presentationTimes.push({key:src.key,at:T+D});
  else if(mode==='route')b.state.routeDraws.push({id:'future',at:T+D,max:11,version:1});
  else r[mode]=T+D;
  assert.throws(()=>C.mergeBackup(s,b,T),/future-dated observations/,mode);assert.equal(JSON.stringify(s),before);
 }
});
test('future due, future availability expiration and modest clock skew are not mistaken for future observations',()=>{
 const s=fixture(),b=C.backupState(s,true,T);
 b.state.records[src.key].blockedUntil=T+7*D;b.state.records[src.key].lastAvailabilityAt=T+M;
 const m=C.mergeBackup(s,b,T+M);assert.equal(m.records[src.key].due,s.records[src.key].due);assert.equal(m.records[src.key].blockedUntil,T+7*D);
 const skew=C.backupState(s,true,T);skew.state.records[src.key].last=T+5*M;assert.equal(C.mergeBackup(s,skew,T).records[src.key].last,T+5*M);
});
test('malformed null record map is rejected explicitly',()=>{const s=fixture();assert.throws(()=>C.mergeBackup(s,{schema:'srs-ai-learning-backup-v1',state:{version:C.VERSION,records:null}},T),/Unrecognized SRS backup format/)});
