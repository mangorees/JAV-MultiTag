# -*- coding: utf-8 -*-
# t28 part2: extract JAV-MultiTag records + compute source hash/元数据 (read-only copy).
import os,sys,shutil,tempfile,json,hashlib,re
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
exec(open(PY,encoding='utf-8').read().split('summary=[]')[0],globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
TMP=tempfile.mkdtemp(prefix='t28_meta_')
CAND=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\src\JAV-MultiTag-V2.user.js'
CAND_SHA=hashlib.sha256(open(CAND,'rb').read()).hexdigest().upper()
files=sorted(f for f in os.listdir(TM) if f.endswith('.ldb') or f.endswith('.log'))
recs=[]
for f in files:
  src=os.path.join(TM,f); dst=os.path.join(TMP,f); shutil.copy2(src,dst)
  buf=open(dst,'rb').read()
  try: pairs=parse_ldb(buf) if f.endswith('.ldb') else parse_log(buf)
  except Exception: pairs=[]
  for item in pairs:
    k,v=item[0],item[1]
    if b'JAV-MultiTag' in k or b'JAV-MultiTag' in v[:200]:
      recs.append({'file':f,'klen':len(k),'vlen':len(v),'key':k[:160].decode('utf-8','replace'),
        'val_head':v[:260].decode('utf-8','replace')})
result={'candidate_test_src_sha':CAND_SHA,'records':recs}
# locate marker positions inside each JAV-MultiTag value by re-parsing full value
detail=[]
for f in files:
  src=os.path.join(TM,f); dst=os.path.join(TMP,f)
  buf=open(dst,'rb').read()
  try: pairs=parse_ldb(buf) if f.endswith('.ldb') else parse_log(buf)
  except Exception: pairs=[]
  for item in pairs:
    k,v=item[0],item[1]
    if b'JAV-MultiTag' not in v[:200]: continue
    ver=re.search(rb'@version\s+(3\.7\.0[^\s\r\n]*)',v)
    if not ver: continue
    tt=v.count(b'--jv-touch-target'); ct=v.count(b'container-type:inline-size')
    # extract long base64-ish blob if present
    b64s=re.findall(rb'[A-Za-z0-9+/]{200,}={0,2}',v)
    blobs=[{'len':len(b),'sha':hashlib.sha256(b).hexdigest().upper(),'head':b[:40].decode('ascii','replace')} for b in b64s[:6]]
    detail.append({'file':f,'version':ver.group(1).decode(),'vlen':len(v),'touch':tt,'container':ct,
      'sha256_all':hashlib.sha256(v).hexdigest().upper(),'blobs':blobs})
result['jav_records']=detail
out=os.path.join(os.path.dirname(PY),'_t28_meta.json')
with open(out,'w',encoding='utf-8') as fh: json.dump(result,fh,ensure_ascii=False,indent=1)
print('CAND_SHA='+CAND_SHA)
print('RECORDS='+str(len(recs)))
print(json.dumps(detail,ensure_ascii=False,indent=1))
print('OUT='+out); print('TMP='+TMP)