# -*- coding: utf-8 -*-
"""定点复核：fc2cmadb 列表类页面 props 中 articles/latest/ranking 是否为非空数据。

背景：t4 结论称「列表页在静态 DOM 与 Inertia JSON props 两层都无数据」。
captain 复核发现部分页面 props 含 `articles` / `latest` / `ranking` / `writers` 键，
本脚本量化这些键的数组长度与首条记录的 video_id，判定 t4 结论是否需修正。

运行： python JAV-MultiTag/tests/verify_fc2cmadb_lists.py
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
KEYS = ("articles", "latest", "ranking", "writers", "actresses", "article")


def describe(v):
    if isinstance(v, dict):
        # 分页器形态：{data:[...], total: N, per_page: M}
        if "data" in v:
            data = v["data"]
            n = len(data) if isinstance(data, list) else 0
            total = v.get("total")
            first = ""
            if n and isinstance(data[0], dict):
                first = data[0].get("video_id") or data[0].get("id") or ""
            return f"分页器 data={n} total={total} 首条video_id={first}"
        return f"dict keys={list(v.keys())[:6]}"
    if isinstance(v, list):
        n = len(v)
        first = ""
        if n and isinstance(v[0], dict):
            first = v[0].get("video_id") or v[0].get("id") or ""
        return f"list len={n} 首条video_id={first}"
    return f"{type(v).__name__}={v!r}"[:60]


def main():
    for p in sorted(ROOT.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            continue
        try:
            obj = json.loads(m.group(1))
        except Exception:
            continue
        props = obj.get("props", {})
        hits = {k: props[k] for k in KEYS if k in props}
        if not hits:
            continue
        print(f"【{p.name[:52]}】")
        for k, v in hits.items():
            print(f"   {k:10s}: {describe(v)}")
        print()


if __name__ == "__main__":
    main()
