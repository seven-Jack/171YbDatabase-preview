import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  CORE_TRANSITIONS,
  RYDBERG_QC_TRANSITIONS,
  RYDBERG_SERIES_TRANSITIONS,
  ESTIMATE_CONFIG,
  getQuantity,
} from '../../src/data/catalog.js';
import {
  ATLAS_LEGEND_TITLE,
  buildAtlasLegendFacts,
  buildAtlasLevelRows,
  formatAtlasScientific,
  formatAtlasUncertainty,
  initAtlasLegendLevels,
  renderAtlasLegendLevelsHTML,
} from '../../src/ui/atlas-legend-levels.js';
import { diagramSourceNumber } from '../../src/ui/diagram-references.js';
import { T4_E1_UNAVAILABLE } from '../../src/ui/hyperfine-diagram.js';

test('level rows come from the 12 catalog records and sort by energy with missing values last', () => {
  const records = CATALOG.levels.records;
  const rows = buildAtlasLevelRows();
  assert.equal(records.length, 12);
  assert.equal(rows.length, records.length);
  assert.deepEqual(new Set(rows.map(row => row.id)), new Set(records.map(record => record.id)));
  const byId = new Map(rows.map(row => [row.id, row]));

  const finite = rows.filter(row => row.energyCmValue !== null);
  const missing = rows.filter(row => row.energyCmValue === null);
  assert.equal(finite.length, 8);
  assert.equal(missing.length, 4);
  assert.deepEqual(rows.slice(0, finite.length), finite);
  assert.deepEqual(rows.slice(finite.length), missing);
  for (let index = 1; index < finite.length; index++) {
    assert.ok(finite[index - 1].energyCmValue <= finite[index].energyCmValue);
  }
  assert.equal(rows[0].id, 'yb171-6s2-1s0');
  assert.equal(rows[0].energyCmText, '0 cm⁻¹');
  assert.equal(finite.at(-1).id, 'yb171-6s65s-3s1-triplet-connected');

  for (const record of records) {
    const row = byId.get(record.id);
    const attributes = record.attributes;
    const cm = record.quantities.energy_cm;
    assert.equal(row.config, attributes.config);
    assert.equal(row.term, attributes.term);
    assert.equal(row.J, String(attributes.J));
    assert.equal(row.parity, attributes.parity === 'even' ? '偶宇称' : '奇宇称');
    assert.equal(row.role, attributes.role || '缺失');
    assert.equal(row.energyCmValue, cm.value);
    assert.deepEqual(row.sourceIds, [...new Set([cm.sourceId, record.quantities.energy_eV.sourceId])]);
    if (cm.value === null) {
      assert.equal(row.energyCmText, '缺失');
      assert.equal(row.energyEvText, '缺失');
      assert.equal(row.missingEnergy, true);
    } else {
      assert.match(row.energyCmText, /cm⁻¹$/);
      assert.match(row.energyEvText, /eV$/);
      assert.equal(row.sourceMarksHTML.includes(`#diagram-source-${cm.sourceId}`), true);
    }
  }

  const p0 = byId.get('yb171-6s6p-3p0');
  assert.equal(p0.term, '³P₀');
  assert.equal(p0.uncertaintyCm, '± 3 × 10⁻¹²');
  assert.equal(p0.uncertaintyEv, '± 4 × 10⁻¹⁶');
  assert.equal(p0.description, '三重态 · 寿命：21.0 s');
  assert.match(p0.sourceMarksHTML, />\[1\]</);
  const ry65 = byId.get('yb171-6s65s-3s1-triplet-connected');
  assert.equal(ry65.uncertaintyCm, '不确定度未给出');
  assert.match(ry65.sourceMarksHTML, new RegExp(`>\\[${diagramSourceNumber('legacy-levels')}\\]<`));
  assert.equal(byId.get('yb171-6s6p-3p2').description, '三重态 · 寿命：约8.9 s（理论统计平均率；非F分辨）');
});

test('level rows fall back to lowStateRoles and honest missing values', () => {
  const source = CATALOG.levels.records.find(record => record.id === 'yb171-6s6p-3p0');
  const roleFallback = buildAtlasLevelRows([
    { ...source, attributes: { ...source.attributes, role: '' } },
  ], CATALOG.levels.lowStateRoles);
  assert.equal(roleFallback[0].role, '|1⟩ 亚稳态');

  const sparse = buildAtlasLevelRows([{
    id: 'yb171-synthetic', attributes: {}, quantities: {},
  }], []);
  assert.equal(sparse.length, 1);
  for (const field of ['config', 'term', 'J', 'parity', 'role', 'energyCmText', 'energyEvText', 'description']) {
    assert.equal(sparse[0][field], '缺失', field);
  }
  assert.equal(sparse[0].uncertaintyCm, null);
  assert.equal(sparse[0].missingEnergy, true);
});

test('uncertainty and scientific formatting stay typographic for small values', () => {
  assert.equal(formatAtlasUncertainty(0), '± 0');
  assert.equal(formatAtlasUncertainty(null), '不确定度未给出');
  assert.equal(formatAtlasUncertainty(3e-12), '± 3 × 10⁻¹²');
  assert.equal(formatAtlasUncertainty(2.900000000001552e-6), '± 2.9 × 10⁻⁶');
  assert.equal(formatAtlasUncertainty(0.000026), '± 2.6 × 10⁻⁵');
  assert.equal(formatAtlasScientific(9.19e-5), '9.19 × 10⁻⁵');
});

test('legend facts derive source ranges, rydberg n range and hyperfine dipole from the catalog', () => {
  const facts = buildAtlasLegendFacts();
  const referenceNumbers = CATALOG.sources.references.map(reference => reference.referenceNumber);
  const supplementalNumbers = CATALOG.sources.sources
    .map(source => diagramSourceNumber(source.id)).filter(Number.isFinite).sort((a, b) => a - b);
  assert.equal(facts.referenceMin, Math.min(...referenceNumbers));
  assert.equal(facts.referenceMax, Math.max(...referenceNumbers));
  assert.equal(facts.supplementalMin, supplementalNumbers[0]);
  assert.equal(facts.supplementalMax, supplementalNumbers.at(-1));
  assert.equal(facts.legacyNumber, diagramSourceNumber('legacy-levels'));
  assert.equal(facts.levelCount, CATALOG.levels.records.length);

  const rydbergNs = RYDBERG_SERIES_TRANSITIONS.map(transition => transition.n).filter(Number.isFinite);
  assert.equal(facts.rydbergNMin, Math.min(...rydbergNs));
  assert.equal(facts.rydbergNMax, Math.max(...rydbergNs));
  assert.equal(facts.ionizationEnergyEV, ESTIMATE_CONFIG.constants.E_I_EV);

  const staticTransitions = [...new Map(
    [...CORE_TRANSITIONS, ...RYDBERG_QC_TRANSITIONS].map(transition => [transition.id, transition]),
  ).values()];
  const idsWhere = predicate => staticTransitions.filter(predicate).map(transition => transition.id);
  assert.deepEqual(facts.strongIds, idsWhere(transition => transition.classification.startsWith('强')));
  assert.deepEqual(facts.weakIds, idsWhere(transition => transition.classification.startsWith('弱')));
  assert.deepEqual(facts.forbiddenIds, idsWhere(transition =>
    transition.classification.startsWith('禁戒')
    || transition.multipole.includes('M2')
    || transition.multipole.includes('双光子')));
  assert.equal(new Set(facts.strongIds).size, facts.strongIds.length);
  assert.ok(facts.weakIds.includes('T2'));
  assert.ok(facts.forbiddenIds.includes('T3'));
  assert.ok(facts.forbiddenIds.includes('T4'));
  assert.ok(facts.forbiddenIds.includes('R5'));

  const dReduced = getQuantity('T3', 'd_num');
  assert.equal(facts.dReducedText, formatAtlasScientific(dReduced.value));
  assert.match(facts.dReducedSourceMarks, new RegExp(`#diagram-source-${dReduced.sourceId}`));
});

test('legend copy covers strength groups, E1 rules, polarizations, hf-induced clock rules, citations and rydberg axis', () => {
  const facts = buildAtlasLegendFacts();
  const rows = buildAtlasLevelRows();
  const html = renderAtlasLegendLevelsHTML({ rows, facts });

  assert.match(html, new RegExp(`<h2 id="atlasLegendTitle"[^>]*>${ATLAS_LEGEND_TITLE}</h2>`));
  assert.match(html, /class="atlas-legend-key"/);
  for (const label of ['单重态 / 基态', '三重态', '里德堡态', '强', '弱', '禁戒（虚线）', '里德堡 / 耦合未分级']) {
    assert.ok(html.includes(label), label);
  }

  assert.match(html, /<details class="atlas-rules-disclosure" id="atlasRulesDisclosure" open>/);
  for (const heading of ['强度分级与线型', '选择定则与偏振', '超精细诱导的禁戒跃迁', '来源编号 [n]', '能量标尺与里德堡分支']) {
    assert.ok(html.includes(`<h3>${heading}</h3>`), heading);
  }

  // Strength copy is tied to the data, not to hand-typed example ids.
  assert.ok(html.includes(`当前 ${facts.strongIds.length} 条`));
  assert.ok(html.includes(`例：${facts.weakIds.join('、')}`));
  assert.ok(html.includes(`例：${facts.forbiddenIds.join('、')}`));
  assert.match(html, /原跃迁记录对耦合强度的分级，本页不重新计算/);
  assert.match(html, /data-strength = strong \/ weak \/ forbidden \/ ungraded/);
  assert.match(html, /E1 允许 · 耦合未分级/);
  assert.match(html, /旧 R2 记录同样按未分级展示/);
  assert.match(html, /颜色按波长着色，不代表强度/);

  // Selection rules and polarization mapping.
  assert.match(html, /宇称改变；ΔJ = 0, ±1（J = 0 ↔ J′ = 0 禁戒）；ΔF = 0, ±1（F = 0 ↔ F′ = 0 禁戒）/);
  assert.match(html, /π（q = 0）Δm<sub>F<\/sub> = 0；σ⁺（q = \+1）Δm<sub>F<\/sub> = \+1；σ⁻（q = −1）Δm<sub>F<\/sub> = −1/);
  assert.match(html, /全部 F → F′ 分组和 π \/ σ⁺ \/ σ⁻ 通道/);
  assert.match(html, /初态 m<sub>F<\/sub>、末态 m<sub>F<\/sub>′、偏振、角向因子 M<sub>fi<\/sub> \/ d<sub>reduced<\/sub>/);
  assert.match(html, /F 级约化输入为 CG \/ √\(2F′\+1\)/);

  // Hyperfine-induced clock transition and T4 unavailable message come from existing UI logic.
  assert.ok(html.includes(facts.dReducedText));
  assert.ok(html.includes(facts.dReducedSourceMarks));
  assert.match(html, /F=1\/2 → F′=1\/2/);
  assert.match(html, /M<sub>fi<\/sub> = CG\(F m<sub>F<\/sub>; 1 q \| F′ m<sub>F<\/sub>′\) × d<sub>reduced<\/sub> \/ √\(2F′\+1\)/);
  assert.match(html, /角向因子 σ 通道 ±1\/√3、π 通道 ±1\/√6/);
  assert.match(html, /超精细诱导允许跃迁/);
  assert.match(html, /超精细混合开启 · 使用有效 F 级约化矩阵元/);
  assert.ok(html.includes(T4_E1_UNAVAILABLE));
  assert.match(html, /能量图上 T3 仍沿用记录分级「禁戒」并画虚线/);

  // Source numbering and bibliography mapping.
  assert.ok(html.includes(`[${facts.referenceMin}]–[${facts.referenceMax}]`));
  assert.ok(html.includes(`[${facts.supplementalMin}]–[${facts.supplementalMax}]`));
  assert.ok(html.includes(`legacy-levels 为 [${facts.legacyNumber}]`));
  assert.match(html, /来源索引/);
  assert.match(html, /方法与文献/);
  assert.match(html, /#secBibliography/);

  // Energy scale and Rydberg branch stay faithful to the actual eV-axis + overlay implementation.
  assert.ok(html.includes(`电离极限（${facts.ionizationEnergyEV} eV）`));
  assert.match(html, /两段式非线性标尺/);
  assert.match(html, /#rydbergDiagramSelection/);
  assert.match(html, new RegExp(`n = ${facts.rydbergNMin}–${facts.rydbergNMax}`));
  assert.match(html, /里德堡分支 · ³P₀ → nS/);
  assert.match(html, /频率（THz）/);
  assert.match(html, /E\/h（GHz）/);
  assert.doesNotMatch(html, /GHz 尺度/);
});

test('level table is collapsed by default, reports its row count and renders one row per catalog level', () => {
  const rows = buildAtlasLevelRows();
  const facts = buildAtlasLegendFacts();
  const html = renderAtlasLegendLevelsHTML({ rows, facts });
  const details = html.match(/<details class="atlas-levels-disclosure" id="atlasLevelsDisclosure">/);
  assert.ok(details, 'levels disclosure exists without an open attribute');
  assert.match(html, /<summary><span>能级总表<\/span><span class="atlas-levels-badge">12 条能级<\/span><\/summary>/);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 7);
  assert.equal((html.match(/<tr data-level-id=/g) || []).length, 12);
  assert.equal((html.match(/data-missing="true"/g) || []).length, 4);
  for (const row of rows) assert.ok(html.includes(`data-level-id="${row.id}"`));
  assert.ok(html.includes('aria-label="可滚动的能级总表"'));
  assert.ok(html.includes('aria-label="¹⁷¹Yb 能级总表（12 条）"'));
  assert.ok(html.includes('href="#diagram-source-ref-01"'));
  assert.ok(html.includes('href="#diagram-source-legacy-levels"'));

  // The count in the summary follows the rendered rows rather than a hard-coded number.
  const subset = renderAtlasLegendLevelsHTML({ rows: rows.slice(0, 2), facts });
  assert.match(subset, /<span class="atlas-levels-badge">2 条能级<\/span>/);
  assert.doesNotMatch(subset, /12 条能级/);
  assert.equal((subset.match(/<tr data-level-id=/g) || []).length, 2);
  // The legend intro also follows the rows length when a subset is rendered.
  assert.match(subset, /下方可展开 2 条能级总表/);
});

test('initAtlasLegendLevels fills the host and records the row count', () => {
  const host = { innerHTML: '', dataset: {} };
  assert.equal(initAtlasLegendLevels({ host }), true);
  assert.equal(host.dataset.levelCount, '12');
  assert.match(host.innerHTML, /id="atlasLegendTitle"/);
  assert.equal((host.innerHTML.match(/<tr data-level-id=/g) || []).length, 12);
  assert.equal(initAtlasLegendLevels({ host: null }), false);
});
