# -*- coding: utf-8 -*-
import os,shutil,sys,json
sys.stdout.reconfigure(encoding='utf-8')
SRC=open(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370\_t15_snappy.py',encoding='utf-8').read().split('summary=[]')[0]
exec(SRC, globals())
BASE=r'D:\SOFT\chrome R\Data\Default\IndexedDB'
KEYS=['filter_keyword_title','filter_keyword_review','code_filter_rule_list']
NEEDLES={k:k.encode('utf-16le')[:-1] for k in KEYS}
VRPAT='【VR】'.encode('utf-16le')  # 10 30 56 00 52 00 11 30
def seqof(k): return int.from_bytes(k[-7:],'little')
def parse_origin(d):
 files=sorted(f for f in os.listdir(d) if f.endswith('.ldb') or f.endswith('.log'))
 acc=[];errs=[];pcnt=0
 for f in files:
  src=os.path.join(d,f);dst=os.path.join(TMP,'t18_'+os.path.basename(d)+'_'+f)
  try:
   shutil.copy2(src,dst);buf=open(dst,'rb').read()
   prs=parse_log(buf) if f.endswith('.log') else parse_ldb(buf);pcnt+=len(prs)
  except Exception as e: errs.append(f+':'+str(e)[:60]);continue
  for item in prs:
   k,v=item[0],item[1]
   for key in KEYS:
    if NEEDLES[key] in k:
     vr=v.count(VRPAT);acc.append({'key':key,'seq':seqof(k),'vlen':len(v),'src':f,'vr':vr,'hex':v[:80].hex()});break
 return pcnt,acc,errs
dirs=sorted(f for f in os.listdir(BASE) if f.endswith('.indexeddb.leveldb'))
print('DIRS='+str(len(dirs)))
summary=[];nonempty=[]
for org in dirs:
 d=os.path.join(BASE,org)
 try: pcnt,acc,errs=parse_origin(d)
 except Exception as e: print(org+' FATAL '+str(e)[:80]);continue
 if not acc and not errs: continue
 bykey={k:0 for k in KEYS};vrsum=0;vrmax=0
 for r in acc: bykey[r['key']]+=1;vrsum+=r['vr'];vrmax=max(vrmax,r['vr'])
 print('ORIGIN '+org+' pairs='+str(pcnt)+' hits='+str(len(acc))+' title='+str(bykey['filter_keyword_title'])+' review='+str(bykey['filter_keyword_review'])+' code='+str(bykey['code_filter_rule_list'])+' VRsum='+str(vrsum)+' VRmax='+str(vrmax)+' errs='+str(len(errs)))
 for r in acc:
  if r['vr']>0 or r['key']=='filter_keyword_title':
   print('    '+r['key']+' seq='+str(r['seq'])+' vlen='+str(r['vlen'])+' VR='+str(r['vr'])+' '+r['src']+' hex='+r['hex'][:60])
 summary.append({'origin':org,'pairs':pcnt,'bykey':bykey,'vrsum':vrsum,'vrmax':vrmax,'errs':errs,'hits':acc})
 if acc: nonempty.append(org)
print('NONEMPTY_ORIGINS='+str(len(nonempty)));print('LIST='+repr(nonempty))
OUT=os.path.join(r'D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v370','_t18_result.json')
with open(OUT,'w',encoding='utf-8') as fh: json.dump(summary,fh,ensure_ascii=False,indent=1)
print('RESULT='+OUT);print('ALLDONE')