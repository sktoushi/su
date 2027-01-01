// Synthetic route adjustment behavior; no real learning outcomes or content.
const C=require('../common/srs-engine-ai.js'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),B=process.argv[2]?require(path.resolve(process.argv[2])):null,t=1700000000000;
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
function fixture(E){const s=E.newState();const ev=(version,key,grade)=>s.events.push({at:t,routeVersion:version,evidence:'delayed',routeForced:false,key:'https://example.invalid/card/'+key,grade});for(let i=0;i<40;i++)ev(1,'outlier-source','again');for(let i=0;i<12;i++){ev(2,'broad-'+i,'again');ev(3,'strong-'+i,'good')}return s}
function probs(E){const w=E.versionWeights(11,fixture(E),t),sum=w.reduce((s,x)=>s+x.weight,0);return w.map(x=>Math.round(10000*x.weight/sum)/100)}
function run(E,seed){const s=fixture(E),r=rng(seed),counts=Array(11).fill(0);for(let i=0;i<180;i++){const v=E.pickVersion(11,s,r,t+i);counts[v-1]++;E.noteRouteDraw(s,11,v,'draw-'+i,t+i)}return counts}
function average(E){const rows=Array.from({length:80},(_,i)=>run(E,4200+i));return Array.from({length:11},(_,i)=>Math.round(rows.reduce((a,r)=>a+r[i],0)/rows.length*100)/100)}
const labels=['one repeatedly failing source','12 distinct failing sources','12 distinct successful sources','no delayed evidence ×8'];
console.log(JSON.stringify({kind:'synthetic evidence response and opportunity allocation, not recall gain',labels,seeds:80,draws:180,baseline:B?{initialPercent:probs(B),meanDraws:average(B)}:null,candidate:{initialPercent:probs(C),meanDraws:average(C)},engineSHA256:crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../common/srs-engine-ai.js'))).digest('hex')},null,2));
