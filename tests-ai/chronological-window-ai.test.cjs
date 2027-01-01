const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
function fixture(){const s=C.newState(),key='https://example.invalid/history';for(let i=0;i<512;i++)s.events.push({id:'receipt'+i,key,at:T+i*1000,grade:'good',evidence:'study'});return s}
test('loading shuffled historical receipts keeps the newest 512, not the final 512 insertion positions',()=>{
 const s=fixture(),newest=s.events.at(-1);s.events=[newest,...s.events.slice(0,-1),{id:'old',key:newest.key,at:T-D,grade:'again',evidence:'study'}];
 const verified=C.sanitizeState(s);assert.equal(verified.events.length,512);assert.equal(verified.events[0].id,'receipt0');assert.equal(verified.events.at(-1).id,'receipt511');assert(!verified.events.some(e=>e.id==='old'));
});
test('an out-of-order grade on a different source saves its record without displacing later calibration evidence',()=>{
 const s=fixture(),source=C.identify('https://example.invalid/older-valid-source');const before=s.events.map(e=>e.id);
 assert(C.grade(s,source,'good','older-grade',T-D,'study'));
 assert.deepEqual(s.events.map(e=>e.id),before);assert.equal(s.records[source.key].reviews,1);assert(C.receiptSettled(s,'older-grade'));assert.equal(s.stats.graded,1);
});
test('a conflicting imported receipt cannot rewrite local recall evidence or disorder the retained window',()=>{
 const s=C.sanitizeState(fixture()),b=C.backupState(s);b.state.events=b.state.events.map(e=>e.id==='receipt0'?{...e,at:T+2*D,grade:'again'}:e);
 const merged=C.mergeBackup(s,b);assert.equal(merged.events.length,512);assert.equal(merged.events[0].id,'receipt0');assert.equal(merged.events[0].at,T);assert.equal(merged.events[0].grade,'good');assert.equal(merged.events.at(-1).id,'receipt511');
});
