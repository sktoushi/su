/* Human synthesis practice. No semantic model, network requests, or learner writes. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./srs-engine-ai.js'):root.SRSCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSInsight=api})(globalThis,function(C){
'use strict';
const MODES=['transfer','contrast','unclassified'],VERDICTS=['supports','qualifies','contradicts','unclear'],MAX_DRAFT=2000;
const normalized=x=>String(x||'').normalize('NFKC').trim().toLocaleLowerCase();
const clean=x=>typeof x==='string'?x.trim().slice(0,MAX_DRAFT):'';
function storedCard(r,now){if(!r||!(r.reviews>0)||r.blockedUntil>now)return null;const source=C.identify(r.key);if(!source||source.key!==r.key||!source.gradable)return null;return {key:r.key,url:r.key,cue:clean(r.cue).slice(0,240),topic:clean(r.topic).slice(0,60),family:source.family,priority:C.reviewPriority(r,now),reviews:r.reviews}}
function pairKey(a,b){return JSON.stringify([a.key,b.key].sort())}
function choosePair(state,{mode='transfer',anchorKey='',recentPairs=[]}={},rng=C.randomUnit,now=Date.now()){
 if(!MODES.includes(mode))return null;
 const cards=Object.values(state?.records||{}).map(r=>storedCard(r,now)).filter(c=>c&&c.cue&&(mode==='unclassified'||c.topic));
 const anchor=anchorKey?storedCard(state?.records?.[anchorKey],now):null;
 if(anchorKey&&!anchor)return null;
 const recent=new Set(Array.isArray(recentPairs)?recentPairs.slice(-12):[]);
 const primary=anchor||null;
 const normalizedTopic=c=>normalized(c.topic);
 const match=(a,b)=>a.key!==b.key&&(mode==='unclassified'||(a.topic&&b.topic&&(mode==='transfer'?normalizedTopic(a)!==normalizedTopic(b):normalizedTopic(a)===normalizedTopic(b))));
 if(primary&&mode!=='unclassified'&&!primary.topic)return null;
 const counts=new Map();for(const card of cards){const k=normalizedTopic(card);counts.set(k,(counts.get(k)||0)+1)}
 const possibilities=c=>mode==='unclassified'?cards.length-1:mode==='transfer'?cards.length-(counts.get(normalizedTopic(c))||0):(counts.get(normalizedTopic(c))||0)-1;
 const firstPool=primary?[primary]:cards.filter(c=>possibilities(c)>0);
 if(!firstPool.length)return null;
 // At most 12 recent unordered pairs. Prefer a primary with an unseen
 // compatible partner, without enumerating the archive's Cartesian product.
 const byKey=new Map(cards.map(c=>[c.key,c])),used=new Map();
 for(const raw of recent){let keys;try{keys=JSON.parse(raw)}catch{continue}if(!Array.isArray(keys)||keys.length!==2)continue;const [a,b]=keys.map(k=>byKey.get(k));if(!a||!b||!match(a,b))continue;used.set(a.key,(used.get(a.key)||0)+1);used.set(b.key,(used.get(b.key)||0)+1)}
 const freshFirst=primary?firstPool:firstPool.filter(c=>possibilities(c)>(used.get(c.key)||0));
 const weight=c=>1+.22*Math.min(3,c.priority||0);
 // Select only valid first candidates, then a compatible second. No O(N²)
 // enumeration of all possible pairs. Recent pairs are suppressed when an
 // actual alternative exists for the chosen first source.
 const a=C.weightedPick((freshFirst.length?freshFirst:firstPool).map(c=>({value:c,weight:weight(c)})),rng);
 const candidates=cards.filter(b=>match(a,b));
 if(!candidates.length)return null;
 const fresh=candidates.filter(b=>!recent.has(pairKey(a,b))),pool=fresh.length?fresh:candidates;
 const b=C.weightedPick(pool.map(c=>({value:c,weight:weight(c)*(c.family!==a.family?1.6:1)})),rng);
 if(!b)return null;
 return {mode,first:a,second:b,key:pairKey(a,b),repeated:recent.has(pairKey(a,b)),prompt:mode==='contrast'?'What consequential distinction separates these two ideas?':mode==='transfer'?'Could one causal mechanism explain both ideas across different topics?':'Is there a defensible connection, contrast, or no connection? Their relationship is unknown.'};
}
function manualPair(){return {mode:'unclassified',first:{key:'manual-a',url:'',cue:'',topic:'',family:''},second:{key:'manual-b',url:'',cue:'',topic:'',family:''},key:'manual',repeated:false,prompt:'Enter two ideas you remember. The relationship and provenance are unverified.'}}
function normalizeDraft(input={}){return {claimA:clean(input.claimA),claimB:clean(input.claimB),forgotA:input.forgotA===true,forgotB:input.forgotB===true,relationship:input.relationship==='none'?'none':input.relationship==='contrast'?'contrast':'mechanism',mechanism:clean(input.mechanism),boundary:clean(input.boundary),application:clean(input.application),test:clean(input.test),revision:clean(input.revision)}}
function recallReady(d){d=normalizeDraft(d);return !!(d.claimA||d.forgotA)&&!!(d.claimB||d.forgotB)}
function synthesisReady(d){d=normalizeDraft(d);return !!d.mechanism&&!!d.boundary&&!!d.test&&(d.relationship==='none'||!!d.application)}
function evidenceState(pair,checkedA,checkedB,verdictA,verdictB){
 const valid=v=>VERDICTS.includes(v)?v:'unreviewed';
 const a=pair?.first?.url&&checkedA===true?valid(verdictA):'unreviewed',b=pair?.second?.url&&checkedB===true?valid(verdictB):'unreviewed';
 return {a,b,status:a==='unreviewed'||b==='unreviewed'?'not-verified':a==='contradicts'||b==='contradicts'?'contradicted':a==='unclear'||b==='unclear'?'uncertain':a==='qualifies'||b==='qualifies'?'qualified':'self-checked-support'};
}
function formatInsight(pair,draft,evidence){
 if(!pair||!recallReady(draft)||!synthesisReady(draft))return null;
 const d=normalizeDraft(draft),src=c=>{const x=C.identify(c?.url);return c?.url&&x?.gradable&&x.key===c.key?x.key:'No source supplied'};
 const first=src(pair.first),second=src(pair.second);
 const e=evidenceState(pair,evidence?.checkedA,evidence?.checkedB,evidence?.verdictA,evidence?.verdictB);
 const rel={mechanism:'Proposed shared mechanism',contrast:'Proposed distinction',none:'No defensible connection found'}[d.relationship];
 return ['Human insight exercise (self-authored; no AI verification)','Mode: '+pair.mode,'Recall A: '+(d.forgotA&&!d.claimA?'Could not recall':d.claimA),'Recall B: '+(d.forgotB&&!d.claimB?'Could not recall':d.claimB),rel+': '+d.mechanism,'Boundary / counterexample: '+d.boundary,'Application: '+(d.application||'Not applicable'), 'Test or falsifying observation: '+d.test,'After checking: '+(d.revision||'No revision recorded'),'Source A: '+first+' — '+e.a,'Source B: '+second+' — '+e.b,'Evidence status: '+e.status].join('\n\n');
}
return {choosePair,manualPair,normalizeDraft,recallReady,synthesisReady,evidenceState,formatInsight};
});
