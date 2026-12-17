# -*- coding: utf-8 -*-
import os, shutil, tempfile, re, datetime
BASE='D:/SOFT/chrome R/Data/Default'
TARGETS=[
 ('IndexedDB/https_sukebei.nyaa.si_0.indexeddb.leveldb/000031.log',['filter_keyword','filter_keyword_title','filter_keyword_review','code_filter_rule_list'],'utf-16le'),
 ('IndexedDB/https_www.avbase.net_0.indexeddb.leveldb/000025.ldb',['appData','filter_keyword_title','filter_keyword_review','code_filter_rule_list'],'utf-16le'),
 ('Local Extension Settings/dhdgffkkebhmkfjojejmpbldmpobfkfo/010287.log',['jv_sync_setting','filter_keyword_title','filter_keyword_review','code_filter_rule_list'],'utf-8'),
 ('Local Extension Settings/dhdgffkkebhmkfjojejmpbldmpobfkfo/010292.ldb',['jv_sync_setting','filter_keyword_title','filter_keyword_review','code_filter_rule_list'],'utf-8'),
]
TMP=tempfile.mkdtemp(prefix='t13_ex_')
def short_strings(b,enc,maxlen=160,minlen=4):
 out=[]; cur=[]
 if enc=='utf-16le':
  for i in range(0,len(b)-1,2):
   c=b[i]
   if 32<=c<127: cur.append(chr(c))
   else:
    if len(cur)>=minlen: out.append(''.join(cur))
    cur=[]
 else:
  for c in b:
   if 32<=c<127: cur.append(chr(c))
   else:
    if len(cur)>=minlen: out.append(''.join(cur))
    cur=[]
 if len(cur)>=minlen: out.append(''.join(cur))
 return [s[:maxlen] for s in out if len(s)<=maxlen and re.search(r'[A-Za-z]',s)]
for rel,keys,enc in TARGETS:
 src=os.path.join(BASE,*rel.split('/'))
 print('=== '+rel+' ===')
 try:
  st=os.stat(src)
  print(' size='+str(st.st_size)+' mtime='+datetime.datetime.fromtimestamp(st.st_mtime).isoformat())
  dst=os.path.join(TMP,str(abs(hash(rel)))+'.bin'); shutil.copy2(src,dst)
 except Exception as e:
  print(' COPY_FAIL '+repr(e)); continue
 data=open(dst,'rb').read()
 for k in keys:
  kb=k.encode(enc)
  pos=[]; start=0
  while True:
   i=data.find(kb,start)
   if i<0: break
   pos.append(i); start=i+1
   if len(pos)>=30: break
  print(' KEY '+k+' enc='+enc+' count(shown)='+str(len(pos)))
  if not pos: continue
  i=pos[0]
  lo=max(0,i-300); hi=min(len(data),i+len(kb)+500)
  ss=short_strings(data[lo:hi],enc)
  print('  ctx@'+str(i)+': '+' | '.join(ss[:25]))