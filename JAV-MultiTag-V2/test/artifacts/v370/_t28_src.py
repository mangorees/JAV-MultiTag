# -*- coding: utf-8 -*-
# t28 part3: extract pure userscript source from newest TM record, hash vs 20AC2E4B, check source/hash metadata.
import os,sys,shutil,tempfile,json,hashlib
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
exec(open(PY,encoding='utf-8').read().split('summary=[]')[0],globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
CAND=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\src\JAV-MultiTag-V2.user.js'
CAND_BYTES=open(CAND,'rb').read(); CAND_SHA=hashlib.sha256(CAND_BYTES).hexdigest().upper()
TMP=tempfile.mkdtemp(prefix='t28_src_')
f='010299.ldb'; dst=os.path.join(TMP,f); shutil.copy2(os.path.join(TM,f),dst)
buf=open(dst,'rb').read(); pairs=parse_ldb(buf)
out={'cand_sha':CAND_SHA,'cand_len':len(CAND_BYTES),'records':[]}
META_KEYS=[b'@version',b'@source',b'sourceURL',b'@downloadURL',b'downloadURL',b'@namespace',b'jv-touch-target',b'container-type:inline-size',b'20AC2E4B',b'sha256',b'hash']
for item in pairs:
  k,v=item[0],item[1]
  if b'JAV-MultiTag' not in v[:200]: continue
  if b'--jv-touch-target' not in v: continue
  # find script header boundaries inside serialized value
  i=v.find(b'// ==UserScript=='); j=v.find(b'// ==/UserScript==')
  rec={'klen':len(k),'vlen':len(v),'key':k[:200].decode('utf-8','replace'),'head_hex':v[:40].hex()}
  rec['userscript_start']=i; rec['userscript_end']=j
  if i>=0 and j>i:
    # try extract script ending at ==/UserScript== line end
    jend=v.find(b'\n',j); jend=jend if jend>0 else j+len(b'// ==/UserScript==')
    script=v[i:jend]
    rec['extract_len']=len(script)
    rec['extract_sha']=hashlib.sha256(script).hexdigest().upper()
    rec['extract_sha_noNL']=hashlib.sha256(script.rstrip(b'\r\n')).hexdigest().upper()
    rec['match_cand']=(script==CAND_BYTES)
    rec['script_head']=script[:180].decode('utf-8','replace')
    rec['script_tail']=script[-120:].decode('utf-8','replace')
  mc={}
  for mk in META_KEYS: mc[mk.decode('ascii','replace')]=v.count(mk)
  rec['meta_counts']=mc
  # any source/hash-looking lines
  for line in v.split(b'\n'):
    if (b'@source' in line or b'sourceURL' in line or b'@downloadURL' in line or b'20AC2E4B' in line or b'sha256' in line.lower()):
      rec.setdefault('src_lines',[]).append(line[:200].decode('utf-8','replace'))
  out['records'].append(rec)
o=os.path.join(os.path.dirname(PY),'_t28_src.json')
with open(o,'w',encoding='utf-8') as fh: json.dump(out,fh,ensure_ascii=False,indent=1)
print(json.dumps(out,ensure_ascii=False,indent=1))
print('OUT='+o); print('TMP='+TMP)