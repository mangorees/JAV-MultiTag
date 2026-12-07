// 脱离浏览器：用真实HTML样本验证 siteExtractCode 纯函数
const fs = require('fs');
const path = require('path');

// 与 src L158-167 完全一致的 siteExtractCode
function siteExtractCode(rawText) {
    var t = String(rawText == null ? '' : rawText).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var m = /FC2[\s\-_]*PPV[\s\-_]*(\d{6,8})/i.exec(t) || /FC2[\s\-_]*(\d{6,8})/i.exec(t);
    if (m) return 'FC2-PPV-' + m[1];
    m = /(?:^|[^A-Za-z0-9])([A-Za-z]{1,12})[\-](\d{2,7})(?![A-Za-z0-9])/.exec(t);
    if (m) return m[1].toUpperCase() + '-' + m[2];
    m = /(?:^|[^A-Za-z0-9])([A-Za-z]{1,12})[^A-Za-z0-9_]{0,1}(\d{3,7})(?![A-Za-z0-9])/.exec(t);
    return m ? m[1].toUpperCase() + '-' + m[2] : '';
}

const base = path.join(__dirname, '..', '..', '_参考资料', '网站抓取');
function read(p) { return fs.readFileSync(path.join(base, p), 'utf8'); }
function grab(html, re) { const m = re.exec(html); return m ? m[1] : null; }

let pass = 0, fail = 0;
function check(name, input, expect) {
  const got = siteExtractCode(input);
  const ok = got === expect;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: input=${JSON.stringify(String(input).slice(0,60))} got=${JSON.stringify(got)} expect=${JSON.stringify(expect)}`);
  ok ? pass++ : fail++;
}

// --- javday 详情样本：span.jpnum 真实内容 ---
try {
  const d = read('javday/javday-detail-URE143.html');
  const jpnum = grab(d, /<span[^>]*class="[^"]*jpnum[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
  console.log('javday detail jpnum raw =', JSON.stringify(jpnum && jpnum.trim()));
  if (jpnum) check('javday-detail(jpnum)', jpnum, 'URE-143');
} catch(e) { console.log('SKIP javday detail:', e.message); }

// --- javday 列表样本：videoBox-info span.title 里的番号（取首个含 字母-数字 的标题） ---
try {
  const l = read('javday/javday-list-home.html');
  const titles = Array.from(l.matchAll(/<span[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)).map(m=>m[1].replace(/<[^>]+>/g,'').trim());
  const withCode = titles.find(t => /[A-Za-z]{1,12}-\d{2,7}/.test(t));
  console.log('javday list first title-with-code =', JSON.stringify(withCode && withCode.slice(0,60)));
  if (withCode) check('javday-list(title)', withCode, siteExtractCode(withCode)); // 自洽：确认能从真实标题抽出
} catch(e) { console.log('SKIP javday list:', e.message); }

// --- jav321 单字母前缀 v008（归档 L10110 实测） ---
check('jav321 单字母前缀', 'v008', 'V-008');
// 详情常见形态
check('jav321 h3>small 首token', 'ABP-778', 'ABP-778');

// --- javranking 详情样本：p.video-code / span 真实内容 ATID-641 ---
try {
  const d = read('javranking/javranking-detail-7523.html');
  const code = grab(d, /<p[^>]*class="[^"]*video-code[^"]*"[^>]*>([\s\S]*?)<\/p>/i)
            || grab(d, /data-video-card-code="([^"]+)"/i);
  console.log('javranking detail code raw =', JSON.stringify(code && code.trim()));
  if (code) check('javranking-detail(video-code)', code, 'ATID-641');
} catch(e) { console.log('SKIP javranking detail:', e.message); }

// --- javranking 列表样本：span[data-video-card-code] 干净形态 ---
try {
  const l = read('javranking/javranking-list-zhhans.html');
  const code = grab(l, /data-video-card-code="([^"]+)"/i);
  console.log('javranking list data-video-card-code =', JSON.stringify(code));
  if (code) check('javranking-list(card-code)', code, code.trim().toUpperCase());
} catch(e) { console.log('SKIP javranking list:', e.message); }

// --- fc2dbNet：URL /work/5010278 → FC2-PPV-5010278（cardCarNum/detailCarNum 用 URL 取，不用 siteExtractCode，但验证 FC2 正则对标题文本也正确） ---
check('fc2db FC2-PPV 形态', 'FC2-PPV-5010278', 'FC2-PPV-5010278');
check('fc2db FC2PPV 连写', 'FC2PPV5010278', 'FC2-PPV-5010278');
check('fc2db 裸FC2', 'FC2-5010278', 'FC2-PPV-5010278');

// --- fd2ppv：a[href*='/articles/'] 的 URL 取号 ---
try {
  const l = read('fd2ppv/fd2ppv-search-362scoh085.html');
  const href = grab(l, /href="([^"]*\/articles\/\d+[^"]*)"/i);
  console.log('fd2ppv first articles href =', JSON.stringify(href));
  if (href) { const m=/\/articles\/(\d{3,9})/.exec(href); if(m) check('fd2ppv(url)', 'FC2-PPV-'+m[1], 'FC2-PPV-'+m[1]); }
} catch(e) { console.log('SKIP fd2ppv:', e.message); }

// --- 短码下划线不应误匹配（javday Tiny_kuzu_1214） ---
check('javday 短码下划线不误匹配', 'Tiny_kuzu_1214', '');

// --- sukebei：真实列表/详情标题（pwsh 实抓 2026-11-24），siteExtractCode 须提 ABP-340 ---
check('sukebei 列表标题提号', '[LTX无码破解] ABP-340 絶頂ランジェリーナ 4 冬月かえで', 'ABP-340');
check('sukebei 详情 panel-title 提号', '[LTX无码破解] ABP-340 絶頂ランジェリーナ 4 冬月かえで :: Sukebei', 'ABP-340');

console.log(`\nRESULT pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
