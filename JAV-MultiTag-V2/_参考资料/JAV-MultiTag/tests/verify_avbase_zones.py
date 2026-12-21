# -*- coding: utf-8 -*-
"""定点复核 C：avbase 演员页「卡片内 30 个码 vs 全页 60 个唯一码」差异来源。

t4 与方案对 avbase 演员页码数的说法不一致。本脚本定位多出来的码在
哪个 DOM 区域（相关作品/侧栏/推荐），从而确定「列表卡片锚点」到底覆盖多少。

运行： python JAV-MultiTag/tests/verify_avbase_zones.py
"""
import re
import sys
from pathlib import Path

import lxml.html

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取" / "avbase"
CARD = "div.bg-background.rounded-lg.overflow-hidden.h-full"
CODE_RE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")


def codes_in(el):
    return set(f"{a}-{b}" for a, b in CODE_RE.findall(" ".join(el.itertext())))


def main():
    p = ROOT / "瀬戸環奈 _ AV検索データベース.html"
    doc = lxml.html.fromstring(p.read_text(encoding="utf-8", errors="ignore"))
    all_codes = codes_in(doc)
    card_codes = set()
    for c in doc.cssselect(CARD):
        card_codes |= codes_in(c)
    extra = all_codes - card_codes
    print(f"全页唯一码={len(all_codes)} 卡片内={len(card_codes)} 卡片外={len(extra)}")
    print(f"卡片外样例: {sorted(extra)[:12]}")
    print()

    # 定位卡片外的码所在的最小重复容器
    print("--- 卡片外码所在区域的父级类名 ---")
    for el in doc.iter("div", "li", "section", "a"):
        cls = el.get("class") or ""
        if not cls:
            continue
        t = " ".join(el.itertext())
        n = len(set(f"{a}-{b}" for a, b in CODE_RE.findall(t)))
        if n and n <= 12:
            continue  # 只看被包含的小容器 -> 反了，这里要收紧
    # 反向：找到每个 extra 码的祖先链最短者
    hits = {}
    for code in sorted(extra):
        for a in doc.iter("a"):
            if code in (a.get("href") or ""):
                parent = a.getparent()
                key = parent.get("class") if parent is not None else None
                hits[code] = key
                break
    for c, k in list(hits.items())[:12]:
        print(f"   {c:12s} 直接父类={k}")
    print()

    # 页面主 section 结构
    print("--- 页面顶层 section/h2 结构 ---")
    for h in doc.iter("h2", "h3"):
        txt = " ".join(h.itertext()).strip()[:40]
        n = len(codes_in(h.getparent()))
        print(f"   {h.tag}: {txt!r} 父级内码数={n}")


if __name__ == "__main__":
    main()
