// Synthetic scheduling service, not a measurement of human recall.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),candidatePath=process.argv[3]?path.resolve(process.argv[3]):require.resolve('../common/srs-engine-ai.js'),C=require(candidatePath),holdout=process.argv[4]==='holdout';
const B=process.argv[2]?require(path.resolve(process.argv[2])):null;
const T=1700000000000, M=C.MINUTE, N=60, STEPS=holdout?120:96;
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const cases=[{name:'sparse recovery',arrivals:holdout?.15:.22,initial:holdout?4:3},{name:'moderate competing failures',arrivals:holdout?.55:.48,initial:holdout?12:8},{name:'heavy competing failures',arrivals:holdout?.85:.75,initial:holdout?18:16}];
function run(E,c,seed){
 const schedule=rand(seed),pick=rand(seed^0xabcd),s=E.newState(),rows=new Map();let serial=1,rescued=0,expired=0,late=0,ordinary=0,debt=0,miss=0,completed=0,eligibleGenerated=0,latencies=[];
 function add(kind,when,age=0){
  const key='https://github.com/example/stash'+(serial%9+1)+'/issues/'+serial++;
  const failure=kind==='recovery',last=when-age*M,interval=failure?10*M:24*60*M;
  const r={key,family:key.slice(19,key.indexOf('/issues')),reviews:1,lapses:failure?1:0,lastGrade:failure?'again':'good',lastScheduledGrade:failure?'again':'good',lastGradeAt:last,lastScheduleAt:last,last,due:failure?last+10*M:kind==='debt'?when-6*C.DAY:when-15*M,interval,stability:failure?120*M:C.DAY,blockedUntil:0,kind,expired:false};
  rows.set(key,r);s.records[key]=r;if(failure)eligibleGenerated++;
 }
 for(let i=0;i<80;i++)add('ordinary',T,1440);
 for(let i=0;i<45;i++)add('debt',T,10080);
 for(let i=0;i<c.initial;i++)add('recovery',T,20+Math.floor(schedule()*200));
 for(let step=0;step<STEPS;step++){
  const now=T+step*10*M;
  if(schedule()<c.arrivals)add('recovery',now);
  if(schedule()<.32)add('ordinary',now,1440);
  for(const r of rows.values())if(r.kind==='recovery'&&!r.expired&&now-r.lastScheduleAt>240*M){r.expired=true;expired++}
  const p=E.selectDue([...rows.values()],s,now,pick);
  if(!p){miss++;continue}
  const r=p.record;completed++;rows.delete(r.key);s.recent.push(r.key);
  if(r.kind==='recovery'){
   if(r.expired)late++;else {rescued++;latencies.push((now-r.due)/M)}
  }else if(r.kind==='debt')debt++;else ordinary++;
 }
 const pending=[...rows.values()].filter(r=>r.kind==='recovery'&&!r.expired).length,generated=eligibleGenerated;
 return {rescued,expired,late,ordinary,debt,miss,completed,pending,generated,meanRecoveryWait:latencies.length?latencies.reduce((a,b)=>a+b,0)/latencies.length:0};
}
const avg=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Math.round(rows.reduce((s,r)=>s+r[k],0)/rows.length*100)/100]));
console.log(JSON.stringify({kind:'synthetic recovery-window service, no human recall claim',seeds:N,steps:STEPS,holdout,caseResults:cases.map(c=>({scenario:c.name,baseline:B?avg(Array.from({length:N},(_,i)=>run(B,c,(holdout?9300:7400)+i))):null,candidate:avg(Array.from({length:N},(_,i)=>run(C,c,(holdout?9300:7400)+i)))})),engineHash:crypto.createHash('sha256').update(fs.readFileSync(candidatePath)).digest('hex')},null,2));
