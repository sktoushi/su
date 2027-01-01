import json,subprocess,re,html,io,csv,posixpath,sys
from pathlib import Path
from urllib.parse import urlsplit,parse_qs,unquote
from collections import defaultdict,deque
repo=Path(sys.argv[1] if len(sys.argv)>1 else '.'); rev=sys.argv[2] if len(sys.argv)>2 else '809be5920da15bf0205e540a4929b850c9892cf6'; graph=Path(sys.argv[3] if len(sys.argv)>3 else 'srs-route-graph-ai.json'); g=json.load(graph.open()); files=set(subprocess.check_output(['git','-C',str(repo),'ls-tree','-r','--name-only',rev],text=True).splitlines())
ex=set(g['execution_files']);data=set(g['shared_data_files']);oldex=ex.copy();olddata=data.copy()
ext={'html','htm','js','mjs'};dext={'csv','json','css','png','jpg','jpeg','gif','svg','webp','pdf','mp3'}
queue=deque(ex|data);done=set();newedges=defaultdict(set);missing=set()
def suffix(p):return p.rsplit('.',1)[-1].lower() if '.' in p else ''
def add(src,p,why):
 p=unquote(p);p=posixpath.normpath(p.lstrip('/'))
 if p in files and suffix(p) in ext|dext:
  newedges[(src,why)].add(p)
  if suffix(p) in ext and p not in ex:ex.add(p);queue.append(p)
  elif suffix(p) in dext and p not in data:data.add(p);queue.append(p)
  return True
 return False
def handle(src,value,why,strict=False):
 value=html.unescape(str(value).strip())
 if not value or len(value)>2400 or '${' in value or not re.search(r'\.(?:html?|m?js|json|csv|css|png|jpg|jpeg|gif|svg|webp|pdf|mp3)(?:[?&#]|$)',value,re.I):return
 try:u=urlsplit(value)
 except:return
 if u.scheme and (u.scheme not in ['http','https'] or u.hostname!='sktoushi.github.io'):return
 if u.netloc and u.hostname!='sktoushi.github.io':return
 if u.path.startswith('/su/'):p=u.path[4:]
 elif u.path.startswith('/'):return
 elif u.scheme:return
 else:p=posixpath.normpath(posixpath.join(posixpath.dirname(src),u.path))
 matched=add(src,p,why)
 if not matched and strict and suffix(p) in ext|{'csv','json'}:missing.add((src,p))
 if u.query and suffix(p) in ext:
  for key in ['target','targets','file','csv','config']:
   for val in parse_qs(u.query).get(key,[]):
    for part in val.split(','):
     part=unquote(part).strip()
     if '${' in part or not part:continue
     if part.startswith('/su/'):part=part[4:]
     for cand in [part,posixpath.normpath(posixpath.join(posixpath.dirname(p),part)),part+'.json']:
      if add(p,cand,'relative or additional query-selected data'):break
# find complete quoted URL strings and relative query refs
qre=re.compile(r'''["'`]((?:https?://sktoushi\.github\.io/su/|(?:\.{1,2}/|/su/)?[\w @%+()\[\]./-]+\.(?:html?|m?js|json|csv|css|png|gif|svg|jpg|jpeg|webp|mp3|pdf))[^"'`<>\s]*?)["'`]''',re.I)
def strings(x):
 if isinstance(x,str):yield x
 elif isinstance(x,list):
  for z in x:yield from strings(z)
 elif isinstance(x,dict):
  for z in x.values():yield from strings(z)
while queue:
 p=queue.popleft()
 if p in done or suffix(p) not in ext|{'json','csv'}:continue
 done.add(p);text=subprocess.check_output(['git','-C',str(repo),'show',rev+':'+p]).decode('utf-8-sig',errors='replace')
 if suffix(p) in ext:
  for m in qre.finditer(text):handle(p,m.group(1),'quoted local reference-plus-query')
 elif suffix(p)=='csv':
  try:
   for row in csv.reader(io.StringIO(text)):
    if not row:continue
    if row[0].strip().lower() in ['csv','link','link-jp','injection'] and len(row)>=3:handle(p,row[2],'typed CSV branch',True)
    else:
     for field in row:
      if field.startswith('https://sktoushi.github.io/su/') or re.fullmatch(r'[\w./-]+\.(html?|csv|json)',field.strip(),re.I):handle(p,field,'CSV exact local reference')
  except csv.Error:pass
 else:
  try:
   for v in strings(json.loads(text)):handle(p,v,'JSON exact local or query reference')
  except ValueError:pass
result={'initialExecutables':len(oldex),'initialSharedData':len(olddata),'augmentedExecutables':len(ex),'augmentedSharedData':len(data),'newExecutables':sorted(ex-oldex),'newSharedData':sorted(data-olddata),'discoveredEdges':{src+' | '+why:sorted(v) for (src,why),v in newedges.items() if any(x in (ex-oldex)|(data-olddata) for x in v)},'explicitMissing':sorted(missing)}
print(json.dumps(result,indent=2,ensure_ascii=False))
