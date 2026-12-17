# -*- coding: utf-8 -*-
import os,shutil
exec(open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0], globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb'.replace('javdb','javdb'),'000429.ldb')
p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb','000429.ldb')
dst=os.path.join(TMP,'insp.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read();mo,ml,io,il=footer_handles(buf)
idx=read_block(buf,io,il,buf[io+il])
entries=block_entries(idx)
# find index entry whose dataoff==1894
for ikey,ival in entries:
 q=0;off,q=varint(ival,q);ln,q=varint(ival,q)
 if off==1894:
  print('FOUND IDX off1894 ln',ln,'ct',buf[off+ln],'ikeylen',len(ikey))
  db=read_block(buf,off,ln,buf[off+ln])
  prs=block_entries(db)
  print('  manual block_entries count',len(prs))
  for k,v in prs:
   if 'filter_keyword_title'.encode('utf-16le') in k or 'filter_keyword_review'.encode('utf-16le') in k:
    print('   KW keylen',len(k),'khex',k.hex()[:70],'seqtail',int.from_bytes(k[-8:],'little'))
  break
# now check what parse_ldb does for the same off
out=[i for i in parse_ldb(buf) if 'filter_keyword_title'.encode('utf-16le') in i[0] or 'filter_keyword_review'.encode('utf-16le') in i[0]]
print('parse_ldb KW count',len(out))