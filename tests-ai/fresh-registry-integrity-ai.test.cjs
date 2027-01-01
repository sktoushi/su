const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs'),{webcrypto}=require('crypto'),{TextEncoder}=require('util');
const code=fs.readFileSync(require.resolve('../common/all-config-fresh-ai.js'),'utf8'),actual=JSON.parse(fs.readFileSync(require.resolve('../config/all.json'),'utf8')),T=1700000000000,KEY='su:all-config-fresh:v1:/su/config/all.json';
const plain=x=>JSON.parse(JSON.stringify(x));
function harness(config,source=code){let now=T,reads=0,response=config,store=new Map();class D extends Date{static now(){return now}}const window={navigator:{}};let c={window,document:{currentScript:{src:'https://sktoushi.github.io/su/common/all-config-fresh-ai.js'}},URL,Date:D,AbortController,setTimeout,clearTimeout,crypto:webcrypto,TextEncoder,Uint8Array,Response,fetch:async()=>{reads++;return{ok:true,text:async()=>JSON.stringify(response)}},AISRS:{localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}}};vm.runInNewContext(source,c);return {api:window.AllConfigFresh,store,reads:()=>reads,time:n=>now=n,respond:x=>response=x}}
test('complete valid registry is cached for exactly two minutes; refresh cannot reuse expired malformed configuration',async()=>{
 const h=harness(actual);const first=await h.api.load();assert.equal(first.revision.length,64);assert.equal(h.reads(),1);assert.equal((await h.api.load()).revision,first.revision);assert.equal(h.reads(),1);
 h.time(T+119999);await h.api.load();assert.equal(h.reads(),1);
 const broken=plain(actual);delete broken.repositories2x;h.respond(broken);h.time(T+120000);await assert.rejects(h.api.load(),/Latest all.json unavailable/);assert.equal(h.reads(),2);
 h.respond(actual);assert.equal((await h.api.load()).revision,first.revision);assert.equal(h.reads(),3);
});
test('missing variant groups, arrays, invalid ranges/owners and huge inventories are not admitted to cache',async()=>{
 for(const mutate of [x=>delete x.repositories2x,x=>x.repositories3x=[],x=>x.repositories10x={},x=>Object.values(x.repositories)[0].issueEndNumber=2.5,x=>Object.values(x.repositories)[0].username='bad/path',x=>Object.values(x.repositories)[0].issueEndNumber=Number.MAX_SAFE_INTEGER]){
 const c=plain(actual);mutate(c);const h=harness(c);await assert.rejects(h.api.load(),/invalid all.json/);assert.equal(h.store.size,0)}
});
test('invalid warm-cache revision is rejected and valid live data fetched instead',async()=>{
 const h=harness(actual);h.store.set(KEY,JSON.stringify({text:JSON.stringify(actual),revision:'fake',checkedAt:T}));assert.equal((await h.api.load()).revision.length,64);assert.equal(h.reads(),1);
});
test('historical remap preserves exact known URLs and quickly refuses impossible old counts',()=>{
 const h=harness(actual),mem={history:[4,6],lastSeen:{0:100,1:200}},prior={stash:{username:'example',issueStartNumber:1,issueEndNumber:2}},urls=['https://github.com/example/stash/issues/2','https://github.com/example/stash/issues/3'];
 assert.deepEqual(plain(h.api.remapMemory(mem,prior,urls)),{history:[6,0],lastSeen:{0:200}});
 const bad={stash:{username:'example',issueStartNumber:1,issueEndNumber:Number.MAX_SAFE_INTEGER}};
 assert.deepEqual(plain(h.api.remapMemory(mem,bad,urls)),{history:[0,0],lastSeen:{}});
 assert.deepEqual(plain(h.api.remapMemory(mem,{stash:null},urls)),{history:[0,0],lastSeen:{}});
});
