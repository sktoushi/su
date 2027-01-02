const path=require('node:path'),assert=require('node:assert/strict'),A=require(path.resolve(process.argv[2])),B=require('../common/srs-engine-ai.js'),T=1700000000000,D=A.DAY;
const report={futureClockCases:1000,baselineAccepted:0,candidateRejected:0,validControlsExact:0,unchangedOnReject:0};
for(let i=0;i<1000;i++){
 const s=A.newState(),u=A.identify('https://example.invalid/fixture/'+i);A.grade(s,u,'easy','seed',T,'legacy-explicit');
 const good=A.backupState(s,false,T),bad=JSON.parse(JSON.stringify(good)),r=bad.state.records[u.key],future=T+D;
 switch(i%5){case 0:r.last=future;break;case 1:r.lastGradeAt=future;break;case 2:bad.state.events[0].at=future;break;case 3:bad.state.routeDraws.push({id:'future',at:future,max:11,version:1});break;case 4:bad.state.presentationTimes.push({key:u.key,at:future});break}
 try{A.mergeBackup(s,bad,T);report.baselineAccepted++}catch{}
 const before=JSON.stringify(s);assert.throws(()=>B.mergeBackup(s,bad,T),/future-dated observations/);report.candidateRejected++;
 assert.equal(JSON.stringify(s),before);report.unchangedOnReject++;
 assert.deepStrictEqual(B.mergeBackup(s,good,T),A.mergeBackup(s,good,T));report.validControlsExact++;
}
console.log(JSON.stringify(report,null,2))
