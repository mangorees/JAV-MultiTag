# -*- coding: utf-8 -*-
"""审查用离线锚点复核脚本（captain 独立复核 t4 结论）。

用途：不修改任何被审查脚本，只读取 `_参考资料/网站抓取/` 下的 HTML 素材，复核
《最终方案.md》对站点锚点的断言是否成立。可重复运行。

运行：
    python JAV-MultiTag/tests/verify_anchor.py

输出：控制台表格（不写文件）。
"""
import os
import re
import sys
from pathlib import Path

# 控制台可能是 GBK；强制 UTF-8 输出，避免文件名含 emoji 时崩溃
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取"

CODE_RE = re.compile(
    r"(?:FC2-PPV-\d+|\d{2,6}[A-Z]{2,6}-?\d{2,5}|[A-Z]{2,6}-?\d{2,5})", re.I
)


def files(site):
    d = ROOT / site
    if not d.exists():
        return []
    return sorted([p for p in d.rglob("*.html")])


def soup_of(p):
    return BeautifulSoup(p.read_text(encoding="utf-8", errors="ignore"), "lxml")


def report_fc2db():
    print("\n=== FC2DB：列表页锚点复核（方案称 `.row`，t4 称 `col-xl-3`）===")
    for p in files("FC2DB"):
        s = soup_of(p)
        rows = s.select("div.row")
        cards = s.select("div.col-xl-3")
        wraps = s.select("h4.product__text__wrap")
        links = s.select('a[href*="/content/"]')
        # 逐 .row 检查其后 400 字符内是否有番号
        html = p.read_text(encoding="utf-8", errors="ignore")
        hit_in_row = 0
        for m in re.finditer(r'<div[^>]*class="[^"]*\brow\b[^"]*"', html):
            seg = html[m.end(): m.end() + 400]
            if re.search(r"FC2-PPV-\d+", seg):
                hit_in_row += 1
        uniq = {c.upper() for c in re.findall(r"FC2-PPV-\d+", html)}
        if rows or cards or links:
            print(
                f"  {p.name[:48]:48s} row={len(rows):3d} col-xl-3={len(cards):3d} "
                f"h4wrap={len(wraps):3d} a[content]={len(links):3d} "
                f"row内码命中={hit_in_row}/{len(rows)} uniqFC2={len(uniq)}"
            )


def report_avbase():
    print("\n=== avbase：演员页作品数复核（方案称 60 个码，t4 称 30 条/页）===")
    for p in files("avbase"):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        n_works = n_total = None
        if m:
            blob = m.group(1)
            n_works = blob.count('"work_id"')
            t = re.search(r'"total"\s*:\s*(\d+)', blob)
            n_total = t.group(1) if t else None
        print(f"  {p.name[:40]:40s} work_id计数={n_works} total={n_total}")


def report_fc2cmadb():
    print("\n=== fc2cmadb：列表页 DOM 与 JSON 复核（方案称需运行时）===")
    for p in files("fc2cmadb"):
        html = p.read_text(encoding="utf-8", errors="ignore")
        s = BeautifulSoup(html, "lxml")
        app = s.select_one("#app")
        inner_len = len(app.decode_contents()) if app else -1
        href_articles = len(re.findall(r'href="[^"]*articles/\d+"', html))
        dp = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        props_keys = []
        if dp:
            props_keys = re.findall(r'"(\w+)":', dp.group(1))[:8]
        print(
            f"  {p.name[:44]:44s} #app内层={inner_len:7d} href_articles={href_articles:3d} props首键={props_keys[:5]}"
        )


def report_onejav():
    print("\n=== onejav：卡片锚点与 magnet 复核（方案称 .card mb-3 / 有 .torrent 非 magnet）===")
    for p in files("onejav"):
        s = soup_of(p)
        cards = len(s.select("div.card.mb-3"))
        magnet = len(re.findall(r"magnet:\?", p.read_text(encoding="utf-8", errors="ignore")))
        torrents = len(s.select('a[href$=".torrent"], a[href*="/download/"]'))
        h5 = len(s.select("h5.title.is-4"))
        print(f"  {p.name[:44]:44s} card.mb-3={cards:3d} h5.title={h5} torrent链接={torrents:3d} magnet={magnet}")


def report_counts():
    print("\n=== 素材总量 ===")
    total = 0
    for site in ["avbase", "fc2cmadb", "FC2DB", "onejav"]:
        n = len(files(site))
        total += n
        print(f"  {site:10s} {n:3d}")
    print(f"  合计 {total} 个 html")
    missing = ["javdb", "javbus", "javday", "jav321", "javranking", "fd2ppv", "fc2db.net"]
    print("  缺失目录：" + "、".join(m for m in missing if not files(m)))


if __name__ == "__main__":
    if not ROOT.exists():
        sys.exit(f"素材根目录不存在: {ROOT}")
    report_counts()
    report_fc2db()
    report_avbase()
    report_fc2cmadb()
    report_onejav()
