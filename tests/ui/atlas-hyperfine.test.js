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
  buildAtlasHyperfineDiagramModel,
  buildAtlasHyperfineRows,
  initAtlasHyperfine,
  renderAtlasHyperfineDiagramNoteHTML,
  renderAtlasHyperfineSectionHTML,
  renderAtlasHyperfineTableHTML,
  resolveAtlasHyperfineSelection,
} from '../../src/ui/atlas-hyperfine.js';
import { layoutHyperfineManifolds } from '../../src/ui/hyperfine-diagram.js';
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

test('diagram side model exposes A constants, F shifts and evidence from hyperfine.json', () => {
  const t2 = buildAtlasHyperfineDiagramModel(presentation('T2'), rows);
  assert.equal(t2.transitionId, 'T2');
  assert.equal(t2.transitionLabel, '¹S₀ → ³P₁');

  assert.equal(t2.lower.term, '¹S₀');
  assert.equal(t2.lower.termText, '¹S₀');
  assert.equal(t2.lower.effective, false);
  assert.equal(t2.lower.aLabel, 'A');
  assert.equal(t2.lower.A, 0);
  assert.equal(t2.lower.aMainText, 'A = 0 MHz');
  assert.equal(t2.lower.AUncertaintyText, '不确定度未给出');
  assert.deepEqual(t2.lower.levels.map(level => ({ F: level.F, shift: level.shift, shiftText: level.shiftText })), [
    { F: 0.5, shift: 0, shiftText: '0' },
  ]);
  assert.equal(t2.lower.config, '6s²');
  assert.equal(t2.lower.J, 0);
  assert.equal(t2.lower.evidenceText, '文献记录');
  assert.equal(t2.lower.reviewText, '已定位原文');
  assert.match(t2.lower.sourceMarksHTML, /href="#diagram-source-ref-01"/);
  assert.match(t2.lower.ariaLabel, /初态 ¹S₀：A = 0 MHz，不确定度未给出，F = 1\/2：0 MHz；文献记录，已定位原文/);

  assert.equal(t2.upper.term, '³P₁');
  assert.equal(t2.upper.termText, '³P₁');
  assert.equal(t2.upper.aMainText, 'A = +3957.85 MHz');
  assert.equal(t2.upper.AUncertaintyText, '± 0.05');
  assert.deepEqual(t2.upper.levels.map(level => level.shiftText), ['−3957.85', '+1978.925']);
  assert.equal(t2.upper.config, '6s6p');
  assert.equal(t2.upper.J, 1);
  assert.match(t2.upper.ariaLabel, /末态 ³P₁：A = \+3957\.85 MHz，± 0\.05，F = 1\/2：−3957\.85 MHz；F = 3\/2：\+1978\.925 MHz；文献记录，已定位原文/);

  const t1 = buildAtlasHyperfineDiagramModel(presentation('T1'), rows);
  assert.equal(t1.upper.termText, '¹P₁');
  assert.equal(t1.upper.A, -214.06);
  assert.equal(t1.upper.aMainText, 'A = −214.06 MHz');
  assert.equal(t1.upper.AUncertaintyText, '± 0.17');
  assert.deepEqual(t1.upper.levels.map(level => level.shiftText), ['+214.06', '−107.03']);

  const t7 = buildAtlasHyperfineDiagramModel(presentation('T7'), rows);
  assert.equal(t7.lower.termText, '³P₂');
  assert.equal(t7.lower.aMainText, 'A = +2680.9 MHz');
  assert.equal(t7.lower.AUncertaintyText, '± 2');
  assert.deepEqual(t7.lower.levels.map(level => level.shiftText), ['−4021.35', '+2680.9']);
  assert.equal(t7.upper.termText, '³S₁');
  assert.equal(t7.upper.aMainText, 'A = +6838.41 MHz');
  assert.equal(t7.upper.AUncertaintyText, '± 0.26');
  assert.deepEqual(t7.upper.levels.map(level => level.shiftText), ['−6838.41', '+3419.205']);

  // Scaled estimates keep their evidence grade in the diagram model.
  const ns50 = buildAtlasHyperfineDiagramModel(presentation('NS-50-F32'), rows);
  assert.equal(ns50.upper.termText, '50³S₁');
  assert.equal(ns50.upper.aMainText, 'A = +5.734 MHz');
  assert.equal(ns50.upper.evidenceText, '标度估算');
  assert.equal(ns50.upper.reviewText, '定义待核查');
});

test('saved 65S zero-field model uses effective A_eff, configuration term and selected F′', () => {
  const ns65 = buildAtlasHyperfineDiagramModel(presentation('NS-65-F32'), rows);
  assert.equal(ns65.transitionId, 'NS-65-F32');
  assert.equal(ns65.transitionLabel, '³P₀ → 65S · F′=3/2');
  assert.equal(ns65.lower.termText, '³P₀');
  assert.equal(ns65.upper.term, '65³S₁');
  assert.equal(ns65.upper.termText, '6s65s ³S₁');
  assert.equal(ns65.upper.effective, true);
  assert.equal(ns65.upper.aLabel, '有效 A_eff');
  assert.equal(ns65.upper.aMainText, '有效 A_eff = +7675.164379 MHz');
  assert.equal(ns65.upper.AUncertaintyText, '不确定度未给出');
  assert.equal(ns65.upper.config, '6s65s');
  assert.equal(ns65.upper.J, null); // saved 65S record has no catalog J attribute
  assert.deepEqual(ns65.upper.levels.map(level => level.shiftText), ['−7675.164379', '+3837.582189']);
  assert.equal(ns65.upper.selectedFp, 1.5);
  assert.equal(ns65.upper.selectedFpText, '3/2');
  assert.equal(ns65.upper.selectedFpIndex, 1);
  assert.equal(ns65.upper.evidenceText, '本工作计算');
  assert.equal(ns65.upper.reviewText, '定义待核查');
  assert.match(ns65.upper.sourceMarksHTML, /href="#diagram-source-this-work-hyperfine-65s"/);
  assert.match(ns65.upper.ariaLabel, /末态 6s65s ³S₁：有效 A_eff = \+7675\.164379 MHz，不确定度未给出，F = 1\/2：−7675\.164379 MHz；F = 3\/2：\+3837\.582189 MHz/);

  const note = renderAtlasHyperfineDiagramNoteHTML(ns65);
  assert.match(note, /data-transition-id="NS-65-F32"/);
  assert.match(note, /data-lower-missing="false" data-upper-missing="false"/);
  assert.match(note, /6s65s ³S₁/);
  assert.match(note, /有效 A<sub>eff<\/sub> = \+7675\.164379 MHz · 不确定度未给出/);
  assert.match(note, /href="#ryd65HyperfineData"/);
  assert.match(note, /独立实验验证与总模型不确定度尚未建立/);
  assert.match(note, /当前所选分支：F′ = 3\/2/);

  const f12 = buildAtlasHyperfineDiagramModel(presentation('NS-65-F12'), rows);
  assert.equal(f12.upper.selectedFp, 0.5);
  assert.equal(f12.upper.selectedFpText, '1/2');
  assert.equal(f12.upper.selectedFpIndex, 0);
  const note12 = renderAtlasHyperfineDiagramNoteHTML(f12);
  assert.match(note12, /当前所选分支：F′ = 1\/2/);
  assert.match(note12, /有效 A<sub>eff<\/sub>/);
  assert.match(note12, /href="#ryd65HyperfineData"/);

  // Non-effective transitions carry no A_eff note or branch note.
  const t2Note = renderAtlasHyperfineDiagramNoteHTML(buildAtlasHyperfineDiagramModel(presentation('T2'), rows));
  assert.doesNotMatch(t2Note, /有效 A<sub>eff<\/sub> = \(2\/3\)/);
  assert.doesNotMatch(t2Note, /当前所选分支/);
  assert.match(t2Note, /T2 · ¹S₀ → ³P₁/);
  assert.match(t2Note, /F 位移相对超精细重心（MHz，零场 B = 0）/);
  assert.match(t2Note, /各自独立按比例缩放/);
});

test('levels without hyperfine records render an explicit missing model without fabricated shifts', () => {
  const ns70 = resolveAtlasHyperfineSelection(presentation('NS-70-F32'), rows);
  assert.equal(ns70.lower.row.term, '³P₀');
  assert.equal(ns70.lower.missing, false);
  assert.equal(ns70.upper.missing, true);
  assert.equal(ns70.upper.row, null);
  assert.equal(ns70.upper.label, '70S · F′=3/2');
  assert.equal(ns70.upper.levelId, 'yb171-6s70s-f32');

  const model = buildAtlasHyperfineDiagramModel(presentation('NS-70-F32'), rows);
  assert.equal(model.lower.missing, false);
  assert.equal(model.upper.missing, true);
  assert.equal(model.upper.term, null);
  assert.equal(model.upper.termText, '70S · F′=3/2');
  assert.equal(model.upper.aMainText, null);
  assert.equal(model.upper.A, null);
  assert.equal(model.upper.AUncertaintyText, null);
  assert.deepEqual(model.upper.levels, []);
  assert.equal(model.upper.missingText, ATLAS_HF_MISSING_TEXT);
  assert.match(model.upper.missingDetailText, /data\/hyperfine\.json 未收录此能级（能级 ID：yb171-6s70s-f32）/);
  assert.match(model.upper.ariaLabel, /末态 70S · F′=3\/2：该能级无超精细记录/);
  assert.doesNotMatch(model.upper.ariaLabel, /A =|MHz|±/);

  const html = renderAtlasHyperfineDiagramNoteHTML(model);
  assert.ok(html.includes(ATLAS_HF_MISSING_TEXT));
  assert.match(html, /data-upper-missing="true"/);
  assert.match(html, /data-role="upper" data-missing="true"/);
  assert.match(html, /data\/hyperfine\.json 未收录此能级（能级 ID：yb171-6s70s-f32）/);
  const upperLi = html.match(/<li class="atlas-mf-hf-note-side is-upper"[^]*?<\/li>/)[0];
  assert.ok(upperLi.includes(ATLAS_HF_MISSING_TEXT));
  assert.doesNotMatch(upperLi, /A =|MHz|±|有效 A/);
  const lowerLi = html.match(/<li class="atlas-mf-hf-note-side is-lower"[^]*?<\/li>/)[0];
  assert.match(lowerLi, /A = 0 MHz · 不确定度未给出/);

  assert.equal(renderAtlasHyperfineDiagramNoteHTML(null), '<p class="atlas-mf-hf-note-empty">当前未选择跃迁；选择跃迁后，初态与末态的 F 超精细位移（相对超精细重心，MHz，零场 B = 0）会标在 mF 分量图内。</p>');
  assert.equal(buildAtlasHyperfineDiagramModel(null, rows), null);
  assert.equal(resolveAtlasHyperfineSelection(null, rows), null);
});

test('layoutHyperfineManifolds orders F levels by energy and scales shifts proportionally per side', () => {
  const upperT2 = layoutHyperfineManifolds([1.5, 0.5], [
    { F: 1.5, shift: 1978.925, shiftText: '+1978.925' },
    { F: 0.5, shift: -3957.85, shiftText: '−3957.85' },
  ], { subSpacing: 20, manifoldGap: 18 });
  assert.equal(upperT2.mode, 'proportional');
  assert.equal(upperT2.zeroLine, true);
  assert.equal(upperT2.zeroLabelVisible, true);
  assert.deepEqual(upperT2.items.map(item => item.F), [1.5, 0.5]);
  assert.deepEqual(upperT2.items.map(item => item.shiftText), ['+1978.925', '−3957.85']);
  assert.ok(upperT2.items[0].relY < 0, 'positive shift sits above centroid');
  assert.ok(upperT2.items[1].relY > 0, 'negative shift sits below centroid');
  assert.ok(Math.abs(upperT2.items[1].relY / (-upperT2.items[0].relY) - 3957.85 / 1978.925) < 1e-12);
  assert.ok(upperT2.zeroOffset >= upperT2.items[0].halfH + 6, 'centroid line clears the manifold');
  assert.ok(upperT2.contentH >= 2 * 16, 'centroid line and labels fit inside content height');
  assert.ok(upperT2.zeroOffset - upperT2.items[0].halfH >= 0);
  assert.ok(upperT2.contentH - (upperT2.zeroOffset + upperT2.items[1].relY) >= 16);

  // A < 0: ¹P₁ A = −214.06 MHz ⇒ F′ = 1/2 (+214.06) above F′ = 3/2 (−107.03).
  const upperT1 = layoutHyperfineManifolds([0.5, 1.5], [
    { F: 0.5, shift: 214.06, shiftText: '+214.06' },
    { F: 1.5, shift: -107.03, shiftText: '−107.03' },
  ], { subSpacing: 20, manifoldGap: 18 });
  assert.equal(upperT1.mode, 'proportional');
  assert.deepEqual(upperT1.items.map(item => item.F), [0.5, 1.5]);
  assert.ok(upperT1.items[0].relY < 0 && upperT1.items[1].relY > 0);
  assert.ok(Math.abs(upperT1.items[1].relY / (-upperT1.items[0].relY) - 107.03 / 214.06) < 1e-12);

  // T7: both sides are multi-manifold; ³P₂ A > 0 and ³S₁ A > 0 put higher F on top.
  const lowerT7 = layoutHyperfineManifolds([1.5, 2.5], [
    { F: 1.5, shift: -4021.35, shiftText: '−4021.35' },
    { F: 2.5, shift: 2680.9, shiftText: '+2680.9' },
  ], { subSpacing: 20, manifoldGap: 18 });
  assert.deepEqual(lowerT7.items.map(item => item.F), [2.5, 1.5]);
  assert.ok(lowerT7.items[0].relY < 0 && lowerT7.items[1].relY > 0);
  assert.ok(Math.abs(lowerT7.items[1].relY / (-lowerT7.items[0].relY) - 4021.35 / 2680.9) < 1e-12);

  const upperT7 = layoutHyperfineManifolds([0.5, 1.5], [
    { F: 0.5, shift: -6838.41, shiftText: '−6838.41' },
    { F: 1.5, shift: 3419.205, shiftText: '+3419.205' },
  ], { subSpacing: 20, manifoldGap: 18 });
  assert.deepEqual(upperT7.items.map(item => item.F), [1.5, 0.5]);
  assert.ok(Math.abs(upperT7.items[1].relY / (-upperT7.items[0].relY) - 6838.41 / 3419.205) < 1e-12);

  // Single zero-shift manifold: proportional placement at 0, zero label hidden.
  const lowerT2 = layoutHyperfineManifolds([0.5], [{ F: 0.5, shift: 0, shiftText: '0' }], { subSpacing: 20 });
  assert.equal(lowerT2.mode, 'proportional');
  assert.equal(lowerT2.zeroLine, true);
  assert.equal(lowerT2.zeroLabelVisible, false);
  assert.ok(Math.abs(lowerT2.items[0].relY) < 1e-12);
  assert.equal(lowerT2.zeroOffset, 16);

  // Missing record: schematic spacing only, no shifts, no centroid line.
  const missing = layoutHyperfineManifolds([0.5, 1.5], [], { subSpacing: 20, manifoldGap: 18 });
  assert.equal(missing.mode, 'fallback');
  assert.equal(missing.zeroLine, false);
  assert.equal(missing.zeroLabelVisible, false);
  assert.equal(missing.zeroOffset, null);
  assert.deepEqual(missing.items.map(item => item.F), [0.5, 1.5]);
  assert.ok(missing.items.every(item => item.shift === null && item.hasShiftLabel === false));
  assert.ok(missing.items[0].centerRel + missing.items[0].halfH < missing.items[1].centerRel - missing.items[1].halfH);
});

test('section renders the summary table, evidence and 65S pointer without a duplicate split figure', () => {
  const selection = resolveAtlasHyperfineSelection(presentation('T2'), rows);
  const html = renderAtlasHyperfineSectionHTML({ rows, selection });
  assert.match(html, new RegExp(`<h2 id="atlasHyperfineTitle"[^>]*>${ATLAS_HYPERFINE_TITLE}</h2>`));
  assert.match(html, /汇总 hyperfine\.json 的 11 个态与 1 条保存的 65S 零场数据（共 12 条）/);
  assert.match(html, /F 能级劈裂已并入上方 m<sub>F<\/sub> 分量图/);
  assert.doesNotMatch(html, /id="atlasHyperfineSplit"|atlas-hf-split|atlas-hf-level-card/);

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

test('Rydberg branch model marks the chosen F′ and explains effective A_eff', () => {
  const selection = resolveAtlasHyperfineSelection(presentation('NS-65-F32'), rows);
  const model = buildAtlasHyperfineDiagramModel(presentation('NS-65-F32'), rows);
  const html = renderAtlasHyperfineDiagramNoteHTML(model);
  assert.equal(model.transitionId, 'NS-65-F32');
  assert.equal(model.transitionLabel, '³P₀ → 65S · F′=3/2');
  assert.equal(model.upper.term, selection.upper.row.term);
  assert.equal(model.upper.termText, '6s65s ³S₁');
  assert.equal(model.upper.selectedFp, 1.5);
  assert.equal(model.upper.selectedFpIndex, 1);
  assert.match(html, /当前所选分支：F′ = 3\/2/);
  assert.match(html, /有效 A<sub>eff<\/sub> = \+7675\.164379 MHz/);
  assert.match(html, /href="#ryd65HyperfineData"/);

  const f12 = buildAtlasHyperfineDiagramModel(presentation('NS-65-F12'), rows);
  assert.equal(f12.upper.selectedFp, 0.5);
  assert.equal(f12.upper.selectedFpIndex, 0);
  assert.match(renderAtlasHyperfineDiagramNoteHTML(f12), /当前所选分支：F′ = 1\/2/);

  const missing = buildAtlasHyperfineDiagramModel(presentation('NS-70-F32'), rows);
  assert.equal(missing.upper.missing, true);
  assert.match(renderAtlasHyperfineDiagramNoteHTML(missing), /该能级无超精细记录/);
});

test('initAtlasHyperfine renders once and updates row highlight and missing flags on selection changes', () => {
  const listeners = [];
  const calculator = {
    onChange(listener) {
      listeners.push(listener);
      listener({ transition: presentation('T2') });
      return () => {};
    },
  };
  const host = {
    innerHTML: '',
    dataset: {},
    querySelectorAll() { return []; },
  };
  assert.equal(initAtlasHyperfine({ calculator, host }), true);
  assert.match(host.innerHTML, /id="atlasHyperfineTitle"/);
  assert.match(host.innerHTML, /class="atlas-hf-table"/);
  assert.doesNotMatch(host.innerHTML, /atlasHyperfineSplit|atlas-hf-split|atlas-hf-level-card/);
  assert.equal(listeners.length, 1);
  assert.equal(host.dataset.transitionId, 'T2');
  assert.equal(host.dataset.lowerState, '¹S₀');
  assert.equal(host.dataset.upperState, '³P₁');
  assert.equal(host.dataset.lowerMissing, 'false');
  assert.equal(host.dataset.upperMissing, 'false');

  listeners[0]({ transition: presentation('T7') });
  assert.equal(host.dataset.transitionId, 'T7');
  assert.equal(host.dataset.lowerState, '³P₂');
  assert.equal(host.dataset.upperState, '³S₁');

  listeners[0]({ transition: presentation('NS-65-F32') });
  assert.equal(host.dataset.transitionId, 'NS-65-F32');
  assert.equal(host.dataset.lowerState, '³P₀');
  assert.equal(host.dataset.upperState, '65³S₁');
  assert.equal(host.dataset.upperMissing, 'false');

  listeners[0]({ transition: presentation('NS-70-F32') });
  assert.equal(host.dataset.transitionId, 'NS-70-F32');
  assert.equal(host.dataset.upperState, '');
  assert.equal(host.dataset.upperMissing, 'true');
  assert.equal(host.dataset.lowerMissing, 'false');

  listeners[0]({ transition: null });
  assert.equal(host.dataset.transitionId, '');
  assert.equal(host.dataset.lowerState, '');
  assert.equal(host.dataset.upperState, '');
  assert.equal(host.dataset.lowerMissing, 'true');
  assert.equal(host.dataset.upperMissing, 'true');
  assert.equal(initAtlasHyperfine({ calculator, host: null }), false);
});
