const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),t=1700000000000;
function ev(s,route,key,grade='again',forced=false){s.events.push({at:t,evidence:'delayed',routeVersion:route,routeForced:forced,key:'https://example.invalid/card/'+key,grade})}
test('many failures on one source cannot change route-level repair weight',()=>{const s=C.newState(),base=C.versionWeights(11,s,t);for(let i=0;i<80;i++)ev(s,1,'same');const row=C.routeEvidence(s,t)[0];assert.equal(row.delayed,80);assert.equal(row.distinctDelayed,1);assert.equal(row.effectiveDelayed,2);assert.deepEqual(C.versionWeights(11,s,t),base)});
test('multiple distinct source failures provide a stronger signal than repeated failures on one source',()=>{const s=C.newState();for(let i=0;i<40;i++)ev(s,1,'same');for(let i=0;i<12;i++){ev(s,2,'difficult'+i);ev(s,3,'easy'+i,'easy')}const w=C.versionWeights(11,s,t);assert(w[1].weight>w[0].weight);assert(w[0].weight>w[2].weight);assert(w.every(x=>x.weight/w.reduce((a,y)=>a+y.weight,0)>=.25/11))});
test('per-source fractional weighting preserves within-source outcomes and ignores forced evidence',()=>{const s=C.newState();for(let i=0;i<20;i++)ev(s,1,'same',i<5?'good':'again');for(let i=0;i<5;i++)ev(s,1,'forced'+i,'again',true);const row=C.routeEvidence(s,t)[0];assert.equal(row.delayed,20);assert.equal(row.success,5);assert.equal(row.effectiveDelayed,2);assert.equal(row.effectiveSuccess,.5);assert.equal(row.forced,5)});
test('no evidence is inferred from malformed missing source identity',()=>{const s=C.newState(),base=C.versionWeights(11,s,t);for(let i=0;i<20;i++)s.events.push({at:t,evidence:'delayed',routeVersion:1,grade:'again'});assert.deepEqual(C.versionWeights(11,s,t),base)});
test('many distinct comment anchors of a single issue cannot independently tilt route repair',()=>{
 const s=C.newState(),base=C.versionWeights(11,s,t),root='https://github.com/example/stash12/issues/12';
 for(let i=0;i<40;i++)s.events.push({at:t,evidence:'delayed',routeVersion:1,key:i?root+'#issuecomment-'+i:root,grade:i<10?'good':'again'});
 const row=C.routeEvidence(s,t)[0];assert.equal(row.delayed,40);assert.equal(row.success,10);
 assert.equal(row.distinctDelayed,40);assert.equal(row.distinctPageDelayed,1);assert.equal(row.effectiveDelayed,2);assert.equal(row.effectiveSuccess,.5);
 assert.deepEqual(C.versionWeights(11,s,t),base);
});
test('independent issue pages remain legitimate route-wide evidence; anchor grades remain separately counted',()=>{
 const s=C.newState(),baseline=C.newState();
 for(let i=1;i<=12;i++){
   const url='https://github.com/example/stash12/issues/'+i;
   for(let j=1;j<=3;j++)s.events.push({at:t,evidence:'delayed',routeVersion:1,key:url+'#issuecomment-'+j,grade:'again'});
   for(let j=1;j<=3;j++)baseline.events.push({at:t,evidence:'delayed',routeVersion:1,key:url,grade:'again'});
 }
 const row=C.routeEvidence(s,t)[0];assert.equal(row.delayed,36);assert.equal(row.distinctDelayed,36);assert.equal(row.distinctPageDelayed,12);assert.equal(row.effectiveDelayed,24);
 assert.deepEqual(C.versionWeights(11,s,t),C.versionWeights(11,baseline,t));
 assert(C.versionWeights(11,s,t)[0].weight>C.versionWeights(11,C.newState(),t)[0].weight);
});
