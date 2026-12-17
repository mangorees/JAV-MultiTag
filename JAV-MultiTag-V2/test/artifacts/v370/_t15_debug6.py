# -*- coding: utf-8 -*-
import os,shutil
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb'.replace('javdb','javdb'),'000429.ldb')
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb','000429.ldb')
dst=os.path.join(TMP,'ins2.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
mo,ml,io,il=footer_handles(buf)
idx=read_block(buf,io,il,buf[io+il])
entries=block_entries(idx)
print('idxentries',len(entries))
KW='filter_keyword_title'.encode('utf-16le')
seen_block=False;total=0
for ikey,ival in entries:
 q=0;off,q=varint(ival,q);ln,q=varint(ival,q)
 if off==1894: seen_block=True;print('processing off1894 ct',buf[off+ln])
 if off+ln>len(buf): continue
 ct=buf[off+ln]
 try: db=read_block(buf,off,ln,ct)
 except Exception as e: continue
 prs=block_entries(db); total+=len(prs)
 for k,v in prs:
  if KW in k: print('KWFOUND at off',off,'seq',int.from_bytes(k[-8:],'little'),'vlen',len(v))
print('seen_block',seen_block,'total pairs',total)