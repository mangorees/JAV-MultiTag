'use strict';
// t39 C-U7 提速沙箱(复跑)（0 浏览器）：只读 test.18 源码，按函数名抽真函数跑数字，不写死行号。
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const SRC=path.join(__dirname,'..','..','..','test','src','JAV-MultiTag-V2.user.js');
const s=fs.readFileSync(SRC,'utf8');
const out=[]; function log(x){out.push(String(x));console.log(x);}
log('=== t45 C-U7 提速沙箱(8BBB7F1B复跑) | '+path.relative(process.cwd(),SRC)+' ===');
log('SHA256='+crypto.createHash('sha256').update(s).digest('hex').toUpperCase());
function fnSrc(name){const i=s.indexOf('function '+name+'(');if(i<0)throw Error('MISSING fn '+name);let k=s.indexOf('{',i),j=k,d=0,q='',esc=false;for(;j<s.length;j++){const c=s[j],n=s[j+1];if(q){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===q)q='';continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='/'&&n==='/'){j=s.indexOf('\n',j);if(j<0)break;continue;}if(c==='/'&&n==='*'){j=s.indexOf('*/',j+2);if(j<0)break;j++;continue;}if(c==='{')d++;else if(c==='}'){d--;if(d===0)break;}}return s.slice(i,j+1);}
function constDecl(name){const i=s.indexOf('const '+name+' =');if(i<0)throw Error('MISSING const '+name);let d=0,q='',esc=false,j=i+('const '+name+' =').length;for(;j<s.length;j++){const c=s[j],n=s[j+1];if(q){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===q)q='';continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='/'&&n==='/'){j=s.indexOf('\n',j);if(j<0)break;continue;}if(c==='/'&&n==='*'){j=s.indexOf('*/',j+2);if(j<0)break;j++;continue;}if(c==='{'||c==='['||c==='(')d++;else if(c==='}'||c===']'||c===')')d--;else if(c===';'&&d<=0)break;}return s.slice(i,j+1);}
const FNS=['jv115CompactCode','jv115NormName','jv115CacheKey','jv115StatBump','jv115CacheGet','jv115CachePut','jv115FetchShared'];
const CNS=['JV_115_MATCH_CACHE_TTL','__jv115MatchCache','__jv115Inflight'];
const body=CNS.map(constDecl).join('\n')+'\n'+FNS.map(fnSrc).join('\n')+'\nreturn {jv115CompactCode,jv115CacheKey,jv115CacheGet,jv115CachePut,jv115FetchShared,jv115StatBump,__cache:__jv115MatchCache,__inflight:__jv115Inflight,TTL:JV_115_MATCH_CACHE_TTL};';
const win={};
const S=new Function('window','Map','Date',body)(win,Map,Date);
const stats=()=>win.__jv115MatchStats||{};
log('TTL='+S.TTL+' (expect 600000)');
(async function(){
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  // T1 缓存：30 个不同 code，首轮全真查，二轮全命中
  let calls=0;
  const search=async(code)=>{calls++;await delay(0);return [{videoId:'v'+code,name:'f'+code}];};
  const codes=[];for(let i=0;i<30;i++)codes.push('CODE'+i);
  await Promise.all(codes.map(c=>S.jv115FetchShared(c,S.jv115CacheKey(c),search)));
  log('T1_round1 realCalls='+calls+' cacheHits='+(stats().cacheHits||0)+' cacheMisses='+(stats().cacheMisses||0)+' inflightStart='+(stats().inflightStart||0)+' inflightJoin='+(stats().inflightJoin||0));
  const c1=calls;
  await Promise.all(codes.map(c=>S.jv115FetchShared(c,S.jv115CacheKey(c),search)));
  log('T1_round2 realCallsDelta='+(calls-c1)+' (expect 0) cacheHits='+(stats().cacheHits||0)+' (expect 30)');
  // T2 in-flight：同 key 5 并发，只真查 1 次
  let c2=0;
  const sf2=async()=>{c2++;await delay(20);return [{videoId:'IF'}];};
  const k2='INFLIGHT_SAME_KEY';
  const j2=stats().inflightJoin||0;
  await Promise.all([0,1,2,3,4].map(()=>S.jv115FetchShared('IFCode',k2,sf2)));
  log('T2_inflight realCalls='+c2+' (expect 1) inflightJoinDelta='+((stats().inflightJoin||0)-j2)+' (expect 4)');
  // T3 失败不缓存不吞错：前两次抛错、第三次成功
  let c3=0; const k3='FAIL_KEY';
  const sf3=async()=>{c3++;if(c3<3)throw Error('boom');return [{videoId:'OK'}];};
  let thrown=0; for(let i=0;i<2;i++){try{await S.jv115FetchShared('FCode',k3,sf3);}catch(e){thrown++;}}
  const r3=await S.jv115FetchShared('FCode',k3,sf3);
  log('T3_fail thrown='+thrown+' (expect 2) realCalls='+c3+' (expect 3) inflight.size='+S.__inflight.size+' (expect 0) cacheHasFailBeforeOK='+(S.__cache.has(k3)?'yes':'no')+' finalOk='+(r3&&r3.length===1));
  // T4 compact key 规范化
  log('T4_compact FC2-PPV-12345='+S.jv115CompactCode('FC2-PPV-12345')+' | ABC_001='+S.jv115CompactCode('ABC_001')+' | keySame='+(S.jv115CacheKey('FC2-PPV-12345')===S.jv115CacheKey('fc2 12345')));
  log('=== DONE ===');
  require('fs').writeFileSync(path.join(__dirname,'_t45_cu7_sandbox.log'),out.join('\n')+'\n','utf8');
})().catch(e=>{log('THROW '+e.stack);process.exitCode=1;});