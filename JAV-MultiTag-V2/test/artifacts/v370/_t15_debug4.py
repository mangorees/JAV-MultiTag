# -*- coding: utf-8 -*-
import os,shutil
exec(open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0], globals())
print('KEYS=',KEYS)
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
D=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb')
p=os.path.join(D,'000429.ldb');dst=os.path.join(TMP,'vz.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
pairs=parse_ldb(buf)
print('pairs=',len(pairs))
needle='filter_keyword_review'.encode('utf-16le')
cnt=0
for k,v in pairs:
 if needle in k or needle in v:
  cnt+=1;print('FOUND keylen',len(k),'vlen',len(v),'khex',k.hex()[:80])
print('cnt=',cnt)
# dump first 15 pairs keys
for i,(k,v) in enumerate(pairs[:15]): print(i,'keylen',len(k),'khex',k.hex()[:60])