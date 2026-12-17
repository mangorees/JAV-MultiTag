# -*- coding: utf-8 -*-
import os,shutil,struct,datetime
WT=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(WT, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
D=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb')
for fn in ['000429.ldb','000430.ldb']:
 p=os.path.join(D,fn); dst=os.path.join(TMP,'vt_'+fn);shutil.copy2(p,dst)
 buf=open(dst,'rb').read();mo,ml,io,il=footer_handles(buf)
 idx=read_block(buf,io,il,buf[io+il])
 print('===',fn,'size',len(buf),'idxlen',len(idx),'idxentries',len(block_entries(idx)))
 for f in ['000429.ldb'] if False else [fn]: pass
 entries=block_entries(idx)
 for j,(ik,iv) in enumerate(entries[:8]):
  print('  IDX',j,'ikeylen',len(ik),'ike',repr(ik[:80]),'ival',iv.hex())
  p=0;off,p=varint(iv,p);ln,p=varint(iv,p)
  ct=buf[off+ln] if off+ln<len(buf) else None
  print('    dataoff',off,'datalen',ln,'ct',ct)