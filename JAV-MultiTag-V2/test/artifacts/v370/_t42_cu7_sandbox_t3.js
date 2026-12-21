'use strict';
// T3 精确核对：失败是否被写入缓存 / 过期键来源
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const SRC=path.join(__dirname,'..','..','..','test','src','JAV-MultiTag-V2.user.js');
const s=fs.readFileSync(SRC,'utf8');
function fnSrc(name){const i=s.indexOf('function '+name+'(');if(i<0)throw Error('MISSING '+name);let k=s.indexOf('{',i),j=k,d=0,q='',esc=false;for(;j<s.length;j++){const c=s[j],n=s[j+1];if(q){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===q)q='';continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='/'&&n==='/'){j=s.indexOf('\n',j);if(j<0)break;continue;}if(c==='/'&&n==='*'){j=s.indexOf('*/',j+2);if(j<0)break;j++;continue;}if(c==='{')d++;else if(c==='}'){d--;if(d===0)break;}}return s.slice(i,j+1);}
function constDecl(name){const i=s.indexOf('const '+name+' =');let d=0,q='',esc=false,j=i+('const '+name+' =').length;for(;j<s.length;j++){const c=s[j],n=s[j+1];if(q){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===q)q='';continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='/'&&n==='/'){j=s.indexOf('\n',j);if(j<0)break;continue;}if(c==='/'&&n==='*'){j=s.indexOf('*/',j+2);if(j<0)break;j++;continue;}if(c==='{'||c==='['||c==='(')d++;else if(c==='}'||c===']'||c===')')d--;else if(c===';'&&d<=0)break;}return s.slice(i,j+1);}
const FNS=['jv115CompactCode','jv115CacheKey','jv115StatBump','jv115CacheGet','jv115CachePut','jv115FetchShared'];
const CNS=['JV_115_MATCH_CACHE_TTL','__jv115MatchCache','__jv115Inflight'];
const body=CNS.map(constDecl).join('\n')+'\n'+FNS.map(fnSrc).join('\n')+'\nreturn {jv115CacheKey,jv115CacheGet,jv115CachePut,jv115FetchShared,jv115StatBump,__cache:__jv115MatchCache,__inflight:__jv115Inflight,TTL:JV_115_MATCH_CACHE_TTL};';
const win={};const S=new Function('window','Map','Date',body)(win,Map,Date);
const out=[];function log(x){out.push(String(x));console.log(x);}
log('=== T3 精确核对 | SHA='+crypto.createHash('sha256').update(s).digest('hex').toUpperCase().slice(0,16)+' ===');
(async function(){
  const k='EXACT_FAIL_KEY';
  log('cache.has before='+S.__cache.has(k));
  // 场景A：纯失败，无旧缓存条目
  let cA=0,tA=0;const sfA=async()=>{cA++;throw Error('boom'+cA);};
  for(let i=0;i<2;i++){try{await S.jv115FetchShared('X',k,sfA);}catch(e){tA++;}}
  log('A_pure_fail: thrown='+tA+' calls='+cA+' cache.has(k)='+S.__cache.has(k)+' (expect false: 失败不写缓存) inflight.size='+S.__inflight.size);
  // 场景B：先放一个条目 TTL=600000，失败不应覆盖它
  S.__cache.set(k,{at:Date.now(),list:[{videoId:'OLD'}]});
  const before=JSON.stringify(S.__cache.get(k));
  let cB=0;const sfB=async()=>{cB++;throw Error('boomB');};
  try{await S.jv115FetchShared('X',k,sfB);}catch(e){}
  const after=JSON.stringify(S.__cache.get(k));
  log('B_fail_with_cached: calls='+cB+' cache_unchanged='+(before===after)+' (expect true)');
  // 场景C：成功应写缓存
  let cC=0;const sfC=async()=>{cC++;return [{videoId:'NEW'}];};
  await S.jv115FetchShared('X',k,sfC);
  log('C_success: cacheHas='+S.__cache.has(k)+' list='+JSON.stringify(S.__cache.get(k).list)+' (expect NEW)');
  log('=== DONE ===');
  require('fs').writeFileSync(path.join(__dirname,'_t42_cu7_sandbox_t3.log'),out.join('\n')+'\n','utf8');
})().catch(e=>{log('THROW '+e.stack);process.exitCode=1;});
