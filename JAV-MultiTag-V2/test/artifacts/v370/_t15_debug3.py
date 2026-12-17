# -*- coding: utf-8 -*-
import os,shutil
exec(open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0], globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
D=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb')
for fn in ['000429.ldb','000430.ldb']:
 p=os.path.join(D,fn);dst=os.path.join(TMP,'vv_'+fn);shutil.copy2(p,dst)
 buf=open(dst,'rb').read()
 hits=[]
 for k,v in parse_ldb(buf):
  blob=k+v
  for key in KEYS:
   for enc in ('utf-16le','utf-8'):
    if key.encode(enc) in blob:
     seq=int.from_bytes(k[-8:],'little')
     hits.append((key,seq,len(k),len(v),v[:80].hex()))
     break
 print('===',fn,'hits=',len(hits))
 for h in hits: print('  ',h)