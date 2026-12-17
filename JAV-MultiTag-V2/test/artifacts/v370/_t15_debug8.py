# -*- coding: utf-8 -*-
import os,shutil
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb','000429.ldb')
dst=os.path.join(TMP,'one.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
KW='filter_keyword_title'.encode('utf-16le')
print('KW len',len(KW),'KW hex',KW.hex())
cnt=0
for k,v in parse_ldb(buf):
 if KW in k:
  cnt+=1;print('MATCH full-loop keylen',len(k),'seq',int.from_bytes(k[-8:],'little'),'vlen',len(v))
print('full-loop MATCH count',cnt)
# manual block off1894
mo,ml,io,il=footer_handles(buf)
for ikey,ival in block_entries(read_block(buf,io,il,buf[io+il])):
 q=0;off,q=varint(ival,q);ln,q=varint(ival,q)
 if off==1894:
  db=read_block(buf,off,ln,buf[off+ln])
  for k,v in block_entries(db):
   if KW in k: print('MANUAL MATCH keylen',len(k),'seq',int.from_bytes(k[-8:],'little'),'vlen',len(v))
  break