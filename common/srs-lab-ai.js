/* Political-capital study lab adapter. Keeps existing card objects and history. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./srs-engine-ai.js'):root.SRSCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSLab=api})(globalThis,function(C){
'use strict';
const source=C.identify('https://sktoushi.github.io/su/political_capital_study_lab-ai.html#card-adapter');
const finite=(x,d=0)=>Number.isFinite(Number(x))?Number(x):d;
const revision=c=>Math.max(0,Math.floor(finite(c.aiRevision)));
function activeHistory(card){const rev=revision(card);return (Array.isArray(card.history)?card.history:[]).filter(e=>Number.isFinite(e?.at)&&C.GRADES.includes(e.grade)&&(e.aiRevision??0)===rev)}
function activeReps(card){return Math.max(0,Math.floor(finite(card.aiActiveReps,revision(card)===0?finite(card.reps):activeHistory(card).length)))}
function tags(c){return new Set(String(c.tags||'').toLowerCase().split(/[,;|]/).map(x=>x.trim()).filter(Boolean).slice(0,12))}
function priority(c,now){
 const h=activeHistory(c),prev=h.at(-1),reps=activeReps(c),interval=Math.max(10*C.MINUTE,finite(c.interval)*C.DAY,prev?finite(prev.due)-prev.at:0);
 if(!reps)return 1.1;const overdue=Math.max(0,now-finite(c.due,now))/interval;
 return 1+Math.min(4,overdue)+Math.min(2,finite(c.aiActiveLapses,finite(c.lapses))*.2)+(prev?.grade==='again'?.65:0);
}
function buildQueue(cards,opts={},rng=C.randomUnit,now=Date.now()){
 const limit=Math.max(1,Math.min(50,Math.floor(finite(opts.limit,10)))),pool=cards.filter(c=>c&&typeof c.id==='string'&&c.q&&c.a&&(opts.practice||finite(c.due)<=now)).slice();
 const out=[],recent=[];let newCount=0;const newLimit=Math.max(1,Math.ceil(limit*.3));
 while(pool.length&&out.length<limit){const known=pool.filter(c=>activeReps(c)>0),available=!opts.practice&&known.length&&newCount>=newLimit?known:pool;const weighted=available.map(c=>{let overlap=0;for(const t of tags(c))for(const rr of recent)if(rr.has(t))overlap++;return {value:c,weight:(opts.practice?1:priority(c,now))*Math.max(.25,1/(1+.65*overlap))}}),selected=C.weightedPick(weighted,rng);if(!selected)break;
  out.push(selected.id);recent.push(tags(selected));if(recent.length>2)recent.shift();if(!activeReps(selected))newCount++;pool.splice(pool.indexOf(selected),1);
 }return out;
}
function eventSample(cards,now){const out=[];for(const c of cards)for(const e of (Array.isArray(c.history)?c.history:[]).slice(-128)){if(e.aiEvidence==='delayed'&&e.at>=now-60*C.DAY&&e.at<=now&&Number.isFinite(e.aiPrediction)&&C.GRADES.includes(e.grade))out.push({id:e.aiReceipt||String(c.id)+':'+e.at,key:'lab-card:'+String(c.id),at:e.at,grade:e.grade,evidence:'delayed',predicted:e.aiPrediction,lagRatio:typeof e.aiLagRatio==='number'?e.aiLagRatio:null})}return out.sort((a,b)=>a.at-b.at).slice(-512)}
function reviseCard(old,q,a,tags,sourceText,now){
 if(!old)return null;const changed=old.q!==q||old.a!==a;return {...old,q,a,tags,source:sourceText,updated:now,...(changed?{aiRevision:revision(old)+1,aiActiveReps:0,aiActiveLapses:0,aiStability:0,aiScheduleAt:0,aiDifficulty:5,aiRateScale:1,interval:0,state:'learning',step:0,due:now}:{} )};
}
function cardVersion(c){const h=Array.isArray(c.history)?c.history:[];return JSON.stringify([c.id,c.q,c.a,c.updated||0,h.length,h.at(-1)?.at||0,revision(c)])}
function schedule(card,value,opts={}){
 const now=Number(opts.now??Date.now()),revealedAt=opts.revealedAt,receipt=opts.receipt;
 if(!card||!C.GRADES.includes(value)||!Number.isFinite(revealedAt)||revealedAt>now||typeof receipt!=='string'||!receipt||(Array.isArray(card.history)?card.history:[]).some(h=>h.aiReceipt===receipt))return null;
 const active=activeHistory(card),last=active.at(-1),reps=activeReps(card),state=C.newState();
 state.prefs.targetRetention=Math.min(.95,Math.max(.85,finite(opts.targetRetention,.9)));state.events=Array.isArray(opts.events)?opts.events.slice(-512):[];
 const rec=C.noteOpen(state,source,now);const lastAt=last?.at??0,priorInterval=Math.max(0,finite(card.interval)*C.DAY||(last?finite(last.due)-last.at:0));
 Object.assign(rec,{last:lastAt||now,lastGradeAt:lastAt,lastScheduleAt:Math.min(lastAt,finite(card.aiScheduleAt,lastAt)||lastAt),interval:priorInterval,stability:Math.max(0,finite(card.aiStability,priorInterval||C.DAY)),difficulty:Math.min(10,Math.max(1,finite(card.aiDifficulty,5))),rateScale:Math.min(1.25,Math.max(.80,finite(card.aiRateScale,1))),ease:Math.min(3.2,Math.max(1.3,finite(card.ease,2.3))),reviews:reps,lapses:Math.max(0,finite(card.aiActiveLapses,finite(card.lapses))),due:finite(card.due,now)});
 const evidence=opts.attempted&&reps>0&&lastAt>0&&revealedAt-lastAt>=10*C.MINUTE?'delayed':'study';
 const prediction=evidence==='delayed'&&!(rec.lastGradeAt>rec.lastScheduleAt)?C.prediction(rec,revealedAt):null,next=C.grade(state,source,value,receipt,now,evidence);
 if(!next)return null;
 const history=[...(Array.isArray(card.history)?card.history:[]),{at:now,grade:value,due:next.due,aiEvidence:next.lastEvidence,aiPrediction:prediction,aiLagRatio:state.events.at(-1)?.lagRatio??null,aiReceipt:receipt,aiRevision:revision(card)}];
 return {...card,updated:now,history,reps:Math.max(0,finite(card.reps))+1,lapses:Math.max(0,finite(card.lapses))+(value==='again'?1:0),aiActiveLapses:next.lapses,due:next.due,interval:next.interval/C.DAY,ease:next.ease,state:['again','hard'].includes(value)?'learning':'review',step:value==='hard'?1:0,aiRevision:revision(card),aiActiveReps:reps+1,aiStability:next.stability,aiScheduleAt:next.lastScheduleAt,aiDifficulty:next.difficulty,aiRateScale:next.rateScale};
}
function mergeCard(current,incoming){
 if(!incoming||typeof incoming.id!=='string'||!incoming.id||incoming.id.length>180||typeof incoming.q!=='string'||typeof incoming.a!=='string'||!incoming.q.trim()||!incoming.a.trim())return {card:current||null,conflict:true};
 if(!Number.isFinite(incoming.due)||incoming.due<0||incoming.q.length>50000||incoming.a.length>100000||incoming.history!=null&&!Array.isArray(incoming.history))return {card:current||null,conflict:true};
 incoming={...incoming,history:(incoming.history||[]).filter(e=>Number.isFinite(e?.at)&&Number.isFinite(e?.due)&&C.GRADES.includes(e.grade))};
 if(!current)return {card:incoming,conflict:false};
 if(current.q!==incoming.q||current.a!==incoming.a)return {card:current,conflict:true};
 const oldH=Array.isArray(current.history)?current.history:[],newH=Array.isArray(incoming.history)?incoming.history:[];
 const key=e=>e.aiReceipt?'receipt:'+e.aiReceipt:JSON.stringify([e.at,e.grade,e.due]);
 const byId=new Map();for(const e of [...oldH,...newH])if(Number.isFinite(e?.at)&&C.GRADES.includes(e.grade)&&!byId.has(key(e)))byId.set(key(e),e);
 const newest=(newH.at(-1)?.at||0)>(oldH.at(-1)?.at||0)?incoming:(newH.at(-1)?.at||0)===(oldH.at(-1)?.at||0)&&finite(incoming.updated)>finite(current.updated)?incoming:current;
 return {card:{...newest,history:[...byId.values()].sort((a,b)=>a.at-b.at),reps:Math.max(finite(current.reps),finite(incoming.reps)),lapses:Math.max(finite(current.lapses),finite(incoming.lapses))},conflict:false};
}
function evidence(cards){let delayed=0,success=0,study=0,legacy=0;for(const c of cards)for(const e of (Array.isArray(c.history)?c.history:[])){if(e.aiEvidence==='delayed'){delayed++;if(['good','easy'].includes(e.grade))success++}else if(e.aiEvidence==='study')study++;else if(C.GRADES.includes(e.grade))legacy++}return {delayed,success,study,legacy}}
return {activeReps,activeHistory,buildQueue,eventSample,reviseCard,cardVersion,schedule,evidence,mergeCard};
});
