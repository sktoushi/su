const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000;
test('one-pass identity validation preserves dynamic flags, exact duplicates and chronological evidence',()=>{
 const state=C.newState(),src=C.identify('https://github.com/example/stash/issues/1');
 C.grade(state,src,'good','local',T,'study');const raw=JSON.parse(JSON.stringify(state)),copy=raw.records[src.key],dynamic='https://sktoushi.github.io/su/ls2027.html';
 raw.records[dynamic]={...copy,key:dynamic,url:dynamic};raw.records['https://example.invalid/?token=secret']={...copy};raw.records['not-canonical-url']={...copy};
 raw.events.push({...raw.events[0],id:'old-dynamic',key:dynamic,at:T-1});raw.events.push({...raw.events[0],grade:'again',at:T+1});raw.events.push({...raw.events[0],id:'unsafe',key:'https://example.invalid/?token=secret'});
 const rebuilt=C.sanitizeState(raw);assert.deepEqual(Object.keys(rebuilt.records).sort(),[src.key,dynamic].sort());assert.equal(rebuilt.records[dynamic].excludedDynamic,true);
 assert.deepEqual(rebuilt.events.map(e=>e.id),['old-dynamic','local']);assert.equal(rebuilt.events[0].excludedDynamic,true);assert.equal(rebuilt.events[1].grade,'good');
 assert.deepEqual(C.sanitizeState(rebuilt),rebuilt);
});
