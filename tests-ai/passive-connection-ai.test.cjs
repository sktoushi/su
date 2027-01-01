const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,M=C.MINUTE;
function fixture(){const s=C.newState(),a=C.identify('https://github.com/example/stash1/issues/1'),b=C.identify('https://github.com/example/stash2/issues/2');C.noteOpen(s,a,T-8*D);C.noteOpen(s,a,T-5*D);C.noteOpen(s,b,T-2*D);return{s,a,b}}
test('optional passive comparison requires two actual spaced anchor encounters in a distinct family',()=>{const {s,a,b}=fixture(),before=JSON.stringify(s);assert.deepEqual(C.passiveComparisonBridge(s,b,T,()=>0),{anchorKey:a.key,kind:'passive-connection'});assert.equal(C.passiveComparisonBridge(s,b,T,()=>.20),null);assert.equal(JSON.stringify(s),before);assert.equal(s.stats.graded,0)});
test('massed or legacy counts, blocked/postponed anchors, stale age and same family never qualify',()=>{for(const change of [x=>x.s.records[x.a.key].passiveSpacedOpens=1,x=>x.s.records[x.a.key].blockedUntil=T+D,x=>C.noteSkip(x.s,x.a,T-M),x=>x.s.records[x.a.key].last=T-61*D,x=>C.notePresented(x.s,x.a,T-M)]){let x=fixture();change(x);assert.equal(C.passiveComparisonBridge(x.s,x.b,T,()=>0),null)}const {s,a}=fixture(),b=C.identify('https://github.com/example/stash1/issues/3');C.noteOpen(s,b,T-2*D);assert.equal(C.passiveComparisonBridge(s,b,T,()=>0),null)});
test('a graded anchor or target and recent/missing target exposure are excluded',()=>{for(const target of ['a','b']){const x=fixture();C.grade(x.s,x[target],'good','grade',T-D,'study');assert.equal(C.passiveComparisonBridge(x.s,x.b,T,()=>0),null)}const x=fixture();C.noteOpen(x.s,x.b,T-M);assert.equal(C.passiveComparisonBridge(x.s,x.b,T,()=>0),null)});
test('passive bridge UI labels browsing evidence rather than claiming recall or forcing expression',()=>{const html=require('node:fs').readFileSync(require.resolve('../srs-review-ai.html'),'utf8');assert(html.includes('Earlier passive encounter'));assert(html.includes('No rating or writing needed.'))});
test('cached selector and direct validator agree at exact cooldown boundaries and reject current cooldowns',()=>{
 const {s,a,b}=fixture(),target=s.records[b.key],anchor=s.records[a.key];
 for(const [kind,at,allowed] of [['skip',T-30*M,true],['skip',T-29*M,false],['present',T-30*M,true],['present',T-29*M,false],['present',T+M,true]]){
  s.skipTimes=kind==='skip'?[{key:a.key,at}]:[];s.presentationTimes=kind==='present'?[{key:a.key,at}]:[];
  assert.equal(!!C.passiveAssociationContext(s,anchor,b,target,T),allowed);
  assert.equal(!!C.passiveComparisonBridge(s,b,T,()=>0),allowed);
 }
});
