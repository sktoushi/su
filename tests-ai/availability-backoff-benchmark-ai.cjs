const assert=require('node:assert/strict'),path=require('path'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave72-before-engine.cjs')),T=1700000000000;
let repeatedBefore=0,repeatedAfter=0,firstHoldExact=0,recoveredReset=0;
for(let i=0;i<1000;i++){
 const key='https://github.com/example/stash12/issues/'+(i+1);
 function run(E){const s=E.newState(),a=E.identify(key);for(let day=0;day<90;day++){const now=T+day*E.DAY;if(!s.records[key]||s.records[key].blockedUntil<=now)E.markUnavailable(s,a,now)}return s.stats.unavailable}
 repeatedBefore+=run(B);repeatedAfter+=run(C);
 const a=B.newState(),b=C.newState(),x=B.identify(key),y=C.identify(key);B.markUnavailable(a,x,T);C.markUnavailable(b,y,T);assert.equal(a.records[key].blockedUntil,b.records[key].blockedUntil);firstHoldExact++;
 C.markUnavailable(b,y,T+7*C.DAY);C.retryUnavailable(b,y,T+8*C.DAY);C.markUnavailable(b,y,T+9*C.DAY);assert.equal(b.records[key].blockedUntil,T+16*C.DAY);recoveredReset++;
}
console.log(JSON.stringify({sourceFixtures:1000,days:90,repeatedConfirmedUnavailableOpportunitiesBefore:repeatedBefore,repeatedConfirmedUnavailableOpportunitiesAfter:repeatedAfter,firstHoldControlsExact:firstHoldExact,manualRetryResetControls:recoveredReset},null,2));
