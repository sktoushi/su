/* Read-only structural audit of a source checkout at a named Git revision.
 * Usage: node tests-ai/route-audit-ai.cjs [repo] [revision] [base revision].
 * Optional parser dependency: npm install acorn, or point SRS_ACORN to it. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const acorn=require(process.env.SRS_ACORN||'acorn'),repo=process.argv[2]||process.cwd(),rev=process.argv[3]||'HEAD';
const cmd=(args,encoding='utf8')=>execFileSync('git',['-C',repo,...args],{encoding,maxBuffer:128*1024*1024});
function source(file,at=rev){return cmd(['show',at+':'+file]);}
const manifest=JSON.parse(source('srs-exact-copy-manifest-ai.json')),graph=JSON.parse(source('srs-route-graph-ai.json'));
const base=process.argv[4]||manifest.base,tree=new Set(cmd(['ls-tree','-r','--name-only',rev]).split('\n').filter(Boolean));
const map=new Map(manifest.files.map(x=>[x.source,x.ai])),report={revision:cmd(['rev-parse',rev]).trim(),sourceBase:base,clones:manifest.files.length,shared:graph.shared_data_files.length,missingClones:[],missingShared:[],changedOriginals:[],parseFailures:[],missingScripts:[],legacyScriptImports:[],rawNavigation:[],rawStorageMutation:[],metaRefresh:[],inlineHandlers:[],dynamicEval:[],scriptsParsed:0,declaredMissingOriginalPaths:Object.values(graph.missing_local_paths).flat().length};
function prop(n){return n?.type==='MemberExpression'?(n.computed&&n.property.type==='Literal'?String(n.property.value):!n.computed&&n.property.type==='Identifier'?n.property.name:null):null}
const isName=(n,name)=>n?.type==='Identifier'&&n.name===name;
function rawGlobal(n,name){return isName(n,name)||(n?.type==='MemberExpression'&&prop(n)===name&&n.object.type==='Identifier'&&['window','globalThis','self','document','top','parent'].includes(n.object.name))}
function walk(n,visit,parent=null){if(!n||typeof n.type!=='string')return;visit(n,parent);for(const [key,v] of Object.entries(n)){if(key==='type'||key==='start'||key==='end'||key==='loc')continue;if(Array.isArray(v))v.forEach(x=>walk(x,visit,n));else if(v&&typeof v==='object')walk(v,visit,n)}}
function auditJS(code,file,idx){let ast;for(const opts of [{sourceType:'module',allowAwaitOutsideFunction:true},{sourceType:'script',allowReturnOutsideFunction:true,allowAwaitOutsideFunction:true}])try{ast=acorn.parse(code,{ecmaVersion:'latest',allowHashBang:true,...opts});break}catch(e){if(opts.sourceType==='script')report.parseFailures.push({file,script:idx,error:String(e.message).slice(0,180)})}if(!ast)return;report.scriptsParsed++;
 const note=(section,n,kind)=>report[section].push({file,script:idx,offset:n.start,kind});
 walk(ast,(n,parent)=>{
  if(n.type==='AssignmentExpression'&&((rawGlobal(n.left,'location'))||(n.left.type==='MemberExpression'&&rawGlobal(n.left.object,'location')&&prop(n.left)==='href')))note('rawNavigation',n,'location assignment');
  if(n.type==='CallExpression'){const c=n.callee;if(c?.type==='MemberExpression'&&rawGlobal(c.object,'location')&&['assign','replace','reload'].includes(prop(c)))note('rawNavigation',n,'location.'+prop(c));if(c?.type==='MemberExpression'&&['window','globalThis','self','top','parent'].some(k=>isName(c.object,k))&&prop(c)==='open')note('rawNavigation',n,'window.open');
   if(c?.type==='MemberExpression'&&['localStorage','sessionStorage','indexedDB'].some(k=>rawGlobal(c.object,k))&&['setItem','removeItem','clear','open','deleteDatabase'].includes(prop(c)))note('rawStorageMutation',n,prop(c));
   if(isName(c,'eval')||isName(c,'Function'))note('dynamicEval',n,c.name);
  }
  if(n.type==='NewExpression'&&isName(n.callee,'Function'))note('dynamicEval',n,'new Function');
 });
}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
for(const f of manifest.files){
 if(!tree.has(f.ai)){report.missingClones.push(f.ai);continue;}
 const original=source(f.source),hash=sha(original);if(hash!==f.sha256_before&&f.source!=='all503020-scheduler.html')report.changedOriginals.push({file:f.source,sha:hash});
 const text=source(f.ai);if(/\.js$/i.test(f.ai)){auditJS(text,f.ai,0);continue}
 let idx=0;for(const match of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){const attr=match[1],body=match[2],src=/\bsrc\s*=\s*["']([^"']+)["']/i.exec(attr)?.[1],type=/\btype\s*=\s*["']([^"']+)["']/i.exec(attr)?.[1];idx++;
  if(src){let u;try{u=new URL(src,'https://sktoushi.github.io/su/'+f.ai)}catch{continue}if(u.origin==='https://sktoushi.github.io'&&u.pathname.startsWith('/su/')){const dest=decodeURIComponent(u.pathname.slice(4));if(!tree.has(dest))report.missingScripts.push({file:f.ai,dest});if(map.has(dest)&&map.get(dest)!==dest)report.legacyScriptImports.push({file:f.ai,dest,expected:map.get(dest)})}continue}
  if(type&&!/^(?:module|text\/javascript|application\/javascript)$/i.test(type))continue;if(body.trim())auditJS(body,f.ai,idx)
 }
 if(/<meta[^>]+http-equiv\s*=\s*["']?refresh/i.test(text))report.metaRefresh.push(f.ai);
 for(const m of text.matchAll(/\bon(?:click|load|submit|change)\s*=\s*["']([^"']+)["']/gi))if(/\b(?:window\.)?location\.|\bwindow\.open\(|\b(?:localStorage|sessionStorage|indexedDB)\./.test(m[1])&&!/AISRS\./.test(m[1]))report.inlineHandlers.push({file:f.ai,offset:m.index})
}
for(const f of graph.shared_data_files)if(!tree.has(f))report.missingShared.push(f);
const diff=cmd(['diff','--name-status',base,rev]).trim().split('\n').filter(Boolean);report.nonAddedChanges=diff.filter(x=>!x.startsWith('A\t')).map(x=>x.split('\t'));
console.log(JSON.stringify(report,null,2));
