const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const B=require(path.resolve(process.argv[2])),C=require(path.resolve(process.argv[3])),T=1700000000000,D=86400000;
const config={repositories:Object.fromEntries([200,500,1000,2000,3500,5000].map((n,i)=>['stash'+(i+1),{username:'example',issueStartNumber:1,issueEndNumber:n,probabilityBooster:i===5?1.5:1}]))};
function rng(s){return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32)}
function run(E,seed,pace){
 const s=E.newState(),select=rng(seed),bridge=rng(seed^0x9e3779b9),actions=rng(seed+130305),visited=new Set(),families=new Set(),pairs=new Set(),anchors=new Set(),recent=new Map();
 let presented=0,opened=0,passive=0,timelyPassive=0,olderPassive=0,spaced=0,repeat10m=0,bridges=0,skipped=0;
 for(let day=0;day<90;day++)for(let i=0;i<pace;i++){
  const now=T+day*D+i*12*60*60000/pace;
  const p=E.pickRegistry(config,'repositories',s,{association:true,profile:'interleave'},select,now);if(!p)continue;
  const u=E.identify(p.key);assert(u?.gradable&&E.contains(E.rangeList(config),u.key));presented++;
  if(recent.has(u.key)&&now-recent.get(u.key)<10*60000)repeat10m++;
  recent.set(u.key,now);families.add(u.family);
  const hint=p.reason==='passive-revisit'?E.passiveComparisonBridge?.(s,u,now,bridge):E.discoveryBridge?.(s,u,now,bridge);
  if(hint){assert(hint.anchorKey!==u.key);bridges++;anchors.add(hint.anchorKey);pairs.add([hint.anchorKey,u.key].sort().join('|'));E.noteAssociationPair?.(s,hint.anchorKey,u.key,now)}
  E.notePresented(s,u,now);
  if(actions()<.1){skipped++;E.noteSkip?.(s,u,now);continue;}
  if(p.reason==='passive-revisit'){passive++;const r=s.records[u.key];const gap=E.passiveRevisitGap(E.passiveSpacedOpenCount(r));if((now-r.last)/gap<=1.5)timelyPassive++;else olderPassive++;}
  E.noteOpen(s,u,now);opened++;visited.add(u.key);
 }
 spaced=Object.values(s.records).filter(r=>E.passiveSpacedOpenCount?.(r)>=2).length;
 assert.equal(s.stats.graded,0);assert.equal(s.stats.delayedAttempts,0);
 return {presented,opened,skipped,distinctOpened:visited.size,families:families.size,passiveRevisits:passive,timelyPassive,olderPassive,spacedPassive:spaced,optionalComparisons:bridges,distinctPairs:pairs.size,distinctAnchors:anchors.size,repeatWithin10m:repeat10m,grades:s.stats.graded};
}
const means=a=>Object.fromEntries(Object.keys(a[0]).map(k=>[k,+(a.reduce((n,r)=>n+r[k],0)/a.length).toFixed(2)]));
const seeds=Array.from({length:12},(_,i)=>22000+i),results=[12,24].map(pace=>{const a=seeds.map(seed=>run(B,seed,pace)),b=seeds.map(seed=>run(C,seed,pace));return{pace,baseline:means(a),candidate:means(b),pairedDistinctOpenedDelta:means(a.map((x,i)=>({delta:b[i].distinctOpened-x.distinctOpened}))).delta}});
console.log(JSON.stringify({kind:'90-day synthetic passive-only registry sessions; no grades, semantic efficacy, or human recall measurements; no real archive content',seeds:seeds.length,baselineHash:crypto.createHash('sha256').update(fs.readFileSync(process.argv[2])).digest('hex'),candidateHash:crypto.createHash('sha256').update(fs.readFileSync(process.argv[3])).digest('hex'),results},null,2));
