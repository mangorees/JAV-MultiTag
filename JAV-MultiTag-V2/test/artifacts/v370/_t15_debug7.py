# -*- coding: utf-8 -*-
import os,shutil
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb','000429.ldb')
dst=os.path.join(TMP,'dec.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
mo,ml,io,il=footer_handles(buf)
idx=read_block(buf,io,il,buf[io+il])
for ikey,ival in block_entries(idx):
 q=0;off,q=varint(ival,q);ln,q=varint(ival,q)
 if off==1894:
  db=read_block(buf,off,ln,buf[off+ln])
  prs=block_entries(db)
  print('pairs',len(prs))
  for k,v in prs:
   # extract utf16 readable part
   txt=''.join(chr(k[i]) if 0<k[i]<128 else '.' for i in range(len(k)))
   print('KLEN',len(k),'VLEN',len(v),'K_tail',k[-30:].hex(),'seqtail',int.from_bytes(k[-8:],'little'))
   if b'f\x00i\x00l\x00t' in k: print('   >>> KEYWORD KEY full:',k.hex()[:120])
  break