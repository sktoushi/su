const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),p=require('./ls2027-inventory-proof-ai.json');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),inline=f=>[...read(f).matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim())[2],groups=[p.canonical,p.supplementary],targets=groups.flat();
test('LS2027 retains exactly twenty canonical and fifty-four verified supplemental targets',()=>{
 assert.equal(p.canonical.length,20);assert.equal(p.supplementary.length,54);assert.equal(new Set(targets).size,74);
 for(const name of ['ls2027.html','ls2027-ai.html'])assert.equal(read(name).split(p.after).length,2);
});
function legacy(bit,i){const draws=[bit,i],moves=[],link={},status={},context={crypto:{getRandomValues(x){assert.ok(draws.length);x[0]=draws.shift()}},Uint32Array,document:{getElementById:id=>id==='target-link'?link:status},window:{location:{replace:x=>moves.push(x)}}};vm.runInNewContext(inline('ls2027.html'),context);assert.equal(draws.length,0);assert.deepEqual(moves,[link.href]);return moves[0]}
test('each of the 74 legacy destinations is reachable with an independent fair group draw',()=>{
 for(let bit=0;bit<2;bit++)for(let i=0;i<groups[bit].length;i++)assert.equal(legacy(bit,i),groups[bit][i]);
});
function ai(bit){let pool;vm.runInNewContext(inline('ls2027-ai.html'),{crypto:{getRandomValues(x){x[0]=bit}},Uint32Array,document:{getElementById:()=>({})},AISRS:{explicitPick(x){pool=Array.from(x)}}});return pool}
test('AI receives exact chosen group, not a mixed pool, using existing explicit review selection',()=>{
 assert.deepEqual(ai(0),p.canonical);assert.deepEqual(ai(1),p.supplementary);
});
test('both pickers allocate exactly half of all low-bit outcomes to the canonical group',()=>{
 let legacyCanonical=0,aiCanonical=0;for(let bit=0;bit<100;bit++){if(p.canonical.includes(legacy(bit,0)))legacyCanonical++;if(ai(bit).length===20)aiCanonical++;}assert.equal(legacyCanonical,50);assert.equal(aiCanonical,50);
});
