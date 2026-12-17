# -*- coding: utf-8 -*-
# t28 part4: JSON-decode TM value, hash real script source vs 20AC2E4B, extract source/version lines.
import os,sys,shutil,tempfile,json,hashlib,re
sys.stdout.reconfigure(encoding='utf-8')
PY=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py'
exec(open(PY,encoding='utf-8').read().split('summary=[]')[0],globals())
TM=r'D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo'
CAND=r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\src\JAV-MultiTag-V2.user.js'
CAND_BYTES=open(CAND,'rb').read(); CAND_SHA=hashlib.sha256(CAND_BYTES).hexdigest().upper()
TMP=tempfile.mkdtemp(prefix='t28_src2_')
f='010299.ldb'; dst=os.path.join(TMP,f); shutil.copy2(os.path.join(TM,f),dst)
pairs=parse_ldb(open(dst,'rb').read())
out={'cand_sha':CAND_SHA,'cand_len':len(CAND_BYTES),'records':[]}
for item in pairs:
  k,v=item[0],item[1]
  if b'JAV-MultiTag' not in v[:200] or b'--jv-touch-target' not in v: continue
  rec={'key':k.decode('utf-8','replace'),'vlen':len(v)}
  obj=None; err=None
  try:
    obj,end=json.JSONDecoder().raw_decode(v.decode('utf-8'))
    rec['json_end']=end; rec['json_total']=len(v)
  except Exception as e: err=str(e); rec['json_err']=err
  if isinstance(obj,dict):
    rec['obj_keys']=list(obj.keys())
    src=obj.get('value')
    rec['origin']=obj.get('origin')
    if isinstance(src,str):
      sb=src.encode('utf-8')
      rec['src_len']=len(sb)
      rec['src_sha']=hashlib.sha256(sb).hexdigest().upper()
      rec['src_sha_rstrip']=hashlib.sha256(src.rstrip('\r\n').encode('utf-8')).hexdigest().upper()
      rec['sha_eq_cand']=(rec['src_sha']==CAND_SHA)
      rec['byte_eq_cand']=(sb==CAND_BYTES)
      rec['len_delta']=len(sb)-len(CAND_BYTES)
      # first difference if any
      if sb!=CAND_BYTES:
        m=min(len(sb),len(CAND_BYTES)); diff=next((i for i in range(m) if sb[i]!=CAND_BYTES[i]),m)
        rec['first_diff_offset']=diff
        rec['tm_ctx']=sb[max(0,diff-40):diff+80].decode('utf-8','replace')
        rec['cand_ctx']=CAND_BYTES[max(0,diff-40):diff+80].decode('utf-8','replace')
      for line in src.split('\n'):
        ls=line.strip()
        if ls.startswith('// @version') or ls.startswith('// @downloadURL') or ls.startswith('// @updateURL') or ls.startswith('// @source') or '--jv-touch-target' in ls or 'container-type:inline-size' in ls:
          rec.setdefault('header_lines',[]).append(ls[:160])
  out['records'].append(rec)
o=os.path.join(os.path.dirname(PY),'_t28_src2.json')
with open(o,'w',encoding='utf-8') as fh: json.dump(out,fh,ensure_ascii=False,indent=1)
print(json.dumps(out,ensure_ascii=False,indent=1))
print('OUT='+o); print('TMP='+TMP)