# -*- coding: utf-8 -*-
# t13 P0: read-only scan of Chrome profile leveldb for blocked-word keys.
# Copies data files to a temp dir first (never writes originals).
import os, sys, shutil, tempfile, json, datetime
BASE = r'D:\SOFT\chrome R\Data\Default'
SCAN_DIRS = [
  os.path.join(BASE, 'IndexedDB'),
  os.path.join(BASE, 'Local Extension Settings'),
  os.path.join(BASE, 'Local Storage'),
]
KEYS = ['filter_keyword_title','filter_keyword_review','code_filter_rule_list','jv_sync_setting','appData','filter_keyword','keyword_title','keyword_review']
TMP = tempfile.mkdtemp(prefix='t13_leveldb_')
def enc_variants(s):
  return [('utf-8', s.encode('utf-8')), ('utf-16le', s.encode('utf-16le'))]
def data_files():
  out=[]
  for d in SCAN_DIRS:
    if not os.path.isdir(d): continue
    for root,dirs,files in os.walk(d):
      for f in files:
        if f.endswith('.log') or f.endswith('.ldb'):
          out.append(os.path.join(root,f))
  return out
files = data_files()
res = {'tmp':TMP,'scanned':0,'copied':0,'copy_failed':[],'hits':[],'files_with_any_key':[]}
for p in files:
  res['scanned']+=1
  rel = os.path.relpath(p, BASE)
  try:
    st = os.stat(p)
    mtime = datetime.datetime.fromtimestamp(st.st_mtime).isoformat()
    size = st.st_size
    dst = os.path.join(TMP, str(res['copied'])+'_'+os.path.basename(p))
    shutil.copy2(p, dst)
    res['copied']+=1
    with open(dst,'rb') as fh: data=fh.read()
  except Exception as e:
    res['copy_failed'].append({'file':rel,'err':str(e)})
    continue
  filehits={}
  for k in KEYS:
    total=0; encs=[]
    for en,nd in enc_variants(k):
      c=data.count(nd)
      if c: total+=c; encs.append(en+':'+str(c))
    if total: filehits[k]={'count':total,'enc':encs}
  if filehits:
    res['files_with_any_key'].append({'file':rel,'size':size,'mtime':mtime,'keys':filehits})
    for k,v in filehits.items():
      res['hits'].append({'file':rel,'key':k,**v,'size':size,'mtime':mtime})
print('TMP='+TMP)
print('SCANNED='+str(res['scanned'])+' COPIED='+str(res['copied'])+' COPY_FAILED='+str(len(res['copy_failed'])))
print('FILES_WITH_KEY='+str(len(res['files_with_any_key'])))
for h in res['hits']:
  print('HIT | '+h['file']+' | '+h['key']+' | '+','.join(h['enc'])+' | size='+str(h['size'])+' | mtime='+h['mtime'])
if res['copy_failed'][:10]:
  print('COPY_FAILED_SAMPLE='+json.dumps(res['copy_failed'][:10],ensure_ascii=False))
with open(os.path.join(TMP,'scan_result.json'),'w',encoding='utf-8') as fh:
  json.dump(res,fh,ensure_ascii=False,indent=1)
print('RESULT_JSON='+os.path.join(TMP,'scan_result.json'))