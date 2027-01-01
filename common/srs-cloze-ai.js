/* Exact-word reconstruction. Scores assistance, not semantic intelligence. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSCloze=api})(globalThis,function(){
'use strict';
const important=new Set(['not','no','never','unless','except','only','if','but','however','although','therefore','because','must','may','should','cannot','without','before','after','以上','以下','ない','場合','ただし','しかし','ので','から','なければ']);
const common=new Set(['a','an','the','of','to','in','for','with','on','at','is','are','was','were','it','this','that','and','or','as','be','by','は','が','を','に','の','で','と','も']);
const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ');
function tokenize(text){
 const s=String(text);
 if(typeof Intl.Segmenter==='function'){
  const locale=/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s)?'ja':undefined;
  return Array.from(new Intl.Segmenter(locale,{granularity:'word'}).segment(s),x=>({text:x.segment,word:!!x.isWordLike,norm:normalize(x.segment)}));
 }
 return (s.match(/[\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]+/gu)||[]).map(x=>({text:x,word:/[\p{L}\p{N}]/u.test(x),norm:normalize(x)}));
}
function score(t){if(important.has(t.norm))return 5;if(common.has(t.norm))return .4;if(/^\p{N}+$/u.test(t.norm))return 3.2;return Math.min(4,1.1+Array.from(t.norm).length/4)}
function chooseIndices(tokens,density=.4,rng=Math.random,max=48){
 const words=tokens.map((x,i)=>({x,i})).filter(z=>z.x.word&&z.x.norm.length);if(!words.length)return [];
 const count=Math.min(words.length,Math.max(1,Math.round(words.length*Math.max(.15,Math.min(.8,density)))),max);
 // Divide a passage into positional strata before drawing. Long passages
 // never concentrate every blank in their first or hardest paragraph.
 const picked=[];for(let bucket=0;bucket<count;bucket++){
  const a=Math.floor(bucket*words.length/count),b=Math.floor((bucket+1)*words.length/count),subset=words.slice(a,b);
  const ranked=subset.map(z=>({i:z.i,w:score(z.x)*(.4+Math.max(0,Math.min(.999999,rng())))})).sort((x,y)=>y.w-x.w);
  if(ranked.length)picked.push(ranked[0].i);
 }
 return picked.sort((a,b)=>a-b);
}
function create(text,density,rng){const tokens=tokenize(text),indices=chooseIndices(tokens,density,rng);return {tokens,indices,pos:0,results:{},current:{misses:0,hint:false,choice:false}}}
function answer(game){return game.tokens[game.indices[game.pos]]?.text??null}
function choices(game,rng=Math.random){const a=answer(game);if(a==null)return [];const norm=normalize(a),jp=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(a),seen=new Set([norm]);let pool=[];
 for(const t of game.tokens){if(!t.word||seen.has(t.norm)||/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t.text)!==jp)continue;seen.add(t.norm);pool.push({text:t.text,rank:Math.abs(Array.from(t.text).length-Array.from(a).length)+rng()})}
 if(pool.length<2)return [];pool.sort((u,v)=>u.rank-v.rank);const options=[a,...pool.slice(0,3).map(t=>t.text)];for(let i=options.length-1;i>0;i--){let j=Math.min(i,Math.floor(Math.max(0,rng())*(i+1)));[options[i],options[j]]=[options[j],options[i]]}return options;
}
function advance(game,type){if(answer(game)==null)return null;game.results[game.indices[game.pos]]=type;game.pos++;game.current={misses:0,hint:false,choice:false};return type}
function submit(game,input,mode='typed'){const a=answer(game);if(a==null||!String(input).trim())return null;if(mode==='choice')game.current.choice=true;if(normalize(a)!==normalize(input)){game.current.misses++;return 'retry'}
 return advance(game,game.current.misses||game.current.hint||game.current.choice?'assisted':'first-try');
}
function hint(game){const a=answer(game);if(a==null)return null;game.current.hint=true;return Array.from(a)[0]||''}
function reveal(game){return advance(game,'revealed')}
function stats(game){const vals=Object.values(game.results);return {total:game.indices.length,complete:game.pos,first:vals.filter(x=>x==='first-try').length,assisted:vals.filter(x=>x==='assisted').length,revealed:vals.filter(x=>x==='revealed').length}}
return {normalize,tokenize,chooseIndices,create,answer,choices,submit,hint,reveal,stats};
});
