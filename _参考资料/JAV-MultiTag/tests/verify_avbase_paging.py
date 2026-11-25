# -*- coding: utf-8 -*-
"""定点复核：avbase 演员页分页参数（每页条数到底是什么）。

t4 称「演员页 works 仅 30 条/页」，但 verify_avbase_works.py 显示
瀬戸環奈 fixture 有 60 个唯一番号。本脚本读取 __NEXT_DATA__ 中的
分页元数据（per_page / last_page / current_page / total），给出定论。

运行： python JAV-MultiTag/tests/verify_avbase_paging.py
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
PAGING_KEYS = ("per_page", "last_page", "current_page", "total", "from", "to", "path")


def find_paginators(obj, path="", out=None, depth=0):
    if out is None:
        out = []
    if depth > 8:
        return out
    if isinstance(obj, dict):
        if any(k in obj for k in ("per_page", "last_page")) and "data" in obj:
            out.append((path, {k: obj.get(k) for k in PAGING_KEYS if k in obj},
                        len(obj["data"]) if isinstance(obj.get("data"), list) else "?"))
        for k, v in obj.items():
            find_paginators(v, f"{path}.{k}" if path else k, out, depth + 1)
    elif isinstance(obj, list):
        for i, v in enumerate(obj[:5]):
            find_paginators(v, f"{path}[{i}]", out, depth + 1)
    return out


def main():
    for p in sorted(ROOT.glob("*.html")):
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            continue
        try:
            obj = json.loads(m.group(1))
        except Exception:
            continue
        pags = find_paginators(obj)
        if not pags:
            continue
        print(f"【{p.name[:50]}】")
        for path, meta, n in pags[:3]:
            print(f"   {path}  data={n}  {meta}")
        print()


if __name__ == "__main__":
    main()
