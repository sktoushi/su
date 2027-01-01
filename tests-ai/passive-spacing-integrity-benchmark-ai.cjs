const C=require('../common/srs-engine-ai.js'),B=require(require('node:path').resolve(process.argv[2])),assert=require('node:assert/strict'),T=1700000000000,D=C.DAY,M=C.MINUTE;
function run(E,mode,n){const s=E.newState(),src=E.identify('https://example.invalid/lesson/'+n);let at=T;
 if(mode==='massed')for(let j=0;j<n;j++){E.noteOpen(s,src,at);at+=M}
 else if(mode==='fully spaced')for(let j=0;j<n;j++){E.noteOpen(s,src,at);at+=E.passiveRevisitGap(j+1)}
 else{E.noteOpen(s,src,at);for(let j=1;j<n;j++){at+=M;E.noteOpen(s,src,at)}at+=D;E.noteOpen(s,src,at)}
 const row=s.records[src.key],count=E.passiveSpacedOpenCount?E.passiveSpacedOpenCount(row):row.exposures;const gap=E.passiveRevisitGap(count);assert.equal(s.stats.graded,0);return{gapDays:gap/D,count,exposures:row.exposures}}
const results=['massed','fully spaced','mixed'].map(mode=>{const rows=Array.from({length:40},(_,i)=>({raw:run(B,mode,i+2),candidate:run(C,mode,i+2)}));if(mode==='massed')assert(rows.every(x=>x.candidate.gapDays===1));if(mode==='fully spaced')assert(rows.every(x=>x.raw.gapDays===x.candidate.gapDays));if(mode==='mixed')assert(rows.every(x=>x.candidate.gapDays===3));const mean=(side,key)=>rows.reduce((s,r)=>s+r[side][key],0)/rows.length;return{mode,count:40,baselineMeanGap:mean('raw','gapDays'),candidateMeanGap:mean('candidate','gapDays'),candidateMeanSpacedCount:mean('candidate','count')}});
console.log(JSON.stringify({kind:'synthetic opening sequences, not actual memory strength',results},null,2));
