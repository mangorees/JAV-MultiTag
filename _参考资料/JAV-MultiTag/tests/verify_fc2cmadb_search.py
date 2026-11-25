# -*- coding: utf-8 -*-
"""补充复核：fc2cmadb 搜索页与「最新作品」页的 props 结构。

目的：确认方案 M146/M178 所称「`articles/{video_id}` 路由 + 列表需运行时」
在搜索页/最新页是否也成立，并给出可比对的锚点线索。

运行： python JAV-MultiTag/tests/verify_fc2cmadb_search.py
"""
import json
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2] / "_参考资料" / "网站抓取" / "fc2cmadb"
TARGETS = ("検索結果", "最新作品", "セール", "コメント")


def summarize(v, depth=0):
    if depth > 3:
        return "..."
    if isinstance(v, dict):
        if "data" in v and isinstance(v["data"], list):
            return f"分页器(len={len(v['data'])}, total={v.get('total')}, per_page={v.get('per_page')})"
        items = list(v.items())[:6]
        return "{" + ", ".join(f"{k}:{summarize(x, depth + 1)}" for k, x in items) + "}"
    if isinstance(v, list):
        return f"[len={len(v)}" + (f", 首={summarize(v[0], depth + 1)}" if v else "") + "]"
    s = repr(v)
    return s[:40]


def main():
    for p in sorted(ROOT.glob("*.html")):
        if not any(t in p.name for t in TARGETS):
            continue
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            print(f"【{p.name[:50]}】无 data-page=app")
            continue
        try:
            obj = json.loads(m.group(1))
        except Exception as e:
            print(f"【{p.name[:50]}】JSON 失败 {e}")
            continue
        props = obj.get("props", {})
        print(f"【{p.name[:50]}】")
        print(f"   component = {obj.get('component')}")
        print(f"   url       = {obj.get('url')}")
        for k, v in props.items():
            if k in ("language", "auth", "locale", "appName", "appEnv", "errors", "honeypot"):
                continue
            print(f"   props.{k:12s} = {summarize(v)}")
        print()


if __name__ == "__main__":
    main()
