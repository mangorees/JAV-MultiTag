// Scan LevelDB WAL (.log) records for strings without needing snappy (write batches are uncompressed).
const fs=require('fs');
const f=process.argv[2];
const b=fs.readFileSync(f);
let out=[]; let p=0;
while(p+7<=b.length){
  const len=b.readUInt16LE(p+4); const type=b[p+6];
  if(type===1&&len>0&&p+7+len<=b.length){ out.push(b.subarray(p+7,p+7+len)); p+=7+len; }
  else if(type===0){ p=(Math.floor(p/32768)+1)*32768; }
  else { p+=7+(len>0?len:0); }
}
const all=Buffer.concat(out);
const s=all.toString('utf8');
console.log('records='+out.length,'bytes='+s.length);
for (const k of ['JAV-MultiTag','3.7.1-test.4','3.7.1-test.3','3.7.1','@name','extdb','jv115MatchCacheV1']) console.log(k+'='+s.indexOf(k));
const i=s.indexOf('3.7.1-test'); if(i>=0) console.log(s.slice(Math.max(0,i-150),i+100).replace(/[^ -~一-鿿]/g,'.'));
const j=s.indexOf('JAV-MultiTag'); if(j>=0) console.log(s.slice(Math.max(0,j-150),j+150).replace(/[^ -~一-鿿]/g,'.'));