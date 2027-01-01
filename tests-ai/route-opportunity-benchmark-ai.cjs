// Synthetic route allocation, no learner history, content or human outcomes.
// Run: node tests-ai/route-opportunity-benchmark-ai.cjs [pre-change engine module]
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const old=process.argv[2]?path.resolve(process.argv[2]):null,B=old?require(old):null,t=1700000000000,seeds=Array.from({length:40},(_,i)=>5300+i);
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
const cases=[
 {name:'max1 then max11',prefix:Array(2000).fill(1),eval:Array(40).fill(11)},
 {name:'max2 then max11',prefix:Array(2000).fill(2),eval:Array(40).fill(11)},
 {name:'stable max11',prefix:[],eval:Array(400).fill(11)},
 {name:'frequently mixed max',prefix:[],eval:Array.from({length:400},(_,i)=>[1,2,11,5,11,3,7,11][i%8])}
];
function run(E,c,seed){const s=E.newState(),random=rng(seed),obs=Array(11).fill(0),expected=Array(11).fill(0);
 [...c.prefix,...c.eval].forEach((max,i)=>{const v=E.pickVersion(max,s,random,t+i);
  if(E.noteRouteDraw)E.noteRouteDraw(s,max,v,'synthetic-'+i,t+i);else{s.versionPicks[v]=(s.versionPicks[v]||0)+1;s.recentVersions=(s.recentVersions||[]).concat(v).slice(-8)}
  if(i>=c.prefix.length){obs[v-1]++;for(let k=0;k<max;k++)expected[k]+=1/max}
 });
 return {coverage:obs.filter(x=>x>0).length,absDeviation:obs.reduce((sum,x,i)=>sum+Math.abs(x-expected[i]),0),v1:obs[0],v2:obs[1],expectedV1:expected[0],expectedV2:expected[1]};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((sum,r)=>sum+r[k],0)/rows.length*100)/100]));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
console.log(JSON.stringify({kind:'synthetic opportunity fairness, not cognition outcomes',seeds,baselineSha256:old?sha(old):null,candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),cases:cases.map(c=>({scenario:c.name,baseline:B?avg(seeds.map(s=>run(B,c,s))):null,candidate:avg(seeds.map(s=>run(C,c,s)))}))},null,2));
