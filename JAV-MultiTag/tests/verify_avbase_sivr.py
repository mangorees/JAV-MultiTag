# -*- coding: utf-8 -*-
"""定点复核 D：avbase 演员页 SIVR 码条带的归属区块。

上一步定位卡片外 30 个 SIVR 码都在
`flex flex-wrap h-14 gap-0 bg-muted overflow-hidden grow flex-row-reverse` 内。
本脚本向上追溯祖先，找出它属于哪个区块（VR / 相关作品 / 系列），
以判定「60 个码」是否等同「60 个可标注卡片」。

运行： python JAV-MultiTag/tests/verify_avbase_sivr.py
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
CODE_RE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")


def main():
    p = ROOT / "瀬戸環奈 _ AV検索データベース.html"
    doc = lxml.html.fromstring(p.read_text(encoding="utf-8", errors="ignore"))
    target = None
    for el in doc.iter("div"):
        cls = el.get("class") or ""
        if "flex-wrap h-14" in cls and "bg-muted" in cls:
            target = el
            break
    if target is None:
        print("未找到目标容器")
        return
    # 向上 5 层打印
    cur, depth = target, 0
    while cur is not None and depth < 6:
        cls = (cur.get("class") or "")[:70]
        tag = cur.tag
        # 该层内出现的 h2/h3 文本（作为区块名）
        heads = []
        for h in cur.iter("h2", "h3", "h4"):
            heads.append(" ".join(h.itertext()).strip()[:24])
        print(f"[{depth}] <{tag} class={cls}> heads={heads[:3]}")
        cur = cur.getparent()
        depth += 1
    print()
    # 该容器内码数与链接
    codes = set(f"{a}-{b}" for a, b in CODE_RE.findall(" ".join(target.itertext())))
    links = []
    for a in target.iter("a"):
        h = a.get("href") or ""
        if "/works/" in h:
            links.append(h)
    print(f"容器内唯一码={len(codes)} 作品链接数={len(links)}")
    print(f"链接样例={links[:6]}")
    # 容器是否有 img（判断是否缩略图行）与高度线索
    print(f"容器内 img={len(target.cssselect('img'))} a总数={len(target.cssselect('a'))}")


if __name__ == "__main__":
    main()
