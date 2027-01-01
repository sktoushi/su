const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000;
const repo=(username='example')=>({username,issueStartNumber:1,issueEndNumber:100,probabilityBooster:1});
test('active variant scope follows deployed base family and owner, not a group-local future or historic family',()=>{
 const config={repositories:{stash11:repo(),stash12:repo()},repositories2x:{stash11x2:repo(),stash12x2:repo(),stash13:repo(),stash13x2:repo()}};
 assert.deepEqual(C.rangeList(config,'repositories2x',{activeOnly:true}).map(r=>r.name),['stash12x2']);
 config.repositories2x.stash12x2=repo('unexpected');assert.throws(()=>C.rangeList(config,'repositories2x',{activeOnly:true}),/No valid configured issues/);
});
test('fractional source windows remain integral and malformed or array configuration fails closed',()=>{
 const config={repositories:{stash12:repo()}},ranges=C.rangeList(config,'repositories',{lastN:2.5});
 assert.equal(ranges[0].start,99);assert.equal(ranges[0].count,2);
 for(const x of ['invalid',Infinity])assert.throws(()=>C.rangeList(config,'repositories',{lastN:x}),/Invalid configured issue window/);
 assert.throws(()=>C.rangeList(config,'repositories',{recentFraction:'bad'}),/Invalid configured recent fraction/);
 assert.throws(()=>C.rangeList({repositories:[repo()]},'repositories'),/Missing configured registry/);
 const choice=C.pickRegistry(config,'repositories',C.newState(),{lastN:2.5},()=>0,T);assert.match(choice.key,/\/issues\/99$/);
});
test('GitHub issue list, creation path, zero and impossible numbers remain observation-only even in historical state',()=>{
 const urls=['https://github.com/example/stash/issues','https://github.com/example/stash/issues/new','https://github.com/example/stash/issues/0','https://github.com/example/stash/issues/99999999999999999999999','https://github.com/example/stash/issues/1e+23'];
 for(const url of urls){const x=C.identify(url);assert.equal(x.gradable,false,url);assert.equal(C.identify(x.key).key,x.key);assert.equal(C.grade(C.newState(),x,'good','grade',T,'study'),null)}
 assert.equal(C.identify('https://github.com/example/stash/issues/0007').key,'https://github.com/example/stash/issues/7');
 const s=C.newState(),valid=C.identify('https://github.com/example/stash/issues/1'),r=C.grade(s,valid,'good','good',T,'study');s.records[urls[4]]={...r,key:urls[4],url:urls[4]};const clean=C.sanitizeState(s);assert.equal(clean.records[urls[4]].excludedDynamic,true);assert.equal(clean.records[urls[4]].reviews,1);
});
