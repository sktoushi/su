const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'..'),origin='https://sktoushi.github.io/su/',engine=fs.readFileSync(path.join(root,'common/srs-engine-ai.js'),'utf8'),map=fs.readFileSync(path.join(root,'common/srs-route-map-ai.js'),'utf8'),newRouter=fs.readFileSync(path.join(root,'common/srs-router-ai.js'),'utf8'),oldRouter=fs.readFileSync(process.argv[2]||'../wave78-before-router.js','utf8');
class Store{constructor(){this.map=new Map()}get length(){return this.map.size}getItem(k){return this.map.get(String(k))??null}setItem(k,v){this.map.set(String(k),String(v))}removeItem(k){this.map.delete(String(k))}key(i){return [...this.map.keys()][i]??null}}
function boot(router,pathname,local,session){const location=new URL(pathname,origin),moves=[];location.replace=u=>moves.push(String(u));location.assign=location.replace;const sandbox={URL,URLSearchParams,Date,Math,Map,Set,Proxy,console,location,document:{currentScript:{src:origin+'common/srs-router-ai.js'},referrer:'',addEventListener(){}},crypto:webcrypto,localStorage:local,sessionStorage:session,navigator:{},indexedDB:{open:n=>n}};sandbox.window=sandbox;const c=vm.createContext(sandbox);for(const x of [engine,map,router])vm.runInContext(x,c);return {a:c.AISRS,moves}}
function run(router){const local=new Store(),session=new Store();let {a,moves}=boot(router,'srs-dashboard-ai.html',local,session);const study=a.startStudySession(5,'mixed',7);a.newRun({max:7,studyId:study.id});a.deliver('https://example.invalid/real');const real=moves[0],id=a.readPending().id;
 for(let i=0;i<40;i++){({a,moves}=boot(router,'allv3-ai.html?preview=1',local,session));a.startStudySession(5,'mixed',2);a.newRun({max:2,preview:true});a.deliver('https://example.invalid/dry/'+i)}
 const preview=new URL(moves[0]);preview.searchParams.delete('preview');
 let realPage=boot(router,real,local,session).a,realPreserved=realPage.readPending()?.id===id,studyPreserved=realPage.getStudySession(study.id)?.id===study.id;
 let dryPage=boot(router,preview.href,local,session).a;const accepted=!!dryPage.openPending()&&!!dryPage.gradePending('good');
 return {realPreserved,studyPreserved,previewAcceptedAsReal:accepted}
}
const counts={old:{realPreserved:0,studyPreserved:0,previewAcceptedAsReal:0},next:{realPreserved:0,studyPreserved:0,previewAcceptedAsReal:0}};
for(let i=0;i<10;i++)for(const [router,k] of [[oldRouter,'old'],[newRouter,'next']])for(const [name,value] of Object.entries(run(router)))counts[k][name]+=Number(value);
assert.equal(counts.next.realPreserved,10);assert.equal(counts.next.studyPreserved,10);assert.equal(counts.next.previewAcceptedAsReal,0);
console.log(JSON.stringify({sameTabFixtures:10,previewDrawsEach:40,...counts},null,2));
