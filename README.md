# ¹⁷¹Yb 跃迁数据图谱 — 独立预览站

这是 [Ytterbium-171 Transition Atlas](https://github.com/seven-Jack/171YbDatabase) 的**独立静态预览站**，由 GitHub Pages 发布：

- 预览站：<https://seven-jack.github.io/171YbDatabase-preview/>
- 正式站（不受本仓库影响）：<https://seven-jack.github.io/171YbDatabase/>

本仓库只保存经过校验的静态构建产物（`site/`）和发布工作流，不保存源仓库历史或完整开发源码。

## 发布方式

1. **推送 `main`**：`Deploy preview site` 工作流直接把 `site/` 发布到 GitHub Pages。
2. **从公开源重建**：`Rebuild from public source` 工作流（仅手动触发）从公开源仓库的
   `codex/docs-sidebar-layout` 或 `main` 分支浅克隆、执行 `npm ci` 与 `npm run check`，
   校验通过后替换 `site/`、提交并部署。
   - 只读取公开仓库，不需要跨仓库令牌。
   - 若新构建的提交时间不晚于当前已发布构建，或缺少预览功能标记文件，工作流拒绝部署，
     防止源端尚无新版时把预览站回退到旧版。
   - 本工作流不会定时轮询。源分支推送后自动触发需要源仓库侧增加工作流或授权，
     尚未启用；在获批前请手动运行本工作流。

## 构建来源

每个发布产物包含 `site/build-info.json` 与 `site/artifact-manifest.json`，记录源提交、
构建时间、数据版本和文件哈希，可用于核对发布内容。
