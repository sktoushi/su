const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const C=require('../common/srs-engine-ai.js'), D=require('../common/srs-deck-ai.js');
const now=1700000000000;
test('CSV quotes, embedded line breaks, CRLF, BOM and escaped quote',()=>{assert.deepEqual(D.parseCSV('\uFEFF"Question","Answer"\r\n"a,b","line 1\nline ""2"""\n').rows,[['Question','Answer'],['a,b','line 1\nline "2"']]);});
test('malformed CSV is counted and does not silently discard source rows',()=>{const p=D.parseCSV('"bad');assert.equal(p.malformed,1);assert.equal(p.rows.length,1)});
test('only approved same-origin local relative CSV routes',()=>{const b='https://sktoushi.github.io/su/flashcards-ai.html';assert.equal(D.deckURL('anki-pmbok.csv',b),'https://sktoushi.github.io/su/anki-pmbok.csv');for(const x of ['../a.csv','/a.csv','https://evil.example/a.csv','a.csv?token=3','a%2f.csv','a.js','//evil/a.csv'])assert.equal(D.deckURL(x,b),null)});
test('deduplication, multiple answers, header and reference metadata',async()=>{const d=await D.compileDeck('Question,Answer\nword,one\nword,two\none,word\narchive,20250217\nhttps://example.com/page,20260101\nonly\n', 'fixture',webcrypto);assert.equal(d.header,true);assert.equal(d.duplicates,1);assert.equal(d.rejected,1);assert.equal(d.references.length,2);assert.deepEqual(d.cards.find(c=>c.front==='word').answers,['one','two']);assert.equal(d.cards.length,3)});
test('stable card identities independent of row order; changed answer creates new card',async()=>{const a=await D.compileDeck('foo,bar\nx,y','fixture',webcrypto),b=await D.compileDeck('y,x\nbar,foo','fixture',webcrypto),c=await D.compileDeck('foo,bar2\nx,y','fixture',webcrypto);assert.deepEqual(a.cards.map(x=>x.id).sort(),b.cards.map(x=>x.id).sort());assert.notEqual(a.cards.find(x=>x.front==='foo').id,c.cards.find(x=>x.front==='foo').id)});
test('draw, skip and reveal are not grades; explicit study followed by delayed recall',async()=>{const deck=await D.compileDeck('one,two\nthree,four','fixture',webcrypto),state=C.newState(),r=D.choose(deck,state,[],now,()=>0);assert.equal(state.stats.graded,0);assert.equal(D.deckGrade(state,r.card,'good','1',now,null,true),null);assert.equal(D.deckGrade(state,r.card,'good','1',now,now,true).lastEvidence,'study');assert.equal(D.deckGrade(state,r.card,'good','1',now,now,true),null);assert.equal(D.deckGrade(state,r.card,'good','2',now+2*C.DAY,now+2*C.DAY,true).lastEvidence,'delayed');assert.equal(D.progress(deck,state,now).graded,1);assert.equal(C.sanitizeState(state).records[r.card.key].reviews,2)});
test('pair interleaving avoids immediately reversing a card when alternative exists',async()=>{const d=await D.compileDeck('a,b\nc,d','fixture',webcrypto),s=C.newState(),r=D.choose(d,s,[],now,()=>0),other=D.choose(d,s,[r.card],now,()=>0);assert.ok(!other.card.pairs.some(p=>r.card.pairs.includes(p)))});
test('due only never admits a fresh card or claims a future one is due',async()=>{const d=await D.compileDeck('a,b\nc,d','fixture',webcrypto),s=C.newState();assert.equal(D.choose(d,s,[],now,()=>0,'due'),null);D.deckGrade(s,d.cards[0],'good','1',now,now,false);assert.equal(D.choose(d,s,[],now,()=>0,'due'),null);assert.equal(D.choose(d,s,[],now+2*C.DAY,()=>0,'due').card.id,d.cards[0].id)});
test('date and URL references cannot receive recall grades',async()=>{const d=await D.compileDeck('text,20241201\nhttps://example.com/page,20241201','fixture',webcrypto),s=C.newState();assert.equal(d.cards.length,0);for(const ref of d.references)assert.equal(D.deckGrade(s,ref,'good','x',now,now,true),null);assert.equal(s.stats.graded,0)});
test('grade without attempted recall is study even after a long delay',async()=>{const d=await D.compileDeck('a,b','fixture',webcrypto),s=C.newState();D.deckGrade(s,d.cards[0],'good','1',now,now,true);assert.equal(D.deckGrade(s,d.cards[0],'good','2',now+2*C.DAY,now+2*C.DAY,false).lastEvidence,'study');assert.equal(s.stats.delayedAttempts,0)});
test('a same-link archival row is retained as reference, not rejected as a trivial flashcard',async()=>{const d=await D.compileDeck('https://example.com/abc,https://example.com/abc','fixture',webcrypto);assert.equal(d.references.length,1);assert.equal(d.rejected,0)});
test('CSV flashcard uses answer-reveal time rather than delayed grading time for model observation',async()=>{
 const d=await D.compileDeck('alpha,beta','fixture',webcrypto),s=C.newState(),card=d.cards[0];D.deckGrade(s,card,'good','initial',now,now,false);
 const reveal=now+C.DAY,settle=reveal+6*60*C.MINUTE,predicted=C.prediction(s.records[card.key],reveal);
 D.deckGrade(s,card,'good','later',settle,reveal,true);const e=s.events.at(-1);assert.equal(e.observedAt,reveal);assert.equal(e.at,settle);assert.equal(e.predicted,predicted);
});
test('due-only applies eligibility before pair interleaving and does not falsely finish',async()=>{
 const d=await D.compileDeck('a,b\nc,d\ne,f','fixture',webcrypto),s=C.newState(),a=d.cards[0],b=d.cards[2];D.deckGrade(s,a,'again','a',now,now,false);D.deckGrade(s,b,'again','b',now,now,false);
 const time=now+C.DAY;assert.equal(D.choose(d,s,[a],time,()=>0,'due').card.id,b.id);
 const result=D.choose(d,s,[a,b],time,()=>0,'due');assert.equal(result.reason,'due');assert.equal(result.card.id,a.id);
 assert.equal(D.choose(d,s,[a,b],now,()=>0,'due'),null);
});
test('mixed mode never returns empty merely because nonrecent candidates are unavailable',async()=>{
 const d=await D.compileDeck('a,b\nc,d','fixture',webcrypto),s=C.newState(),a=d.cards[0];D.deckGrade(s,a,'good','a',now,now,false);
 for(const c of d.cards.slice(1))C.markUnavailable(s,c.source,now);
 const result=D.choose(d,s,[a],now+2*C.DAY,()=>0,'mixed');assert.equal(result.card.id,a.id);assert.equal(result.reason,'due');
});
test('expanded state does not suppress new deck cards at the old local capacity',async()=>{
 const d=await D.compileDeck('a,b','fixture',webcrypto),s=C.newState(C.EXPANDED_RECORDS),src=C.identify('https://example.invalid/fixture/1');
 const r=C.grade(s,src,'good','r',now,'study');
 for(let i=2;i<=C.MAX_RECORDS;i++){const key='https://example.invalid/fixture/'+i;s.records[key]={...r,key,url:key}}
 const choice=D.choose(d,s,[],now,()=>0,'mixed');assert.equal(choice.reason,'new');assert(D.deckGrade(s,choice.card,'good','new',now,now,false));
});
