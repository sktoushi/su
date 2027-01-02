const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),p=require('./ls2027-inventory-proof-ai.json');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),inline=f=>[...read(f).matchAll(/<script([^>]*)>([\s\S]*?)<\/script\s*>/gi)].find(x=>!x[1].includes('src=')&&x[2].trim())[2],targets=[...p.canonical,...p.supplementary];
test('LS2027 retains exactly twenty canonical and twenty-three verified supplemental targets',()=>{
 assert.equal(p.canonical.length,20);assert.equal(p.supplementary.length,23);assert.equal(new Set(targets).size,43);
 for(const name of ['ls2027.html','ls2027-ai.html'])assert.equal(read(name).split(p.after).length,2);
});
test('each of the 43 legacy indices reaches its exact configured issue with existing secure draw',()=>{
 for(let i=0;i<targets.length;i++){const moves=[],link={},status={},context={crypto:{getRandomValues(x){x[0]=i}},Uint32Array,document:{getElementById:id=>id==='target-link'?link:status},window:{location:{replace:x=>moves.push(x)}}};vm.runInNewContext(inline('ls2027.html'),context);assert.deepEqual(moves,[targets[i]]);assert.equal(link.href,targets[i])}
});
test('AI receives the same exact inventory with existing explicit review selection',()=>{
 let pool;vm.runInNewContext(inline('ls2027-ai.html'),{document:{getElementById:()=>({})},AISRS:{explicitPick(x){pool=Array.from(x)}}});assert.deepEqual(pool,targets);
});
