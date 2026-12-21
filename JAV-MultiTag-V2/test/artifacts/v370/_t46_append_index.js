const fs=require('fs'),c=require('crypto'),p='JAV-MultiTag-V2/notes/文档索引.md';
const before=fs.readFileSync(p);
const h0=c.createHash('sha256').update(before).digest('hex').toUpperCase();
if(before.length!==174458||h0!=='E90A8F4069D3079DB631E7895CCDC760FD4ADB45A6F683E1F57A7C705DE0449D'){console.log('INDEX_CHANGED_BY_OTHER',before.length,h0);process.exit(2);}
const row="| 329 | V3.7.1-test.2 | 实施工程师 | t46 3.7.1-test.2：115 提速——持久化缓存（GM key jv115MatchCacheV1，TTL 1h/上限 1000 条/400KB、损坏重置+失败不抛出）、视口懒匹配 IntersectionObserver（rootMargin 200px、首屏外不请求、换代断旧观察器）、搜索 URL 追加 type=4（上游调研未真机）；只改 test/src，最终 sha 5CD959F8…FAA2E / 1,779,548 B / 27,431 行（split LF）；64 门 PASS=2910 FAIL=0 WARN=2，C-U7 沙箱 27/27，node --check 0；未真机未验收 | [329](V3.7.0/329-V3.7.0-实施工程师-t46-371test2持久化缓存与视口懒匹配施工记录.md) | 有效·未真机 |\r\n";
fs.appendFileSync(p,row,'utf8');
const b=fs.readFileSync(p);const s=b.toString('utf8');
console.log('LEN',b.length,'HAS329',(s.match(/\| 329 \|/g)||[]).length,'COUNT328',(s.match(/\| 328 \|/g)||[]).length,'TITLE',(s.match(/^# 文档索引/gm)||[]).length,'CRLF',(s.match(/\r\n/g)||[]).length,'PREFIX_SAME',b.subarray(0,174458).equals(before),'ENDS_CRLF',s.endsWith('\r\n'));
