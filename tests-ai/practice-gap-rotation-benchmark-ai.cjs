// Synthetic paired prompts only. Usage: node this-file.cjs <baseline-engine>
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const B=require(path.resolve(process.argv[2])),C=require('../common/srs-engine-ai.js');
const T=1700000000000,D=C.DAY,source=C.identify('https://example.invalid/practice/fixture'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const trials=1000;
function exercise(engine,kind,seed){
 const s=engine.newState(),rubric=kind==='multi'?[0,1,2,4][seed%4]:kind==='single'?[3,5,6][seed%3]:kind==='unknown'?null:0;
 const preferred=kind==='manual'?'teach':'adaptive',grade=kind==='repair'?(seed%2?'again':'hard'):'good',src=kind==='language'?{...source,kind:'language'}:source;
 let r=engine.grade(s,src,grade,'initial',T,'study',{rubric});
 let prompts=[],unchanged=true;
 for(let i=0;i<6;i++){
  const before=JSON.stringify(s);let plan=engine.practicePlan(src,r,preferred);prompts.push(plan.id);unchanged&&=before===JSON.stringify(s);
  r=engine.grade(s,src,grade,'fixture-'+i,T+(i+1)*D,'delayed',{rubric});r.lastPractice=plan.id;
 }
 const state=structuredClone(s);delete state.records[src.key].lastPractice;
 return {prompts,unchanged,state,weights:engine.versionWeights(11,s,T+7*D),expected:rubric===null?null:[1,2,4].filter(bit=>!(rubric&bit)).map(engine.gapPractice)};
}
const out={};for(const kind of ['multi','single','unknown','manual','repair','language']){
 const row=out[kind]={trials,baselineFullGapCoverage:0,candidateFullGapCoverage:0,exactPrompts:0,exactScheduleAndEvidence:0,exactRouteWeights:0,readOnlyPrompts:0};
 for(let i=0;i<trials;i++){const b=exercise(B,kind,i),c=exercise(C,kind,i);row.baselineFullGapCoverage+=Number(b.expected?.every(x=>b.prompts.includes(x))||false);row.candidateFullGapCoverage+=Number(c.expected?.every(x=>c.prompts.includes(x))||false);row.exactPrompts+=Number(eq(b.prompts,c.prompts));row.exactScheduleAndEvidence+=Number(eq(b.state,c.state));row.exactRouteWeights+=Number(eq(b.weights,c.weights));row.readOnlyPrompts+=Number(b.unchanged&&c.unchanged)}
}
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
console.log(JSON.stringify({description:'Paired synthetic prompt coverage, not measured cognition or retention.',baselineSha256:sha(process.argv[2]),candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:out},null,2));
