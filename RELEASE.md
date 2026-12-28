# 预览发布记录

## 当前源码位置

预览源码及提交历史存放在本仓库的 [`source`](https://github.com/seven-Jack/171YbDatabase-preview/tree/source) 分支，迁入时的提交为
`1e33cdf039d05916eb65c169563d91582a238a68`。`main` 上的 `Rebuild from public source`
工作流只从本仓库的 `source` 分支构建，校验通过且候选更新时才更新 `site/` 并发布。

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
