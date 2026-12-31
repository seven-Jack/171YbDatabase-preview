#!/usr/bin/env bash
# 验收 ¹⁷¹Yb 数据库工作区和在线预览，并保存交付证据。
# usage: scripts/preview/verify-preview.sh [--candidate REV] [--host HOST] [--port PORT]
#        [--output-dir DIR] [--public-build-info-url URL]
# VERIFY_HOST 默认 127.0.0.1，VERIFY_PORT 默认 4176。
# VERIFY_OUTPUT_DIR 默认 test-results/preview-verify（相对于仓库根目录）。
# VERIFY_CHROMIUM_EXECUTABLE 默认由仓库的 Playwright 查找 Chromium。
set -euo pipefail

repo_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)
cd -- "$repo_root"
exec node scripts/preview/verify-preview.mjs "$@"
