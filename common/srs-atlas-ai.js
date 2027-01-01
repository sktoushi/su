/* Read-only index of the audited original graph and the isolated clone manifest. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSAtlas=api})(globalThis,function(){
'use strict';
const entry='all503020-scheduler.html';
function pathSafe(p){return typeof p==='string'&&p.length>0&&p.length<=512&&!p.startsWith('/')&&!/[?#\\]/.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..')}
function make(graph,manifest){
 if(!graph||graph.entry!==entry||!Array.isArray(graph.execution_files)||!Array.isArray(graph.shared_data_files)||!Array.isArray(manifest?.files))throw Error('Unexpected graph format');
 const safeSet=raw=>new Set(raw.filter(pathSafe));
 const exec=safeSet(graph.execution_files),shared=safeSet(graph.shared_data_files),known=new Set([...exec,...shared]),copies=new Map();
 for(const f of manifest.files){if(pathSafe(f?.source)&&pathSafe(f?.ai)&&exec.has(f.source))copies.set(f.source,f.ai)}
 if(exec.size!==graph.execution_files.length||shared.size!==graph.shared_data_files.length||copies.size!==exec.size)throw Error('Graph paths or exact-copy coverage are inconsistent');
 const adjacency=new Map(),dynamics=new Map(),missing=new Map();
 for(const [name,rows] of Object.entries(graph.edges||{})){if(!known.has(name)||!Array.isArray(rows))continue;adjacency.set(name,safeSet(rows.filter(x=>known.has(x))))}
 for(const [name,rows] of Object.entries(graph.dynamic_edges||{})){if(!known.has(name)||!Array.isArray(rows))continue;const values=safeSet(rows.filter(x=>known.has(x)));dynamics.set(name,values);const edge=adjacency.get(name)||new Set();for(const p of values)edge.add(p);adjacency.set(name,edge)}
 for(const [name,rows] of Object.entries(graph.missing_local_paths||{}))if(known.has(name)&&Array.isArray(rows))missing.set(name,safeSet(rows.filter(x=>!known.has(x))));
 function reachable(start,{stopAtEntry=true}={}){
  if(!known.has(start))return {paths:[],exec:0,shared:0,missing:[],reentry:false};
  const queue=[start],seen=new Set(),absent=new Set();let reentry=false;
  for(let i=0;i<queue.length;i++){const p=queue[i];if(seen.has(p))continue;if(p===entry&&p!==start&&stopAtEntry){reentry=true;continue}seen.add(p);
   for(const a of missing.get(p)||[])absent.add(a);for(const a of adjacency.get(p)||[])if(!seen.has(a))queue.push(a);
  }
  return {paths:[...seen].sort(),exec:[...seen].filter(p=>exec.has(p)).length,shared:[...seen].filter(p=>shared.has(p)).length,missing:[...absent].sort(),reentry};
 }
 const routes=Array.from({length:11},(_,i)=>({version:i+1,start:'all503020v'+(i+1)+'.html',...reachable('all503020v'+(i+1)+'.html')}));
 const missingPaths=[...new Set([...missing.values()].flatMap(s=>[...s]))].sort();
 function row(path){if(!known.has(path))return null;return {path,clone:copies.get(path)||null,kind:exec.has(path)?'executable':'shared data',direct:[...(adjacency.get(path)||[])].sort(),formula:[...(dynamics.get(path)||[])].sort(),missing:[...(missing.get(path)||[])].sort()}}
 const totalEdges=[...adjacency.values()].reduce((a,x)=>a+x.size,0);
 return {base:String(manifest.base||graph.source_commit||''),counts:{exec:exec.size,shared:shared.size,edges:totalEdges,missing:missingPaths.length},routes,missingPaths,reachable,row,all:[...known].sort(),sourceUrl(path,clone=false){const p=clone?copies.get(path):known.has(path)?path:null;return p?'https://github.com/sktoushi/su/blob/in/'+p.split('/').map(encodeURIComponent).join('/'):null}};
}
return {make,pathSafe};
});
