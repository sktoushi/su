const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js');
const language=C.identify('https://tatoeba.org/en/sentences/show/2718'),issue=C.identify('https://github.com/example/notes/issues/2718'),r={reviews:3,lastGrade:'good',lastRubric:0,cue:'synthetic cue'};
test('focused language gap prompts honor each chosen dimension with language-specific mental practice',()=>{
 for(const [bit,id,pattern] of [[1,'reconstruct',/meaning.*grammar/i],[2,'transfer',/new sentence/i],[4,'boundary',/similar expression/i]]){
  const plan=C.practicePlan(language,r,C.gapPractice(bit),bit);
  assert.equal(plan.id,id);assert.match(plan.prompt,pattern);assert.equal(plan.cue,r.cue);
  assert.equal(plan.requiresRecall,true);
 }
});
test('ordinary language, nonlanguage focus, invalid focus and unstable language container preserve baseline',()=>{
 assert.equal(C.practicePlan(language,r).id,'language');
 assert.equal(C.practicePlan(language,r,'boundary').id,'language');
 assert.equal(C.practicePlan(language,r,'boundary',8).id,'language');
 assert.equal(C.practicePlan(issue,r,'transfer',2).id,'transfer');
 assert.equal(C.practicePlan(C.identify('https://tatoeba.org/en/sentences/search'),r,'transfer',2).id,'observation');
});
