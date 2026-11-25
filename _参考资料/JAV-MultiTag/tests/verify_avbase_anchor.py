# -*- coding: utf-8 -*-
"""定点复核 A：avbase 列表/搜索结果页到底有没有可用卡片锚点。

方案 §6 表称 avbase「列表条目待实机细化」。但 fixtures 里有搜索结果页
（「JUR」「SNOS」「精飲ちゃん」）与演员页。本脚本用 lxml 解析真实 DOM，
统计候选卡片容器的类名分布与其内番号命中率，给出可用锚点结论。

运行： python JAV-MultiTag/tests/verify_avbase_anchor.py
"""
import re
import sys
from collections import Counter
from pathlib import Path

import lxml.html

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取" / "avbase"
CODE_RE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")


def scan(p):
    doc = lxml.html.fromstring(p.read_text(encoding="utf-8", errors="ignore"))
    # 所有含 2 层以上结构的 div 类名统计，找出重复次数最多的卡片类
    counts = Counter()
    for el in doc.iter("div", "li", "article"):
        cls = el.get("class") or ""
        if not cls:
            continue
        text = " ".join(el.itertext())
        if CODE_RE.search(text):
            counts[cls] += 1
    return counts


def main():
    for p in sorted(ROOT.glob("*.html")):
        counts = scan(p)
        if not counts:
            continue
        top = counts.most_common(4)
        print(f"【{p.name[:50]}】")
        for cls, n in top:
            # 该类元素内番号是否唯一（1:1 → 可用作卡片锚点）
            print(f"   {n:>3d}x  class={cls[:78]}")
        print()


if __name__ == "__main__":
    main()
