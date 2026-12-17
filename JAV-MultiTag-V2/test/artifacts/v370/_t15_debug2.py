# -*- coding: utf-8 -*-
import os,shutil
exec(open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0], globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
D=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb')
p=os.path.join(D,'000429.ldb');dst=os.path.join(TMP,'vx.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read();mo,ml,io,il=footer_handles(buf)
idx=read_block(buf,io,il,buf[io+il]);entries=block_entries(idx)
# parse block 1 (off 1894 len 5113)
p2=0;off,p2=varint(entries[1][1],0);ln,p2=varint(entries[1][1],p2)
db=read_block(buf,off,ln,buf[off+ln])
pairs=block_entries(db)
print('block1 pairs=',len(pairs))
for k,v in pairs:
 blob=k+v
 for key in KEYS+['filter_keyword']:
  if key.encode('utf-16le') in blob or key.encode('utf-8') in blob:
   seqb=k[-8:]; seq=int.from_bytes(seqb,'little')
   print(' MATCH key=',key,'keylen=',len(k),'vlen=',len(v),'seqTail=',seq)
   print('   KHEX=',k.hex())
   print('   VHEX=',v[:120].hex())
   break