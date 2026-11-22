# -*- coding: utf-8 -*-
"""定点复核 B：avbase 列表卡片的 1:1 关系与链接契约。

上一步已发现列表页存在 30x 重复卡片容器
`div.bg-background.border.border-light.rounded-lg.overflow-hidden.h-full`。
本脚本验证：每卡片内是否恰好 1 个番号、链接 href 形态、以及
卡片内的标题/演员/图片是否可取——决定它能否直接做 tool-box 挂载锚点。

运行： python JAV-MultiTag/tests/verify_avbase_card.py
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
CARD = "div.bg-background.rounded-lg.overflow-hidden.h-full"
CODE_RE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")


def main():
    for name in ("「SNOS」の検索結果 _ AV検索データベース.html", "瀬戸環奈 _ AV検索データベース.html"):
        p = ROOT / name
        if not p.exists():
            continue
        doc = lxml.html.fromstring(p.read_text(encoding="utf-8", errors="ignore"))
        cards = doc.cssselect(CARD)
        print(f"【{name}】卡片 {len(cards)} 个")
        n_codes = Counter()
        hrefs = Counter()
        no_code = 0
        for c in cards:
            text = " ".join(c.itertext())
            codes = set(f"{a}-{b}" for a, b in CODE_RE.findall(text))
            n_codes[len(codes)] += 1
            if not codes:
                no_code += 1
            for a in c.iter("a"):
                h = a.get("href") or ""
                if "/works/" in h or "/work/" in h:
                    hrefs[re.sub(r"\d+", "<N>", h)] += 1
        print(f"   每卡片番号数分布: {dict(n_codes)}  无番号卡片: {no_code}")
        print(f"   作品链接形态: {hrefs.most_common(3)}")
        # 展示一张卡片的可用字段
        if cards:
            c = cards[0]
            codes = set(f"{a}-{b}" for a, b in CODE_RE.findall(" ".join(c.itertext())))
            img = c.cssselect("img")
            print(f"   样本卡片: 番号={sorted(codes)} 图片数={len(img)}")
            for a in c.iter("a"):
                if "/works/" in (a.get("href") or ""):
                    print(f"      链接 href={a.get('href')}")
                    break
        print()


if __name__ == "__main__":
    main()
