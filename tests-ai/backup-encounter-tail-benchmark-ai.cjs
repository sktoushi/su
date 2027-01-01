// Compare with a baseline engine path supplied explicitly. All fixtures synthetic.
const path=require('node:path'),A=require(path.resolve(process.argv[2])),B=require('../common/srs-engine-ai.js'),T=1700000000000;
const report={cases:1000,baseline:{tailDifferences:0,routeDifferences:0,weightDifferences:0},candidate:{tailDifferences:0,routeDifferences:0,weightDifferences:0}};
for(let i=0;i<report.cases;i++){
 const s=A.newState(),n=4+i%20;
 for(let j=0;j<n;j++){
  const k=1+(j*j+i)%7,src=A.identify('https://github.com/example/stash'+(k%3+1)+'/issues/'+k);
  A.notePresented(s,src,T+j);A.noteOpen(s,src,T+j);
 }
 s.recentVersions=Array.from({length:1+i%7},(_,j)=>1+(i+j*j)%11);
 const backup=A.backupState(s,false,T+100),rt=[s.recent,s.recentPresented],w=A.versionWeights(11,s,T+100);
 for(const [label,C] of [['baseline',A],['candidate',B]]){
  const m=C.mergeBackup(s,backup,T+100),r=report[label];
  r.tailDifferences+=Number(JSON.stringify([m.recent,m.recentPresented])!==JSON.stringify(rt));
  r.routeDifferences+=Number(JSON.stringify(m.recentVersions)!==JSON.stringify(s.recentVersions));
  r.weightDifferences+=Number(JSON.stringify(C.versionWeights(11,m,T+100))!==JSON.stringify(w));
 }
}
console.log(JSON.stringify(report,null,2));
