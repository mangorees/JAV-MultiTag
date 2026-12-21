/* t53 jvWarn path probe — test.4 F-1 minimal fix.
   Extracts the two patched functions from test/src into node:vm, injects throwing
   dependencies, and verifies each of the 5 catch sites emits jvWarn without rethrowing.
   Read-only: no browser, no network, no writes to src. */
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),crypto=require("crypto");
const ROOT=path.join(__dirname,"..","..","..");
const SRC=path.join(ROOT,"test","src","JAV-MultiTag-V2.user.js");
const src=fs.readFileSync(SRC,"utf8");
const sha=crypto.createHash("sha256").update(src).digest("hex").toUpperCase();
let pass=0,fail=0;
function ck(ok,id,why){if(ok){pass++;console.log("PASS "+id+" | "+why);}else{fail++;console.log("FAIL "+id+" | "+why);}}
function between(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw new Error("extract fail "+a+" / "+b);return src.slice(i,j);}
const SETENABLED=between("function jv115PersistSetEnabled","/* F-6：");
const BINDFLUSH=between("function jv115PersistBindFlush","/* 115 轮末收尾");
function makeCtx(opts){
  opts=opts||{};
  const warns=[];
  const st={loaded:false,dirty:false,lastWrite:0,timer:null,listening:false,writes:0,enabled:true,flushBound:false};
  if(opts.state)Object.assign(st,opts.state);
  const L={pagehide:[],visibilitychange:[]},D={visibilitychange:[]};
  const sb={
    __jv115Persist:st,
    jv115PersistClearOrigin:function(){st.cleared=(st.cleared||0)+1;},
    jv115PersistEnsure:function(){if(opts.ensureThrow)throw new Error(opts.ensureThrow);st.ensureCalls=(st.ensureCalls||0)+1;},
    jv115PersistFlushNow:function(){if(opts.flushThrow)throw new Error(opts.flushThrow);st.flushCalls=(st.flushCalls||0)+1;return true;},
    jvWarn:function(){const a=[];for(let i=0;i<arguments.length;i++)a.push(String(arguments[i]));warns.push(a.join(" | "));},
    window:{addEventListener:function(t,cb){if(opts.winRegThrow)throw new Error(opts.winRegThrow);L[t]=(L[t]||[]).concat(cb);}},
    document:{visibilityState:opts.visibilityState||"hidden",addEventListener:function(t,cb){if(opts.docRegThrow)throw new Error(opts.docRegThrow);D[t]=(D[t]||[]).concat(cb);}},
    location:{origin:"https://javdb.com"}
  };
  vm.createContext(sb);
  vm.runInContext(SETENABLED+"\n"+BINDFLUSH,sb);
  return {sb:sb,warns:warns,st:st,L:L,D:D};
}
function hasWarn(warns,frag,detail){return warns.some(function(w){return w.indexOf(frag)>=0&&(!detail||w.indexOf(detail)>=0);});}
(async function main(){
  console.log("=== t53 jvWarn probe | test.4 | SHA256="+sha+" ===");
  // 1) :1491 jv115PersistSetEnabled re-enable -> jv115PersistEnsure throws
  {
    const c=makeCtx({state:{enabled:false},ensureThrow:"ensure-boom"});
    let threw=false;try{c.sb.jv115PersistSetEnabled(true);}catch(e){threw=true;}
    ck(!threw&&hasWarn(c.warns,"重新启用时载入失败","ensure-boom")&&c.warns.length===1,
       "W1 setEnabledEnsure","throws="+threw+" warns="+JSON.stringify(c.warns));
  }
  // 2) :1499 onLeave -> jv115PersistFlushNow throws
  {
    const c=makeCtx({flushThrow:"flush-boom"});
    let threw=false;try{c.sb.jv115PersistBindFlush();c.L.pagehide[0]();}catch(e){threw=true;}
    ck(!threw&&hasWarn(c.warns,"离页刷盘跳过","flush-boom")&&c.warns.length===1,
       "W2 onLeaveFlush","throws="+threw+" warns="+JSON.stringify(c.warns));
  }
  // 3) :1500 window.addEventListener(pagehide) registration throws
  {
    const c=makeCtx({winRegThrow:"winreg-pagehide"});
    let threw=false;try{c.sb.jv115PersistBindFlush();}catch(e){threw=true;}
    ck(!threw&&hasWarn(c.warns,"pagehide 监听注册失败","winreg-pagehide")&&c.warns.length===1,
       "W3 pagehideReg","throws="+threw+" warns="+JSON.stringify(c.warns));
  }
  // 4) :1501 inner visibilitychange callback -> jv115PersistFlushNow throws
  {
    const c=makeCtx({flushThrow:"flush-hidden-boom",visibilityState:"hidden"});
    let threw=false;try{c.sb.jv115PersistBindFlush();c.D.visibilitychange[0]();}catch(e){threw=true;}
    ck(!threw&&hasWarn(c.warns,"切后台刷盘跳过","flush-hidden-boom")&&c.warns.length===1,
       "W4 visibilityFlush","throws="+threw+" warns="+JSON.stringify(c.warns));
  }
  // 5) :1501 outer document.addEventListener(visibilitychange) registration throws
  {
    const c=makeCtx({docRegThrow:"docreg-vis"});
    let threw=false;try{c.sb.jv115PersistBindFlush();}catch(e){threw=true;}
    ck(!threw&&hasWarn(c.warns,"visibilitychange 监听注册失败","docreg-vis")&&c.warns.length===1,
       "W5 visibilityReg","throws="+threw+" warns="+JSON.stringify(c.warns));
  }
  // 6) normal path: no throws -> no warns, both listeners fire exactly once
  {
    const c=makeCtx({});
    let threw=false;try{c.sb.jv115PersistBindFlush();c.L.pagehide[0]();c.D.visibilitychange[0]();}catch(e){threw=true;}
    ck(!threw&&c.warns.length===0&&c.st.flushCalls===2&&c.L.pagehide.length===1&&c.D.visibilitychange.length===1,
       "W6 normalNoWarn","throws="+threw+" warns="+c.warns.length+" flushCalls="+c.st.flushCalls+" listeners="+c.L.pagehide.length+"/"+c.D.visibilitychange.length);
  }
  // 7) visible state -> visibility callback does NOT flush
  {
    const c=makeCtx({visibilityState:"visible"});
    c.sb.jv115PersistBindFlush();c.D.visibilitychange[0]();
    ck(c.warns.length===0&&(c.st.flushCalls||0)===0,
       "W7 visibleSkip","warns="+c.warns.length+" flushCalls="+(c.st.flushCalls||0));
  }
  console.log("=== SUMMARY pass="+pass+" fail="+fail+" | SHA256="+sha+" ===");
  if(fail)process.exitCode=1;
})();