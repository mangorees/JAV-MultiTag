# -*- coding: utf-8 -*-
# t28 part5: enumerate all TM records whose key mentions JAV-MultiTag uuid, look for enabled-state metadata.
import os,sys,shutil,tempfile,json
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
exec(open(PY,encoding='utf-8').read().split('summary=[]')[0],globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
TMP=tempfile.mkdtemp(prefix='t28_state_')
files=sorted(f for f in os.listdir(TM) if f.endswith('.ldb') or f.endswith('.log'))
UUID=b'c10f8cf1-a675-454c-b704-a55fda0b7acd'
rows=[]
for f in files:
  dst=os.path.join(TMP,f); shutil.copy2(os.path.join(TM,f),dst); buf=open(dst,'rb').read()
  try: pairs=parse_ldb(buf) if f.endswith('.ldb') else parse_log(buf)
  except Exception: pairs=[]
  for item in pairs:
    k,v=item[0],item[1]
    ks=k.decode('utf-8','replace')
    if UUID in k or b'JAV-MultiTag' in k or (b'JAV-MultiTag' in v[:300] and len(v)<4000):
      rows.append({'file':f,'klen':len(k),'key':ks[:180],'vlen':len(v),
        'val':v[:600].decode('utf-8','replace')})
print('ROWS='+str(len(rows)))
for r in rows: print(json.dumps(r,ensure_ascii=False))