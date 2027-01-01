const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js');
const t=1700000000000, m=C.MINUTE;
const mk=(key,age)=>({key:'https://github.com/example/stash1/issues/'+key,family:'example/stash1',reviews:1,lapses:1,lastGrade:'again',lastScheduledGrade:'again',lastGradeAt:t-age*m,lastScheduleAt:t-age*m,last:t-age*m,due:t-(age-10)*m,interval:10*m,stability:120*m,blockedUntil:0});
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
test('recovery deadline weighting improves overdue lapse priority without ignoring new failures',()=>{const a=mk(1,15),b=mk(2,235),s=C.newState(),r=random(913);let early=0,late=0;for(let i=0;i<4000;i++){const draws=[0,r()];const selected=C.selectDue([a,b],s,t,()=>draws.shift());assert.equal(selected.mode,'recovery');if(selected.record===a)early++;else late++}assert(late>early*1.2);assert(early>1000)});
test('recovery window uses last actual scheduling event, not an early assisted grade',()=>{const a=mk(1,245);a.lastGradeAt=t-10*m;a.last=t-10*m;assert.equal(C.recoveryWindow(a,t),false);assert.equal(C.selectDue([a],C.newState(),t,()=>0).mode,'timely');const b=mk(2,15);assert(C.recoveryWindow(b,t));b.lastScheduleAt=t+m;assert.equal(C.recoveryWindow(b,t),false)});
test('not-due and blocked candidates never enter review selection',()=>{const a=mk(1,15),b=mk(2,15);a.due=t+m;b.blockedUntil=t+m;assert.equal(C.selectDue([a,b],C.newState(),t,()=>0),null)});
test('near-deadline reserve cannot consume the existing overdue-debt pool',()=>{const s=C.newState(),a=mk(1,235),timely={...mk(2,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-m},debt={...mk(3,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-6*C.DAY};for(const x of [.801,.86,.99]){const seq=[x,0];assert.equal(C.selectDue([a,timely,debt],s,t,()=>seq.shift()).mode,'debt')}});
test('crowded near-deadline queue receives a bounded 12-point allocation while debt stays intact',()=>{
 const s=C.newState(),recovery=Array.from({length:8},(_,i)=>mk(i+1,235)),timely={...mk(30,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-m},debt={...mk(31,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-6*C.DAY},pool=[...recovery,timely,debt];
 for(const [roll,mode] of [[.40,'recovery'],[.43,'timely'],[.79,'timely'],[.81,'debt']]){let sequence=[roll,0];assert.equal(C.selectDue(pool,s,t,()=>sequence.shift()).mode,mode)}
});
test('sparse failures preserve existing recovery and timely boundaries',()=>{
 const s=C.newState(),rec=mk(1,235),timely={...mk(2,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-m},debt={...mk(3,15),lastGrade:'good',lastScheduledGrade:'good',interval:1440*m,due:t-6*C.DAY};
 for(const [roll,mode] of [[.31,'recovery'],[.33,'timely'],[.81,'debt']]){let sequence=[roll,0];assert.equal(C.selectDue([rec,timely,debt],s,t,()=>sequence.shift()).mode,mode)}
});
