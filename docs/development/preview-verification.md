# 预览验收

先构建隔离工作区，再通过独立端口运行 `npm run preview`。`PORT` 设为本次隔离端口。服务使用 `dist/artifact-manifest.json`，支持 `/`、`/171YbDatabase/` 和 `/171YbDatabase-preview/`。`4176` 为既有服务，切换前记录原提交和恢复方法并核实授权。

```sh
just check
just build
PORT=18176 npm run preview
just verify --candidate "$candidate" --port 18176 --reuse-deps
```

`just check` 只读。`just build` 重建忽略的 `dist/`。`just verify` 默认会运行 `npm ci` 再执行 `npm run check`，因此应在依赖安装获准的隔离工作区使用。已有完整依赖时可传 `--reuse-deps`。加 `--public-build-info-url` 可核对已批准发布的公开提交。`VERIFY_CHROMIUM_EXECUTABLE` 可指定既有 Chromium。

每次验收写独立目录，默认在 `test-results/preview-verify/`，可用 `--output-dir` 指定工作区内的忽略目录。交付 `summary.txt`、`summary.json`、构建日志以及本次生成的首页、图谱和 mF 截图。汇总记录 HTTP、工作区、实际线上 `appCommit`、清洁状态和源码指纹。返回码 `0` 为通过，`1` 为有失败项，`2` 为参数或工具错误。工作区尚未签名提交时，可保留隔离候选截图与制品清单，正式提交版本验收仍待运行。
