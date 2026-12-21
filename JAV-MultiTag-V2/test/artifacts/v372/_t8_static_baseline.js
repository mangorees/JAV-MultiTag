// t8 静态基线核对：菜单计数、14 项 id 唯一性、catch 行号、模板可求值
const fs = require('fs');
const SRC = 'JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js';
const lines = fs.readFileSync(SRC, 'utf8').split(/\r?\n/);
const idx = (s) => lines.findIndex((l) => l.includes(s));
const slice = (a, b) => lines.slice(a - 1, b).join('\n'); // 1-based inclusive

const out = {};
// 1) settingHtml 模板区间
const t0 = idx('const settingHtml = `');
out.templateStart = t0 + 1;
const t1 = lines.findIndex((l, i) => i > t0 && l.trim() === '`;');
out.templateEnd = t1 + 1;
const tpl = slice(out.templateStart, out.templateEnd);
out.sidebarDataPanels = (tpl.match(/data-panel="/g) || []).length;
out.panelIdsInTpl = (tpl.match(/id="([^"]+)"/g) || []).map((s) => s.slice(4, -1));
// 2) 14 项迁控件 id：全文件出现次数 + 是否都在 simpleSetting() 内
const ids14 = ['dialogOpenDetail', 'needClosePage', 'autoPage', 'autoPageMaxPages', 'showTitleStatePrefix',
  'enablePrivacyMask', 'hoverBigImg', 'enableLoadActressInfo', 'enableLoadOtherSite', 'enableLoadScreenShot',
  'enableLoadPreviewVideo', 'enableVerticalModel', 'containerColumns', 'containerWidth'];
const ss0 = idx('function simpleSetting()');
const ss1 = lines.findIndex((l, i) => i > ss0 && l.trim() === '}');
const ssBody = slice(ss0 + 1, ss1);
out.simpleSettingRange = [ss0 + 1, ss1];
out.idOccurrences = {};
ids14.forEach((id) => {
  const all = [];
  lines.forEach((l, i) => { if (l.includes(`id="${id}"`)) all.push(i + 1); });
  const inSS = all.filter((ln) => ln >= ss0 + 1 && ln <= ss1);
  out.idOccurrences[id] = { total: all.length, inSimpleSetting: inSS.length, lines: all.join(',') };
});
// 3) 全文件 id=" 重复统计（模板+运行 DOM 一起的唯一性基线）
const idAll = [];
lines.forEach((l, i) => {
  let m; const re = /id="([^"]+)"/g;
  while ((m = re.exec(l))) idAll.push({ id: m[1], line: i + 1 });
});
const byId = {};
idAll.forEach((x) => { (byId[x.id] = byId[x.id] || []).push(x.line); });
out.duplicateIds = Object.keys(byId).filter((k) => byId[k].length > 1).map((k) => `${k}@${byId[k].join('/')}`);
out.totalIdAttrs = idAll.length;
// 4) catch 行号核对（jvPlaceSimpleSetting 内 6 处 + :21577 空吞）
const jp0 = idx('function jvPlaceSimpleSetting');
const jp1 = lines.findIndex((l, i) => i > jp0 && l.trim() === '}');
out.jvPlaceRange = [jp0 + 1, jp1];
out.catchesInJvPlace = [];
lines.slice(jp0, jp1).forEach((l, i) => { if (/catch\s*\(/.test(l)) out.catchesInJvPlace.push(jp0 + i + 1); });
out.emptySwallow21577 = /try\s*\{\s*jvPlaceSimpleSetting[\s\S]{0,80}catch\s*\(\s*e\s*\)\s*\{\s*\}/.test(lines.slice(21570, 21578).join('\n'));
// 5) 悬停链调用行
out.hoverChain = [];
lines.forEach((l, i) => {
  if (/simpleSetting\(\)/.test(l) || /jvPlaceSimpleSetting\(/.test(l) || /initSimpleSettingForm\(/.test(l)) out.hoverChain.push(i + 1 + ':' + l.trim().slice(0, 60));
});
// 6) 新站/老站 CSS 关键行
out.cssNewSite = lines[2992].slice(0, 120); // :2993
out.cssOldSite21379 = lines[21378].slice(0, 200);
console.log(JSON.stringify(out, null, 1));
