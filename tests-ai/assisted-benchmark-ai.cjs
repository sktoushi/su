// A paired schedule-invariant check, not a human memory simulation.
const candidate=require('../common/srs-engine-ai.js'),baseline=require('./baseline-v16-engine-ai.cjs');
const dueAhead=6*60*60000;
function scenario(C){
 const D=C.DAY,T=Date.UTC(2027,0,1),s=C.newState(),expect=new Map();let compressed=0,postponed=0,unchanged=0,earlierWeak=0,lateWeak=0;
 for(let i=0;i<100;i++){
  const src=C.identify('https://github.com/example/fixture/issues/'+(i+1)),first=T-i%3*D;
  let r=C.grade(s,src,'easy','first-'+i,first,'study');
  // Some already-reviewed records with longer schedules; every source is invented.
  for(let j=0;j<4;j++){const at=r.due+C.MINUTE;r=C.grade(s,src,'easy','delay-'+i+'-'+j,at,'delayed');}
  expect.set(src.key,{due:r.due,stability:r.stability,anchor:r.lastGradeAt});
 }
 const originalDelayed=s.stats.delayedAttempts;let due24Before=0,due24After=0;
 for(const [key,prev] of expect){
  const r=s.records[key],source=C.identify(key),now=prev.anchor+Math.min(dueAhead,Math.floor((prev.due-prev.anchor)/2));
  if(prev.due<=now+D)due24Before++;
  const updated=C.grade(s,source,'good','study-'+key,now,'study');
  if(updated.due<prev.due)compressed++;else if(updated.due>prev.due)postponed++;else unchanged++;
  if(updated.due<=now+D)due24After++;
 }
 for(let i=0;i<20;i++){
  const key='https://github.com/example/fixture/issues/'+(1001+i),src=C.identify(key),n=T+60*D+i*C.MINUTE,r=C.grade(s,src,'again','weak-'+i,n,'study'),priorDue=r.due;
  C.grade(s,src,'hard','weak-check-'+i,n+C.MINUTE,'study'); if(r.due>priorDue)lateWeak++;else if(r.due<=priorDue)earlierWeak++;
 }
 return {recordCount:100,compressed,postponed,unchanged,dueWithin24hBefore:due24Before,dueWithin24hAfter:due24After,weakReviewPostponed:lateWeak,weakReviewUnchangedOrEarlier:earlierWeak,delayedEvidenceAdded:s.stats.delayedAttempts-originalDelayed};
}
console.log(JSON.stringify({baseline:scenario(baseline),candidate:scenario(candidate)},null,2));
