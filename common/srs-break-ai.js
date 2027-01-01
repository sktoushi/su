/* Optional restorative visual break. No network, grading, attraction metrics,
 * preference profiles, time-spent measurements or engagement optimization. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./srs-engine-ai.js'):root.SRSCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSBreak=api})(globalThis,function(C){
'use strict';const KEY='rest-cadence-v1',EVERY=5,MIN_GAP=5*60000,KEEP=32;
function eligible(config){
 if(!config?.imageRepositories||typeof config.imageRepositories!=='object')return [];
 return Object.entries(config.imageRepositories).filter(([repo,entry])=>{const m=/^img([1-9]\d*)$/.exec(repo),n=m&&Number(m[1]);return !!m&&Number.isSafeInteger(n)&&n>=10&&typeof entry?.username==='string'&&/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(entry.username)}).map(([repo,entry])=>({repo,url:'https://'+entry.username.toLowerCase()+'.github.io/'+repo+'/all.html'}));
}
function selectTarget(config,rng=C.randomUnit){const rows=eligible(config);return rows.length?C.weightedPick(rows.map(x=>({value:x,weight:1})),rng):null}
function clean(raw,now=Date.now()){
 const id=x=>typeof x==='string'&&x.length<=100&&x.trim();
 return {count:Number.isInteger(raw?.count)?Math.max(0,Math.min(EVERY,raw.count)):0,seen:Array.isArray(raw?.seen)?[...new Set(raw.seen.filter(id))].slice(-KEEP):[],lastOffer:typeof raw?.lastOffer==='number'&&Number.isFinite(raw.lastOffer)&&raw.lastOffer>=0&&raw.lastOffer<=now?raw.lastOffer:0};
}
function recordGrade(raw,receipt,now=Date.now()){
 const s=clean(raw,now);if(typeof receipt!=='string'||!receipt.trim()||receipt.length>100||s.seen.includes(receipt))return {state:s,offer:false};
 s.seen.push(receipt);s.seen=s.seen.slice(-KEEP);s.count=Math.min(EVERY,s.count+1);
 const offer=s.count>=EVERY&&(!s.lastOffer||now-s.lastOffer>=MIN_GAP);if(offer){s.lastOffer=now;s.count=0}
 return {state:s,offer};
}
function recordBreak(raw,now=Date.now()){const s=clean(raw,now);s.count=0;s.lastOffer=now;return s}
function load(storage,now){try{return clean(JSON.parse(storage.getItem(KEY)),now)}catch{return clean(null,now)}}
function save(storage,state){try{storage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
function afterGrade(storage,receipt,now=Date.now(),preview=false){if(preview||!storage)return false;const x=recordGrade(load(storage,now),receipt,now);return save(storage,x.state)&&x.offer}
function onBreak(storage,now=Date.now(),preview=false){if(preview||!storage)return false;return save(storage,recordBreak(load(storage,now),now))}
return {eligible,selectTarget,clean,recordGrade,recordBreak,afterGrade,onBreak,EVERY,MIN_GAP,KEY};
});
