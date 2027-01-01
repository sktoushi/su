const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const base='https://sktoushi.github.io/su/';
const stable=C.identify('https://github.com/example/stash/issues/9');
const routes=['all503020v11.html','allrecent100books.html','skyway250628v5.html','ls2027.html','Proverbs.html','all503020v11-ai.html','common/random-utils-ai.js','srs-review-ai.html'];
test('local scheduler, shuffle and intermediate URLs cannot be graded; fixed reading and ordinary external content stay stable',()=>{
 for(const route of routes)assert.equal(C.identify(base+route).gradable,false,route);
 for(const url of [base+'view-now.html?fileName=test.pdf&page=19',base+'test.pdf#page=2','https://example.invalid/article.html','https://github.com/example/stash/issues/19','https://ryspare25.github.io/ref2603/view-now.html?fileName=test.pdf&page=29'])assert.equal(C.identify(url).gradable,true,url);
});
test('a forged gradable property cannot allocate a durable navigation card',()=>{
 const s=C.newState();for(const route of routes){const src={...C.identify(base+route),gradable:true};assert.equal(C.grade(s,src,'good','grade'+route,T,'study'),null);assert.equal(C.noteOpen(s,src,T),null)}
 assert.equal(Object.keys(s.records).length,0);assert.equal(s.stats.opened,routes.length);
});
test('historical navigation grades survive storage and backup without influencing qualified recall',()=>{
 const s=C.newState();C.grade(s,stable,'good','initial',T-D,'study');C.grade(s,stable,'good','later',T,'delayed',{rubric:7,confidence:.9,routeVersion:2});
 const raw=JSON.parse(JSON.stringify(s)),key=C.identify(base+'ls2027.html').key;raw.records[key]={...raw.records[stable.key],key,url:key,due:T-D};
 raw.events.push({...raw.events.at(-1),key,id:'historical-navigation',grade:'again',confidence:1,rubric:0,routeVersion:2});
 raw.stats.graded++;
 const clean=C.sanitizeState(raw),control=C.sanitizeState(s);
 assert.equal(clean.records[key].reviews,raw.records[key].reviews);assert.equal(clean.records[key].excludedDynamic,true);assert.equal(clean.events.length,raw.events.length);assert.equal(clean.events.at(-1).excludedDynamic,true);
 assert.equal(C.reviewPriority(clean.records[key],T),0);assert.equal(C.prediction(clean.records[key],T),null);
 for(const f of ['calibration','forgettingCurve','selfCalibration','comprehensionEvidence','routeEvidence','reviewWorkload'])assert.deepEqual(C[f](clean,T),C[f](control,T),f);
 assert.equal(C.recentEvidence(clean,T).excludedDynamic,1);assert.equal(C.recentEvidence(clean,T).grades,C.recentEvidence(control,T).grades);
 const backup=C.mergeBackup(C.newState(),C.backupState(clean));assert.equal(backup.records[key].reviews,raw.records[key].reviews);assert.equal(backup.events.find(e=>e.key===key).excludedDynamic,true);
});
test('exact internal card adapter identities survive classification without grading their launch pages',()=>{
 for(const url of [base+'flashcards-ai.html#card-'+'a'.repeat(64),base+'political_capital_study_lab-ai.html#card-adapter'])assert.equal(C.identify(url).gradable,true);
 for(const url of [base+'flashcards-ai.html',base+'flashcards-ai.html#card-short',base+'political_capital_study_lab-ai.html',base+'political_capital_study_lab-ai.html#unverified'])assert.equal(C.identify(url).gradable,false);
});
