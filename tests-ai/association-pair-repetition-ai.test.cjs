const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,M=C.MINUTE;
const key=(i,j)=>'https://github.com/example/stash'+i+'/issues/'+j;
test('actual displayed pair is suppressed in either order for seven days, with no grade or schedule changes',()=>{const s=C.newState(),a=key(1,1),b=key(2,2);assert(C.noteAssociationPair(s,a,b,T));assert(C.associationPairSeen(s,b,a,T+D));assert(!C.noteAssociationPair(s,b,a,T+D));assert(!C.associationPairSeen(s,a,b,T+7*D));assert(C.noteAssociationPair(s,b,a,T+7*D));assert.equal(s.associationPairs.length,1);assert.equal(s.stats.graded,0);assert.equal(Object.keys(s.records).length,0)});
test('pair history is bounded, validated, local-only and not merged from a backup',()=>{const s=C.newState();for(let i=1;i<=100;i++)C.noteAssociationPair(s,key(1,i),key(2,i),T+i);assert.equal(s.associationPairs.length,64);assert.equal(C.backupState(s).state.associationPairs.length,0);const other=C.newState();C.noteAssociationPair(other,key(3,1),key(4,1),T);const backup=C.backupState(other);backup.state.associationPairs=other.associationPairs;assert.equal(C.mergeBackup(s,backup).associationPairs.length,64);assert(!C.associationPairSeen(C.mergeBackup(s,backup),key(3,1),key(4,1),T+M));assert(!C.noteAssociationPair(s,'https://example.invalid/?token=secret',key(2,2),T))});
test('new and passive discovery bridges skip previously delivered exact pairs but preserve alternative anchors',()=>{const s=C.newState(),a=C.identify(key(1,1)),b=C.identify(key(2,2)),c=C.identify(key(3,3));C.grade(s,a,'good','recent',T-M,'study');assert(C.discoveryBridge(s,b,T,()=>0));C.noteAssociationPair(s,a.key,b.key,T);assert.equal(C.discoveryBridge(s,b,T,()=>0),null);const p=C.newState();for(const anchor of [a,c]){C.noteOpen(p,anchor,T-8*D);C.noteOpen(p,anchor,T-5*D)}C.noteOpen(p,b,T-2*D);C.noteAssociationPair(p,a.key,b.key,T);assert.equal(C.passiveComparisonBridge(p,b,T,()=>0).anchorKey,c.key);C.noteAssociationPair(p,c.key,b.key,T);assert.equal(C.passiveComparisonBridge(p,b,T,()=>0),null)});

test('alternate comment anchors cannot repeat the same comparative page pair within one day, but retain distinct exact histories',()=>{
 const s=C.newState(),a=key(1,1),b=key(2,2),aa=a+'#issuecomment-111',bb=b+'#issuecomment-222';
 assert(C.noteAssociationPair(s,a,b,T));
 assert(C.associationPairSeen(s,aa,bb,T+M));
 assert(C.associationPairSeen(s,bb,a,T+D-M));
 assert(!C.associationPairSeen(s,aa,bb,T+D));
 assert(C.associationPairSeen(s,a,b,T+D));
 assert(C.noteAssociationPair(s,aa,bb,T+D));
 assert.equal(s.associationPairs.length,2);assert.equal(s.stats.graded,0);
});
test('ordinary discovery suppresses a previously offered page pair through an alternate comment anchor',()=>{
 const s=C.newState(),a=C.identify(key(1,1)),b=C.identify(key(2,2)),aa=C.identify(a.key+'#issuecomment-111'),bb=C.identify(b.key+'#issuecomment-222');
 C.grade(s,aa,'good','recent',T-M,'study');
 assert(C.discoveryBridge(s,bb,T,()=>0));
 C.noteAssociationPair(s,a.key,b.key,T-2*M);
 assert.equal(C.discoveryBridge(s,bb,T,()=>0),null);
});
