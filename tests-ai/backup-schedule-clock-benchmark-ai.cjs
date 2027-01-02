const path=require('node:path'),assert=require('node:assert/strict'),A=require(path.resolve(process.argv[2])),B=require('../common/srs-engine-ai.js'),T=1700000000000,D=A.DAY,fields=['due','interval','stability','ease','difficulty','rateScale','lastScheduleAt','lastScheduledGrade'];
const report={histories:1000,directions:2000,baselineScheduleRollbacks:0,candidateScheduleRollbacks:0,explicitLatestControlsExact:0,selfImportControlsExact:0};
function same(a,b){return fields.every(k=>a[k]===b[k])}
for(let i=0;i<report.histories;i++){
 const u=A.identify('https://example.invalid/lesson/'+i),s=A.newState();A.grade(s,u,'easy','seed',T,'legacy-explicit');const a=A.sanitizeState(s),b=A.sanitizeState(s);
 A.grade(a,u,['good','hard','again','easy'][i%4],'independent',T+D+i*1000,'delayed');A.grade(b,u,i%2?'good':'easy','later-assisted',T+2*D+i*1000,'study');
 for(const [label,E] of [['baseline',A],['candidate',B]])for(const [x,y] of [[a,b],[b,a]]){
  const r=E.mergeBackup(x,E.backupState(y,false,T+4*D),T+4*D).records[u.key];report[label+'ScheduleRollbacks']+=Number(!same(r,a.records[u.key]));assert.equal(r.lastGradeAt,b.records[u.key].lastGradeAt)
 }
 const c=A.sanitizeState(b);A.grade(c,u,'hard','actual-newer',T+3*D+i*1000,'delayed');
 const recent=B.mergeBackup(a,B.backupState(c,false,T+4*D),T+4*D).records[u.key];assert(same(recent,c.records[u.key]));report.explicitLatestControlsExact++;
 const self=B.mergeBackup(a,B.backupState(a,false,T+4*D),T+4*D).records[u.key];assert.deepStrictEqual(self,a.records[u.key]);report.selfImportControlsExact++;
}
assert.equal(report.candidateScheduleRollbacks,0);console.log(JSON.stringify(report,null,2))
