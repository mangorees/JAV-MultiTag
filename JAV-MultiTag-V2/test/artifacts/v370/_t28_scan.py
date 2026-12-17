# -*- coding: utf-8 -*-
# t28: read-only scan of Tampermonkey Local Extension Settings (LevelDB) for 308 markers.
import os,sys,shutil,tempfile,json
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
SRC=open(PY,encoding='utf-8').read().split('summary=[]')[0]
exec(SRC,globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
TMP=tempfile.mkdtemp(prefix='t28_tm_')
PATTERNS=['--jv-touch-target','container-type:inline-size','3.7.0-test.16','3.7.0','@version','jv-setting-root','JAV-MultiTag','@name']
files=sorted(f for f in os.listdir(TM) if f.endswith('.ldb') or f.endswith('.log'))
result={'source':TM,'files':[],'direct':{},'decoded':{},'version_ctx':[],'name_ctx':[]}
for pat in PATTERNS: result['direct'][pat]=0; result['decoded'][pat]=0
seen_v=set(); seen_n=set()
for f in files:
  src=os.path.join(TM,f); dst=os.path.join(TMP,f); shutil.copy2(src,dst)
  buf=open(dst,'rb').read()
  finfo={'file':f,'size':len(buf),'kind':'ldb' if f.endswith('.ldb') else 'log'}
  for pat in PATTERNS:
    c=buf.count(pat.encode('utf-8'))
    result['direct'][pat]+=c
    if c: finfo.setdefault('direct',{})[pat]=c
  try: pairs=parse_ldb(buf) if f.endswith('.ldb') else parse_log(buf)
  except Exception as e: finfo['parse_err']=str(e); pairs=[]
  finfo['pairs']=len(pairs)
  dh={}
  for item in pairs:
    k,v=item[0],item[1]
    blob=k+b'\x01'+v
    for pat in PATTERNS:
      c=blob.count(pat.encode('utf-8'))
      if c: dh[pat]=dh.get(pat,0)+c; result['decoded'][pat]+=c
    if b'3.7.0' in blob and len(result['version_ctx'])<25:
      i=blob.find(b'3.7.0'); ctx=blob[max(0,i-50):i+70].decode('utf-8','replace')
      if ctx not in seen_v: seen_v.add(ctx); result['version_ctx'].append({'file':f,'ctx':ctx})
    if b'@name' in blob and len(result['name_ctx'])<15:
      i=blob.find(b'@name'); ctx=blob[max(0,i-10):i+120].decode('utf-8','replace')
      if ctx not in seen_n: seen_n.add(ctx); result['name_ctx'].append({'file':f,'ctx':ctx})
  finfo['decoded_hits']=dh
  result['files'].append(finfo)
out=os.path.join(os.path.dirname(PY),'_t28_result.json')
with open(out,'w',encoding='utf-8') as fh: json.dump(result,fh,ensure_ascii=False,indent=1)
print('=== DIRECT (raw bytes) ==='); print(json.dumps(result['direct'],ensure_ascii=False))
print('=== DECODED (snappy/WAL unpacked) ==='); print(json.dumps(result['decoded'],ensure_ascii=False))
print('=== FILES ==='); print(json.dumps(result['files'],ensure_ascii=False))
print('=== VERSION CTX ==='); print(json.dumps(result['version_ctx'],ensure_ascii=False,indent=1))
print('=== NAME CTX ==='); print(json.dumps(result['name_ctx'],ensure_ascii=False,indent=1))
print('OUT='+out); print('TMP='+TMP)