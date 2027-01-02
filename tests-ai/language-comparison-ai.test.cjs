const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const anchor=C.identify('https://github.com/example/stash1/issues/1'),sentence=C.identify('https://tatoeba.org/en/sentences/show/1234');
test('exact language source kinds receive short contextual prompts without requiring typing or asserting a connection',()=>{
 const s=C.newState(),seen=new Set(),before=JSON.stringify(s);
 for(let i=1;i<=100;i++){const source=C.identify('https://tatoeba.org/en/sentences/show/'+i),hint={anchorKey:anchor.key,kind:'passive-discovery'},p=C.mentalComparisonPrompt(s,hint,null,source,T);assert(p.id.startsWith('language-'));assert.match(p.text,/no writing or rating needed/);assert(p.text.length<230);assert(!/Japanese|English|correct answer/.test(p.text));seen.add(p.id);assert.deepEqual(C.comparisonPromptText(hint.kind,p.id),p)}
 assert.equal(seen.size,3);assert.equal(JSON.stringify(s),before);
});
test('language anchor can contextualize a nonlanguage destination without changing either source or explicit gap repair',()=>{
 const s=C.newState(),hint={anchorKey:sentence.key,kind:'transfer'};const p=C.mentalComparisonPrompt(s,hint,null,anchor,T);assert(p.id.startsWith('language-'));
 C.grade(s,anchor,'good','seed',T-3*D,'study');const r=C.grade(s,anchor,'good','delayed',T-D,'delayed',{rubric:0});assert.equal(C.mentalComparisonPrompt(s,hint,r,anchor,T).id,'mechanism');
});
test('forged source kind without exact URL identity does not trigger a language prompt',()=>{
 const src=C.identify('https://example.invalid/source/2'),s=C.newState(),h={anchorKey:anchor.key,kind:'passive-discovery'};
 const p=C.mentalComparisonPrompt(s,h,null,src,T);assert(!p.id.startsWith('language-'));assert.deepEqual(C.mentalComparisonPrompt(s,h,null,{...src,kind:'language'},T),p)
});
test('dynamic language-container URL does not justify a contextual prompt',()=>{
 const s=C.newState(),h={anchorKey:'https://tatoeba.org/en/sentences/search',kind:'passive-discovery'},p=C.mentalComparisonPrompt(s,h,null,anchor,T);assert(!p.id.startsWith('language-'))
});
