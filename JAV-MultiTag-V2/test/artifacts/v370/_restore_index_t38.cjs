const fs=require('node:fs'), cp=require('node:child_process');
const cwd='D:/Software development/Tampermonkey Userscript'; const p=cwd+'/JAV-MultiTag-V2/notes/文档索引.md';
const cur=fs.readFileSync(p,'utf8').split('\n');
const row318=cur.find(l=>l.startsWith('| 318 |')); const row319=cur.find(l=>l.startsWith('| 319 |')); const row320=cur.find(l=>l.startsWith('| 320 |'));
const raw=cp.execFileSync('git',['show','HEAD:JAV-MultiTag-V2/notes/文档索引.md'],{cwd,encoding:'buffer',maxBuffer:50e6}).toString('utf8');
const hl=raw.split(/\r?\n/); console.log('HEAD linecount',hl.length, 'last', JSON.stringify(hl[hl.length-1].slice(0,30)), JSON.stringify(hl[hl.length-2].slice(0,30)));
// HEAD ends with 318 row + maybe newline
let base=hl.filter(l=>!/^\| (318|319|320) \|/.test(l));
// drop trailing empties then append three rows with CRLF
while(base.length && base[base.length-1]==='') base.pop();
const out=base.join('\r\n')+'\r\n'+[row318,row319,row320].join('\r\n')+'\r\n';
fs.writeFileSync(p,out,'utf8');
const chk=fs.readFileSync(p,'utf8').split('\r\n'); console.log('NOW lines',chk.length,'bytes',Buffer.byteLength(out),'headers',(out.match(/^# 文档索引/gm)||[]).length);
const nums=chk.filter(l=>/^\| \d+ \|/.test(l)).map(l=>l.split('|')[1].trim()); console.log('ROWS',nums.length,'dups', nums.length-new Set(nums).size);