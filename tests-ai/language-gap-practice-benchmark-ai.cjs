// Synthetic paired source-format/prompt checks; never individual learner data.
// Usage: node this-file.cjs <baseline-engine>
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const B=require(path.resolve(process.argv[2])),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),trials=1000,out={};
for(const kind of ['focused-language','ordinary-language','explicit-preference-only','focused-issue','invalid-focus','unstable-language']){
 const row=out[kind]={trials,baselineMatchesRequestedDimension:0,candidateMatchesRequestedDimension:0,exactPlans:0,exactScheduleAndEvidence:0,exactRouteWeights:0,readOnlyPrompts:0};
 for(let i=0;i<trials;i++){
  const gap=[1,2,4][i%3],id=C.gapPractice(gap),key=kind==='focused-issue'?'https://github.com/example/notes/issues/'+(i+1):kind==='unstable-language'?'https://tatoeba.org/en/sentences/search?query=fixture'+i:'https://tatoeba.org/en/sentences/show/'+(i+1);
  function act(E){
   const source=E.identify(key),s=E.newState(),r=source.gradable?E.grade(s,source,'good','seed',T-D,'study',{rubric:0}):null;
   const before=JSON.stringify(s),preferred=kind==='ordinary-language'?'adaptive':id,focus=kind==='ordinary-language'||kind==='explicit-preference-only'?null:kind==='invalid-focus'?8:gap;
   const plan=E.practicePlan(source,r,preferred,focus),readOnly=before===JSON.stringify(s);
   if(r)E.grade(s,source,'good','actual-review',T,'delayed',{rubric:0});
   return {plan,s,readOnly,weights:E.versionWeights(11,s,T)};
  }
  const b=act(B),c=act(C);row.baselineMatchesRequestedDimension+=Number(b.plan.id===id);row.candidateMatchesRequestedDimension+=Number(c.plan.id===id);row.exactPlans+=Number(eq(b.plan,c.plan));row.exactScheduleAndEvidence+=Number(eq(b.s,c.s));row.exactRouteWeights+=Number(eq(b.weights,c.weights));row.readOnlyPrompts+=Number(b.readOnly&&c.readOnly)
 }
}
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
console.log(JSON.stringify({description:'Synthetic requested-dimension prompt fidelity only, not measured cognition, language skill, or retention.',baselineSha256:sha(process.argv[2]),candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:out},null,2));
