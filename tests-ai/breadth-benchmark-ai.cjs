// Paired synthetic routing coverage; not human retention or comprehension.
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),baseline=process.argv[2]?path.resolve(process.argv[2]):null,B=baseline?require(baseline):null;
const T=1700000000000,seeds=Array.from({length:40},(_,i)=>7700+i);
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const cases=[
 {name:'cold uneven collections',sizes:[800,200,30,10],draws:120,known:0,grade:0},
 {name:'opened but ungraded finite pool',sizes:[100,30,10,6],draws:120,known:.45,grade:0},
 {name:'mixed overdue recall and discovery',sizes:[250,80,25,10],draws:160,known:.20,grade:.45,mixed:true},
 {name:'explicit weighted pool',sizes:[48],draws:100,known:.25,grade:0,explicit:true}
];
const source=(E,j,i)=>E.identify('https://github.com/example/stash'+(j+1)+'/issues/'+i);
function run(E,c,seed){
 const s=E.newState(),random=rng(seed),feedback=rng(seed+20000),ranges=Object.fromEntries(c.sizes.map((n,j)=>['stash'+(j+1),{username:'example',issueStartNumber:1,issueEndNumber:n}]));
 const config={repositories:ranges},entries=c.explicit?c.sizes.flatMap((n,j)=>Array.from({length:n},(_,i)=>({url:source(E,j,i+1).key,weight:i<3?80:1}))):null;
 const seen=new Set(),newKeys=new Set(),families=new Set();let initial=0,uniqueDiscovery=0,minor=0,due=0,assoc=0,recovery=0,explore=0,repeatDiscovery=0,miss=0,bad=0;
 for(let j=0;j<c.sizes.length;j++)for(let i=1;i<=Math.floor(c.sizes[j]*c.known);i++){const u=source(E,j,i);E.noteOpen(s,u,T-2*E.DAY);seen.add(u.key);initial++;if(c.mixed&&i%2===0){const r=E.grade(s,u,'good','initial-'+j+'-'+i,T-2*E.DAY,'study');r.due=T-E.MINUTE*(i+1);}}
 s.recent=[];s.recentPresented=[];s.presentationTimes=[];
 for(let i=0;i<c.draws;i++){
  const at=T+i*20*E.MINUTE;
  const p=c.explicit?E.pickExplicit(entries,s,{association:true},random,at):E.pickRegistry(config,'repositories',s,{association:true},random,at);
  if(!p){miss++;continue}const u=E.identify(p.url),known=s.records[u.key]?.reviews>0;
  if(c.explicit?!entries.some(x=>x.url===u.key):!E.contains(E.rangeList(config),u.key))bad++;
  const previouslySeen=seen.has(u.key);seen.add(u.key);families.add(u.family);
  if(p.reason==='due-review'||p.reason==='association-review'){due++;if(p.reviewMode==='recovery')recovery++;if(p.reason==='association-review')assoc++}
  else {explore++;if(previouslySeen)repeatDiscovery++;else{uniqueDiscovery++;newKeys.add(u.key)};if(/stash(?:3|4)$/.test(u.family))minor++}
  E.notePresented(s,u,at);E.noteOpen(s,u,at);
  if(c.mixed&&(p.reason==='due-review'||p.reason==='association-review'||feedback()<c.grade)){
    const f=feedback(),grade=f<.16?'again':f<.30?'hard':'good';E.grade(s,u,grade,'draw-'+i,at,known?'delayed':'study');
  }
 }
 return {initial,uniqueDiscovery,repeatDiscovery,minor,families:families.size,due,assoc,recovery,explore,miss,bad,covered:newKeys.size};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((a,r)=>a+r[k],0)/rows.length*100)/100]));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
console.log(JSON.stringify({kind:'synthetic collection coverage and review allocation; not retained knowledge',seeds,baselineSha256:baseline?sha(baseline):null,candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:cases.map(c=>({scenario:c.name,previous:B?avg(seeds.map(seed=>run(B,c,seed))):null,candidate:avg(seeds.map(seed=>run(C,c,seed)))}))},null,2));
