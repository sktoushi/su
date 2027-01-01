// Read-only prepublication and postpublication checks.
// Usage: node tests-ai/release-guard-ai.cjs [expectedRevision] [observedRevision]
// Without arguments the checked-out tree must exactly match HEAD.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),manifest=require('../srs-exact-copy-manifest-ai.json');
function validateRoutes(read,manifestValue=manifest){
 const errors=[],routes=[...new Set(manifestValue.files.flatMap(x=>[x.source,x.ai]))];
 for(const f of routes){
  try{
   const data=read(f),text=Buffer.isBuffer(data)?data.toString('utf8'):String(data);
   if(Buffer.byteLength(text)<128){errors.push({file:f,reason:'unexpectedly short mapped file'});continue}
   if(/\.html?$/i.test(f)&&!/<(?:!doctype\s+html|html\b|head\b|body\b|script\b|meta\b|link\b|main\b)/i.test(text))errors.push({file:f,reason:'not recognizable HTML'});
  }catch{errors.push({file:f,reason:'unreadable mapped file'})}
 }
 return {checked:routes.length,errors};
}
function git(args){return execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:16*1024*1024}).trim()}
function main(expected='HEAD',actual=null){
 const routes=validateRoutes(f=>fs.readFileSync(path.join(root,f)));
 const worktree=git(['status','--porcelain']);
 const names=actual?git(['diff','--name-only',expected,actual]).split('\n').filter(Boolean):[];
 const ok=!routes.errors.length&&!worktree&&!names.length;
 console.log(JSON.stringify({ok,mappedFiles:routes.checked,routeErrors:routes.errors,dirtyWorktree:!!worktree,unexpectedRemoteFileCount:names.length,unexpectedRemoteFiles:names.slice(0,30)},null,2));
 if(!ok)process.exitCode=1;
}
if(require.main===module)main(process.argv[2]||'HEAD',process.argv[3]||null);
module.exports={validateRoutes};
