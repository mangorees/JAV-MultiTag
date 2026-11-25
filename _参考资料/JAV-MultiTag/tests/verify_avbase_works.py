# -*- coding: utf-8 -*-
"""定点复核：avbase「演员页 60 个真实码」断言。

t4 称「演员页 works 仅 30 条/页，60 个码无复现」。
本脚本对每个 avbase fixture 统计 __NEXT_DATA__ 中 work_id 的唯一值数量、
以及页面可见的番号文本数量，判定哪个数字才是真的。

运行： python JAV-MultiTag/tests/verify_avbase_works.py
"""
import json
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取" / "avbase"
CODE_RE = re.compile(r"\b([A-Z]{2,6})-(\d{2,5})\b")


def main():
    print(f"{'文件':44s} {'work_id唯一':>10s} {'total':>6s} {'作品keys':>8s} {'页内番号唯一':>10s}")
    print("-" * 92)
    for p in sorted(ROOT.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        uniq_wids, total, n_works = 0, None, 0
        if m:
            try:
                obj = json.loads(m.group(1))
            except Exception:
                obj = None
            if obj:
                blob = json.dumps(obj, ensure_ascii=False)
                uniq_wids = len(set(re.findall(r'"work_id"\s*:\s*"([^"]+)"', blob)))
                n_works = blob.count('"work_id"')
                t = re.search(r'"total"\s*:\s*(\d+)', blob)
                total = t.group(1) if t else None
        codes = set(f"{a}-{b}" for a, b in CODE_RE.findall(html))
        print(f"{p.name[:44]:44s} {uniq_wids:>10d} {str(total):>6s} {n_works:>8d} {len(codes):>10d}")


if __name__ == "__main__":
    main()
