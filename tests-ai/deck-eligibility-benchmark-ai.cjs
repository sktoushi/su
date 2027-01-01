const assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs'),{webcrypto}=require('crypto'),C=require('../common/srs-engine-ai.js'),D=require('../common/srs-deck-ai.js'),ctx={module:{exports:{}},require:()=>C};vm.runInNewContext(fs.readFileSync(process.argv[2]||'../wave66-before-deck.cjs','utf8'),ctx);const B=ctx.module.exports;
const t=1700000000000,now=t+2*C.DAY;
(async()=>{const deck=await D.compileDeck(Array.from({length:10},(_,i)=>'q'+i+',a'+i).join('\n'),'synthetic',webcrypto);
 let emptyBefore=0,emptyAfter=0,mixedBefore=0,mixedAfter=0,unchanged=0;
 for(let i=0;i<1000;i++){
  const s=C.newState(),a=deck.cards[i%deck.cards.length];D.deckGrade(s,a,'good','a',t,t,false);
  if(!B.choose(deck,s,[a],now,()=>.25,'due'))emptyBefore++;
  const due=D.choose(deck,s,[a],now,()=>.25,'due');if(!due)emptyAfter++;else assert.equal(due.card.id,a.id);
  for(const c of deck.cards)if(c.id!==a.id)C.markUnavailable(s,c.source,t);
  if(!B.choose(deck,s,[a],now,()=>.25,'mixed'))mixedBefore++;
  if(!D.choose(deck,s,[a],now,()=>.25,'mixed'))mixedAfter++;
  const clean=C.newState(),prev=[deck.cards[(i+3)%deck.cards.length]],x=B.choose(deck,clean,prev,now,()=>((i*599)%999)/999),y=D.choose(deck,clean,prev,now,()=>((i*599)%999)/999);
  assert.equal(x.card.id,y.card.id);assert.equal(x.reason,y.reason);unchanged++;
 }
 console.log(JSON.stringify({dueOnly:{falseEmptyBefore:emptyBefore,falseEmptyAfter:emptyAfter,opportunities:1000},mixedAllNonrecentBlocked:{falseEmptyBefore:mixedBefore,falseEmptyAfter:mixedAfter,opportunities:1000},coldMixedControlExact:unchanged},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
