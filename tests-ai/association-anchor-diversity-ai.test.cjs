const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const src=(family,i)=>C.identify('https://github.com/example/stash'+family+'/issues/'+i);
function fixture(passive){const s=C.newState(),a=src(1,1),b=src(2,1),target=src(3,1);for(const x of [a,b]){if(passive){C.noteOpen(s,x,T-9*D);C.noteOpen(s,x,T-5*D)}else{C.grade(s,x,'good','study-'+x.key,T-9*D,'study');C.grade(s,x,'good','delay-'+x.key,T-5*D,'delayed')}}if(passive)C.noteOpen(s,target,T-2*D);return{s,a,b,target}}
test('older and passive comparison anchors diversify after repeated actual offers',()=>{
 for(const passive of [true,false]){
  const {s,a,b,target}=fixture(passive),choose=()=>{let n=0;return (passive?C.passiveComparisonBridge:C.discoveryBridge)(s,target,T,()=>n++===0?0:.33)};
  assert.equal(choose().anchorKey,a.key);
  for(let i=2;i<=6;i++)C.noteAssociationPair(s,a.key,src(4,i).key,T-D);
  const before=JSON.stringify(s);assert.equal(choose().anchorKey,b.key);assert.equal(JSON.stringify(s),before);
 }
});
test('bounded diversity never excludes a sole otherwise eligible anchor or counts expired offers',()=>{
 const {s,a,b,target}=fixture(true);for(let i=2;i<=6;i++)C.noteAssociationPair(s,a.key,src(4,i).key,T-8*D);
 let n=0;assert.equal(C.passiveComparisonBridge(s,target,T,()=>n++===0?0:.33).anchorKey,a.key);
 s.records[b.key].blockedUntil=T+D;for(let i=7;i<=12;i++)C.noteAssociationPair(s,a.key,src(4,i).key,T-D);
 assert.equal(C.passiveComparisonBridge(s,target,T,()=>0).anchorKey,a.key);
});

test('recent page-sibling offers diversify optional anchors without suppressing their distinct recall records',()=>{
 const {s,a,b,target}=fixture(true),sibling=C.identify(a.key+'#issuecomment-987');
 // Five different counterparts have actually been offered through the sibling.
 for(let i=2;i<=6;i++) C.noteAssociationPair(s,sibling.key,src(4,i).key,T-D/2);
 let n=0;const before=JSON.stringify(s);assert.equal(C.passiveComparisonBridge(s,target,T,()=>n++===0?0:.33).anchorKey,b.key);assert.equal(JSON.stringify(s),before);
 // After 24 hours the sibling effect expires; the exact anchor remains independent.
 n=0;assert.equal(C.passiveComparisonBridge(s,target,T+D/2,()=>n++===0?0:.33).anchorKey,a.key);
});
