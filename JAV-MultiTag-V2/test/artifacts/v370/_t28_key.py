# -*- coding: utf-8 -*-
# t28 part6: confirm @source keys across old/new + any enabled/state field for the uuid.
import os,sys,shutil,tempfile,json,re
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
exec(open(PY,encoding='utf-8').read().split('summary=[]')[0],globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
TMP=tempfile.mkdtemp(prefix='t28_key_')
U=b'c10f8cf1-a675-454c-b704-a55fda0b7acd'
rows=[]
for f in ['010296.ldb','010299.ldb','010298.log']:
  dst=os.path.join(TMP,f); shutil.copy2(os.path.join(TM,f),dst); buf=open(dst,'rb').read()
  try: pairs=parse_ldb(buf) if f.endswith('.ldb') else parse_log(buf)
  except Exception: pairs=[]
  for item in pairs:
    k,v=item[0],item[1]
    if U not in k: continue
    ks=k.decode('utf-8','replace').split('\x01')[0]
    ver=re.search(rb'@version\s+(3\.7\.0[^\s\r\n]*)',v[:4000])
    rows.append({'file':f,'key_prefix':ks,'klen':len(k),'vlen':len(v),
      'ver':ver.group(1).decode() if ver else None})
print(json.dumps(rows,ensure_ascii=False,indent=1))