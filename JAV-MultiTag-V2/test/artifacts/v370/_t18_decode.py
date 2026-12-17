# -*- coding: utf-8 -*-
import os,shutil,sys,json
sys.stdout.reconfigure(encoding='utf-8')
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
KEYS=['filter_keyword_title','filter_keyword_review','code_filter_rule_list']
NEEDLES={k:k.encode('utf-16le')[:-1] for k in KEYS}
def seqof(k): return int.from_bytes(k[-7:],'little')
def words(v):
 out=[];i=0
 while i+1<len(v):
  cp=v[i]|(v[i+1]<<8)
  if (0x4e00<=cp<=0x9fff) or (0x30a0<=cp<=0x30ff) or (0xff00<=cp<=0xffef) or (0x20<=cp<=0x7e) or cp in (0x3010,0x3011):
   j=i+2;buf=[chr(cp)]
   while j+1<len(v):
    c2=v[j]|(v[j+1]<<8)
    if (0x4e00<=c2<=0x9fff) or (0x30a0<=c2<=0x30ff) or (0xff00<=c2<=0xffef) or (0x20<=c2<=0x7e) or c2 in (0x3010,0x3011):
     buf.append(chr(c2));j+=2
    else: break
   if len(buf)>=2: out.append(''.join(buf))
   i=j
  else: i+=1
 return out
def scan(org,target_seq=None):
 d=os.path.join(BASE,org);res=[]
 for f in sorted(os.listdir(d)):
  if not (f.endswith('.ldb') or f.endswith('.log')):continue
  dst=os.path.join(TMP,'t18d_'+f);shutil.copy2(os.path.join(d,f),dst);buf=open(dst,'rb').read()
  prs=parse_log(buf) if f.endswith('.log') else parse_ldb(buf)
  for item in prs:
   k,v=item[0],item[1]
   for key in KEYS:
    if NEEDLES[key] in k:
     seq=seqof(k)
     if target_seq is not None and seq!=target_seq: break
     if key=='filter_keyword_title' and len(v)>3:
      res.append({'key':key,'seq':seq,'vlen':len(v),'src':f,'words':words(v),'vr':v.count('【VR】'.encode('utf-16le'))})
     break
 return res
for org,tseq in [('https_sukebei.nyaa.si_0.indexeddb.leveldb',None),('https_javdb.com_0.indexeddb.leveldb',2403608)]:
 print('===== '+org+' =====')
 for r in scan(org,tseq):
  print('seq='+str(r['seq'])+' vlen='+str(r['vlen'])+' VR='+str(r['vr'])+' '+r['src']+' words='+repr(r['words']))