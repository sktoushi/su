// Synthetic service simulation: skip behavior is scripted, not mastery evidence.
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),B=process.argv[2]?require(path.resolve(process.argv[2])):null,T=1700000000000,M=C.MINUTE;
const cases=[{name:'small due pool',n:12,skip:.3},{name:'ordinary due pool',n:50,skip:.3},{name:'high-skip due pool',n:50,skip:.55}];
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
function run(E,c,seed){const s=E.newState(),random=rng(seed),script=rng(seed^0x319),skips=new Map(),seen=new Set(),lastSkip=new Map();let skipped=0,completed=0,repeat=0,none=0;
 for(let i=0;i<c.n;i++){const source=E.identify('https://github.com/example/stash'+(i%6+1)+'/issues/'+(i+1));const r=E.grade(s,source,'good','initial-'+i,T-2*E.DAY,'study');r.due=T-M;skips.set(source.key,script()<c.skip)}
 for(let i=0;i<120;i++){const now=T+i*5*M;const draw=E.pickKnownDue(s,random,now);if(!draw){none++;continue}const src=E.identify(draw.key);seen.add(src.key);E.notePresented(s,src,now);const prev=lastSkip.get(src.key);if(prev!==undefined&&now-prev<30*M)repeat++;
  if(skips.get(src.key)){lastSkip.set(src.key,now);skipped++;if(E.noteSkip)E.noteSkip(s,src,now);}else{completed++;E.grade(s,src,'good','review-'+i,now,'study');s.records[src.key].due=now+60*M}
 }
 return {repeatWithin30m:repeat,completed,skipped,none,uniqueSeen:seen.size};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((a,b)=>a+b[k],0)/rows.length*100)/100]));
console.log(JSON.stringify({kind:'synthetic skip recurrence; no user behavior or human outcome inferred',seeds:60,steps:120,results:cases.map(c=>({scenario:c.name,baseline:B?avg(Array.from({length:60},(_,i)=>run(B,c,9100+i))):null,candidate:avg(Array.from({length:60},(_,i)=>run(C,c,9100+i)))}))},null,2));
