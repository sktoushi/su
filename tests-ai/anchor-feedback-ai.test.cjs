const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../common/srs-engine-ai.js'),T=1700000000000,D=C.DAY;
const src=i=>C.identify('https://github.com/example/stash'+(i%5+1)+'/issues/'+i),target=i=>C.identify('https://github.com/example/stash99/issues/'+i);
function fixture(){const s=C.newState();for(let i=1;i<=4;i++){C.noteOpen(s,src(i),T-4*D);C.noteOpen(s,src(i),T-2*D)}return s}
function rng(seed){let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)}
function pick(s,i){const r=rng(i*2654435761),xs=[0];return C.passiveDiscoveryBridge(s,target(9000+i),T,()=>xs.length?xs.shift():r())}
function cast(s,i,j,kind,vote,at=T-j){return C.noteComparisonFeedback(s,{kind,anchorKey:src(i).key},target(100*i+j).key,'mechanism',vote,'receipt-'+i+'-'+j,at)}
test('single-pair or wrong-kind ratings do not influence optional comparison anchor choice',()=>{const a=fixture(),b=fixture();for(let j=1;j<=2;j++)assert(cast(b,1,j,'passive-discovery','helpful'));for(let j=1;j<=8;j++)assert(cast(b,2,j,'contrast','no-link'));for(let i=1;i<=1000;i++)assert.deepEqual(pick(a,i),pick(b,i));for(let j=3;j<=8;j++)assert(cast(b,1,j,'passive-discovery','helpful',T-70*D));for(let i=1;i<=1000;i++)assert.deepEqual(pick(a,i),pick(b,i));});
test('sufficient distinct-pair feedback gently changes eligible anchor distribution, not the target, state, or cooldown',()=>{const s=fixture(),neutral=fixture();for(let j=1;j<=6;j++){assert(cast(s,1,j,'passive-discovery','helpful'));assert(cast(s,2,j,'passive-discovery','no-link'))}const counts=[0,0,0,0,0],base=[0,0,0,0,0],before=JSON.stringify(s);for(let i=1;i<=4000;i++){const a=pick(neutral,i),b=pick(s,i);base[Number(a.anchorKey.split('/').at(-1))]++;counts[Number(b.anchorKey.split('/').at(-1))]++}assert(counts[1]>base[1]&&counts[2]<base[2]);assert(counts.every((n,i)=>i===0||n>750));assert.equal(JSON.stringify(s),before);C.notePresented(s,src(1),T-1);for(let i=0;i<100;i++)assert.notEqual(pick(s,i).anchorKey,src(1).key);assert.equal(s.stats.graded,0)});

test('comment siblings on one counterpart page cannot inflate anchor-rating support',()=>{
 const neutral=fixture(),s=fixture(),a=src(1).key,b=target(111).key;
 for(let i=1;i<=8;i++)assert(C.noteComparisonFeedback(s,{kind:'passive-discovery',anchorKey:a},b+'#issuecomment-'+i,'mechanism','helpful','alias-'+i,T-i));
 assert.equal(s.comparisonFeedback.length,8);
 for(let i=1;i<=1000;i++)assert.deepEqual(pick(s,i),pick(neutral,i));
});
