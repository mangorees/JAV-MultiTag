const zlib=require('node:zlib'), fs=require('node:fs');
const p=process.env.USERPROFILE+'/.dsh/sessions/--D-Software~0020development-Tampermonkey~0020Userscript--/cc19ab25-f4b7-4267-83f9-078ba4e83e84/session.v4.jsonl.zstd';
const buf=fs.readFileSync(p); const magic=Buffer.from([0x28,0xb5,0x2f,0xfd]); let pos=[]; for(let i=buf.indexOf(magic); i>=0; i=buf.indexOf(magic,i+1)) pos.push(i);
let all=[]; for(let k=0;k<pos.length;k++){ const end=k+1<pos.length?pos[k+1]:buf.length; try{ all.push(zlib.zstdDecompressSync(buf.subarray(pos[k],end)).toString('utf8')); }catch(e){} }
const lines=all.join('').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
console.log('LAST', new Date(lines[lines.length-1].time).toISOString().slice(11,19), lines[lines.length-1].type);
const asst=lines.filter(x=>x.type==='assistant/message').slice(-3);
for(const a of asst){ const c=a.data.message.content.find(z=>z.type==='reasoning'); console.log('---',new Date(a.time).toISOString().slice(11,19)); console.log((c&&c.text||'').slice(0,500)); }