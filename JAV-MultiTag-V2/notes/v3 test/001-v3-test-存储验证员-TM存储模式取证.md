# 001 · TM 存储模式取证（D-6）：GM 存储是否跨 source 同一块

- 版本：**V3.0.0-test01**
- 身份：存储验证员（v3-参考吸收评估组）
- 模型：DeepSeek Harness（当前路由）
- 日期：2026-12-05
- 约束遵守：**未启动任何浏览器进程**（0 实例、无需 Sweep；复用用户 Chrome profile 文件只读 + TM 扩展源码静态阅读）
- 结论类型：**(c) 未获运行期跨站 GM_setValue/getValue 实测**，但活体存储 + 源码两条独立证据链一致指向「**按脚本 uuid 分区，不分站点**」

---

## 1. 结论

| 项 | 判定 | 证据层 |
|---|---|---|
| TM 5.5.1 GM 存储分区键 | `!extdb.@st#<脚本uuid>` —— **每个脚本一条记录，与页面 origin 无关** | 活体存储（B）+ 源码（A） |
| `GM_setValue(k,v)` 落盘形态 | `@st#<uuid>` 的 `value.data[k]`；`data` 是**平铺键值对**，键名 = 脚本传入的 k 原文 | 活体存储（B）+ 源码（A） |
| 跨站点（javdb ↔ javbus ↔ …）是否同一块 | **是**（同一 uuid 的同一 `data` 对象；读写路径无 origin 参数） | 源码（A）推断 + 活体存储（B）未见任何站点维度键 |
| 跨站变更通知 | `bi.emit("scriptStorage", {uuid, storage, ts})` 按 **uuid** 广播，不按 tab 的 origin 过滤 → `GM_addValueChangeListener` 在 javdb 标签能收到 javbus 标签的写入 | 源码（A）推断 |
| 运行期实测（A 标签 javdb 写、B 标签 javbus 读） | **未验** | — |

**对 D-6 的回答：按全部可用证据，本机 TM 5.5.1 的 GM 存储是「按脚本全局」而非「按站点隔离」。** 置信度：高（源码读写路径参数表无 origin；活体存储 7 条 `@st` 记录 origin 字段全为 `"normal"`，无站点维度键）。**但未经运行期实测，按项目规则只能标「倾向全局 / 未验」。**

## 2. 取证手段（三层，分开标注）

### A. 静态源码（TM 5.5.1_0，`D:\SOFT\chrome R\Data\Default\Extensions\dhdgffkkebhmkfjojejmpbldmpobfkfo\5.5.1_0\`）

| 文件:行 | 原文（截取） | 含义 |
|---|---|---|
| `background.js:217` | `PREFIX:{SCRIPT_UID:"@uid#",COND:"@re#",STORE:"@st#",SCRIPT:"@source#",EXTERNAL:"@ext#",META:"@meta#"}` | 存储键前缀常量，**无站点前缀** |
| `background.js:515` | `getStorageByUid:e=>{const t=nn.getValue(I.PREFIX.STORE+e,{ts:0,data:{}});…return{ts:n,data:r}}` | **读取只按 uuid**，`data` 为平铺对象 |
| `background.js:516` | `setStorageByUidAndNotify:(e,t,n,r,s,i)=>{…const o=ia.getStorageByUid(e);i?delete o.data[r]:o.data[r]=s,o.ts=t=…;const a=ia.setStorageByUid(e,o),c={storage:{[r]:s},ts:t,removed:i?r:void 0,uuid:e,id:n};return bi.emit("scriptStorage",c),a}` | **写入只按 uuid + key**；通知 `{uuid, storage:{key:val}}` 不带 origin |
| `background.js:514` | `sa.init:…nn.on("change",e,{key:new RegExp("^"+Ue(I.PREFIX.STORE))})` → `bi.emit("scriptStorage",{uuid:n,storage:s,ts:r.ts})` | 存储变更监听按 `@st#` 前缀匹配，负载按 uuid |
| `background.js:1088–1089` | schema 3.7.0 迁移：`aa.setValue(fa+o,n)`（`fa="@st#`）← 旧 `<name>@st` | 历史格式也是「每脚本一条」 |
| `page.js:40–41` | `GM_getValue/GM_setValue/GM_addValueChangeListener` 经 `Dt({value:…})` 桥接到后台 | 页面侧无独立存储 |

> 队长此前已跑：TM 5.5.1 源码 `storageMode|perSite|siteStorage|isolat` 0 命中（本文件未复跑）。

### B. 活体存储直读（用户 profile，只读，Node 直读文件，不起进程）

目录：`D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo\`
文件：`004133.log`=922,033 B、`004135.ldb`=2,162,181 B、`004136.ldb`=2,100,286 B、`004137.ldb`=2,106,182 B、`004138.ldb`=18,263 B（合计 7,308,945 B）。

脚本：`JAV-MultiTag-V2/test/tests/_d6_tm_leveldb.js`（key 形态扫描）、`_d6_tm_keys.js`（定位 jv_* 键上下文）、`_d6_tm_st.js`（@st 记录 origin/data 键）、`_d6_tm_log.js`（**WAL 帧解析器**，完整解出 `.log` 中 19 条 WriteBatch）、`_d6_ldb_snappy.js`（SSTable 解析尝试，**未成功**，见 §5）。

**B-1 原始输出（`_d6_tm_leveldb.js`）：**
```
files: 004133.log=922033, 004135.ldb=2162181, 004136.ldb=2100286, 004137.ldb=2106182, 004138.ldb=18263
!extdb key kinds: {"@ext":39,"@meta":10,"@re":2,"@source":12,"@st":9}
jv_prof_pool = 2   jv_sync = 5   jvSync = 2   JAV-MultiTag = 7   jv_car_rev = 0
```

**B-2 原始输出（`_d6_tm_keys.js`，latin1 上下文）：**
```
xtdb.@st#c10f8cf1-a675-454c-b704-a55fda0b7acd·AL·····{"origin":"normal","value":{"data":{"jv_prof_pool":"o{\"records\": [{\"id\": \"1796444536141-mjukuv#1\",\"fn\": \"doFilter-····
xtdb.@st#bf9aa9ab-61a3-4606-bfba-055fd4dae426··A·····{"origin":"normal","value":{"data":{"jv_sync_delta":"o{\"from\": \"1795957727038-6wxu3y13p8\",\"changes\": {\"wag-001\": {\"s\"…
  … "jv_sync_setting":"o{\"__jv_ts\"·285120867,\"data\·~HenableVerticalModel···"  … "jv_sync_cache_ping"·W·$from\": \"···A·8167-9yqxks8ot9b·'q·rev·'··B···09.c··delta·^··\···ha
```
→ `@st#<uuid>` 记录 = `{"origin":"normal","value":{"data":{<GM键>:<值>, …}}}`；JAV-MultiTag 的 uuid = `c10f8cf1-a675-454c-b704-a55fda0b7acd`（`@meta#` 同 uuid，name=JAV-MultiTag）；另一脚本 uuid `bf9aa9ab-…` 存 `jv_sync_delta` / `jv_sync_setting` / `jv_sync_cache_ping`。

**B-3 原始输出（`_d6_tm_st.js`）：**
```
JAV-MultiTag @meta uuid = c10f8cf1-a675-454c-b704-a55fda0b7acd
@st per uuid (occurrences across ldb versions): {"035ee4d6…":1,"613aea8d…":1,"69f46d53…":1,"ba1e3aec…":1,"bf9aa9ab…":2,"c10f8cf1…":2,"d75d0a44…":1}
  @7293064 data first-keys: jv_prof_pool, btn_show_fanza
  @7293064 all quoted keys in 400KB window: origin, jv_prof_pool, btn_show_fanza, btn_show_javbus
  @7293064 origin= normal
site-dimension key patterns anywhere in TM store: (none)
@st origin values: {"normal":7}
```
→ `data` 内键名 = `jv_prof_pool`、`btn_show_fanza`、`btn_show_javbus` 等**脚本原始键名**；全库无 `"xxx@javdb"` / `"https://…": {…}` 形态的站点维度键；7 条 `@st` 记录的 `origin` 字段全为 `"normal"`（该字段是 chrome.storage 的来源标记，非页面 origin）。

**B-4 原始输出（`_d6_tm_log.js`，WAL 完整解析）：**
```
004133.log bytes=922033 records=19
  rec#0 key="!extdb.@ext#c10f8cf1-a675-454c-b704-a55fda0b7acd:57d0db408b53c5f1274fc" vlen=116882 valhead="{\"origin\":\"normal\",\"value\":{\"resource\":{\"base\":\"LyohIGpRdWVy"
  rec#0 key="!extdb.@ext#c10f8cf1-…:82f0952b96528792895f6" vlen=9212
  rec#0 key="!extdb.@ext#c10f8cf1-…:a62adc02ce760f1c49edb" vlen=50209
  rec#0 key="!extdb.@ext#c10f8cf1-…:c74710db2826700837ac5" vlen=39785
  rec#1 key="!extdb.@ext#c10f8cf1-…:9f810aaafd2f2242ed827" vlen=98998
  rec#1 key="!extdb.@ext#c10f8cf1-…:b711f8bf11d83ddf30808" vlen=5171
  rec#1 key="!extdb.@ext#c10f8cf1-…:e4386239f40949e346fa8" vlen=590614
  rec#2 key="!extdb.@ext#c10f8cf1-…:b667b60e1fec1e9873432" vlen=8865
  rec#3–6 key="!extdb.#laststart" vlen=46 valhead="{\"origin\":\"normal\",\"value\":1.796447536901e+12}" … 1.796447806979e+12
```
→ WAL 里最近写入全是 JAV-MultiTag 的 `@ext#`（脚本资源缓存，8 条）与 `#laststart`（4 条）；**无 `@st#` 新写入**，说明 GM 值记录已稳定在 `.ldb` 中。`#laststart` 时间戳 1796447536.901 → 1796447806.979（2026-12-05 13:38:56 → 13:43:26 本地），即用户 Chrome 在此期间仍活跃。

### C. 运行期证据

**无。** attempt 1（attempt_id 55fe97d7）尝试以复制 profile 子集 + `--load-extension` 起 headless 实例，TM service worker 20 s 内未出现（Chrome 148 headless=new 对 Web Store 扩展不启 SW），按队长硬时间盒停止；attempt 2 遵「不起浏览器」令，未再尝试。

## 3. 若判「按站点隔离」的失效范围（队长要求的对照项；**本次判定为倾向全局，此节为反事实验证**）

- `jv_prof_pool`（`JV_PROF_POOL_KEY` :400）：性能记录池，仅本脚本读写，**不受站点隔离影响**（任何站点写都进同一池才能跨站汇总；若隔离则每站一池，导出日志只有当前站点数据）。
- 六态同步 `:6867–6873`：`GM_addValueChangeListener(JV_SYNC_PING_KEY)` 的设计前提是 **GM 存储跨 origin 可见**。若按站点隔离 → javdb 标签收不到 javbus 标签的 ping → `:6870` 不清 `cacheCarList` → `:6865` 注释描述的「旧表覆盖对方写入」事故成立；且 `jv_sync_delta` / `jv_sync_setting` / `jv_sync_cache_ping`（活体存储 B-2 已见）将按站点分裂成多份，镜像同步退化为单站。
- **本次证据（A+B）均指向不隔离**，故上述失效范围**不成立**；但运行期未验，若实机出现「javbus 写、javdb 不刷」现象应优先怀疑此处。

## 4. 清理凭据

- 本次 attempt 2：**0 实例、无需 Sweep**（仅 `node` 只读脚本，每个 < 1 s 自行退出）。
- attempt 1 收尾（13:34）`_chrome_guard.ps1 -Status` 原样：`chrome ROOT procs = 2 / LEAKED = 1 / temp profile dirs = 2`；`9400=0`、`jv-d6 dirs=0`、`jv-d6 cmds=0`。LEAKED 1 条（pid 38948，headless，端口 9333，TEMP profile `jvv1-1796436882270`，10:14 起，非我起）已随后被他人收掉；未跑 `-Sweep`（会误伤非我起进程）。

## 5. 未验项

1. **运行期跨站实测**：javdb 标签 `GM_setValue("d6_probe", location.host)` → javbus 标签 `GM_getValue("d6_probe")`，一次没跑成。
2. `.ldb` Snappy 块完整解码：`_d6_ldb_snappy.js` 自写解码器在 index block 报 `snappy bad copy off=1573129 q=17 at p=25`，zstd 回退 `Unknown frame descriptor`，本机无 python-snappy / snappyjs。**因此 B-2/B-3 的 `@st` 值是从未压缩片段 latin1 抽取，非完整 JSON**；`data` 键列表可能不全（`jv_sync_*` 在 uuid c10f8cf1 下是否也存在未确认——B-2 显示它在 bf9aa9ab 下）。
3. `bf9aa9ab-61a3-4606-bfba-055fd4dae426` 是哪个脚本（`@meta` 名称）未解出（其 `@meta` 在压缩块内）。
4. 隐身窗口 / 多 Chrome profile 下的行为未验（`origin:"incognito"` 分支未观察到）。

## 6. 复核命令（均只读、不起进程）

```
node JAV-MultiTag-V2/test/tests/_d6_tm_leveldb.js
node JAV-MultiTag-V2/test/tests/_d6_tm_keys.js
node JAV-MultiTag-V2/test/tests/_d6_tm_st.js
node JAV-MultiTag-V2/test/tests/_d6_tm_log.js
```
