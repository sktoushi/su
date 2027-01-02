const path=require('node:path'),assert=require('node:assert/strict'),A=require(path.resolve(process.argv[2])),B=require('../common/srs-engine-ai.js'),T=1700000000000,D=A.DAY,root='https://example.invalid/lesson/';
let old=0,repaired=0,controls=0,dates=0;
for(let i=0;i<1000;i++){
 const u=A.identify(root+i),a=A.newState(),b=A.newState(),n=2+i%9;
 for(let j=0;j<n;j++)A.grade(a,u,j%3===0?'again':'good','left'+j,T-(n-j+2)*D,j?'delayed':'study');
 A.grade(b,u,'good','right',T-D,'study');
 const ba=A.backupState(b,false,T),orig=a.records[u.key],expected=[n+1,orig.delayedAttempts,orig.delayedSuccesses,orig.studyChecks+1];
 for(const [E,k] of [[A,'old'],[B,'new']]){
  const m=E.mergeBackup(a,ba,T),r=m.records[u.key],actual=[r.reviews,r.delayedAttempts,r.delayedSuccesses,r.studyChecks];
  if(JSON.stringify(actual)===JSON.stringify(expected)){if(k==='old')old++;else repaired++}
  if(k==='new'&&r.due===b.records[u.key].due)dates++;
 }
 const same=B.mergeBackup(a,B.backupState(a,false,T),T);const r=same.records[u.key];
 if(r.reviews===orig.reviews&&r.delayedAttempts===orig.delayedAttempts&&r.delayedSuccesses===orig.delayedSuccesses&&r.studyChecks===orig.studyChecks)controls++;
}
assert.equal(repaired,1000);assert.equal(dates,1000);assert.equal(controls,1000);
console.log(JSON.stringify({cases:1000,oldPreservedAll:old,candidatePreservedAll:repaired,newestSchedulesPreserved:dates,selfImportControls:controls},null,2))
