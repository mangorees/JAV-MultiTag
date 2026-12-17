# -*- coding: utf-8 -*-
import os,shutil,tempfile,datetime
BASE='D:/SOFT/chrome R/Data/Default'
T=tempfile.mkdtemp(prefix='t13_final_')
KEYS=['filter_keyword_title','filter_keyword_review','code_filter_rule_list','filter_keyword','appData','jv_sync_setting']
FILES=[
 ('https_javdb.com',['IndexedDB/https_javdb.com_0.indexeddb.leveldb']),
 ('https_www.javbus.com',['IndexedDB/https_www.javbus.com_0.indexeddb.leveldb']),
 ('https_www.javlibrary.com',['IndexedDB/https_www.javlibrary.com_0.indexeddb.leveldb']),
 ('https_fc2ppvdb.com',['IndexedDB/https_fc2ppvdb.com_0.indexeddb.leveldb']),
 ('https_sukebei.nyaa.si',['IndexedDB/https_sukebei.nyaa.si_0.indexeddb.leveldb']),
 ('https_www.avbase.net',['IndexedDB/https_www.avbase.net_0.indexeddb.leveldb']),
]
def count_all(dirpath):
 tot={k:[0,0] for k in KEYS}; n=0; latest=(0,None)
 if not os.path.isdir(dirpath): return tot,n,None
 for root,ds,fs in os.walk(dirpath):
  for f in fs:
   if not (f.endswith('.log') or f.endswith('.ldb')): continue
   p=os.path.join(root,f)
   try:
    st=os.stat(p); d=os.path.join(T,str(abs(hash(p)))+'.bin'); shutil.copy2(p,d)
    b=open(d,'rb').read()
   except Exception: continue
   n+=1
   if st.st_mtime>latest[0]: latest=(st.st_mtime,p)
   for k in KEYS:
    tot[k][0]+=b.count(k.encode('utf-8')); tot[k][1]+=b.count(k.encode('utf-16le'))
 return tot,n,(datetime.datetime.fromtimestamp(latest[0]).isoformat() if latest[1] else None)
for name,dirs in FILES:
 for d in dirs:
  tot,n,mt=count_all(os.path.join(BASE,*d.split('/')))
  hits={k:v for k,v in tot.items() if v[0] or v[1]}
  print(name+' files='+str(n)+' latest_mtime='+str(mt)+' hits='+str(hits))
# TM extension
tm='Local Extension Settings/dhdgffkkebhmkfjojejmpbldmpobfkfo'
tot,n,mt=count_all(os.path.join(BASE,*tm.split('/')))
hits={k:v for k,v in tot.items() if v[0] or v[1]}
print('Tampermonkey files='+str(n)+' latest_mtime='+str(mt)+' hits='+str(hits))