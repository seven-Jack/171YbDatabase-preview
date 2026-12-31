# 维护脚本

- `build/` 组装 `dist/`，维护允许公开的路径和历史下载 URL。`checks/` 负责只读校验和产物对账。
- `data/import/` 接收并核对已有计算交付，`data/generate/` 生成运行时记录，`data/export/` 输出数据清单及兼容 65S CSV。
- `calculations/rydcalc-c6/` 保存离线 RydCalc 流程和依赖。常规 npm 与 just 命令只消费归档输出。
- `references/` 维护统一文献索引和导出。保留 `literature-audit.mjs`、`local-evidence.mjs`、`paper-paths.mjs` 的原始位置来复验已封存清单。
- `preview/` 提供构建产物、本地验收和显式同步入口。每一次同步、推送和发布均按其实际目标授权。
