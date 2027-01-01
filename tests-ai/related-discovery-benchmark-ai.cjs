const assert=require('node:assert/strict'),path=require('node:path'),B=require(path.resolve(process.argv[2])),C=require('../common/srs-engine-ai.js'),T=1700000000000;
function rng(s){return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32)}
const config={repositories:{stash12:{username:'example',issueStartNumber:1,issueEndNumber:5,probabilityBooster:1}}},root='https://github.com/example/stash12/issues/',entries=[root+1,root+'1#issuecomment-456',root+2,root+3,root+4,root+5],n=2000;
const report={drawsPerPath:n,baseline:{registry:0,explicit:0},candidate:{registry:0,explicit:0},unrelatedControlsExact:0,forcedControlsExact:0};
for(let i=0;i<n;i++){
 for(const [label,E] of [['baseline',B],['candidate',C]]){
  const s=E.newState();E.notePresented(s,E.identify(root+'1#issuecomment-123'),T-1000);
  report[label].registry+=Number(E.pickRegistry(config,'repositories',s,{association:true},rng(i+4),T).key===root+1);
  report[label].explicit+=Number(E.pickExplicit(entries,s,{association:true},rng(i+4),T).key.startsWith(root+1));
 }
 const draw=(E,related,enabled)=>{const s=E.newState();E.notePresented(s,E.identify(root+(related?'1#issuecomment-123':6)),T-1000);return [E.pickRegistry(config,'repositories',s,{association:enabled},rng(i+4),T),E.pickExplicit(entries,s,{association:enabled},rng(i+4),T)]};
 assert.deepStrictEqual(draw(B,false,true),draw(C,false,true));report.unrelatedControlsExact++;
 assert.deepStrictEqual(draw(B,true,false),draw(C,true,false));report.forcedControlsExact++;
}
assert.equal(report.candidate.registry,0);assert.equal(report.candidate.explicit,0);console.log(JSON.stringify(report,null,2))
