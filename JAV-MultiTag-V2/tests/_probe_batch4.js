/**
 * 批 4（#10 WebDAV 单槽 + 定时自动备份 + 留 3 删最早）语义探针
 * ------------------------------------------------------------------
 * 不是 12 道静态门成员（文件名不以 verify_ 开头），只作批次自检。
 * 覆盖：
 *   A. 双槽残留清扫（模板 / 绑定 / loadForm / saveForm / slot 分支 / JHS-数据备份2）
 *   B. 4-4 安全增强未回退（getCredentialKeys 仍含 3 个 *2 键、导入白名单不变）
 *   C. backupDataByWebDav 单槽 + isAuto 静默语义
 *   D. pruneAutoBackups 只删前缀匹配、按时间升序删最旧、单条失败不中断
 *   E. checkAutoBackup 的开关/凭据/间隔/锁门禁
 *   F. 设置界面三个控件 + 回填/写回 + 默认值
 *   G. backup-panel 仍是第一个 content-panel（面板顺序未破）
 *
 * 运行：node tests/_probe_batch4.js
 */
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const t = fs.readFileSync(SRC, "utf8");

let pass = 0;
let fail = 0;
const fails = [];

function ok(name, cond, detail) {
  if (cond) {
    pass++;
    console.log("  PASS " + name + (detail === undefined ? "" : " => " + detail));
  } else {
    fail++;
    fails.push(name);
    console.log("  FAIL " + name + (detail === undefined ? "" : " => " + detail));
  }
}

function sliceBetween(a, b) {
  const i = t.indexOf(a);
  if (i < 0) throw new Error("slice start not found: " + a);
  const j = t.indexOf(b, i + a.length);
  if (j < 0) throw new Error("slice end not found: " + b);
  return t.slice(i, j);
}

function countOf(s, sub) {
  return s.split(sub).length - 1;
}

// ============ A. 双槽残留清扫 ============
console.log("\n== A. 双槽残留清扫 ==");
{
  const TPL = sliceBetween("let settingHtml = `", "content: settingHtml,");
  ok("A-a 模板内无 webDavUrl2 控件", !TPL.includes('id="webDavUrl2"'));
  ok("A-b 模板内无 webDavUsername2 控件", !TPL.includes('id="webDavUsername2"'));
  ok("A-c 模板内无 webDavPassword2 控件", !TPL.includes('id="webDavPassword2"'));
  ok("A-d 模板内无 webdavBackupBtn2 按钮", !TPL.includes("webdavBackupBtn2"));
  ok("A-e 模板内无 webdavBackupListBtn2 按钮", !TPL.includes("webdavBackupListBtn2"));
  ok("A-f 模板内无「第二份备份（WebDAV 2）」标题", !TPL.includes("第二份备份（WebDAV 2）"));
  ok("A-g 全文件无 #webdavBackupBtn2 绑定", !t.includes('$("#webdavBackupBtn2")'));
  ok("A-h 全文件无 #webdavBackupListBtn2 绑定", !t.includes('$("#webdavBackupListBtn2")'));
  ok("A-i 全文件无 slot === 2 分支", !/slot\s*===\s*2/.test(t));
  ok("A-j 全文件无 JHS-数据备份2 目录", !t.includes("JHS-数据备份2"));
  ok("A-k 全文件无 webDavUrl2 的读写（模板/表单/请求）", !/["']webDavUrl2["']\s*\]\s*;/.test(t) && !t.includes('settingObj.webDavUrl2 ='));
  ok(
    "A-l loadForm 保留单槽三行 + 保留旧值注释",
    t.includes('$("#webDavUrl").val(settingObj.webDavUrl || "")') &&
      t.includes('$("#webDavUsername").val(settingObj.webDavUsername || "")') &&
      t.includes('$("#webDavPassword").val(settingObj.webDavPassword || "")') &&
      !t.includes('$("#webDavUrl2").val(') &&
      t.includes("只不再读写")
  );
  ok(
    "A-m saveForm 不再写回三个 *2 键",
    !t.includes('settingObj.webDavUrl2 = $("#webDavUrl2")') &&
      !t.includes('settingObj.webDavUsername2 = $("#webDavUsername2")') &&
      !t.includes('settingObj.webDavPassword2 = $("#webDavPassword2")')
  );
  ok(
    "A-n 备份目录固定单槽 JHS-数据备份",
    (countOf(t, '"JHS-数据备份"') >= 3) && !/"JHS-数据备份"\s*\+\s*/.test(t)
  );
}

// ============ B. 4-4 安全增强未回退 ============
console.log("\n== B. 4-4 安全增强未回退 ==");
{
  const cred = sliceBetween("getCredentialKeys()", "getSafeDataKeys()");
  ok("B-a 凭据名单仍含 webDavUrl2", cred.includes('"webDavUrl2"'));
  ok("B-b 凭据名单仍含 webDavUsername2", cred.includes('"webDavUsername2"'));
  ok("B-c 凭据名单仍含 webDavPassword2", cred.includes('"webDavPassword2"'));
  ok("B-d 凭据名单仍含 access_token/token/password/username", ["access_token", "token", "password", "username"].every((k) => cred.includes('"' + k + '"')));
  ok("B-e exportDataSafe 仍走 getCredentialKeys 脱敏", /exportDataSafe\(\)[\s\S]{0,600}getCredentialKeys\(\)/.test(t));
  ok("B-f importDataSafe 仍在（导入白名单）", t.includes("async importDataSafe("));
  ok("B-g getSafeDataKeys 仍返回白名单数组", /getSafeDataKeys\(\)\s*\{\s*return\s*\[/.test(t));
  ok("B-h 版本护栏常量仍在", t.includes("MIGRATION_MIN_VERSION"));
}

// ============ C. backupDataByWebDav 单槽 + isAuto ============
console.log("\n== C. backupDataByWebDav 单槽 + isAuto ==");
{
  const fn = sliceBetween("async backupDataByWebDav(event, isAuto) {", "async backupListBtnByWebDav(");
  ok("C-a 签名改为 (event, isAuto)", true);
  ok("C-b 单槽读 webDavUrl", fn.includes("settingObj.webDavUrl") && !fn.includes("webDavUrl\" + sfx"));
  ok("C-c 无 sfx 变量残留", !fn.includes("sfx"));
  ok("C-d 自动模式三处校验静默（isAuto ||）", countOf(fn, "isAuto || show.error") === 3);
  ok("C-e 自动模式文件名带前缀", fn.includes("isAuto ? JV_AUTO_BACKUP_PREFIX :"));
  ok("C-f 手动模式仍 loading() 且 finally 关闭", fn.includes("isAuto ? null : loading()") && fn.includes("loadObj && loadObj.close()"));
  ok("C-g 自动模式成功/失败走 clog，且包了 typeof 兜底", fn.includes('try { clog.log(`定时自动备份完成') && fn.includes('try { clog.error("定时自动备份失败"'));
  ok("C-h 备份成功后调用 pruneAutoBackups", fn.indexOf("await webDavApi.backup(") < fn.indexOf("await this.pruneAutoBackups("));
  ok("C-i 清理失败不影响本次备份（独立 try/catch）", /pruneAutoBackups[\s\S]{0,300}catch \(e2\)/.test(fn));
  ok("C-j 成功时返回 fileName（供调度记时间戳）", fn.includes("return fileName"));
}

// ============ D. pruneAutoBackups 语义 ============
console.log("\n== D. pruneAutoBackups 语义 ==");
{
  const body = sliceBetween("async pruneAutoBackups(webDavApi, keep) {", "/* 批 4-2（058 §1H 条款2）");

  // 把方法体包成一个可执行函数，注入 JV_AUTO_BACKUP_KEEP / clog
  const fnSrc =
    "return (async function(webDavApi, keep){" + body.slice(body.indexOf("{") + 1, body.lastIndexOf("}")) + "});";
  const factory = new Function("JV_AUTO_BACKUP_KEEP", "JV_AUTO_BACKUP_PREFIX", "clog", fnSrc);
  const fakeClog = { warn: () => {}, log: () => {}, error: () => {} };
  const prune = factory(3, "__autobak__", fakeClog);

  function makeApi(files, failOn) {
    const deleted = [];
    return {
      deleted,
      async getBackupList() {
        return files.map((f) => Object.assign({}, f));
      },
      async deleteFile(id) {
        if (failOn && failOn.includes(id)) throw new Error("nope");
        deleted.push(id);
      },
    };
  }

  (async () => {
    // D-a 只删前缀匹配，手动备份绝不动
    const api1 = makeApi([
      { fileId: "a1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "2026-11-01T10:00:00Z" },
      { fileId: "a2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "2026-11-02T10:00:00Z" },
      { fileId: "a3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "2026-11-03T10:00:00Z" },
      { fileId: "a4.json", name: "__autobak__2026-11-04_10_00_00.json", createTime: "2026-11-04T10:00:00Z" },
      { fileId: "m1.json", name: "2026-10-01_09_00_00.json", createTime: "2026-10-01T09:00:00Z" },
      { fileId: "m2.json", name: "2026-09-01_09_00_00.json", createTime: "2026-09-01T09:00:00Z" },
    ]);
    const n1 = await prune(api1, 3);
    ok("D-a 4 份自动 + 2 份手动，keep=3 只删 1 份", n1 === 1, "n=" + n1);
    ok("D-b 删的是最早的自动备份 a1", JSON.stringify(api1.deleted) === JSON.stringify(["a1.json"]), JSON.stringify(api1.deleted));
    ok("D-c 手动备份未被删", !api1.deleted.includes("m1.json") && !api1.deleted.includes("m2.json"));

    // D-d 未超限不删
    const api2 = makeApi([
      { fileId: "x1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "2026-11-01T10:00:00Z" },
      { fileId: "x2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "2026-11-02T10:00:00Z" },
      { fileId: "x3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "2026-11-03T10:00:00Z" },
    ]);
    const n2 = await prune(api2, 3);
    ok("D-d 恰好 3 份不删", n2 === 0 && api2.deleted.length === 0, "n=" + n2);

    // D-e 超出多份时按时间升序删最旧
    const api3 = makeApi([
      { fileId: "b3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "2026-11-03T10:00:00Z" },
      { fileId: "b1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "2026-11-01T10:00:00Z" },
      { fileId: "b5.json", name: "__autobak__2026-11-05_10_00_00.json", createTime: "2026-11-05T10:00:00Z" },
      { fileId: "b2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "2026-11-02T10:00:00Z" },
      { fileId: "b4.json", name: "__autobak__2026-11-04_10_00_00.json", createTime: "2026-11-04T10:00:00Z" },
    ]);
    const n3 = await prune(api3, 3);
    ok("D-e 5 份 keep=3 删 2 份", n3 === 2, "n=" + n3);
    ok("D-f 删的是最旧两份 b1/b2", JSON.stringify(api3.deleted.sort()) === JSON.stringify(["b1.json", "b2.json"]), JSON.stringify(api3.deleted));

    // D-g 单条删除失败不中断其余
    const api4 = makeApi(
      [
        { fileId: "c1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "2026-11-01T10:00:00Z" },
        { fileId: "c2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "2026-11-02T10:00:00Z" },
        { fileId: "c3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "2026-11-03T10:00:00Z" },
        { fileId: "c4.json", name: "__autobak__2026-11-04_10_00_00.json", createTime: "2026-11-04T10:00:00Z" },
        { fileId: "c5.json", name: "__autobak__2026-11-05_10_00_00.json", createTime: "2026-11-05T10:00:00Z" },
      ],
      ["c1.json"]
    );
    const n4 = await prune(api4, 3);
    ok("D-g 首条删除失败仍继续删下一条", n4 === 1 && api4.deleted.includes("c2.json"), "n=" + n4 + " deleted=" + JSON.stringify(api4.deleted));

    // D-h createTime 缺失时退化为文件名时间戳解析
    const api5 = makeApi([
      { fileId: "d1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "" },
      { fileId: "d2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "" },
      { fileId: "d3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "" },
      { fileId: "d4.json", name: "__autobak__2026-11-04_10_00_00.json", createTime: "" },
    ]);
    const n5 = await prune(api5, 3);
    ok("D-h createTime 缺失用文件名时间戳排序，删最旧 d1", n5 === 1 && JSON.stringify(api5.deleted) === JSON.stringify(["d1.json"]), JSON.stringify(api5.deleted));

    // D-i keep 非法值回落常量 3
    const api6 = makeApi([
      { fileId: "e1.json", name: "__autobak__2026-11-01_10_00_00.json", createTime: "2026-11-01T10:00:00Z" },
      { fileId: "e2.json", name: "__autobak__2026-11-02_10_00_00.json", createTime: "2026-11-02T10:00:00Z" },
      { fileId: "e3.json", name: "__autobak__2026-11-03_10_00_00.json", createTime: "2026-11-03T10:00:00Z" },
      { fileId: "e4.json", name: "__autobak__2026-11-04_10_00_00.json", createTime: "2026-11-04T10:00:00Z" },
    ]);
    const n6 = await prune(api6, 0);
    // parseInt(0,10) 为 falsy => 回落 JV_AUTO_BACKUP_KEEP(3)，再 Math.max(1,...) 兜底，
    // 即非法输入永远不会把保留份数压到 0、不会删光。
    ok("D-i keep=0 回落为常量 3（不会删光）", n6 === 1 && api6.deleted.length === 1, "n=" + n6);

    // D-j 空列表不报错
    const api7 = makeApi([]);
    const n7 = await prune(api7, 3);
    ok("D-j 空列表返回 0 不抛", n7 === 0);

    // ---------- F. 设置界面三控件 ----------
    console.log("\n== F. 设置界面三控件 ==");
    const TPL = sliceBetween("let settingHtml = `", "content: settingHtml,");
    ok("F-a 模板有 enableAutoBackup 复选框", TPL.includes('id="enableAutoBackup"') && TPL.includes('type="checkbox" id="enableAutoBackup"'));
    ok("F-b 模板有 autoBackupInterval 输入", TPL.includes('id="autoBackupInterval"'));
    ok("F-c 模板有 autoBackupKeep 输入", TPL.includes('id="autoBackupKeep"'));
    ok("F-d loadForm 回填三项", t.includes('$("#enableAutoBackup").prop("checked"') && t.includes('$("#autoBackupInterval").val(') && t.includes('$("#autoBackupKeep").val('));
    ok("F-e saveForm 写回三项", t.includes("settingObj.enableAutoBackup =") && t.includes("settingObj.autoBackupInterval =") && t.includes("settingObj.autoBackupKeep ="));
    ok("F-f 间隔下限 1 小时（Math.max(1, ...)）", countOf(t, "Math.max(1, parseInt(") >= 2);
    ok("F-g 默认间隔 24 小时", t.includes("|| 24"));
    ok("F-h 默认保留份数取常量 JV_AUTO_BACKUP_KEEP", t.includes("|| JV_AUTO_BACKUP_KEEP"));
    ok("F-i 常量定义为 3", /const JV_AUTO_BACKUP_KEEP = 3;/.test(t));
    ok("F-j 前缀常量定义", /const JV_AUTO_BACKUP_PREFIX = "__autobak__";/.test(t));

    // ---------- E. checkAutoBackup 门禁 ----------
    console.log("\n== E. checkAutoBackup 门禁 ==");
    const chk = sliceBetween("async checkAutoBackup() {", "openFileListDialog(fileList, api, apiType) {");
    ok("E-a 开关关时早退", chk.includes("settingObj.enableAutoBackup !== YES) return"));
    ok("E-b 缺凭据早退（三项齐判）", chk.includes("!settingObj.webDavUrl || !settingObj.webDavUsername || !settingObj.webDavPassword"));
    ok("E-c 间隔按小时换算 36e5", chk.includes("intervalH * 36e5"));
    ok("E-d 上次时间戳键名 jhs_time_autoBackup", chk.includes('"jhs_time_autoBackup"'));
    ok("E-e 抢锁锁名 jvAutoBackup 且 ifAvailable", chk.includes('"jvAutoBackup"') && chk.includes("ifAvailable"));
    ok("E-f 重入保护 __jvAutoBackupBusy", chk.includes("window.__jvAutoBackupBusy"));
    ok("E-g 只在备份成功后才写时间戳", /const fileName = await this\.backupDataByWebDav\(null, !0\);[\s\S]{0,160}if \(fileName\)/.test(chk));
    ok("E-h 定时器单例 __jvAutoBackupTimer", t.includes("window.__jvAutoBackupTimer"));
    ok("E-i handle() 启动定时器", /this\.startAutoBackupTimer\(\);/.test(t));

    // ---------- G. 面板顺序 ----------
    console.log("\n== G. 面板顺序 ==");
    const TPL2 = sliceBetween("let settingHtml = `", "content: settingHtml,");
    const panels = [];
    const re = /id="([a-z]+-panel)"/g;
    let m;
    while ((m = re.exec(TPL2))) panels.push(m[1]);
    ok("G-a 面板共 7 个", panels.length === 7, JSON.stringify(panels));
    ok("G-b backup-panel 仍是第一个", panels[0] === "backup-panel", panels[0]);

    console.log("\n=== RESULT === pass=" + pass + " fail=" + fail);
    if (fail) {
      console.log("失败项：" + fails.join(" | "));
      process.exit(1);
    }
  })();
}
