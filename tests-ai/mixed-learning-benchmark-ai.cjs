// Paired synthetic workload with optional assisted early reading.
// Reproducible inputs; NOT a claim of real-world learner improvement.
const C=require('../common/srs-engine-ai.js'),B=require('./baseline-v16-engine-ai.cjs'),fs=require('node:fs'),crypto=require('node:crypto');
const configText=fs.readFileSync(require.resolve('../config/all.json'),'utf8'),cfg=JSON.parse(configText),D=C.DAY,T=Date.UTC(2027,0,1),seeds=[2801,2802,2803,2804,2805];
const sha=x=>crypto.createHash('sha256').update(x,'utf8').digest('hex');
const cases=[{pace:10,initial:40,base:.75,assisted:.2},{pace:20,initial:80,base:1.5,assisted:.2},{pace:40,initial:100,base:3,assisted:.2},{pace:20,initial:200,base:1.5,assisted:.4},{pace:20,initial:80,base:1.5,assisted:.05}];
function rng(s){return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296}
const keyDifficulty=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return .7+(h>>>0)/4294967296*.9};
function run(E,c,seed){
 const select=rng(seed),outcome=rng(seed+10000),assist=rng(seed+30000),s=E.newState(),memory=new Map();let delayed=0,success=0,novel=0,early=0,compressed=0,postponed=0,unnecessaryCompression=0,weakPostponement=0;const successfulKeys=new Set();
 const ranges=E.rangeList(cfg),draw=()=>{const x=E.weightedPick(ranges.map(r=>({value:r,weight:r.weight*r.count})),select);return E.identify('https://github.com/'+x.owner+'/'+x.name+'/issues/'+(x.start+Math.floor(select()*x.count)))};
 for(let i=0;i<c.initial;i++){const src=draw();if(memory.has(src.key))continue;const n=T-(1+Math.floor(select()*7))*D;memory.set(src.key,{last:n,strength:c.base*keyDifficulty(src.key)});E.noteOpen(s,src,n);E.grade(s,src,'good','initial-'+i,n,'study')}
 for(let d=0;d<30;d++)for(let i=0;i<c.pace;i++){
  const n=T+d*D+Math.floor(i*12*60/c.pace)*E.MINUTE;let src,forcedStudy=false;
  // Optional voluntary reading of an existing card not yet due, at the same expected rate across engines.
  if(assist()<c.assisted){const choices=Object.values(s.records).filter(r=>r.reviews>0&&r.due>n+E.MINUTE&&memory.has(r.key)&&n-memory.get(r.key).last>2*E.MINUTE);if(choices.length){const row=choices[Math.floor(assist()*choices.length)];src=E.identify(row.key);forcedStudy=true}}
  if(!src){const chosen=E.pickRegistry(cfg,'repositories',s,{profile:'interleave',reviewShare:.6},select,n);if(!chosen)continue;src=E.identify(chosen.url)}
  const prior=memory.get(src.key);let grade='good',evidence='study';
  if(prior){const lag=n-prior.last,prob=Math.exp(-Math.pow(lag/D/Math.max(.08,prior.strength),1.1));if(forcedStudy||lag<10*E.MINUTE){early++;grade=outcome()<.9?'good':'hard';prior.strength=Math.max(.08,prior.strength*(grade==='good'?1.025:.9))}
   else{delayed++;evidence='delayed';const u=outcome();grade=u<prob?'good':u<prob+.15?'hard':'again';if(grade==='good'){success++;successfulKeys.add(src.key);prior.strength=Math.min(60,prior.strength*(1.1+.65*Math.min(2,lag/D/Math.max(.1,prior.strength))))}else prior.strength=Math.max(.08,prior.strength*(grade==='hard'?.9:.48))}
   prior.last=n;
  }else{novel++;memory.set(src.key,{last:n,strength:c.base*keyDifficulty(src.key)})}
  const oldDue=s.records[src.key]?.due;E.noteOpen(s,src,n);const row=E.grade(s,src,grade,'grade-'+d+'-'+i,n,evidence);
  if(evidence==='study'&&prior&&oldDue>n){if(row.due<oldDue){compressed++;if(['good','easy'].includes(grade))unnecessaryCompression++;}if(row.due>oldDue){postponed++;if(['again','hard'].includes(grade))weakPostponement++;}}
 }
 const end=T+30*D;let expected=0;for(const m of memory.values())expected+=Math.exp(-Math.pow((end-m.last)/D/Math.max(.08,m.strength),1.1));
 return {delayed,successfulDelayed:success,distinctDelayedSuccess:successfulKeys.size,novel,earlyStudy:early,earlyCompression:compressed,earlyPostponement:postponed,earlySuccessfulCompression:unnecessaryCompression,earlyWeakPostponement:weakPostponement,dueBacklog:Object.values(s.records).filter(x=>E.reviewPriority(x,end)>0).length,expectedRecallProxy:expected}
}
function avg(rows){const o={};for(const k in rows[0])o[k]=Math.round(rows.reduce((a,r)=>a+r[k],0)/rows.length*100)/100;return o}
const results=cases.map(scenario=>({scenario,baseline:avg(seeds.map(seed=>run(B,scenario,seed))),candidate:avg(seeds.map(seed=>run(C,scenario,seed)))}));
console.log(JSON.stringify({title:'Synthetic mixed assisted and delayed learning sensitivity',configSha256:sha(configText),baselineSha256:sha(fs.readFileSync(require.resolve('./baseline-v16-engine-ai.cjs'),'utf8')),candidateSha256:sha(fs.readFileSync(require.resolve('../common/srs-engine-ai.js'),'utf8')),seeds,days:30,results},null,2));
