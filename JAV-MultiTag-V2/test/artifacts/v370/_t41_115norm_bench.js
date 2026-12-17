const JV_M115_STAGE2_MAX=2, JV_M115_TOTAL_MAX=3;
function jv115CompactCode(code) {return String(code == null ? "" : code).toLowerCase().replace(/^fc2[-_ ]?(?:ppv|pv)?/, "fc2").replace(/[^a-z0-9]+/g, "");}
function jv115NormName(s) {return String(s == null ? "" : s).toLowerCase().replace(/\.[a-z0-9]{2,5}$/, "").replace(/[^a-z0-9]+/g, " ").trim();}
function jv115Stage2Keys(code) {const c = String(code == null ? "" : code).trim(), compact = jv115CompactCode(c); if (!compact) return []; const out = []; if (compact !== c.toLowerCase().replace(/\s+/g, "")) out.push(compact); if (out.length) {const m = /(\d{2,})$/.exec(compact); if (m) out.push(m[1]);} return out.filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, JV_M115_STAGE2_MAX);}
function jv115NameMatches(code, name) {const compact = jv115CompactCode(code), n = String(name == null ? "" : name).toLowerCase(); if (!compact || !n) return false; const tail = /\d$/.test(compact) ? "(?!\\d)" : ""; if (new RegExp(compact.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + tail).test(n.replace(/[^a-z0-9]+/g, ""))) return true; const fc2 = /^fc2(\d+)$/.exec(compact); if (fc2 && new RegExp("fc2(?:ppv|pv)?[\\s._-]*0*" + fc2[1] + tail, "i").test(n)) return true; const m = /^([a-z]+)(\d+)$/.exec(compact); if (m) {const num = m[2].replace(/^0+/, "") || "0"; if (new RegExp(m[1] + "[\\s._-]*0*" + num + tail, "i").test(n)) return true;} return n.includes(jv115NormName(code));}
const codes=["SSIS-123","FC2-PPV-1234567","ABC-123","123456-789","SSIS123","FC2PPV 1234567","HEYZO-1234","ABP-123"];
for (const c of codes) console.log(JSON.stringify(c), "compact:",jv115CompactCode(c),"stage2:",JSON.stringify(jv115Stage2Keys(c)),"queries:",JSON.stringify([c.toLowerCase().replace("fc2-",""),...jv115Stage2Keys(c).filter(k=>k!==c.toLowerCase().replace("fc2-",""))].slice(0,3)));
const names=Array.from({length:30},(_,i)=>"SSIS-123 "+"sample movie name file "+(i+1)+".mp4");
let t0=process.hrtime.bigint(); let hit=0;
for(let k=0;k<10000;k++) for (const n of names) if(jv115NameMatches("SSIS-123",n)) hit++;
let t1=process.hrtime.bigint();
console.log("30 names x 10000 calls ms:",Number(t1-t0)/1e6, "per-name-us:",Number(t1-t0)/1e9/30*1e6/10000*1000);
console.log("hits:",hit);
let t2=process.hrtime.bigint(); for(let k=0;k<10000;k++) jv115Stage2Keys("FC2-PPV-1234567"); let t3=process.hrtime.bigint();
console.log("stage2 x10000 ms:",Number(t3-t2)/1e6);