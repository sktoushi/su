const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const root='https://github.com/example/stash12/issues/12',family='example/stash12';
function misses(kind='alias'){
 const s=C.newState();for(let i=0;i<80;i++){const key=kind==='alias'?root+'#issuecomment-'+(i+1):kind==='one'?root:kind==='independent'?'https://github.com/example/stash12/issues/'+(i+1):'https://example.invalid/card/'+i;
 s.events.push({id:'event'+i,key,at:T-i*1000,evidence:'delayed',grade:'again',predicted:.99,lagRatio:1,routeVersion:1})}return s;
}
function curve(kind='alias',seed=0){
 const s=C.newState(),rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(let i=0;i<136;i++){const lag=[.4,1,2,4,8,12,20][i%7],key=kind==='alias'?root+'#issuecomment-'+(i%17+1):kind==='one'?root:kind==='independent'?'https://github.com/example/stash12/issues/'+(i%17+1):'https://example.invalid/card/'+(i%17+1);
 s.records[key]={family};s.events.push({id:'curve'+i,at:T-(136-i)*1000,key,evidence:'delayed',grade:rng()<C.curveProbability(lag,1.65)?'good':'again',lagRatio:lag,predicted:C.curveProbability(lag)})}return s;
}
test('distinct anchors on one physical issue preserve raw calibration but do not change unrelated review intervals',()=>{
 const s=misses(),one=misses('one'),m=C.calibration(s,T),single=C.calibration(one,T),snapshot=JSON.stringify(s);
 assert.equal(m.n,80);assert.equal(m.sources,80);assert.equal(m.pageSources,1);assert(Math.abs(m.effective-4)<1e-8);
 assert.equal(m.actual,single.actual);assert.equal(m.predicted,single.predicted);assert.equal(m.brier,single.brier);assert.equal(m.factor,1);
 const card=C.identify('https://example.invalid/independent'),r=C.grade(C.newState(),card,'good','seed',T-D,'study');
 assert.deepEqual(C.delayedSchedule(r,'good',s,T),C.delayedSchedule(r,'good',C.newState(),T));
 assert.equal(JSON.stringify(s),snapshot);
});
test('a single physical issue cannot satisfy forgetting-curve training or temporal holdout diversity, including a family fit',()=>{
 const s=curve(),snapshot=JSON.stringify(s),g=C.forgettingCurve(s,T),f=C.forgettingCurve(s,T,family);
 assert.equal(g.n,136);assert.equal(g.accepted,false);assert.equal(g.scale,1);
 assert.equal(g.trainSources,1);assert.equal(g.holdoutSources,1);
 assert.equal(g.trainExactSources,17);assert.equal(g.holdoutExactSources,17);
 assert(Math.abs(g.effectiveTrain-4)<1e-8);assert(Math.abs(g.effectiveHoldout-4)<1e-8);
 assert.equal(f.accepted,false);assert.equal(f.scale,1);assert.equal(JSON.stringify(s),snapshot);
});
test('independent GitHub pages and independent external references remain legitimate model support',()=>{
 for(const k of ['independent','external']){
  const m=C.calibration(misses(k),T);assert.equal(m.n,80);assert.equal(m.sources,80);assert.equal(m.effective,80);assert(m.factor<1);
  const fit=C.forgettingCurve(curve(k),T);assert.equal(fit.n,136);assert(fit.accepted);assert(fit.scale>1);assert.equal(fit.trainSources,17);assert.equal(fit.holdoutSources,17);
 }
});
test('case and anchor forms refer to the same physical page without merging exact event histories',()=>{
 const s=C.newState();const forms=[root,root+'#issuecomment-1','https://github.com/EXAMPLE/Stash12/issues/12#discussion_r24',root+'#issue-34'];
 for(let i=0;i<80;i++)s.events.push({id:'raw'+i,key:forms[i%4],at:T-i*1000,evidence:'delayed',grade:i%4===0?'good':'again',predicted:.5,lagRatio:1});
 const clean=C.sanitizeState(s),m=C.calibration(clean,T);assert.equal(clean.events.length,80);assert.equal(new Set(clean.events.map(e=>e.key)).size,4);
 assert.equal(m.sources,4);assert.equal(m.pageSources,1);assert.equal(m.actual,.25);assert(Math.abs(m.effective-4)<1e-8);assert.equal(m.factor,1);
});
