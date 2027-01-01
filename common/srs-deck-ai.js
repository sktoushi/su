/* Bidirectional deck adapter for SRS AI. Original CSV remains the source of truth. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./srs-engine-ai.js'):root.SRSCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSDeck=api})(globalThis,function(C){
'use strict';
function parseCSV(text){
 let rows=[],row=[],field='',quoted=false,afterQuote=false,malformed=0;
 const source=String(text).replace(/^\uFEFF/,'');
 function finishRow(){row.push(field);if(row.some(x=>x.trim()))rows.push(row);row=[];field='';afterQuote=false}
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(quoted){if(c==='"'){if(source[i+1]==='"'){field+='"';i++}else{quoted=false;afterQuote=true}}else field+=c;continue}
  if(c==='"'&&field.length===0&&!afterQuote){quoted=true;continue}
  if(c===','){row.push(field);field='';afterQuote=false;continue}
  if(c==='\n'||c==='\r'){if(c==='\r'&&source[i+1]==='\n')i++;finishRow();continue}
  if(afterQuote&&/\s/.test(c))continue;
  if(afterQuote){malformed++;afterQuote=false}
  field+=c;
 }
 if(quoted)malformed++;
 if(field.length||row.length)finishRow();
 return {rows,malformed};
}
function dateCode(s){if(!/^\d{8}$/.test(s))return false;const y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8);return y>=1900&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=new Date(Date.UTC(y,m,0)).getUTCDate()}
function linkOnly(s){try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!/\s/.test(s)&&!!C.identify(s)}catch{return false}}
function deckURL(target,base){
 if(typeof target!=='string'||!target||target.length>240||!/^[-\w./]+\.csv$/i.test(target)||target.split('/').some(p=>!p||p==='.'||p==='..'))return null;
 const u=new URL(target,base),b=new URL(base);return u.origin===b.origin&&u.pathname.startsWith('/su/')?u.href:null;
}
async function digest(s,crypto=globalThis.crypto){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
async function compileDeck(text,deckId,crypto=globalThis.crypto){
 const p=parseCSV(text),pairs=new Map(),directions=new Map(),refs=[];let rejected=0,duplicates=0,header=false;
 for(let i=0;i<p.rows.length;i++){
  const row=p.rows[i];
  if(i===0&&row.length===2&&/^(question|front|term|word)$/i.test(row[0].trim())&&/^(answer|back|definition|meaning)$/i.test(row[1].trim())){header=true;continue}
  if(row.length!==2||!row[0].trim()||!row[1].trim()){rejected++;continue}
  const a=row[0].trim(),b=row[1].trim();if(a===b&&!linkOnly(a)){rejected++;continue}
  const pairKey=JSON.stringify([a,b].sort());
  if(pairs.has(pairKey)){duplicates++;continue}pairs.set(pairKey,[a,b]);
  if(dateCode(a)||dateCode(b)||linkOnly(a)||linkOnly(b)){
   refs.push({pairKey,front:dateCode(a)?b:a,back:dateCode(a)?a:b,reference:true});continue;
  }
  for(const [front,back] of [[a,b],[b,a]]){let value=directions.get(front);if(!value){value={answers:new Set(),pairs:new Set()};directions.set(front,value)}value.answers.add(back);value.pairs.add(pairKey)}
 }
 const cards=await Promise.all([...directions].map(async([front,v])=>{
  // Identity includes the actual answer set, so changed source content is never mistaken for old evidence.
  const answers=[...v.answers].sort(),id=await digest(JSON.stringify([deckId,front,answers]),crypto);
  const key='https://sktoushi.github.io/su/flashcards-ai.html#card-'+id;
  return {id,key,front,answers,pairs:[...v.pairs],reference:false,source:{...C.identify(key),family:'deck:'+deckId.slice(0,24),gradable:true}}
 }));
 const references=await Promise.all(refs.map(async r=>({...r,id:await digest(JSON.stringify([deckId,r.pairKey]),crypto),pairs:[r.pairKey]})));
 return {cards,references,rows:p.rows.length,header,rejected,duplicates,malformed:p.malformed};
}
function choose(deck,state,recent=[],now=Date.now(),rng=C.randomUnit,mode='mixed'){
 const recentPairs=new Set(recent.slice(-3).flatMap(c=>c.pairs)),last=recent.at(-1);
 // Apply the requested study mode and availability before interleaving.
 // Otherwise a fresh or temporarily blocked nonrecent card can hide due work.
 const isReference=mode==='references';
 const canAdmit=isReference||Object.values(state.records).filter(r=>r.reviews>0).length<C.stateCapacity(state);
 const source=isReference?deck.references:deck.cards.filter(c=>{
  const r=state.records[c.key];
  return !(r?.blockedUntil>now)&&(mode==='due'?C.reviewPriority(r,now)>0:canAdmit||r?.reviews>0);
 });if(!source.length)return null;
 let eligible=source.filter(c=>!recentPairs.has(c.pairs[0])&&!c.pairs.some(p=>recentPairs.has(p)));
 if(!eligible.length)eligible=source.filter(c=>c.id!==last?.id);
 if(!eligible.length)eligible=source;
 if(isReference)return {card:eligible[Math.min(eligible.length-1,Math.floor(rng()*eligible.length))],reason:'reference'};
 const due=eligible.filter(c=>C.reviewPriority(state.records[c.key],now)>0);
 const fresh=eligible.filter(c=>!state.records[c.key]?.reviews);
 if(due.length&&(mode==='due'||!fresh.length||!canAdmit||rng()<C.dueShare(state,due.length,state.prefs.reviewShare,now))){
  const r=C.selectDue(due.map(c=>state.records[c.key]),state,now,rng)?.record;
  if(r)return {card:due.find(c=>c.key===r.key),reason:'due'};
 }
 if(mode==='due')return null;
 if(fresh.length&&canAdmit)return {card:fresh[Math.min(fresh.length-1,Math.floor(rng()*fresh.length))],reason:'new'};
 // Early practice is explicit, not forced or scheduled as due.
 const reviewed=eligible.filter(c=>state.records[c.key]?.reviews);
 if(!reviewed.length)return null;
 return {card:reviewed[Math.min(reviewed.length-1,Math.floor(rng()*reviewed.length))],reason:'early'};
}
function deckGrade(state,card,grade,receipt,now,revealAt,attempted){
 if(!card||card.reference||!Number.isFinite(revealAt)||revealAt>now||!receipt)return null;
 if(!state.records[card.key]&&Object.values(state.records).filter(r=>r.reviews>0).length>=C.stateCapacity(state))return null;
 const old=state.records[card.key];const evidence=attempted&&old?.reviews&&revealAt-old.lastGradeAt>=10*C.MINUTE?'delayed':'study';
 return C.grade(state,card.source,grade,receipt,now,evidence,{recallAt:revealAt});
}
function progress(deck,state,now=Date.now()){let graded=0,due=0;for(let c of deck.cards){const r=state.records[c.key];if(r?.reviews){graded++;if(C.reviewPriority(r,now)>0)due++}}return {total:deck.cards.length,graded,due,references:deck.references.length}}
return {parseCSV,dateCode,linkOnly,deckURL,digest,compileDeck,choose,deckGrade,progress};
});
