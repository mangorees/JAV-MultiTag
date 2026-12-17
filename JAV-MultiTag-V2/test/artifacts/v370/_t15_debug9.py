# -*- coding: utf-8 -*-
import os,shutil
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb','000429.ldb')
dst=os.path.join(TMP,'q.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
mo,ml,io,il=footer_handles(buf)
idx=read_block(buf,io,il,buf[io+il])
for ikey,ival in block_entries(idx):
 q=0;off,q=varint(ival,q);ln,q=varint(ival,q)
 if off==1894:
  db=read_block(buf,off,ln,buf[off+ln])
  print('db len',len(db))
  for key in ['filter_keyword_title','filter_keyword_review','code_filter_rule_list','filter_keyword']:
   nd=key.encode('utf-16le')
   print(key,'find=',db.find(nd),'count=',db.count(nd))
  break