# -*- coding: utf-8 -*-
"""定点复核：fc2cmadb 的 deferredProps（延迟加载）是否承载列表数据。

背景：`最新作品` / `セール` / `検索結果` 三页 props 表面无数据，但顶层存在
`deferredProps` 键。t4 结论称「JSON props 无数据」；本脚本检查 deferredProps
的键名与分组，判定该结论是否需修正为「数据经 deferredProps 延迟加载」。

运行： python JAV-MultiTag/tests/verify_fc2cmadb_deferred.py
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
TARGETS = ("最新作品", "セール", "検索結果", "FC2コンテンツ")


def main():
    for p in sorted(ROOT.glob("*.html")):
        if not any(t in p.name for t in TARGETS):
            continue
        html = p.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r'data-page="app"[^>]*>(.*?)</script>', html, re.S)
        if not m:
            continue
        obj = json.loads(m.group(1))
        print(f"【{p.name[:50]}】")
        print(f"   component = {obj.get('component')}")
        print(f"   url       = {obj.get('url')}")
        dp = obj.get("deferredProps")
        print(f"   deferredProps = {json.dumps(dp, ensure_ascii=False)[:300] if dp else 'None'}")
        sp = obj.get("sharedProps")
        if sp:
            keyinfo = list(sp.keys())[:12] if isinstance(sp, dict) else f"{type(sp).__name__}:{sp}"
            print(f"   sharedProps = {keyinfo}")
        # 检查页面里是否有 load when visible 之类的线索
        for hint in ("deferred", "LazyLoad", "whenVisible", "inertia:lazy"):
            if hint in html:
                print(f"   页面含线索: {hint} x{html.count(hint)}")
        print()


if __name__ == "__main__":
    main()
