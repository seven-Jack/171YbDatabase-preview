# 测试

`unit/` 覆盖物理、状态和界面函数。`integration/` 覆盖目录、证据、归档和构建。`e2e/` 按页面职责组织，用 Playwright 的三种视口测试构建产物。`helpers/` 提供共用的浏览器入口和页面操作。

`physics/` 中三份历史复算测试仍被只读收集，它们的原路径和字节属于封存清单。`npm run test:unit` 把 glob 直接交给 Node，在深一层目录同样收集测试。`npm run test:e2e -- --list` 可输出项目、文件和用例名称。

基准在 [`testdata/`](../testdata/)，历史复现仍由文献归档维护。[测试和验收方式](../docs/development/testing.md)
