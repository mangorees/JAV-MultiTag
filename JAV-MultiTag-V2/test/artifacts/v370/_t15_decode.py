# -*- coding: utf-8 -*-
import os,shutil,sys
sys.stdout.reconfigure(encoding='utf-8')
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
D=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb')
p=os.path.join(D,'000430.ldb');dst=os.path.join(TMP,'decv.ldb');shutil.copy2(p,dst)
buf=open(dst,'rb').read()
def seqof(k): return int.from_bytes(k[-7:],'little')
ND='filter_keyword_title'.encode('utf-16le')[:-1]
for k,v in parse_ldb(buf):
 if ND in k and seqof(k)==2403608:
  ws=[];cur=[];i=0
  while i+1<len(v):
   cp=v[i]|(v[i+1]<<8)
   if (0x4e00<=cp<=0x9fff) or (0x20<=cp<=0x7e):
    cur.append(chr(cp));i+=2
   else:
    if len(cur)>=2: ws.append(''.join(cur))
    cur=[];i+=1
  if cur: ws.append(''.join(cur))
  print('seq2403608 vlen',len(v),'utf16 strings',len(ws))
  print('STRINGS=',ws)
  print('VR_occurrences=',sum(w.count('VR') for w in ws))
  break