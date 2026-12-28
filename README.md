# ¹⁷¹Yb 跃迁数据图谱 — 独立预览站

这是 [Ytterbium-171 Transition Atlas](https://github.com/seven-Jack/171YbDatabase) 的**独立静态预览站**，由 GitHub Pages 发布：

- 预览站：<https://seven-jack.github.io/171YbDatabase-preview/>
- 正式站（不受本仓库影响）：<https://seven-jack.github.io/171YbDatabase/>

本仓库的 [`source`](https://github.com/seven-Jack/171YbDatabase-preview/tree/source) 分支
保存预览源码及其提交历史。`main` 分支保存经过校验的静态构建产物（`site/`）和发布工作流。
预览源码在 197 的 `orca-registered` 项目中维护。

## 发布方式

1. **推送 `main`**：`Deploy preview site` 工作流直接把 `site/` 发布到 GitHub Pages。
2. **从 `source` 重建**：`Rebuild from public source` 工作流从本仓库的 `source` 分支
   浅拉取源码并执行 `npm ci` 与 `npm run check`，
   校验通过后替换 `site/`、提交并部署。触发方式：
   - 在 Actions 页面针对 `main` 手动运行 `workflow_dispatch`，输入 `source_ref` 为 `source`。
   - 或向本仓库发送 `repository_dispatch`，事件类型为 `preview-refresh`。可省略
     `client_payload.source_ref`，显式指定时只接受 `source`。
   - 若新构建缺少预览功能标记文件、与已发布构建完全相同，或其提交时间不晚于已发布构建，
     工作流记录原因并跳过部署，防止源端尚无新版时把预览站回退到旧版。
   - 推送 `source` 后，请手动触发重建。

## 构建来源

每个发布产物包含 `site/build-info.json` 与 `site/artifact-manifest.json`，记录源提交、
构建时间、数据版本和文件哈希，可用于核对发布内容。
