const C=require('../common/srs-engine-ai.js'),B=require(require('node:path').resolve(process.argv[2])),assert=require('node:assert/strict'),T=1700000000000;
function rng(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function fixture(E,scenario){const s=E.newState(),cfg={repositories:{}},rows=[];
 for(let i=1;i<=3;i++)cfg.repositories['stash'+i]={username:'example',issueEndNumber:100};
 for(let i=0;i<15;i++){const src=E.identify('https://github.com/example/stash'+(i%3+1)+'/issues/'+(i+1)),r=E.grade(s,src,'good','seed'+i,T-3*E.DAY,'study');r.due=T-E.MINUTE;rows.push(src)}
 E.grade(s,rows[0],scenario==='failed'?'again':scenario==='hard'?'hard':'good','anchor',T-5*E.MINUTE,'delayed');
 if(scenario==='postponed')E.noteSkip(s,rows[0],T-E.MINUTE);
 if(scenario==='superseded')E.grade(s,rows[0],'good','force',T-E.MINUTE,'study',{routeForced:true});
 return{s,cfg,rows}
}
function run(E,scenario){let result={association:0,due:0,none:0},choices=[];for(let i=0;i<40;i++){const {s,cfg}=fixture(E,scenario);for(let j=0;j<100;j++){const p=E.pickGlobalDue(cfg,s,rng((i+1)*9187+j*3253),T);if(p){assert(E.reviewPriority(s.records[p.key],T)>0);result.due++;if(p.reason==='association-review')result.association++}else result.none++;choices.push(p?.key||null)}}return{result,choices}}
const results=['successful','failed','hard','postponed','superseded'].map(scenario=>{const b=run(B,scenario),c=run(C,scenario);assert.equal(b.result.due,c.result.due);if(scenario==='successful')assert.deepEqual(b.choices,c.choices);else assert.equal(c.result.association,0);return{scenario,opportunities:4000,baseline:b.result,candidate:c.result,exactUnchanged:b.choices.every((x,i)=>x===c.choices[i])}});
console.log(JSON.stringify({kind:'synthetic routing and anchor integrity, not measured learner outcome',results},null,2));
