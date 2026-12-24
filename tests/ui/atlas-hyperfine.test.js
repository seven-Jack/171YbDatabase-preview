import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CATALOG,
  getLevelRecord,
  getTransitionRecord,
} from '../../src/data/catalog.js';
import {
  ATLAS_HF_MISSING_TEXT,
  ATLAS_HYPERFINE_TITLE,
  buildAtlasHyperfineRows,
  initAtlasHyperfine,
  renderAtlasHyperfineSectionHTML,
  renderAtlasHyperfineSplitHTML,
  renderAtlasHyperfineTableHTML,
  resolveAtlasHyperfineSelection,
} from '../../src/ui/atlas-hyperfine.js';
import { diagramSourceNumber } from '../../src/ui/diagram-references.js';

const hyperfineJson = JSON.parse(fs.readFileSync(new URL('../../data/hyperfine.json', import.meta.url), 'utf8'));
const rows = buildAtlasHyperfineRows();

function presentation(id) {
  const record = getTransitionRecord(id);
  return record.views.core?.presentation || record.views.rydberg?.presentation;
}

test('hyperfine rows match data/hyperfine.json for all 11 states plus the saved 65S entry', () => {
  const stateEntries = Object.entries(hyperfineJson.states);
  assert.equal(stateEntries.length, 11);
  assert.equal(rows.length, stateEntries.length + 1);
  const byTerm = new Map(rows.map(row => [row.term, row]));

  for (const [term, state] of stateEntries) {
    const row = byTerm.get(term);
    assert.ok(row, term);
    const levelRecord = getLevelRecord(state.levelId);
    const attributes = CATALOG.levels.records.find(record => record.id === state.levelId).attributes;
    assert.equal(row.levelId, state.levelId);
    assert.equal(row.config, attributes.config);
    assert.equal(levelRecord.attributes.config, attributes.config);
    assert.equal(row.J, levelRecord.attributes.J);
    assert.equal(row.JText, String(levelRecord.attributes.J));
    assert.equal(row.effective, false);
    assert.equal(row.A, state.legacy.A);
    assert.deepEqual(row.levels.map(level => ({ F: level.F, shift: level.shift })),
      state.legacy.levels.map(level => ({ F: level.F, shift: level.shift })));
    assert.equal(row.uncertainty, state.uncertainty ?? null);
    assert.equal(row.sourceId, state.sourceId);
    assert.deepEqual(row.sourceIds, [state.sourceId]);
    assert.ok(row.sourceMarksHTML.includes(`href="#diagram-source-${state.sourceId}"`), term);
    assert.ok(row.sourceMarksHTML.includes(`[${diagramSourceNumber(state.sourceId)}]`), term);
    assert.equal(row.evidenceKind, state.evidenceKind);
    assert.equal(row.reviewStatus, state.reviewStatus);
  }

  const p1 = byTerm.get('³P₁');
  assert.equal(p1.AText, '+3957.85');
  assert.equal(p1.AUncertaintyText, '± 0.05');
  assert.deepEqual(p1.levels.map(level => level.FText), ['1/2', '3/2']);
  assert.deepEqual(p1.levels.map(level => level.shiftText), ['−3957.85', '+1978.925']);
  assert.equal(p1.levelsText, 'F = 1/2：−3957.85 MHz；F = 3/2：+1978.925 MHz');
  assert.equal(p1.evidenceText, '文献记录');
  assert.equal(p1.reviewText, '已定位原文');

  const d1 = byTerm.get('³D₁');
  assert.equal(d1.AText, '−2038.3');
  assert.equal(d1.AUncertaintyText, '± 0.11');
  const p2 = byTerm.get('³P₂');
  assert.equal(p2.AUncertaintyText, '± 2');
  assert.deepEqual(p2.levels.map(level => level.FText), ['3/2', '5/2']);

  const s1 = byTerm.get('³S₁');
  assert.equal(s1.AText, '+6838.41');
  assert.equal(s1.AUncertaintyText, '± 0.26');
  assert.equal(s1.levels[0].shift, -6838.41);
  assert.equal(s1.levels[1].shift, 3419.205);

  const s0 = byTerm.get('¹S₀');
  assert.equal(s0.AText, '0');
  assert.equal(s0.AUncertaintyText, '不确定度未给出');
  assert.equal(s0.levelsText, 'F = 1/2：0 MHz');

  const scaled = byTerm.get('50³S₁');
  assert.equal(scaled.AText, '+5.734');
  assert.equal(scaled.evidenceText, '标度估算');
  assert.equal(scaled.reviewText, '定义待核查');
  assert.equal(byTerm.get('80³S₁').AText, '+1.32');
  assert.equal(byTerm.get('65³D₁').AText, '−0.767');
  assert.equal(byTerm.get('65³D₂').AText, '−0.289');
});

test('saved 65S row uses effective A_eff and zero-field shifts from the saved CSV', () => {
  const saved = hyperfineJson.saved65S;
  const csvRows = saved.csv.rows;
  const row = rows.find(item => item.effective);
  assert.ok(row);
  assert.equal(row.term, '65³S₁');
  assert.equal(row.levelId, saved.levelId);
  assert.equal(row.config, '6s65s');
  assert.equal(row.J, 1);
  assert.equal(row.A, Number(csvRows[0].A_eff_over_h_MHz));
  assert.equal(row.AText, '+7675.164379');
  assert.equal(row.AUncertaintyText, '不确定度未给出');
  assert.deepEqual(row.levels.map(level => ({ F: level.F, shift: level.shift })), csvRows.map(item => ({
    F: Number(item.F),
    shift: Number(item.shift_over_h_MHz),
  })));
  assert.equal(row.levels[0].FText, '1/2');
  assert.equal(row.levels[1].FText, '3/2');
  assert.equal(row.levelsText, 'F = 1/2：−7675.164379 MHz；F = 3/2：+3837.582189 MHz');
  assert.equal(row.sourceId, saved.sourceId);
  assert.equal(row.evidenceKind, 'internal-calculation');
  assert.equal(row.reviewStatus, 'definition-needs-review');
  assert.equal(row.evidenceText, '本工作计算');
  assert.equal(row.reviewText, '定义待核查');
  assert.ok(row.sourceMarksHTML.includes(`href="#diagram-source-${saved.sourceId}"`));
  assert.ok(row.sourceMarksHTML.includes(`[${diagramSourceNumber(saved.sourceId)}]`));
});

test('hyperfine rows sort by level energy with missing energies last in catalog order', () => {
  const finite = rows.filter(row => row.energyCmValue !== null);
  const missing = rows.filter(row => row.energyCmValue === null);
  assert.equal(finite.length, 8);
  assert.equal(missing.length, 4);
  assert.deepEqual(rows.slice(0, finite.length), finite);
  assert.deepEqual(rows.slice(finite.length), missing);
  for (let index = 1; index < finite.length; index++) {
    assert.ok(finite[index - 1].energyCmValue <= finite[index].energyCmValue);
  }
  assert.equal(rows[0].term, '¹S₀');
  assert.equal(finite.at(-1).term, '65³S₁');
  assert.equal(finite.at(-1).energyCmValue, getLevelRecord('yb171-6s65s-3s1-triplet-connected').quantities.energy_cm.value);
  assert.deepEqual(missing.map(row => row.term), ['50³S₁', '80³S₁', '65³D₁', '65³D₂']);
});

test('transition selection maps lower and upper states for T1–T7, R1–R7 and Rydberg branches', () => {
  const t2 = resolveAtlasHyperfineSelection(presentation('T2'), rows);
  assert.equal(t2.transitionId, 'T2');
  assert.equal(t2.transitionLabel, '¹S₀ → ³P₁');
  assert.equal(t2.lower.row.term, '¹S₀');
  assert.equal(t2.lower.missing, false);
  assert.equal(t2.upper.row.term, '³P₁');
  assert.equal(t2.upper.missing, false);
  assert.equal(t2.lower.roleLabel, '初态');
  assert.equal(t2.upper.roleLabel, '末态');
  assert.equal(t2.upper.selectedFp, null);

  const t7 = resolveAtlasHyperfineSelection(presentation('T7'), rows);
  assert.equal(t7.lower.row.term, '³P₂');
  assert.equal(t7.upper.row.term, '³S₁');
  assert.equal(t7.lower.missing, false);
  assert.equal(t7.upper.missing, false);

  const r1 = resolveAtlasHyperfineSelection(presentation('R1'), rows);
  assert.equal(r1.lower.row.term, '³P₀');
  assert.equal(r1.upper.row.term, '50³S₁');
  assert.equal(r1.upper.missing, false);

  const r2 = resolveAtlasHyperfineSelection(presentation('R2'), rows);
  assert.equal(r2.upper.row.term, '65³S₁');
  assert.equal(r2.upper.row.effective, true);
  assert.equal(r2.upper.missing, false);

  const r4 = resolveAtlasHyperfineSelection(presentation('R4'), rows);
  assert.equal(r4.upper.row.term, '65³D₁');

  const ns65f32 = resolveAtlasHyperfineSelection(presentation('NS-65-F32'), rows);
  assert.equal(ns65f32.lower.row.term, '³P₀');
  assert.equal(ns65f32.upper.row.term, '65³S₁');
  assert.equal(ns65f32.upper.matchType, 'rydberg-config');
  assert.equal(ns65f32.upper.levelLabel, '65S · F′=3/2');
  assert.equal(ns65f32.upper.selectedFp, 1.5);
  assert.equal(ns65f32.upper.missing, false);

  const ns65f12 = resolveAtlasHyperfineSelection(presentation('NS-65-F12'), rows);
  assert.equal(ns65f12.upper.row.term, '65³S₁');
  assert.equal(ns65f12.upper.levelLabel, '65S · F′=1/2');
  assert.equal(ns65f12.upper.selectedFp, 0.5);

  const ns50 = resolveAtlasHyperfineSelection(presentation('NS-50-F32'), rows);
  assert.equal(ns50.upper.row.term, '50³S₁');
  const ns80 = resolveAtlasHyperfineSelection(presentation('NS-80-F12'), rows);
  assert.equal(ns80.upper.row.term, '80³S₁');
});

test('levels without hyperfine records render an explicit missing message without fabricated shifts', () => {
  const ns70 = resolveAtlasHyperfineSelection(presentation('NS-70-F32'), rows);
  assert.equal(ns70.lower.row.term, '³P₀');
  assert.equal(ns70.lower.missing, false);
  assert.equal(ns70.upper.missing, true);
  assert.equal(ns70.upper.row, null);
  assert.equal(ns70.upper.label, '70S · F′=3/2');
  assert.equal(ns70.upper.levelId, 'yb171-6s70s-f32');

  const html = renderAtlasHyperfineSplitHTML({ selection: ns70 });
  assert.ok(html.includes(ATLAS_HF_MISSING_TEXT));
  assert.match(html, /data-role="upper" data-missing="true"/);
  assert.match(html, /data\/hyperfine\.json 未收录此能级（能级 ID：yb171-6s70s-f32）/);
  assert.doesNotMatch(html, /data-role="upper"[^]*?<svg/);

  const empty = renderAtlasHyperfineSplitHTML({ selection: null });
  assert.match(empty, /当前未选择跃迁/);
  assert.doesNotMatch(empty, /<svg/);
  assert.equal(resolveAtlasHyperfineSelection(null, rows), null);
});

test('section renders the splitting figure, summary table, evidence and 65S pointer', () => {
  const selection = resolveAtlasHyperfineSelection(presentation('T2'), rows);
  const html = renderAtlasHyperfineSectionHTML({ rows, selection });
  assert.match(html, new RegExp(`<h2 id="atlasHyperfineTitle"[^>]*>${ATLAS_HYPERFINE_TITLE}</h2>`));
  assert.match(html, /汇总 hyperfine\.json 的 11 个态与 1 条保存的 65S 零场数据（共 12 条）/);
  assert.match(html, /id="atlasHyperfineSplit"/);
  assert.match(html, /所选跃迁的 F 能级劈裂/);
  assert.match(html, /T2 · ¹S₀ → ³P₁/);

  // Splitting cards: lower blue / upper violet roles, A constants, F labels and shifts.
  assert.match(html, /atlas-hf-level-card--lower" data-role="lower" data-missing="false" data-term="¹S₀"/);
  assert.match(html, /atlas-hf-level-card--upper" data-role="upper" data-missing="false" data-term="³P₁"/);
  assert.match(html, /初态 · 下能级/);
  assert.match(html, /末态 · 上能级/);
  assert.match(html, /A = \+3957\.85 MHz/);
  assert.match(html, /± 0\.05/);
  assert.match(html, /F = 1\/2/);
  assert.match(html, /−3957\.85 MHz/);
  assert.match(html, /F = 3\/2/);
  assert.match(html, /\+1978\.925 MHz/);
  assert.match(html, /role="img" aria-label="¹S₀ F 能级劈裂：A = 0 MHz，F = 1\/2：0 MHz"/);
  assert.match(html, /role="img" aria-label="³P₁ F 能级劈裂：A = \+3957\.85 MHz，F = 1\/2：−3957\.85 MHz；F = 3\/2：\+1978\.925 MHz"/);

  // Table structure and data.
  assert.equal((html.match(/<th scope="col">/g) || []).length, 7);
  assert.match(html, /<table class="atlas-hf-table" aria-label="¹⁷¹Yb 超精细参数总表（12 条）"/);
  for (const heading of ['态 / 项符号', '组态配置', 'J', 'A 常数（MHz ± 不确定度）', 'F 能级与位移（MHz）', '来源', '证据状态']) {
    assert.ok(html.includes(heading), heading);
  }
  assert.equal((html.match(/<tr id="atlas-hyperfine-/g) || []).length, 12);
  assert.match(html, /id="atlas-hyperfine-yb171-6s2-1s0" class="atlas-hf-row is-lower"/);
  assert.match(html, /id="atlas-hyperfine-yb171-6s6p-3p1" class="atlas-hf-row is-upper"/);
  assert.match(html, /href="#diagram-source-ref-01"/);
  assert.match(html, /href="#diagram-source-legacy-hfs"/);
  assert.match(html, /href="#diagram-source-this-work-hyperfine-65s"/);
  assert.match(html, /文献记录/);
  assert.match(html, /已定位原文/);
  assert.match(html, /标度估算/);
  assert.match(html, /本工作计算/);
  assert.match(html, /定义待核查/);

  // Saved 65S relationship and pointer to the existing zero-field table.
  assert.match(html, /有效 A<sub>eff<\/sub> = \+7675\.164379 MHz/);
  assert.match(html, /保存的零场数据/);
  assert.match(html, /href="#ryd65HyperfineData"/);
  assert.match(html, /独立实验验证与总模型不确定度尚未建立/);
  assert.ok(!html.includes(ATLAS_HF_MISSING_TEXT));

  const tableOnly = renderAtlasHyperfineTableHTML({ rows, selection: null });
  assert.doesNotMatch(tableOnly, /is-lower|is-upper/);
  assert.match(tableOnly, /F = 1\/2：−7675\.164379 MHz/);
});

test('Rydberg branch selection highlights the chosen F′ and explains effective A_eff', () => {
  const selection = resolveAtlasHyperfineSelection(presentation('NS-65-F32'), rows);
  const html = renderAtlasHyperfineSplitHTML({ selection });
  assert.match(html, /NS-65-F32 · ³P₀ → 65S · F′=3\/2/);
  assert.match(html, /data-term="65³S₁"/);
  assert.match(html, /当前跃迁：65S · F′=3\/2/);
  assert.match(html, /data-f="1\.5"[^>]*data-selected-fp="true"/);
  assert.doesNotMatch(html, /data-f="0\.5"[^>]*data-selected-fp="true"/);
  assert.match(html, /当前分支 F′/);
  assert.match(html, /当前所选分支：F′ = 3\/2/);
  assert.match(html, /有效 A<sub>eff<\/sub> = \+7675\.164379 MHz/);
  assert.match(html, /href="#ryd65HyperfineData"/);

  const f12 = renderAtlasHyperfineSplitHTML({ selection: resolveAtlasHyperfineSelection(presentation('NS-65-F12'), rows) });
  assert.match(f12, /data-f="0\.5"[^>]*data-selected-fp="true"/);
  assert.match(f12, /当前所选分支：F′ = 1\/2/);

  const missing = renderAtlasHyperfineSplitHTML({ selection: resolveAtlasHyperfineSelection(presentation('NS-70-F32'), rows) });
  assert.match(missing, /该能级无超精细记录/);
});

test('initAtlasHyperfine renders once and updates the splitting figure and row highlight on selection changes', () => {
  const listeners = [];
  const calculator = {
    onChange(listener) {
      listeners.push(listener);
      listener({ transition: presentation('T2') });
      return () => {};
    },
  };
  const split = { innerHTML: '' };
  const host = {
    innerHTML: '',
    dataset: {},
    querySelector(selector) { return selector === '#atlasHyperfineSplit' ? split : null; },
    querySelectorAll() { return []; },
  };
  assert.equal(initAtlasHyperfine({ calculator, host }), true);
  assert.match(host.innerHTML, /id="atlasHyperfineSplit"/);
  assert.equal(listeners.length, 1);
  assert.match(split.innerHTML, /T2 · ¹S₀ → ³P₁/);
  assert.equal(host.dataset.transitionId, 'T2');
  assert.equal(host.dataset.lowerState, '¹S₀');
  assert.equal(host.dataset.upperState, '³P₁');
  assert.equal(host.dataset.lowerMissing, 'false');
  assert.equal(host.dataset.upperMissing, 'false');

  listeners[0]({ transition: presentation('T7') });
  assert.match(split.innerHTML, /T7 · ³P₂ → ³S₁/);
  assert.match(split.innerHTML, /A = \+6838\.41 MHz/);
  assert.equal(host.dataset.lowerState, '³P₂');
  assert.equal(host.dataset.upperState, '³S₁');

  listeners[0]({ transition: presentation('NS-65-F32') });
  assert.match(split.innerHTML, /NS-65-F32 · ³P₀ → 65S · F′=3\/2/);
  assert.match(split.innerHTML, /有效 A<sub>eff<\/sub>/);
  assert.equal(host.dataset.upperState, '65³S₁');

  listeners[0]({ transition: presentation('NS-70-F32') });
  assert.ok(split.innerHTML.includes(ATLAS_HF_MISSING_TEXT));
  assert.equal(host.dataset.upperState, '');
  assert.equal(host.dataset.upperMissing, 'true');
  assert.equal(host.dataset.lowerMissing, 'false');

  listeners[0]({ transition: null });
  assert.match(split.innerHTML, /当前未选择跃迁/);
  assert.equal(host.dataset.lowerMissing, 'true');
  assert.equal(host.dataset.upperMissing, 'true');
  assert.equal(initAtlasHyperfine({ calculator, host: null }), false);
});
