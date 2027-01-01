const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const root='https://github.com/example/stash12/issues/',parent=C.identify(root+1),comment=C.identify(root+'1#issuecomment-123'),sibling=C.identify(root+'1#issuecomment-456'),other=C.identify(root+2);
const cfg=n=>({repositories:{stash12:{username:'example',issueStartNumber:1,issueEndNumber:n,probabilityBooster:1}}});
const options={association:true};
test('recent comment excludes its parent from ordinary registry discovery when alternatives exist',()=>{
 for(const observe of [C.notePresented,C.noteOpen]){
  const s=C.newState();observe(s,comment,T-1000);
  for(const u of [0,.2,.5,.9,.999999])assert.equal(C.pickRegistry(cfg(2),'repositories',s,options,()=>u,T).key,other.key);
  assert.equal(C.pickRegistry(cfg(1),'repositories',s,options,()=>0,T).key,parent.key);
  assert.equal(C.pickRegistry(cfg(2),'repositories',s,{},()=>0,T).key,parent.key);
 }
});
test('explicit discovery separates parent and sibling from recent comment only with viable alternatives',()=>{
 const s=C.newState();C.notePresented(s,comment,T-1000);
 for(const u of [0,.2,.5,.9,.999999])assert.equal(C.pickExplicit([parent.key,sibling.key,other.key],s,options,()=>u,T).key,other.key);
 assert.equal(C.pickExplicit([parent.key,sibling.key],s,options,()=>0,T).key,parent.key);
 assert.equal(C.pickExplicit([parent.key,sibling.key,other.key],s,{},()=>0,T).key,parent.key);
});
test('passive revisit does not reopen another section of a recently encountered page',()=>{
 const s=C.newState();C.noteOpen(s,parent,T-8*D);C.noteOpen(s,other,T-8*D);C.notePresented(s,comment,T-1000);
 assert.equal(C.pickPassiveRevisit(Object.values(s.records),s,()=>1,()=>0,T).key,other.key);
 assert.equal(C.pickPassiveRevisit([s.records[parent.key]],s,()=>1,()=>0,T),null);
});
test('fallback honors exact section alternatives without merging their records',()=>{
 const s=C.newState();C.grade(s,parent,'good','p',T-10000,'study');C.grade(s,sibling,'good','sib',T-10000,'study');C.grade(s,other,'good','other',T-10000,'study');C.notePresented(s,comment,T-1000);
 assert.equal(C.pickExplicit([parent.key,sibling.key,other.key],s,options,()=>0,T).key,other.key);
 assert.equal(C.pickExplicit([parent.key,sibling.key],s,options,()=>0,T).key,parent.key);
 assert.equal(Object.keys(s.records).length,3);
});
