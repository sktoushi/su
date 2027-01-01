const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY,M=C.MINUTE;
const root='https://github.com/example/stash12/issues/12',parent=C.identify(root),comment=C.identify(root+'#issuecomment-123'),other=C.identify('https://github.com/example/stash12/issues/13'),sibling=C.identify(root+'#issuecomment-456');
const seed=()=>{const s=C.newState();for(const [i,x] of [parent,comment,sibling,other].entries()){C.grade(s,x,'good','seed'+i,T-2*D,'study');s.records[x.key].due=T-D}return s};
test('parent or sibling opening makes a near-immediate comment grade assisted, without merging records',()=>{
 for(const exposed of [parent,sibling]){const s=seed();C.noteOpen(s,exposed,T-M);const r=C.grade(s,comment,'good','related',T,'delayed',{recallAt:T,rubric:7});assert.equal(r.lastEvidence,'study');assert.equal(s.stats.delayedAttempts,0);assert.equal(s.events.at(-1).lagRatio,null);assert.equal(s.records[exposed.key].reviews,1);assert.notEqual(s.records[comment.key],s.records[exposed.key])}
});
test('mere presentation, another issue, exactly ten minutes, and later exposures preserve valid delayed evidence',()=>{
 for(const mode of ['presented','unrelated','boundary','later']){const s=seed();if(mode==='presented')C.notePresented(s,parent,T-M);if(mode==='unrelated')C.noteOpen(s,other,T-M);if(mode==='boundary')C.noteOpen(s,parent,T-10*M);if(mode==='later')C.noteOpen(s,parent,T+M);
 assert.equal(C.grade(s,comment,'good','valid',T+2*M,'delayed',{recallAt:T}).lastEvidence,'delayed',mode);assert.equal(s.stats.delayedAttempts,1)}
});
test('same-page cooldown applies only to automatic eligible due selection, not forced/focused eligibility',()=>{
 const s=seed();C.noteOpen(s,parent,T-M);assert.equal(C.ordinaryDueEligible(s,s.records[comment.key],T),false);assert.equal(C.ordinaryDueEligible(s,s.records[sibling.key],T),false);assert.equal(C.ordinaryDueEligible(s,s.records[other.key],T),true);
 const forced=C.pickExplicit([comment.key],s,{},()=>0,T);assert.equal(forced.reason,'due-review');assert.equal(C.ordinaryDueEligible(s,s.records[comment.key],T+10*M),true);
});
