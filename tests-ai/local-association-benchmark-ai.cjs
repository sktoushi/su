// Synthetic comparison of scheduler adjacency, not human cognition or memory.
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),baseline=process.argv[2]?path.resolve(process.argv[2]):null,B=baseline?require(baseline):null;
const T=1700000000000,seeds=Array.from({length:40},(_,i)=>7200+i),cases=[{name:'explicit topic labels',labeled:true},{name:'no labels, collection variety only',labeled:false}];
const cfg={repositories:Object.fromEntries(Array.from({length:6},(_,i)=>['stash'+(i+1),{username:'example',issueStartNumber:1,issueEndNumber:500}]))};
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
function run(E,c,seed){const s=E.newState(),random=rng(seed);for(let i=0;i<100;i++){const k=E.identify('https://github.com/example/stash'+(i%6+1)+'/issues/'+(i+1)),r=E.grade(s,k,'good','initial-'+i,T-2*E.DAY,'study');r.due=T-E.MINUTE*(i+1);if(c.labeled)r.topic='topic-'+(Math.floor(i/6)%4)}
 let last=null,transitions=0,switches=0,topicSwitches=0,assoc=0,ordinary=0,explore=0,miss=0;
 for(let i=0;i<120;i++){const now=T+20*i*E.MINUTE,p=E.pickGlobalDue(cfg,s,random,now)||E.pickRegistry(cfg,'repositories',s,{reviewShare:.55,association:true},random,now);if(!p){miss++;continue}if(p.reason==='association-review')assoc++;else if(p.reason==='due-review')ordinary++;else explore++;
 const src=E.identify(p.url),r=s.records[src.key];if(last){transitions++;if(last.family!==src.family)switches++;if(last.topic&&r?.topic&&last.topic!==r.topic)topicSwitches++}
 E.notePresented(s,src,now);E.noteOpen(s,src,now);const graded=E.grade(s,src,'good','draw-'+i,now,r?.reviews?'delayed':'study');if(graded&&c.labeled&&!graded.topic)graded.topic='topic-'+(Number(src.key.split('/').at(-1))%4);last=graded;}
 return {transitions,switches,topicSwitches,assoc,ordinary,explore,miss};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((a,r)=>a+r[k],0)/rows.length*100)/100]));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
console.log(JSON.stringify({kind:'synthetic adjacency and scheduling allocation; not actual retained knowledge',seeds,baselineSha256:baseline?sha(baseline):null,candidateSha256:sha(require.resolve('../common/srs-engine-ai.js')),results:cases.map(c=>({scenario:c.name,previous:B?avg(seeds.map(seed=>run(B,c,seed))):null,candidate:avg(seeds.map(seed=>run(C,c,seed)))}))},null,2));
