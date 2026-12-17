const fs=require('fs'),z=require('zlib');
const f=process.argv[2];
const b=fs.readFileSync(f);
let idx=0,out=[];
while(idx<b.length){
  const pos=b.indexOf(Buffer.from([0x28,0xb5,0x2f,0xfd]),idx);
  if(pos<0)break;
  try{ const d=z.zstdDecompressSync(b.subarray(pos)); out.push(d.toString()); idx=pos+d.length; }catch(e){ idx=pos+4; }
}
const s=out.join('');
const lines=s.split('\n').filter(Boolean);
console.log('lines',lines.length);
for(const l of lines.slice(-4)) console.log(l.slice(0,400));