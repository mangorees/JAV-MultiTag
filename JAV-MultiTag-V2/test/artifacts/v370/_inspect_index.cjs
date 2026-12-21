const fs=require('node:fs');
const p='D:/Software development/Tampermonkey Userscript/JAV-MultiTag-V2/notes/文档索引.md';
const lines=fs.readFileSync(p,'utf8').split(/\r?\n/);
for(let i=522;i<=529;i++) console.log(i, (lines[i-1]||'').slice(0,200));
console.log('lens', [523,524,525,527,528].map(i=>lines[i-1].length));
console.log('equal 524 vs 527:', lines[523]===lines[526], '525 vs 528:', lines[524]===lines[527]);
console.log('318 same?', lines[261]===lines[522]);