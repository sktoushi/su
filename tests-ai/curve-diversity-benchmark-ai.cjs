// Synthetic source-diversity/chronology sensitivity, not human recall outcomes.
// Usage: node tests-ai/curve-diversity-benchmark-ai.cjs [exact pre-change engine path]
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const basePath=process.argv[2]?path.resolve(process.argv[2]):null,B=basePath?require(basePath):null;
const t=1700000000000,seeds=Array.from({length:40},(_,i)=>i);
const scenarios=[{name:'balanced-faster-decay',scale:1.65},{name:'balanced-slower-decay',scale:.65},{name:'balanced-no-drift',scale:1},{name:'one-source-dominated',scale:1.65,skew:true},{name:'reversed-holdout-drift',scale:1.65,drift:true},{name:'same-time-only',scale:1.65,sameTime:true}];
function trial(E,scenario,seed){const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296,s=E.newState();
 for(let i=0;i<136;i++){const lag=[.4,1,2,4,8,12,20][i%7],key='https://example.invalid/item/'+(scenario.skew?(i%25<3?i%25+2:1):i%17+1),scale=scenario.drift&&i>=102?.60:scenario.scale;
 s.events.push({at:scenario.sameTime?t:t-(136-i)*1000,key,evidence:'delayed',grade:rng()<E.curveProbability(lag,scale)?'good':'again',lagRatio:lag,predicted:E.curveProbability(lag,1)})}
 return E.forgettingCurve(s,t);
}
function evaluate(E,scenario){const attempts=seeds.map(s=>trial(E,scenario,s)),accepted=attempts.filter(x=>x.accepted);return {accepted:accepted.length,trials:attempts.length,meanScale:Math.round(10000*attempts.reduce((a,x)=>a+x.scale,0)/attempts.length)/10000}}
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
console.log(JSON.stringify({model:'synthetic lag outcomes; no human recall outcome inferred',seeds,baselineSha256:basePath?sha(basePath):null,candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:scenarios.map(x=>({scenario:x.name,baseline:B?evaluate(B,x):null,candidate:evaluate(C,x)}))},null,2));
