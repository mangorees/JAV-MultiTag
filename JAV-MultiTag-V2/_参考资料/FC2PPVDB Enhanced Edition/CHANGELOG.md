# FC2PPVDB Enhanced Edition 变更记录

## 2026-11-21

- **目录重组**：源码归入 `src/`，详解归入 `docs/`，原 `_分析笔记\FC2PPVDB Enhanced Edition\part1–part10.md` 归入 `notes/`，安装态与 dexie `@require` 缓存归入 `state/`。
- 建立本项目 `README.md`；工作区新增根级规范文件。
- 校验：源码 19966 行，与 `docs/` 详解头部声明一致（先前 `Measure-Object -Line` 跳空行导致 19118 的误读已纠正）。
- 版本未变（2.1.4），未改动源码内容。
- **文档体系扩充**：新增 `AGENTS.md` 与 `docs/` 下架构设计/开发文档/开发日志/问题排查/技术债与待办五份文档；修正 README 详解行数（3635→4768）。
