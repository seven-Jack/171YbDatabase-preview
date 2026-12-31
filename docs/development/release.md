# 预览发布记录

## 从 `main` 构建发布

`main` 包含预览源码和发布流程。推送 `main` 或从 `main` 手动运行 `Publish preview website` 都会校验该次事件提交，测试并发布该提交构建的 `dist/`。线上 `build-info.json` 记录 `appCommit`、提交时间、版本和源码指纹，`artifact-manifest.json` 另列制品路径、大小和 SHA-256。

## 双分支发布记录与恢复坐标

- 预览源码 `source` 迁入时的提交为 `1e33cdf039d05916eb65c169563d91582a238a68`，合并时的提交为 `b835eaba78df0b4ec17a56e3fd33457d199de448`。
- 合并前的 `main` 为 `e9201a056de64863eeb2f5d286b9c73b633a1eb4`。该提交的 `site/` 保存当时的静态产物，`site/build-info.json` 记录构建来源 `a3048138a844258728ab6e8369c3b35a4fd4578e`，对应 [旧发布运行](https://github.com/seven-Jack/171YbDatabase-preview/actions/runs/52688551187)。两个分支的提交都可以从合并后的 `main` 追溯。
- 如需核对旧网页，可以用 `git archive e9201a056de64863eeb2f5d286b9c73b633a1eb4 site/` 导出历史制品，并按其清单校验。恢复源码行为时，在现行 `main` 上提交经审阅的恢复变更，按正常检查和 Pages 流程发布，随后核对新的 `appCommit`。

## 首次预览发布

- 发布目标：<https://seven-jack.github.io/171YbDatabase-preview/>
- 当时的公开源：<https://github.com/seven-Jack/171YbDatabase>
- 源提交：`99ca08dabb82e4b656968d42bb239ca633a370be`（`codex/docs-sidebar-layout` 当时的公开头部）
- 构建输入：在该提交之上应用了已验收的本地工作区改动（六大导航、全局搜索、浅色能级谱），
  因此 `build-info.json` 记录 `worktreeDirty: true`，源指纹
  `7faaf35a63c2c52d51bbc80a459be8c32416b56cfca9781e1bafca7ceeb31665`。
- 本地校验：`npm ci` 成功；`npm run theme:check` 通过（浅色主题已是最新）；`npm run check`
  退出码 0，528/528 单元测试通过，构建 129 个文件，产物检查覆盖 321 个本地引用并通过。
- 发布产物：`site/` 共 130 个文件（含 `build-info.json` 与 `artifact-manifest.json`）。
- 发布时正式站仍为源 `main` 的 `f2667bc`（`build-info.json` 指纹
  `39e43fbd82b8ff2fcec8581c9062724b475c0933fe7886ae2f198536533c0ddf`），未作任何改动。
