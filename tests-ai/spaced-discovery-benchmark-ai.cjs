const C=require('../common/srs-engine-ai.js'),assert=require('node:assert/strict'),path=require('node:path'),B=process.argv[2]?require(path.resolve(process.argv[2])):null,T=1700000000000;
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const cfg={repositories:Object.fromEntries(Array.from({length:8},(_,i)=>['stash'+(i+1),{username:'example',issueStartNumber:1,issueEndNumber:300}]))};
function run(E,seed,scenario){const s=E.newState(),pick=rand(seed),hint=rand(seed^0x452),keys=[];let prompts=0,spaced=0,invalid=0;
 for(let i=0;i<24;i++){const a=E.identify('https://github.com/example/stash'+(i%8+1)+'/issues/'+(i+1)),at=T-(2+i%14)*E.DAY;E.grade(s,a,'good','seed-'+i,at-E.DAY,'study');E.grade(s,a,'good','old-'+i,at,scenario==='assisted only'?'study':'delayed');s.records[a.key].due=T+30*E.DAY}
 if(scenario==='recent failure'){const a=E.identify('https://github.com/example/stash1/issues/80');E.grade(s,a,'again','fail',T-E.MINUTE,'study');s.records[a.key].due=T+30*E.DAY}
 for(let i=0;i<120;i++){const now=T+i*1000,p=E.pickRegistry(cfg,'repositories',s,{association:true},pick,now);if(!p)continue;keys.push(p.key);const src=E.identify(p.key),before=JSON.stringify(s),cue=p.reason==='new-or-ungraded'?E.discoveryBridge(s,src,now,hint):null;assert.equal(JSON.stringify(s),before);if(cue){prompts++;if(cue.kind==='spaced-discovery')spaced++;if(cue.anchorKey===src.key||!s.records[cue.anchorKey]?.reviews)invalid++}E.notePresented(s,src,now);E.noteOpen(s,src,now)}
 return {keys,prompts,spaced,invalid}}
const cases=['independent older evidence','assisted only','recent failure'],seeds=40,results=[];
for(const scenario of cases){let n=0,prior=0,nspaced=0,invalid=0;for(let i=0;i<seeds;i++){const a=run(C,3600+i,scenario),b=B?run(B,3600+i,scenario):null;if(b)assert.deepEqual(a.keys,b.keys);n+=a.prompts;prior+=b?.prompts||0;nspaced+=a.spaced;invalid+=a.invalid}results.push({scenario,baselinePrompts:prior,candidatePrompts:n,spaced:nspaced,invalid})}
console.log(JSON.stringify({kind:'synthetic spaced cue coverage and selection equivalence, not learning outcomes',seeds,drawsPerSeed:120,allDestinationsExactlyEqual:!!B,results},null,2));
