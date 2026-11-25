# -*- coding: utf-8 -*-
"""素材复核总表：一次性给出「方案站点清单 vs 本地素材可验证性」的定论。

用户在 m00176 指明素材在 `_参考资料/网站抓取/`。本脚本把 4 个已有素材站的
可验证结论、以及 7 个零素材站的不可验证性，压成一张表输出，作为
《审查报告.md》§11 的证据来源。

运行：
    python JAV-MultiTag/tests/verify_materials.py
    python JAV-MultiTag/tests/verify_materials.py > JAV-MultiTag/tests/素材复核输出.txt
"""
import json
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取"

# 方案 §5 列出的 11 个站点（javdb/javbus 为既有，其余为新增）
PLAN_SITES = [
    ("javdb.com", "javdb", "既有站"),
    ("www.javbus.com", "javbus", "既有站"),
    ("javday.app", "javday", "新增"),
    ("www.jav321.com", "jav321", "新增"),
    ("onejav.com", "onejav", "新增"),
    ("www.avbase.net", "avbase", "新增"),
    ("javranking.cc", "javranking", "新增"),
    ("fc2cmadb.com", "fc2cmadb", "新增"),
    ("fd2ppv.cc", "fd2ppv", "新增"),
    ("fc2db.com", "FC2DB", "新增"),
    ("fc2db.net", "fc2db.net", "新增"),
]


def site_dir(key):
    d = ROOT / key
    if d.exists() and any(d.rglob("*.html")):
        return d
    # 目录名大小写不敏感回退
    for sub in ROOT.iterdir():
        if sub.is_dir() and sub.name.lower() == key.lower():
            return sub
    return None


def count_files(d):
    return len(list(d.rglob("*.html"))) if d else 0


def avbase_facts(d):
    """返回 (演员页最大唯一work_id数, 该文件名, 搜索页per_page)"""
    best, best_name = 0, ""
    search_pp = None
    for p in sorted(d.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            continue
        try:
            blob = json.dumps(json.loads(m.group(1)), ensure_ascii=False)
        except Exception:
            continue
        uniq = len(set(re.findall(r'"work_id"\s*:\s*"([^"]+)"', blob)))
        if "検索結果" in p.name and uniq:
            search_pp = uniq
        if uniq > best:
            best, best_name = uniq, p.name[:24]
    return best, best_name, search_pp


def fc2cmadb_facts(d):
    """返回 (详情页有 article 的文件数, props 内含列表数据的页数, 走 deferred 的页数)"""
    detail = listed = deferred = 0
    for p in sorted(d.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            continue
        try:
            obj = json.loads(m.group(1))
        except Exception:
            continue
        props = obj.get("props", {}) or {}
        if isinstance(props, dict) and isinstance(props.get("article"), dict) and props["article"].get("video_id"):
            detail += 1
        has_list = any(
            isinstance(props.get(k), (list, dict)) and props.get(k)
            for k in ("articles", "latest", "ranking", "actresses", "writers", "comments")
        ) if isinstance(props, dict) else False
        if has_list:
            listed += 1
        dp = obj.get("deferredProps")
        if dp:
            deferred += 1
    return detail, listed, deferred


def fc2db_facts(d):
    """返回 (row数, col-xl-3数, h4wrap数, 详情页码数)"""
    rows = cols = wraps = detail_codes = 0
    for p in sorted(d.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        r = len(re.findall(r'<div[^>]*class="[^"]*\brow\b[^"]*"', html))
        c = len(re.findall(r'col-xl-3', html))
        w = len(re.findall(r'product__text__wrap', html))
        codes = len(set(re.findall(r"FC2-PPV-\d+", html)))
        if r > rows:
            rows, cols, wraps = r, c, w
        detail_codes = max(detail_codes, codes)
    return rows, cols, wraps, detail_codes


def onejav_facts(d):
    """返回 (卡片计数集合, magnet总数, h5标题数最大值)"""
    counts, magnet, h5max = set(), 0, 0
    for p in sorted(d.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        n = len(re.findall(r'class="[^"]*\bcard\b[^"]*\bmb-3\b', html))
        h5 = len(re.findall(r'class="title is-4', html))
        counts.add(n)
        magnet += len(re.findall(r"magnet:\?", html))
        h5max = max(h5max, h5)
    return sorted(counts), magnet, h5max


def main():
    print("=" * 78)
    print("素材复核总表 —— 方案 §5 站点清单 × 本地素材可验证性")
    print(f"素材根目录: {ROOT}")
    print("=" * 78)
    print()
    print(f"{'站点':18s} {'素材':>4s}  {'状态':8s} 关键实测")
    print("-" * 78)
    for name, key, kind in PLAN_SITES:
        d = site_dir(key)
        n = count_files(d)
        if n == 0:
            print(f"{name:18s} {n:>4d}  {'零素材':8s} 不可验证（禁止编造锚点）")
            continue
        note = ""
        if key == "avbase":
            best, fn, spp = avbase_facts(d)
            note = f"演员页最大唯一码={best}（{fn}） 搜索页每页={spp}"
        elif key == "fc2cmadb":
            det, lst, dfr = fc2cmadb_facts(d)
            note = f"详情页有article={det}页 props含列表数据={lst}页 走deferredProps={dfr}页"
        elif key == "FC2DB":
            rows, cols, wraps, codes = fc2db_facts(d)
            note = f"列表 .row={rows} col-xl-3={cols} h4wrap={wraps} 详情唯一码={codes}"
        elif key == "onejav":
            c, mag, h5 = onejav_facts(d)
            note = f"card.mb-3计数={c} h5标题最大={h5} magnet全站={mag}"
        print(f"{name:18s} {n:>4d}  {'有素材':8s} {note}")

    print()
    print("=" * 78)
    print("结论")
    print("=" * 78)
    have = sum(1 for _, k, _ in PLAN_SITES if count_files(site_dir(k)))
    print(f"方案清单 {len(PLAN_SITES)} 站，本地有素材 {have} 站，零素材 {len(PLAN_SITES) - have} 站。")
    print("零素材站点的锚点断言一律降级为「未验证」，不得写入适配器常量表。")


if __name__ == "__main__":
    if not ROOT.exists():
        sys.exit(f"素材根目录不存在: {ROOT}")
    main()
