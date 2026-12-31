---
name: verify
description: 验收 ¹⁷¹Yb 数据库在线预览，在交付前检查工作区构建、HTTP 状态和在线版本，并生成可附在中文汇报里的截图和验收记录。
---

# 验收 ¹⁷¹Yb 数据库预览

在仓库根目录运行 `just verify`，默认用当前 `HEAD` 核对 `http://127.0.0.1:4176/` 的在线版本。验收用 `curl` 对预览服务发起读取请求。工作区默认执行 `npm ci && npm run check`，安装须符合当前授权。已有依赖时加 `--reuse-deps`。验收流程与证据格式见 `docs/development/preview-verification.md`。

验收一个已上线的候选提交，或同时核对 GitHub 公开预览时，传入对应选项。

```bash
just verify --candidate "$candidate" \
  --public-build-info-url https://seven-jack.github.io/171YbDatabase-preview/build-info.json
```

`--candidate` 接受完整提交哈希或本地可解析的 Git 引用。`--host`、`--port`、`--output-dir` 分别覆盖 `VERIFY_HOST`、`VERIFY_PORT`、`VERIFY_OUTPUT_DIR`。输出目录默认是 `test-results/preview-verify/`，自定义目录须在本工作区内且被 Git 忽略。用 `just verify --help` 查看参数。

## 带上证据

每次运行会创建独立目录。复制 `summary.txt` 的中文摘要，附上 `summary.json`、`npm-check.log` 和 `home.png`、`atlas.png`、`mf.png` 中本次生成的文件。JSON 分别记录首页和图谱的 HTTP 状态、候选与线上提交、各步骤的状态与退出码，以及截图路径。`workspaceHead` 表示执行构建和测试的源码提交。未指定公开 URL 时，对应版本检查为 `skipped`。`#secLevel` 由浏览器处理，HTTP 检查记录根文档响应，图谱截图验证该路由已实际渲染。

退出码 `0` 表示验收通过，`1` 表示至少一项失败，`2` 表示参数或验收工具本身出错。

## 失败时先查

- 构建失败时看 `npm-check.log` 中第一处错误。`npm ci` 失败时，`npm run check` 会被跳过。
- HTTP 失败时确认主机、端口和返回状态。版本失败时比较 JSON 中的 `candidate` 与 `appCommit`，确认该地址服务的版本。
- 截图失败时先看对应项的 `error`。检查 `npm ci` 是否装齐仓库锁定的 Playwright 依赖，以及 Chromium 和运行库是否可用。已有 Chromium 时可以将 `VERIFY_CHROMIUM_EXECUTABLE` 设为其可执行文件或启动脚本的绝对路径。缺少浏览器或运行库时在汇报中记录。
