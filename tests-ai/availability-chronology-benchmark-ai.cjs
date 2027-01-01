const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave71-before-engine.cjs')),T=1700000000000;
let readyBefore=0,readyAfter=0,controlsExact=0;
for(let i=0;i<1000;i++){const url='https://github.com/example/stash12/issues/'+(i+1);
 function run(E,mark){const s=E.newState(),src=E.identify(url),days=i%2?[80,79,76,69,55]:[40,39,36,29];for(const day of days)E.noteOpen(s,src,T-day*E.DAY);if(mark)E.markUnavailable(s,src,T);return {ready:E.passiveRevisitEligible(s.records[src.key],s,T+7*E.DAY),stage:s.records[src.key].passiveSpacedOpens}}
 readyBefore+=Number(run(B,true).ready);readyAfter+=Number(run(C,true).ready);assert.deepStrictEqual(run(B,false),run(C,false));controlsExact++;
}
assert.equal(readyAfter,1000);console.log(JSON.stringify({maturePassiveCases:1000,eligibleAtHoldExpiryBefore:readyBefore,eligibleAtHoldExpiryAfter:readyAfter,noMarkControlsExact:controlsExact},null,2));
