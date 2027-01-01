const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../common/srs-atlas-ai.js'),graph=require('../srs-route-graph-ai.json'),manifest=require('../srs-exact-copy-manifest-ai.json');
test('atlas joins every exact original copy and all shared inputs; missing original paths stay absent',()=>{
 const atlas=A.make(graph,manifest);assert.equal(atlas.counts.exec,333);assert.equal(atlas.counts.shared,111);assert.equal(atlas.counts.missing,21);assert.equal(atlas.routes.length,11);assert.equal(atlas.all.length,444);
 for(const path of atlas.missingPaths){assert.equal(atlas.row(path),null);assert.equal(atlas.sourceUrl(path),null)}
 for(const f of manifest.files){assert.equal(atlas.row(f.source).clone,f.ai);assert(atlas.sourceUrl(f.source,true).includes('/blob/in/'));}
});
test('per-route closure terminates at top-entry re-entry and never links unknown paths',()=>{
 const atlas=A.make(graph,manifest);for(const r of atlas.routes){assert(r.paths.includes(r.start));assert(!r.paths.includes('all503020-scheduler.html'));assert.equal(r.paths.length,r.exec+r.shared)}
 assert(atlas.routes.some(r=>r.reentry));assert.equal(atlas.sourceUrl('../secret'),null);assert.equal(atlas.reachable('not-listed').paths.length,0);
 const bad={...manifest,files:manifest.files.slice(1)};assert.throws(()=>A.make(graph,bad),/coverage/);
});
