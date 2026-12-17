# -*- coding: utf-8 -*-
import os,shutil,sys,json
sys.stdout.reconfigure(encoding='utf-8')
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
ORIGINS=['https_javdb.com_0.indexeddb.leveldb','https_www.javbus.com_0.indexeddb.leveldb','https_www.javlibrary.com_0.indexeddb.leveldb','https_fc2ppvdb.com_0.indexeddb.leveldb']
KEYS=['filter_keyword_title','filter_keyword_review','code_filter_rule_list']
NEEDLES={k:k.encode('utf-16le')[:-1] for k in KEYS}

def seqof(k):
 # IndexedDB key tail = 0x01 marker + 7-byte little-endian seq (Blink varint, padded to 7)
 return int.from_bytes(k[-7:],'little')

def classify(k,v,src):
 hit=None
 for key in KEYS:
  if NEEDLES[key] in k: hit=key;break
 if not hit: return None
 seq=seqof(k)
 has_vr='【VR】'.encode('utf-16le') in v or b'V\x00R\x00' in v
 empty=(len(v)<=40 and b'\xff\x0fA' in v and not has_vr)
 return {'key':hit,'seq':seq,'vlen':len(v),'src':src,'empty':empty,'has_vr':has_vr,'val_hex':v[:120].hex()}

summary=[]
for org in ORIGINS:
 d=os.path.join(BASE,org)
 if not os.path.isdir(d): print(org+' MISSING');continue
 ldb=sorted(f for f in os.listdir(d) if f.endswith('.ldb'))
 logs=sorted(f for f in os.listdir(d) if f.endswith('.log'))
 acc=[];errs=[];pcnt=0
 for f in ldb:
  src=os.path.join(d,f);dst=os.path.join(TMP,org+'_'+f)
  try: shutil.copy2(src,dst);buf=open(dst,'rb').read();prs=parse_ldb(buf);pcnt+=len(prs)
  except Exception as e: errs.append(f+':'+str(e)[:80]);continue
  for k,v in prs:
   r=classify(k,v,f)
   if r: acc.append(r)
 for f in logs:
  src=os.path.join(d,f);dst=os.path.join(TMP,org+'_'+f)
  try: shutil.copy2(src,dst);buf=open(dst,'rb').read();prs=parse_log(buf);pcnt+=len(prs)
  except Exception as e: errs.append(f+':'+str(e)[:80]);continue
  for item in prs:
   r=classify(item[0],item[1],f)
   if r: acc.append(r)
 seen=set();uniq=[]
 for r in acc:
  t=(r['key'],r['seq'],r['vlen'],r['val_hex'][:20])
  if t in seen: continue
  seen.add(t);uniq.append(r)
 uniq.sort(key=lambda r:(r['key'],-r['seq']))
 print('=== '+org+' ldb='+str(len(ldb))+' log='+str(len(logs))+' pairs='+str(pcnt)+' hits='+str(len(uniq))+' errs='+str(errs))
 for r in uniq:
  tag='[]' if r['empty'] else ('[VR]' if r['has_vr'] else '?')
  print('   '+r['key']+' seq='+str(r['seq'])+' vlen='+str(r['vlen'])+' '+r['src']+' => '+tag+' hex='+r['val_hex'][:60])
 summary.append({'origin':org,'ldb':len(ldb),'log':len(logs),'pairs':pcnt,'errs':errs,'hits':uniq})
OUT=os.path.join(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370','_t15_result.json')
with open(OUT,'w',encoding='utf-8') as fh: json.dump(summary,fh,ensure_ascii=False,indent=1)
print('RESULT='+OUT);print('DONE')