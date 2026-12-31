set positional-arguments

# 列出工作区配方。
default:
    @just --list

# 重建按仓库样式输出的主题及公开 Wiki 模块。
fmt:
    npm run theme:write
    npm run wiki:write

# 检查 HTML、JavaScript 语法和 Git 差异空白。
lint:
    node scripts/checks/preflight.cjs
    git diff HEAD --check

# 只读核对文献、数据、生成模块和源码。
check:
    npm run check:source

# 运行预检和全部 Node 测试。
test:
    npm test

# 生成并检查本工作区静态制品。
build:
    npm run build
    npm run check:artifacts

# 清理可再生站点制品和 Playwright HTML 报告。
clean:
    rm -rf -- dist playwright-report

# 使用独立 SymPy 实现生成新候选和相对提交基准的差异。
goldens:
    @bash -eu -o pipefail -c 'mkdir -p tmp; output=$(mktemp -d tmp/goldens.XXXXXX); python3 -B scripts/data/generate/generate-angular-fixtures.py --output "$output/angular.json"; status=0; diff -u testdata/physics/angular.json "$output/angular.json" > "$output/angular.diff" || status=$?; echo "$output"; exit "$status"'

# 构建并核对正在运行的预览，保存 HTTP、版本和截图证据。
verify *args:
    @./scripts/preview/verify-preview.sh "$@"
