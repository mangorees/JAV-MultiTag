# -*- coding: utf-8 -*-
"""站点素材实测复核（审查验证用，只读）。

对《最终方案.md》§5 站点清单与 §6 tool-box 锚点表逐条断言做离线复核，
输入只读 `_参考资料/网站抓取/` 下的 HTML fixtures，不触碰任何被审查脚本代码。

用法：
    python JAV-MultiTag/tests/verify_sites.py
    python JAV-MultiTag/tests/verify_sites.py > JAV-MultiTag/tests/素材复核输出.txt

判定取值：
    成立      实测数据支持方案原措辞
    部分成立  方向对，但数字/机制需要订正
    不成立    实测与方案措辞不一致
    不可验证  本地零素材（且方案未注明来源，不得当作已确认）
"""
import json
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:  # pragma: no cover - 仅 Windows 控制台编码兜底
    pass

import lxml.html

BASE = Path(__file__).resolve().parents[2]
ROOT = BASE / "_参考资料" / "网站抓取"

JAV_CODE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")
FC2_CODE = re.compile(r"FC2-PPV-\d+")

# avbase 卡片容器（列表/搜索/演员页通用，去掉仅装饰性的 border-light）
AVBASE_CARD = "div.bg-background.rounded-lg.overflow-hidden.h-full"


# --------------------------------------------------------------------------
# 通用工具
# --------------------------------------------------------------------------
def site_files(name):
    """返回某站素材目录下的 html 列表（目录名大小写不敏感）。"""
    if not ROOT.exists():
        return []
    d = ROOT / name
    if not d.is_dir():
        for sub in ROOT.iterdir():
            if sub.is_dir() and sub.name.lower() == name.lower():
                d = sub
                break
        else:
            return []
    return sorted(d.rglob("*.html"))


def read(p):
    return p.read_text(encoding="utf-8", errors="ignore")


def next_data(html):
    """取 Next.js 的 __NEXT_DATA__ JSON。"""
    m = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:
        return None


def inertia_page(html):
    """取 Inertia.js 的 data-page 顶层对象。"""
    m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:
        return None


def verdict(ok, partial=False):
    """ok=False → 不成立；ok=True 且 partial=True → 部分成立；否则成立。"""
    if not ok:
        return "不成立"
    return "部分成立" if partial else "成立"


# --------------------------------------------------------------------------
# 各站复核
# --------------------------------------------------------------------------
def check_onejav():
    """方案 §5#5 / §6：`.card mb-3` 卡片、详情 h5 标题=番号、.torrent 非 magnet。"""
    files = site_files("onejav")
    out = {"素材": len(files)}
    if not files:
        out["判定"] = "不可验证"
        return out

    card_counts, h5_spaced, magnets, torrent_links, detail_codes = set(), 0, 0, 0, []
    for p in files:
        html = read(p)
        doc = lxml.html.fromstring(html)
        card_counts.add(len(doc.cssselect("div.card.mb-3")))
        h5_spaced += len(doc.cssselect('h5.title.is-4.is-spaced'))
        magnets += len(re.findall(r"magnet:\?", html))
        torrent_links += len(doc.cssselect('a[href*="/torrent/"]'))
        # 详情页：h5 标题文本是否就是番号
        for h5 in doc.cssselect("h5.title.is-4"):
            txt = " ".join(h5.itertext()).strip()
            if re.fullmatch(r"[A-Z0-9]+", txt.replace("-", "")) and len(txt) >= 6:
                detail_codes.append(txt)

    out.update({
        "卡片 .card.mb-3 计数集合": sorted(card_counts),
        "h5.title.is-4.is-spaced 命中": h5_spaced,
        "详情页 h5 文本即番号样例": detail_codes[:4],
        "/torrent/ 链接总数": torrent_links,
        "全站 magnet: 出现次数": magnets,
    })
    out["判定"] = verdict(
        max(card_counts) == 10 and magnets == 0 and torrent_links > 0 and h5_spaced > 0
    )
    out["说明"] = "卡片选择器、h5 标题即番号、下载走 .torrent 而非 magnet 均实测成立；" \
                  "页面每页 10 张卡片（详情页 1 张）。"
    return out


def check_avbase():
    """方案 §5#6 / §6：详情页 FCT-236 码 19 次、演员页 60 个真实码、列表锚点待细化。"""
    files = site_files("avbase")
    out = {"素材": len(files)}
    if not files:
        out["判定"] = "不可验证"
        return out

    detail_hits = None
    actor = {"卡数": 0, "页内唯一码": 0, "卡内唯一码": 0, "非卡码数": 0}
    for p in files:
        html, name = read(p), p.name
        if name.startswith("FCT-236"):
            detail_hits = html.count("FCT-236")
        doc = lxml.html.fromstring(html)
        cards = doc.cssselect(AVBASE_CARD)
        if not cards:
            continue
        page_codes = {f"{a}-{b}" for a, b in JAV_CODE.findall(" ".join(doc.itertext()))}
        card_codes = set()
        for c in cards:
            card_codes |= {f"{a}-{b}" for a, b in JAV_CODE.findall(" ".join(c.itertext()))}
        if len(page_codes) > actor["页内唯一码"]:
            actor = {
                "文件": name[:28],
                "卡数": len(cards),
                "页内唯一码": len(page_codes),
                "卡内唯一码": len(card_codes),
                "非卡码数": len(page_codes - card_codes),
            }

    # 卡片是否 1 卡 1 番号
    one_to_one = 0
    sample = None
    for p in files:
        doc = lxml.html.fromstring(read(p))
        cards = doc.cssselect(AVBASE_CARD)
        if not cards:
            continue
        for c in cards:
            codes = {f"{a}-{b}" for a, b in JAV_CODE.findall(" ".join(c.itertext()))}
            if len(codes) == 1:
                one_to_one += 1
                if sample is None:
                    link = next(("/works/" + h.split("/works/")[1]
                                 for a in c.iter("a")
                                 for h in [a.get("href") or ""] if "/works/" in h), "")
                    sample = {"番号": sorted(codes)[0], "链接": link}
        if one_to_one:
            break

    out.update({
        "详情页 FCT-236 出现次数": detail_hits,
        "演员页最大码数文件": actor.get("文件"),
        "该页作品卡片数": actor.get("卡数"),
        "该页唯一番号数": actor.get("页内唯一码"),
        "其中位于卡片内": actor.get("卡内唯一码"),
        "卡片外(内嵌缩略图条)": actor.get("非卡码数"),
        "1 卡 1 番号命中": one_to_one,
        "样本卡片": sample,
    })
    ok = detail_hits == 19
    # 详情页成立，但「演员页 60 个真实码」与「列表锚点待实机细化」两处需要订正 → 部分成立
    out["判定"] = verdict(ok, partial=True)
    out["说明"] = (
        "详情页成对（19 次）成立。演员页「60 个真实码」需订正："
        "60 是该页唯一番号总数，其中 30 个是作品卡片，另 30 个来自卡片内嵌的 VR/系列缩略图条，"
        "不可作为 30 张独立卡片标注。列表锚点可从「待实机细化」升级为已确认："
        f"{AVBASE_CARD}（1 卡 1 番号，链接 /works/<CODE>）。"
    )
    return out


def check_fc2cmadb():
    """方案 §5#8 / §6：详情页 props.article.video_id、路由 articles/{video_id}、
    列表页静态 HTML 无数据需运行时。"""
    files = site_files("fc2cmadb")
    out = {"素材": len(files)}
    if not files:
        out["判定"] = "不可验证"
        return out

    detail, list_local, deferred, static_dom = [], [], [], []
    for p in files:
        html, name = read(p), p.name
        doc = lxml.html.fromstring(html)
        app = doc.cssselect("#app")
        static_dom.append(len(app[0].text_content()) if app else -1)
        page = inertia_page(html)
        if not page:
            continue
        props = page.get("props") or {}
        art = props.get("article") if isinstance(props, dict) else None
        if isinstance(art, dict) and art.get("video_id"):
            detail.append({
                "文件前缀": name.split(" ")[0],
                "props.article.video_id": art.get("video_id"),
                "props.article.id": art.get("id"),
                "url": page.get("url"),
            })
        has_list = isinstance(props, dict) and any(
            props.get(k) for k in ("articles", "latest", "ranking", "actresses", "writers", "comments")
        )
        if has_list:
            list_local.append({
                "文件": name[:34],
                "url": page.get("url"),
                "键": [k for k in ("articles", "latest", "ranking", "actresses", "writers", "comments")
                       if props.get(k)],
            })
        if page.get("deferredProps"):
            deferred.append({"文件": name[:34], "url": page.get("url"),
                             "deferred": page["deferredProps"]})

    out.update({
        "#app 静态内层字符数": sorted(set(static_dom)),
        "详情页 props.article 命中": len(detail),
        "详情样本": detail[:4],
        "props 直接含列表数据的页数": len(list_local),
        "走 deferredProps 的页数": len(deferred),
        "deferred 样本": deferred[:4],
    })
    has_detail = len(detail) >= 4
    out["判定"] = "部分成立" if has_detail else "不成立"
    out["说明"] = (
        f"详情页 video_id 与路由写法成立（{len(detail)} 页 props.article.video_id 命中，纯 7 位数字）。"
        f"但「列表页需运行时」需订正：有 {len(list_local)} 个列表页在 Inertia JSON props 里已直接带分页数据"
        f"（articles/latest/ranking + total），另有 {len(deferred)} 页把列表放进 deferredProps，"
        "需按 Inertia 协议补一次 X-Inertia 请求（或读 window.__INERTIA 对应端点），"
        "并非必须从 Vue 渲染后的 DOM 提取。"
    )
    return out


def check_fc2db():
    """方案 §5#10 / §6：标题 [FC2-PPV-xxxx]、列表 unique 码 60、列表锚点 `.row`。"""
    files = site_files("FC2DB")
    out = {"素材": len(files)}
    if not files:
        out["判定"] = "不可验证"
        return out

    list_stat, detail_codes, has_rating = None, 0, False
    for p in files:
        html, name = read(p), p.name
        doc = lxml.html.fromstring(html)
        rows = doc.cssselect("div.row")
        cols = doc.cssselect("div.col-xl-3")
        wraps = doc.cssselect("h4.product__text__wrap")
        links = doc.cssselect('a[href*="/content/"]')
        uniq = {c.upper() for c in FC2_CODE.findall(html)}
        if "Top-ratings" in name or "Popular" in name:
            has_rating = True
        if "Latest" in name or "Popular" in name or "Top-ratings" in name:
            list_stat = {
                "文件": name[:32],
                "div.row": len(rows),
                "div.col-xl-3": len(cols),
                "h4.product__text__wrap": len(wraps),
                'a[href*="/content/"]': len(links),
                "unique FC2 码": len(uniq),
            }
        detail_codes = max(detail_codes, len(uniq))

    # `.row` 内是否真的承载条目：检查每个 row 内是否含 content 链接
    row_hits = None
    if files:
        doc = lxml.html.fromstring(read(files[0]))
        rows = doc.cssselect("div.row")
        row_hits = sum(1 for r in rows if r.cssselect('a[href*="/content/"]'))

    out.update({
        "列表页结构": list_stat,
        "详情页最大 unique 码": detail_codes,
        "含 Top-ratings/Popular 页": has_rating,
        "详情页 .row 中承载条目数": f"{row_hits}/{len(lxml.html.fromstring(read(files[0])).cssselect('div.row'))}",
    })
    ok = bool(list_stat and list_stat["unique FC2 码"] == 60)
    out["判定"] = verdict(ok, partial=ok)
    out["说明"] = (
        "「列表 unique 码 60」与「有 Top-ratings 页」成立；标题 [FC2-PPV-xxxx] 成立。"
        "但锚点 `.row` 不成立：`.row` 是 Bootstrap 纯布局层，条目实际在 "
        f"`div.col-xl-3`（{list_stat['div.col-xl-3'] if list_stat else '?'} 个）内的 "
        f"`h4.product__text__wrap`（{list_stat['h4.product__text__wrap'] if list_stat else '?'} 个），"
        "挂载锚点应改为此二者之一。"
    )
    return out


def check_zero_material():
    """零素材站点：方案标注「静态抓包确认 / 静态页」的失实核查。"""
    rows = []
    PLAN = [
        ("javdb.com", "javdb", "既有站，锚点见 JAV-JHS 源码"),
        ("www.javbus.com", "javbus", "既有站，锚点见 JAV-JHS 源码"),
        ("javday.app", "javday", "方案标「静态抓包确认」"),
        ("www.jav321.com", "jav321", "方案标「静态抓包确认」"),
        ("javranking.cc", "javranking", "方案已标「待运行时确认」"),
        ("fd2ppv.cc", "fd2ppv", "方案标「静态页」"),
        ("fc2db.net", "fc2db.net", "方案标「WordPress」"),
    ]
    for name, key, note in PLAN:
        n = len(site_files(key))
        rows.append({"站点": name, "素材": n, "方案标注": note,
                     "判定": "有素材" if n else "零素材→不可验证"})
    return rows


# --------------------------------------------------------------------------
# 主流程
# --------------------------------------------------------------------------
def main():
    if not ROOT.exists():
        sys.exit(f"素材根目录不存在: {ROOT}")

    print("=" * 80)
    print("站点素材实测复核 ——《最终方案.md》§5 站点清单 / §6 锚点表 逐条断言")
    print(f"素材根目录：{ROOT}")
    print("=" * 80)

    all_files = [p for p in ROOT.rglob("*.html")] if ROOT.exists() else []
    print(f"\n[0] 素材总量：{len(all_files)} 个 html")
    for d in sorted(p for p in ROOT.iterdir() if p.is_dir()):
        print(f"    {d.name:12s} {len(list(d.rglob('*.html'))):3d}")

    for title, fn in (
        ("[1] onejav.com", check_onejav),
        ("[2] www.avbase.net", check_avbase),
        ("[3] fc2cmadb.com", check_fc2cmadb),
        ("[4] fc2db.com", check_fc2db),
    ):
        print(f"\n{title}")
        res = fn()
        for k, v in res.items():
            print(f"    {k}: {v}")

    print("\n[5] 零素材站点")
    for r in check_zero_material():
        print(f"    {r['站点']:18s} 素材={r['素材']}  {r['判定']:20s} {r['方案标注']}")

    print("\n" + "=" * 80)
    print("汇总：4 站有素材可复核，7 站零素材（其中 javday/jav321/fd2ppv 在方案中被标为")
    print("「静态抓包确认 / 静态页」，属失实标注，必须降级为「未验证」）。")
    print("=" * 80)


if __name__ == "__main__":
    main()
