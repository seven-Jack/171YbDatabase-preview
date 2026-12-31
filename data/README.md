# 科学数据与发布身份

`dataset.json` 保存已发布的数据集标识、可下载旧路径和 SHA-256。`levels/rydberg/` 保存 R017 里德堡系列与 Zeeman 参数。运行时 `src/catalog/catalog.js` 用稳定 ID 统一查询低能级及系列条目。历史 R2 和新 NS 分支分别使用其各自来源、状态和条件。

`polarizability/measurements.json` 保存极化率记录，`interactions/anchors.json` 保存相互作用文献锚点。原 `properties.json` 的适用边界和局限记录随来源保留。`constants/magnetic-response.json` 和 `atoms/isotope-references.json` 保存原有磁响应及同位素记录。`polarizability/properties.json` 是已发布的兼容投影，构建核对每个字段与分域输入一致。`provenance/` 保存公开证据和待核范围，采用值仍由原记录 ID 关联。

`interactions/rydberg-c6.json` 将现有 RydCalc 输出绑定到 R017 系列。计算归档在 [`references/calculations/rydcalc-c6/`](../references/calculations/rydcalc-c6/)，普通校验读取保存数据，核对每个态的 n、F′、截断、符号、单位、收敛标记和已注明的未知不确定度。

旧路径 `data/literature/rydcalc-c6/rydberg-c6.json` 是主归档的逐字节兼容副本。归档只在 `references/calculations/rydcalc-c6/` 维护。由 `node scripts/data/generate/rydberg-c6.cjs` 更新生成模块、兼容副本和旧模块转发文件，`npm run c6:check` 核对三者。两个旧路径均留在网页制品之外。

`levels.json`、`hyperfine.json`、`transitions.json`、`decay.json`、`estimates.json`、`sources.json`、65S CSV 和 `literature/` 保持现有位置来满足历史哈希、脚本相对路径或公开身份。`sources.json` 是 [`references/index.json`](../references/index.json) 指定字段和角色的冻结投影。物理量和跃迁 Schema 放在 `schemas/`，工作点配置 Schema 放在 [`src/app/compatibility/`](../src/app/compatibility/)。

新增或修订记录时保留模型、量子数、参考零点、适用区间、相位、原始来源和字段定位。把修订产物写到独立位置，用既有校验与采用规则登记差异。[数据政策](../docs/data/data-policy.md)

物性分域修订可先运行 `node scripts/data/generate/properties-data.cjs --candidate tmp/properties-candidate.json`。检查候选与已发布投影的字段差异后，再按数据审阅流程采用。
