# -*- coding: utf-8 -*-
"""深度复核：fc2cmadb 的 data-page props 里到底有没有条目数据。

t4 结论称「列表页在静态 DOM 与 Inertia JSON props 两层都无数据」。
本脚本逐文件解析 data-page="app" 的 JSON，打印 props 的键树与其中
可能承载条目的字段（video_id / articles / items / data / total 等），
用于 captain 独立复核该结论，避免误判。

运行： python JAV-MultiTag/tests/verify_fc2cmadb_props.py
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

DATA_HINTS = ("video_id", "articles", "items", "data", "total", "works", "list", "per_page")


def walk(obj, path="", depth=0, out=None):
    """收集所有承载数据的键路径（值非空）。"""
    if out is None:
        out = []
    if depth > 6:
        return out
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{path}.{k}" if path else k
            if any(h in k.lower() for h in DATA_HINTS):
                if isinstance(v, (list, dict)):
                    out.append(f"{p} = {type(v).__name__}[{len(v)}]")
                elif v not in (None, "", 0, []):
                    out.append(f"{p} = {v!r}"[:120])
            walk(v, p, depth + 1, out)
    elif isinstance(obj, list):
        for i, v in enumerate(obj[:3]):
            walk(v, f"{path}[{i}]", depth + 1, out)
    return out


def main():
    files = sorted(ROOT.glob("*.html"))
    print(f"共 {len(files)} 个 fc2cmadb fixture\n")
    for p in files:
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            print(f"{p.name[:40]:40s} 无 data-page=app")
            continue
        raw = m.group(1)
        try:
            obj = json.loads(raw)
        except Exception as e:
            print(f"{p.name[:40]:40s} JSON 解析失败: {e}")
            continue
        props = obj.get("props", {})
        top = list(obj.keys())
        prop_keys = list(props.keys()) if isinstance(props, dict) else type(props).__name__
        hits = walk(props)
        print(f"{p.name[:44]}")
        print(f"   顶层键: {top}")
        print(f"   props 键: {prop_keys}")
        if hits:
            for h in hits[:8]:
                print(f"   数据线索: {h}")
        else:
            print("   数据线索: 无（props 内无条目数据）")
        print()


if __name__ == "__main__":
    main()
