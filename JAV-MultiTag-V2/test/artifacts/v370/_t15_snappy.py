# -*- coding: utf-8 -*-
# t15: Snappy-decompressed LevelDB SSTable/WAL scan for blocked-word keys.
# Pure-Python Snappy raw decoder + SSTable block reader; read-only on user data (copy to tempfile).
import os,sys,shutil,tempfile,json,struct,datetime
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
ORIGINS=['https_javdb.com_0.indexeddb.leveldb','https_www.javbus.com_0.indexeddb.leveldb','https_www.javlibrary.com_0.indexeddb.leveldb','https_fc2ppvdb.com_0.indexeddb.leveldb']
KEYS=['filter_keyword_title','filter_keyword_review','code_filter_rule_list']
TMP=tempfile.mkdtemp(prefix='t15_snappy_')

def varint(b,p):
 r=0;s=0
 while p<len(b):
  c=b[p];p+=1;r|=(c&0x7f)<<s;s+=7
  if not c&0x80:return r,p
  if s>63:raise ValueError('varint too long')
 raise ValueError('varint eof')

def snappy_raw(src):
 n,p=varint(src,0)
 dst=bytearray()
 while p<len(src):
  tag=src[p];p+=1;t=tag&3
  if t==0:
   L=tag>>2
   if L<60: L=L+1
   else:
    e=L-59; L=int.from_bytes(src[p:p+e],'little')+1; p+=e
   dst+=src[p:p+L]; p+=L
  else:
   if t==1:
    L=4+((tag>>2)&7); off=((tag&0xe0)<<3)|src[p]; p+=1
   elif t==2:
    L=(tag>>2)+1; off=int.from_bytes(src[p:p+2],'little'); p+=2
   else:
    L=(tag>>2)+1; off=int.from_bytes(src[p:p+4],'little'); p+=4
   if off==0 or off>len(dst):raise ValueError('snappy bad copy off=%d q=%d at p=%d'%(off,L,p))
   for _ in range(L): dst.append(dst[-off])
 if len(dst)!=n:
  # tolerate length mismatch only if we produced at least n? strict else:
  raise ValueError('snappy len %d != %d'%(len(dst),n))
 return bytes(dst)

def block_entries(block):
 # returns list of (key,value); ignores restart array
 p=0;last=b'';out=[]
 while p<len(block):
  try:
   shared,p=varint(block,p); non,p=varint(block,p); vl,p=varint(block,p)
  except ValueError: break
  if non==0 and shared==0 and vl==0: break
  if p+non+vl>len(block):break
  key=last[:shared]+block[p:p+non]; p+=non
  val=block[p:p+vl]; p+=vl; last=key
  out.append((key,val))
 return out

def read_block(buf,off,ln,ctype):
 raw=buf[off:off+ln]
 if ctype==1:
  return snappy_raw(raw)
 return raw

def footer_handles(buf):
 # last 48 bytes; return (meta_off,meta_len,index_off,index_len)
 foot=buf[-48:]
 if foot[40:48]!=bytes.fromhex('574fb548572447db'[::-1]) and struct.unpack('<Q',foot[40:48])[0]!=0xdb4775248b80fb57:
  raise ValueError('bad footer magic %s'%foot[40:48].hex())
 p=0; mo,p=varint(foot,p); ml,p=varint(foot,p); io,p=varint(foot,p); il,p=varint(foot,p)
 return mo,ml,io,il

def parse_ldb(buf):
 mo,ml,io,il=footer_handles(buf)
 # data section ends where metaindex block starts: meta block is [mo,mo+ml], type+crc after
 # index block handle io/il known; index block preceding its type+crc
 idx=read_block(buf,io,il,buf[io+il])
 entries=block_entries(idx)
 out=[]
 for ikey,ival in entries:
  # ival = varint offset + varint len of data block
  p=0; off,p=varint(ival,p); ln,p=varint(ival,p)
  if off+ln>len(buf):continue
  ctype=buf[off+ln]
  try: db=read_block(buf,off,ln,ctype)
  except Exception as e:
   out.append(('__BLOCKERR__',('%d:%d ctype=%d %s'%(off,ln,ctype,e)).encode())); continue
  for k,v in block_entries(db): out.append((k,v))
 return out

def parse_log(buf):
 # WAL: 7-byte header (crc4,len2,type1) repeated; reassemble fragmented records
 p=0;frag=b'';batches=[]
 while p+7<=len(buf):
  ln=int.from_bytes(buf[p+4:p+6],'little'); typ=buf[p+6]
  pay=buf[p+7:p+7+ln]; p+=7+ln
  if ln==0 and typ==0: continue
  if typ==1: frag+=pay; batches.append(frag); frag=b''
  elif typ==2: frag=pay
  elif typ==3: frag+=pay
  elif typ==4: frag+=pay; batches.append(frag); frag=b''
 out=[]
 for bat in batches:
  if len(bat)<13:continue
  seq=int.from_bytes(bat[0:8],'little'); cnt=int.from_bytes(bat[8:12],'little'); q=12
  for _ in range(cnt):
   if q>=len(bat):break
   t=bat[q];q+=1
   if t==1:
    try: kl,q=varint(bat,q); key=bat[q:q+kl];q+=kl; vl,q=varint(bat,q); val=bat[q:q+vl];q+=vl
    except ValueError: break
    out.append((key,val,seq))
   elif t==0:
    try: kl,q=varint(bat,q); q+=kl
    except ValueError: break
   else: break
 return out

def decode_v(v):
 # best-effort: try utf-8, utf-16le, latin1 repr of printable region
 outs=[]
 for enc in ('utf-8','utf-16le'):
  try: outs.append(enc+':'+v.decode(enc))
  except Exception: pass
 s=v.decode('latin1')
 printable=''.join(ch if 32<=ord(ch)<127 or ord(ch)>=0x4e00 else '?' for ch in s)
 outs.append('latin1:'+printable[:200])
 return ' | '.join(outs)

def find_hits(pairs):
 out=[]
 for item in pairs:
  k,v=item[0],item[1]; seq=item[2] if len(item)>2 else None
  blob=k+b'|'+v
  for key in KEYS:
   for enc in ('utf-8','utf-16le'):
    try: idx=blob.index(key.encode(enc))
    except ValueError: continue
    out.append({'key':key,'enc':enc,'seq':seq,'vlen':len(v),'keylen':len(k),
      'key_hex':k[:120].hex(),'val_hex_head':v[:160].hex(),'val_decoded':decode_v(v[:300])})
    break
 return out

summary=[]
for org in ORIGINS:
 d=os.path.join(BASE,org)
 if not os.path.isdir(d):
  print(org+' MISSING');continue
 ldb=[f for f in os.listdir(d) if f.endswith('.ldb')]
 logs=[f for f in os.listdir(d) if f.endswith('.log')]
 hits=[]; errs=[]; tot_pairs=0
 for f in sorted(ldb):
  src=os.path.join(d,f); dst=os.path.join(TMP,org+'_'+f); shutil.copy2(src,dst)
  buf=open(dst,'rb').read()
  try: pairs=parse_ldb(buf)
  except Exception as e: errs.append(f+' parse:%s'%e);continue
  tot_pairs+=len(pairs)
  for h in find_hits(pairs): h['file']=f;h['kind']='ldb';hits.append(h)
 for f in sorted(logs):
  src=os.path.join(d,f); dst=os.path.join(TMP,org+'_'+f); shutil.copy2(src,dst)
  buf=open(dst,'rb').read()
  pairs=parse_log(buf)
  tot_pairs+=len(pairs)
  for h in find_hits(pairs): h['file']=f;h['kind']='log';hits.append(h)
 print('=== '+org+' ldb='+str(len(ldb))+' log='+str(len(logs))+' pairs='+str(tot_pairs)+' hits='+str(len(hits))+' errs='+str(errs))
 for h in hits[:60]:
  print(' HIT '+h['file']+' '+h['key']+' '+h['enc']+' seq='+str(h['seq'])+' vlen='+str(h['vlen'])+' keylen='+str(h['keylen']))
  print('   key_hex='+h['key_hex'])
  print('   val='+h['val_decoded'][:300])
 summary.append({'origin':org,'ldb':len(ldb),'log':len(logs),'pairs':tot_pairs,'errs':errs,'hits':hits})
with open(os.path.join(TMP,'t15_summary.json'),'w',encoding='utf-8') as fh: json.dump(summary,fh,ensure_ascii=False,indent=1)
print('TMP='+TMP)