# -*- coding: utf-8 -*-
import os, shutil, tempfile, re, datetime
BASE='D:/SOFT/chrome R/Data/Default'
K='filter_keyword'
KB=K.encode('utf-16le')
files=[
 ('IndexedDB/https_sukebei.nyaa.si_0.indexeddb.leveldb/000031.log','utf-16le'),
 ('IndexedDB/https_www.avbase.net_0.indexeddb.leveldb/000025.ldb','utf-16le'),
 ('Local Extension Settings/dhdgffkkebhmkfjojejmpbldmpobfkfo/010287.log','utf-8'),
 ('Local Extension Settings/dhdgffkkebhmkfjojejmpbldmpobfkfo/010292.ldb','utf-8'),
]
TMP=tempfile.mkdtemp(prefix='t13_ctx_')
for rel,enc in files:
 src=os.path.join(BASE,*rel.split('/')); dst=os.path.join(TMP,str(abs(hash(rel)))+'.bin')
 shutil.copy2(src,dst); data=open(dst,'rb').read()
 kb=KB if enc=='utf-16le' else K.encode('utf-8')
 print('=== '+rel+' enc='+enc+' ===')
 pos=[]; s=0
 while True:
  i=data.find(kb,s)
  if i<0: break
  pos.append(i); s=i+1
  if len(pos)>=30: break
 print(' positions(first10)='+str(pos[:10])+' total(shown)='+str(len(pos)))
 for i in pos[:3]:
  lo=max(0,i-60); hi=min(len(data),i+len(kb)+120)
  seg=data[lo:hi]
  print(' @'+str(i)+' repr='+repr(seg)[:400])
  if enc=='utf-16le':
   chars=[]
   for j in range(0,len(seg)-1,2):
    c=seg[j]
    chars.append(chr(c) if 32<=c<127 else '.')
   print('  u16view='+''.join(chars))