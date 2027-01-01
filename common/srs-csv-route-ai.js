/* Same-repository CSV routing data; bounded and never treated as code. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSCSVRoute=api})(globalThis,function(){
'use strict';
function localCSV(name,base){
 if(typeof name!=='string'||!name.trim()||name.length>400)return null;
 try{const u=new URL(name.trim(),base),b=new URL(base);if(!['https:','http:'].includes(u.protocol)||u.origin!==b.origin||u.username||u.password||u.search||u.hash||!u.pathname.startsWith('/su/')||!u.pathname.toLowerCase().endsWith('.csv')||/%(?:2f|5c|00)/i.test(u.pathname))return null;return u.href}catch{return null}
}
function createReader(base,fetcher=globalThis.fetch,opts={}){
 const maxRequests=opts.maxRequests??64,maxChars=opts.maxChars??8_000_000,totalChars=opts.totalChars??24_000_000,timeout=opts.timeout??15000,cache=new Map();let requests=0,total=0;
 function resolve(name){return localCSV(name,base)}
 function text(name){
  const url=resolve(name);if(!url)return Promise.reject(Error('Unrecognized CSV data route. Only local repository CSV inputs are permitted.'));
  if(cache.has(url))return cache.get(url);
  if(requests>=maxRequests)return Promise.reject(Error('CSV route exceeded its request budget.'));
  requests++;const promise=(async()=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);try{const response=await fetcher(url,{credentials:'same-origin',redirect:'error',signal:ctrl.signal});if(!response.ok)throw Error('CSV download failed: HTTP '+response.status);
   const advertised=Number(response.headers?.get('content-length')||0);if(advertised>maxChars*4)throw Error('CSV exceeds the route size limit.');
   const data=await response.text();if(data.length>maxChars||total+data.length>totalChars)throw Error('CSV route data limit exceeded.');total+=data.length;return data
  }finally{clearTimeout(timer)}})();cache.set(url,promise);return promise;
 }
 return {resolve,text,stats:()=>({requests,totalChars:total,cached:cache.size})}
}
function allowedRows(rows,reader,visited){return rows.filter(r=>Array.isArray(r)&&r.length>0&&(String(r[0]).trim().toLowerCase()!=='csv'||(reader.resolve(r[2])&&!visited.has(reader.resolve(r[2])))))}
function parseIssueRow(row){
 const kind=String(row?.[0]||'').trim(),user=String(row?.[2]||'').split('=')[1],repo=String(row?.[3]||'').split('=')[1],raw=String(row?.[4]||'').split('=')[1];
 if(!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(user||'')||!/^[a-z\d][a-z\d._-]{0,99}$/i.test(repo||'')||!raw)return null;
 if(!/^\d+(?:_\d+)*$/.test(raw)||raw.length>20000)return null;const numbers=raw.split('_').map(Number);
 if(numbers.some(n=>!Number.isSafeInteger(n)||n<1||n>2_000_000_000))return null;
 if(kind==='git-specific'){if(!numbers.length)return null;return {kind,user,repo,numbers:[...new Set(numbers)]}}
 if(kind==='git-range'){if(numbers.length!==2||numbers[1]<numbers[0]||numbers[1]-numbers[0]>2_000_000)return null;return {kind,user,repo,start:numbers[0],end:numbers[1]}}
 return null;
}
function issueDestination(row,randomInt){const p=parseIssueRow(row);if(!p)return null;const n=p.kind==='git-range'?p.start+randomInt(p.end-p.start+1):p.numbers[randomInt(p.numbers.length)];return 'https://github.com/'+p.user+'/'+p.repo+'/issues/'+n}
return {localCSV,createReader,allowedRows,parseIssueRow,issueDestination};
});
