const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const root='https://github.com/example/stash12/issues/',cfg={repositories:{stash12:{username:'example',issueStartNumber:1,issueEndNumber:20,probabilityBooster:1}}},opt={association:true};
const u=C.identify(root+'1#issuecomment-123');
function seq(...x){let i=0;return()=>x[Math.min(i++,x.length-1)]}
test('eligible passive comment revisits use exact stable anchor and create no grade',()=>{
 const s=C.newState();C.noteOpen(s,u,T-8*D);
 const before=JSON.stringify(s),p=C.pickRegistry(cfg,'repositories',s,opt,seq(.5,0,0),T);
 assert.equal(p.key,u.key);assert.equal(p.url,u.key);assert.equal(p.reason,'passive-revisit');assert.equal(JSON.stringify(s),before);
 assert.equal(C.pickRegistry(cfg,'repositories',s,{},seq(.5,0,0),T).key.includes('#'),false);
});
test('out-of-range, wrong owner, held, recent, graded or related-page comment is not a passive revisit',()=>{
 for(const mode of ['outside','owner','held','recent','graded','related']){
  const s=C.newState(),src=C.identify(mode==='outside'?root+'99#issuecomment-123':mode==='owner'?'https://github.com/other/stash12/issues/1#issuecomment-123':u.key);
  C.noteOpen(s,src,mode==='recent'?T-1000:T-8*D);
  if(mode==='held')C.markUnavailable(s,src,T);
  if(mode==='graded')C.grade(s,src,'good','g',T-8*D,'study');
  if(mode==='related')C.notePresented(s,C.identify(root+1),T-1000);
  const p=C.pickRegistry(cfg,'repositories',s,opt,seq(.5,0,0),T);assert.notEqual(p?.reason,'passive-revisit',mode);
 }
});
test('passive revisit in a recent-number window cannot escape the active parent scope',()=>{
 const s=C.newState();C.noteOpen(s,u,T-8*D);
 assert.notEqual(C.pickRegistry(cfg,'repositories',s,{...opt,lastN:5},seq(.5,0,0),T)?.reason,'passive-revisit');
});
