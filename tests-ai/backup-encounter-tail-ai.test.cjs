const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000;
const src=i=>C.identify('https://github.com/example/stash1/issues/'+i);
function opened(seq){const s=C.newState();seq.forEach((i,j)=>{C.notePresented(s,src(i),T+j);C.noteOpen(s,src(i),T+j)});return s}
test('fresh restore and self-import preserve ordered witnessed repeats exactly',()=>{
 const s=opened([1,2,1,3,1,2]);s.recentVersions=[1,3,1];
 for(const local of [C.newState(),s]){
  const b=C.backupState(s,false,T+100),r=C.mergeBackup(local,b,T+100);
  for(const k of ['recent','recentPresented','recentVersions'])assert.deepEqual(r[k],s[k]);
  assert.deepEqual(C.mergeBackup(r,b,T+100),r);
 }
});
test('remote backup history is an older prefix without displacing the local tail',()=>{
 const a=opened([1,2,1,3,2]),b=opened([3,4,4,2,5,1]);
 const r=C.mergeBackup(a,C.backupState(b,false,T+100),T+100);
 const expected=[4,4,5,1,2,1,3,2].map(i=>src(i).key);
 assert.deepEqual(r.recent,expected);assert.deepEqual(r.recentPresented,expected);
 assert.deepEqual(C.mergeBackup(r,C.backupState(b,false,T+100),T+100).recent,expected);
});
test('full encounter tail and exact receipt routing history remain intact',()=>{
 const a=opened(Array.from({length:32},(_,i)=>i%5+1)),b=opened([50,51,52]);
 a.recentVersions=[1,2,3];b.recentVersions=[7,8];C.noteRouteDraw(a,11,1,'local-draw',T);C.noteRouteDraw(b,11,8,'remote-draw',T+1);
 const r=C.mergeBackup(a,C.backupState(b,false,T+100),T+100);
 assert.deepEqual(r.recent,a.recent);assert.deepEqual(r.recentPresented,a.recentPresented);
 assert.deepEqual(r.recentVersions,a.recentVersions);assert.deepEqual(r.routeDraws.map(x=>x.id),['local-draw','remote-draw']);
 assert.deepEqual(r.stats,a.stats);
});
