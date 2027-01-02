// Purely synthetic paired histories; no browsing, grades, or actual learner
// records are used. Usage: node ... [exact pre-change engine snapshot]
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]));
const T=1700000000000,D=C.DAY,base='https://github.com/example/stash12/issues/12';
const seeds=1000;
function fixture(kind,seed){
 const s=C.newState(),rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const family='example/stash12';
 for(let i=0;i<136;i++){
  const lag=[.4,1,2,4,8,12,20][i%7],key=kind==='alias'?base+'#issuecomment-'+(i%17+1):kind==='independent'?'https://github.com/example/stash12/issues/'+(i%17+1):'https://example.invalid/card/'+(i%17+1);
  s.records[key]={family};
  s.events.push({at:T-(136-i)*1000,key,routeVersion:1,evidence:'delayed',grade:rng()<C.curveProbability(lag,1.65)?'good':'again',lagRatio:lag,predicted:C.curveProbability(lag)});
 }
 return s;
}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const metrics=kind=>{
 const out={trials:seeds,baselineFitAccepted:0,candidateFitAccepted:0,baselineFallbackAdjustments:0,candidateFallbackAdjustments:0,identicalModelResults:0,identicalUnrelatedSchedules:0,identicalRawMetrics:0,identicalRouteWeights:0,unchangedInput:0};
 const r=C.grade(C.newState(),C.identify('https://example.invalid/unrelated'), 'good','seed',T-D,'study');
 for(let i=0;i<seeds;i++){
  const s=fixture(kind,i),snapshot=JSON.stringify(s),b=B.forgettingCurve(s,T),c=C.forgettingCurve(s,T),bb=B.calibration(s,T),cc=C.calibration(s,T);
  out.baselineFitAccepted+=Number(b.accepted);out.candidateFitAccepted+=Number(c.accepted);
  out.baselineFallbackAdjustments+=Number(bb.factor!==1);out.candidateFallbackAdjustments+=Number(cc.factor!==1);
  out.identicalModelResults+=Number(eq(b,c)&&eq(bb,cc));
  out.identicalUnrelatedSchedules+=Number(eq(B.delayedSchedule(r,'good',s,T),C.delayedSchedule(r,'good',s,T)));
  out.identicalRawMetrics+=Number(['n','sources','actual','predicted','brier','forcedExcluded'].every(k=>bb[k]===cc[k]));
  out.identicalRouteWeights+=Number(eq(B.versionWeights(11,s,T),C.versionWeights(11,s,T)));
  out.unchangedInput+=Number(snapshot===JSON.stringify(s));
 }
 return out;
};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
console.log(JSON.stringify({description:'Synthetic model-support sensitivity only; no measured learning outcomes',baselineSha256:sha(path.resolve(process.argv[2])),candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:Object.fromEntries(['alias','independent','external'].map(k=>[k,metrics(k)]))},null,2));
