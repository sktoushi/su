/* One validated registry snapshot per Pages origin for at most 120 seconds.
   Uses deployed config/all.json, never an expired snapshot for selection. */
(function (global) {
  'use strict';
  if (global.AllConfigFresh) return;
  const URL_CONFIG = new URL('../config/all.json', document.currentScript.src);
  const KEY = 'su:all-config-fresh:v1:' + URL_CONFIG.pathname;
  const TTL = 120000;
  let memory, pending;
  // Every branch uses one coherent, complete registry. Validate before the
  // two-minute cache can distribute a malformed snapshot to other routes.
  const MAX_GROUP_ISSUES=2000000, OWNER=/^[a-z\d][a-z\d-]{0,38}$/i, REPO=/^[a-z\d][a-z\d._-]{0,99}$/i;
  function validConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) return false;
    for(const group of ['repositories','repositories2x','repositories3x','repositories10x']){
      const rows=config[group];if(!rows||typeof rows!=='object'||Array.isArray(rows))return false;
      let count=0;
      for(const [name,info] of Object.entries(rows)){
        if(!info||typeof info!=='object'||!REPO.test(name)||typeof info.username!=='string'||!OWNER.test(info.username))return false;
        const start=Number(info.issueStartNumber??1),end=Number(info.issueEndNumber);
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start)return false;
        count+=end-start+1;if(count>MAX_GROUP_ISSUES)return false;
      }
      if(!count)return false;
    }
    return true;
  }
  function parse(record) {
    if (!record || typeof record.text !== 'string' || typeof record.revision !== 'string' || !/^[a-f0-9]{64}$/.test(record.revision)
      || !Number.isFinite(record.checkedAt) || Date.now() < record.checkedAt
      || Date.now() - record.checkedAt >= TTL) return null;
    try {
      const config = JSON.parse(record.text);
      return validConfig(config) ? { ...record, config } : null;
    } catch { return null; }
  }
  function warm() {
    // A different page can refresh; prefer the newest successful snapshot.
    let stored;
    try { stored = parse(JSON.parse(AISRS.localStorage.getItem(KEY) || 'null')); } catch {}
    const mem = parse(memory);
    return stored && (!mem || stored.checkedAt >= mem.checkedAt) ? stored : mem;
  }
  async function refresh() {
    const cached = warm(); if (cached) return cached;
    const url = new URL(URL_CONFIG); url.searchParams.set('_registry_check', String(Date.now()));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url.href, { cache: 'no-store', signal: controller.signal });
      if (!res.ok) throw Error('HTTP ' + res.status);
      const text = await res.text(), config = JSON.parse(text);
      if (!validConfig(config)) throw Error('invalid all.json');
      // Digest the exact deployed content, not time; unchanged config preserves derived caches.
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      const revision = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,'0')).join('');
      memory = {text, revision, checkedAt: Date.now()};
      try { AISRS.localStorage.setItem(KEY, JSON.stringify(memory)); } catch {}
      return { ...memory, config };
    } catch (e) {
      throw Error('Latest all.json unavailable; no stale registry will be used (' + e.message + ')');
    } finally { clearTimeout(timer); }
  }
  async function load() {
    const cached = warm(); if (cached) return cached;
    if (!pending) {
      // Web Locks serializes cross-tab revalidation; fallback coalesces within this page.
      const operation = global.navigator?.locks?.request
        ? global.navigator.locks.request(KEY, refresh)
        : refresh();
      pending = operation.finally(() => { pending = null; });
    }
    return pending;
  }
  async function response() {
    const snapshot = await load();
    return new Response(snapshot.text, {status:200, headers:{'Content-Type':'application/json'}});
  }
  // Keep historical counts on their actual issue identities when the old registry supplied their order.
  // Registry stores are compact; do not save an entire array of expanded GitHub URLs.
  function remapMemory(mem, previousRepos, issues) {
    if (!Array.isArray(mem.history)) return mem;
    const reset=()=>({...mem,history:new Array(issues.length).fill(0),lastSeen:{}});
    let expected=0;const ranges=[];
    // Verify the prior identity count before expanding any previous range.
    // A corrupt historical config must not trigger an unbounded URL loop.
    for (const [repo,info] of Object.entries(previousRepos || {})) {
      if(!info||typeof info!=='object'||!REPO.test(repo)||typeof info.username!=='string'||!OWNER.test(info.username))return reset();
      const start=Number(info.issueStartNumber), end=Number(info.issueEndNumber);
      if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start) return reset();
      expected+=end-start+1;if(expected>mem.history.length||expected>MAX_GROUP_ISSUES)return reset();
      ranges.push({repo,username:info.username,start,end});
    }
    if(expected!==mem.history.length)return reset();
    const old=[];
    for(const {repo,username,start,end} of ranges)for(let i=start;i<=end;i++)old.push('https://github.com/'+username+'/'+repo+'/issues/'+i);
    if(old.length===issues.length && old.every((u,i)=>u===issues[i])) return mem;
    const index=new Map(old.map((u,i)=>[u,i])), history=new Array(issues.length).fill(0),lastSeen={};
    for(let i=0;i<issues.length;i++){
      const j=index.get(issues[i]);if(j===undefined)continue;
      if(Number.isFinite(mem.history[j]))history[i]=mem.history[j];
      if(Number.isFinite(mem.lastSeen?.[j]))lastSeen[i]=mem.lastSeen[j];
    }
    return {...mem,history,lastSeen};
  }
  global.AllConfigFresh = Object.freeze({load,fetch:response,remapMemory});
})(window);
