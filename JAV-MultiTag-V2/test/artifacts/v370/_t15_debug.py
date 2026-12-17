# -*- coding: utf-8 -*-
import os,shutil
exec(open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0], globals())

def all_blocks(buf):
 mo,ml,io,il=footer_handles(buf)
 idx=read_block(buf,io,il,buf[io+il])
 blocks=[]
 for ikey,ival in block_entries(idx):
  p=0;off,p=varint(ival,p);ln,p=varint(ival,p);ct=buf[off+ln]
  try: db=read_block(buf,off,ln,ct)
  except Exception: db=b''
  blocks.append((off,ln,ct,db))
 return blocks

BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
for fn in ['000429.ldb','000430.ldb']:
 p=os.path.join(BASE,'https_javdb.com_0.indexeddb.leveldb',fn)
 dst=os.path.join(TMP,'dbg_'+fn);shutil.copy2(p,dst)
 buf=open(dst,'rb').read()
 blocks=all_blocks(buf)
 print('===',fn,'blocks=',len(blocks))
 NEED=['filter_keyword_title','filter_keyword_review','code_filter_rule_list','filter_keyword','keyword']
 for bi,(off,ln,ct,db) in enumerate(blocks):
  for key in NEED:
   for enc,nm in [('utf-8','u8'),('utf-16le','u16')]:
    try: ix=db.index(key.encode(enc))
    except ValueError: continue
    print(' HIT block=%d off=%d len=%d ct=%d key=%s enc=%s at=%d'%(bi,off,ln,ct,key,nm,ix))
    print('   ctx=',repr(db[max(0,ix-40):ix+80]))