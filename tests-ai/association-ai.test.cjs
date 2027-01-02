const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),fs=require('node:fs'),path=require('node:path');
const now=1700000000000,D=C.DAY;
function fixture(){const s=C.newState(),cfg={repositories:{stash1:{username:'example',issueStartNumber:1,issueEndNumber:100},stash2:{username:'example',issueStartNumber:1,issueEndNumber:100},stash3:{username:'example',issueStartNumber:1,issueEndNumber:100}}};
 for(const [i,repo,topic] of [[1,'stash1','capacity'],[2,'stash1','capacity'],[3,'stash2','judgment'],[4,'stash3','risk'],[5,'stash1','learning']]){const source=C.identify('https://github.com/example/'+repo+'/issues/'+i);const r=C.grade(s,source,'good','seed-'+i,now-2*D,'study');r.topic=topic;r.due=now-C.MINUTE}
 const key='https://github.com/example/stash1/issues/1';C.grade(s,C.identify(key),'good','anchor',now-5*C.MINUTE,'delayed');return {s,cfg,key};
}
test('a bounded association choice deliberately juxtaposes a real recent graded anchor with eligible due different-topic evidence',()=>{const {s,cfg,key}=fixture(),r=C.pickGlobalDue(cfg,s,()=>0,now);assert.equal(r.reason,'association-review');assert.equal(r.association.anchorKey,key);assert.equal(r.association.kind,'transfer');assert.notEqual(s.records[r.key].topic,s.records[key].topic);assert(C.reviewPriority(s.records[r.key],now)>0);assert(r.key!==key)});
test('unlabeled candidates are coarse variety, not a claimed semantic relationship',()=>{const {s,cfg,key}=fixture();for(const r of Object.values(s.records))r.topic='';let p=C.pickGlobalDue(cfg,s,()=>0,now);assert.equal(p.association.kind,'variety');assert.equal(p.association.anchorKey,key);assert.notEqual(s.records[p.key].family,s.records[key].family)});
test('association never replaces urgent recovery, bypasses live membership or overrides a cooling candidate',()=>{const {s,cfg,key}=fixture(),r=s.records['https://github.com/example/stash2/issues/3'];r.lastScheduledGrade='again';r.lastGradeAt=now-30*C.MINUTE;r.lastScheduleAt=r.lastGradeAt;r.last=r.lastGradeAt;r.due=now-C.MINUTE;const p=C.pickGlobalDue(cfg,s,()=>0,now);assert.equal(p.reason,'due-review');
 r.lastScheduledGrade='good';for(const row of Object.values(s.records))if(row.key!==key&&row.family!=='example/stash1')C.notePresented(s,C.identify(row.key),now-C.MINUTE);
 let a=C.pickGlobalDue(cfg,s,()=>0,now);assert(a);assert(!a.key.includes('/stash2/')&&!a.key.includes('/stash3/'));
});
test('association not taken outside ordinary due share and no anchor means ordinary due selection',()=>{const {s,cfg}=fixture();assert.equal(C.pickGlobalDue(cfg,s,()=>.99,now),null);s.events=s.events.filter(e=>e.id!=='anchor');const p=C.pickGlobalDue(cfg,s,()=>0,now);assert.equal(p.reason,'due-review')});
test('automatic local registry routes can associate within their exact eligible due pool',()=>{const {s,cfg,key}=fixture();const p=C.pickRegistry(cfg,'repositories',s,{association:true},()=>0,now);assert.equal(p.reason,'association-review');assert.equal(p.association.anchorKey,key);assert.notEqual(p.key,key);assert(C.reviewPriority(s.records[p.key],now)>0);const direct=C.pickRegistry(cfg,'repositories',s,{},()=>0,now);assert.equal(direct.reason,'due-review')});
test('explicit pools may compare across prior collections without selecting a source outside the pool',()=>{const {s,key}=fixture(),entries=Object.keys(s.records).filter(k=>k!==key);const p=C.pickExplicit(entries,s,{association:true},()=>0,now);assert.equal(p.reason,'association-review');assert(entries.includes(p.key));assert.equal(p.association.anchorKey,key);assert.equal(C.pickExplicit(entries,s,{},()=>0,now).reason,'due-review')});
test('local association respects scoped registry, small pools, and urgent recovery',()=>{const {s,cfg}=fixture(),entries=Object.keys(s.records).filter(k=>k.includes('/stash1/'));const r=C.pickExplicit(entries,s,{association:true},()=>0,now);assert.equal(r.reason,'due-review');const urgent=s.records['https://github.com/example/stash2/issues/3'];urgent.lastScheduledGrade='again';urgent.lastGradeAt=now-30*C.MINUTE;urgent.lastScheduleAt=urgent.lastGradeAt;urgent.last=urgent.lastGradeAt;urgent.due=now-C.MINUTE;assert.equal(C.pickRegistry(cfg,'repositories',s,{association:true},()=>0,now).reason,'due-review')});
test('local association does not alter exploration share or add learner evidence',()=>{const {s,cfg}=fixture(),before=JSON.stringify(s);const p=C.pickRegistry(cfg,'repositories',s,{association:true},()=>.99,now);assert.notEqual(p.reason,'association-review');assert.equal(JSON.stringify(s),before)});

// A distinct comment identity is useful for recall, but the same physical
// issue page must not be mistaken for a separate comparative source.
test('association never pairs a recent anchor with a sibling on the same physical GitHub page',()=>{
 const s=C.newState(),key='https://github.com/example/stash1/issues/1';
 const anchor=C.grade(s,C.identify(key),'good','anchor-older',now-20*C.MINUTE,'delayed');anchor.topic='same';
 const alternatives=[key+'#issuecomment-456',key.replace('/1','/2'),key.replace('/1','/3')];
 for(let i=0;i<alternatives.length;i++){const r=C.grade(s,C.identify(alternatives[i]),'good','seed'+i,now-3*D,'study');r.topic=i===0?'different':'same';r.due=now-C.MINUTE;}
 const selected=C.pickExplicit(alternatives,s,{association:true},()=>0,now);
 assert.notEqual(selected.reason,'association-review');
 assert(alternatives.includes(selected.key));
});
