import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CATALOG, RYDBERG_SERIES_TRANSITIONS } from '../../../src/catalog/catalog.js';
import { rydbergFLabel } from '../../../src/catalog/rydberg-series.js';
import { diagramSourceNumber } from '../../../src/features/references/diagram-references.js';
import {
  ATLAS_RC_DEFAULT_SELECTION,
  ATLAS_RYDBERG_CONVERGENCE_TITLE,
  buildAtlasRydbergPairs,
  buildAtlasRydbergPoints,
  computeAtlasRydbergLayout,
  normalizeRydbergSelection,
  renderAtlasRydbergConvergenceSVG,
  renderAtlasRydbergConvergenceSectionHTML,
  renderAtlasRydbergReadoutHTML,
  resolveRydbergSelectionFromState,
} from '../../../src/features/atlas/atlas-rydberg-convergence.js';

const seriesJson = JSON.parse(fs.readFileSync(new URL('../../../data/levels/rydberg/rydberg-series.json', import.meta.url), 'utf8'));
const hyperfineJson = JSON.parse(fs.readFileSync(new URL('../../../data/hyperfine.json', import.meta.url), 'utf8'));
const points = buildAtlasRydbergPoints();
const pairs = buildAtlasRydbergPairs(points);
const moduleSource = fs.readFileSync(new URL('../../../src/features/atlas/atlas-rydberg-convergence.js', import.meta.url), 'utf8');

test('all 144 Rydberg states (n = 29–100, two F′ branches) come from rydberg-series data', () => {
  assert.equal(points.length, 144);
  assert.equal(points.filter(point => point.Fp === 0.5).length, 72);
  assert.equal(points.filter(point => point.Fp === 1.5).length, 72);
  assert.deepEqual(
    [...new Set(points.map(point => point.n))],
    Array.from({ length: 72 }, (_, index) => 29 + index),
  );
  assert.equal(seriesJson.states.length, 144);
  assert.equal(CATALOG['rydberg-series'].states.length, 144);

  const ionHz = seriesJson.spectroscopy.ionCentroid_Hz;
  const byId = new Map(points.map(point => [point.id, point]));
  const transitionById = new Map(RYDBERG_SERIES_TRANSITIONS.map(transition => [transition.id, transition]));
  for (const raw of seriesJson.states) {
    const id = `NS-${raw.n}-F${raw.Fp * 2}2`;
    const point = byId.get(id);
    assert.ok(point, id);
    assert.equal(point.transitionId, id);
    assert.equal(point.n, raw.n);
    assert.equal(point.Fp, raw.Fp);
    assert.equal(point.FpLabel, rydbergFLabel(raw.Fp));
    assert.equal(point.nu, raw.nu);
    assert.equal(point.level_Hz, raw.level_Hz);
    assert.equal(point.binding_Hz, ionHz - raw.level_Hz);
    assert.equal(point.binding_GHz, (ionHz - raw.level_Hz) / 1e9);
    assert.ok(point.binding_Hz > 0, id);
    assert.equal(point.frequency_Hz, raw.frequency_Hz);
    assert.equal(point.frequency_THz, raw.frequency_Hz / 1e12);
    assert.equal(point.wavelength_nm, raw.wavelength_nm);
    assert.equal(point.dipole_ea0, raw.dipole_ea0);
    assert.equal(point.sourceStateId, raw.sourceStateId);
    assert.equal(point.originalSelection, raw.originalSelection);
    assert.equal(point.identityReview, raw.identityReview);
    assert.equal(point.numericalReview, raw.numericalReview);
    assert.equal(point.sourceId, seriesJson.sourceId);
    assert.equal(point.nuReference, seriesJson.nuReference);
    assert.deepEqual(point.conditions, {
      B_T: seriesJson.B_T,
      E_V_m: seriesJson.E_V_m,
      physicalUncertainty: null,
    });
    const transition = transitionById.get(id);
    assert.ok(transition, id);
    assert.equal(transition.n, raw.n);
    assert.equal(transition.Fp, raw.Fp);
    assert.equal(transition.nu, raw.nu);
    assert.equal(transition.frequency_Hz, raw.frequency_Hz);
    assert.equal(transition.wavelength_vac_nm, raw.wavelength_nm);
    assert.equal(transition.d_num, raw.dipole_ea0);
    assert.equal(point.branchLabel, transition.branchLabel);
    assert.ok((transition.branchLabel || '').length > 0, id);
  }
  assert.equal(Object.isFrozen(points), true);
  assert.equal(Object.isFrozen(points[0]), true);
  assert.throws(() => {
    buildAtlasRydbergPoints({
      transitions: RYDBERG_SERIES_TRANSITIONS.map(item => (item.id === 'NS-29-F12' ? { ...item, nu: item.nu + 1 } : item)),
    });
  }, /differs from its catalog presentation \(nu\)/);
  assert.throws(() => {
    buildAtlasRydbergPoints({ series: { ...seriesJson, spectroscopy: {} } });
  }, /ionCentroid_Hz/);
});

test('binding energies converge toward the ionization threshold and pair splittings come from level_Hz', () => {
  const ionHz = seriesJson.spectroscopy.ionCentroid_Hz;
  assert.equal(buildAtlasRydbergPairs(points).length, 72);
  for (const pair of pairs) {
    assert.ok(pair.f12 && pair.f32, String(pair.n));
    assert.equal(pair.f12.Fp, 0.5);
    assert.equal(pair.f32.Fp, 1.5);
    assert.equal(pair.deltaLevel_GHz, (pair.f32.level_Hz - pair.f12.level_Hz) / 1e9);
    assert.equal(pair.deltaNu, pair.f32.nu - pair.f12.nu);
    assert.ok(pair.deltaLevel_GHz > 0, String(pair.n));
  }

  const bindingMin = Math.min(...points.map(point => point.binding_GHz));
  const bindingMax = Math.max(...points.map(point => point.binding_GHz));
  const bindingMinPoint = points.find(point => point.binding_GHz === bindingMin);
  const bindingMaxPoint = points.find(point => point.binding_GHz === bindingMax);
  assert.equal(bindingMinPoint.id, 'NS-100-F32');
  assert.equal(bindingMaxPoint.id, 'NS-29-F12');
  assert.ok(Math.abs(bindingMin - 357.09494677775) < 1e-9);
  assert.ok(Math.abs(bindingMax - 5457.58016561575) < 1e-9);
  assert.equal(bindingMaxPoint.level_Hz, ionHz - bindingMax * 1e9);

  const deltas = pairs.map(pair => pair.deltaLevel_GHz);
  assert.ok(Math.min(...deltas) > 6.8 && Math.min(...deltas) < 6.9);
  assert.ok(Math.max(...deltas) > 11.6 && Math.max(...deltas) < 11.7);
  // The 65S pair splitting matches the saved zero-field 65S CSV splitting (within rounding of level_Hz).
  const pair65 = pairs.find(pair => pair.n === 65);
  assert.equal(pair65.deltaLevel_GHz, 11.51274656825);
  const csvSplittingMHz = Number(hyperfineJson.saved65S.csv.rows[0].splitting_F32_minus_F12_MHz);
  assert.ok(Math.abs(pair65.deltaLevel_GHz * 1000 - csvSplittingMHz) < 1e-3);
});

test('layout geometry and axis scales stay finite and in bounds for narrow, medium and wide widths', () => {
  for (const width of [296, 600, 900]) {
    const layout = computeAtlasRydbergLayout({ points, pairs, width });
    assert.equal(layout.width, width);
    assert.equal(layout.minN, 29);
    assert.equal(layout.maxN, 100);
    assert.equal(layout.bindingMax, 6000);
    assert.equal(layout.deltaMax, 12);
    assert.deepEqual(layout.bindingTicks.map(tick => tick.value), [0, 1000, 2000, 3000, 4000, 5000, 6000]);
    assert.deepEqual(layout.deltaTicks.map(tick => tick.value), [0, 4, 8, 12]);
    assert.deepEqual(layout.xTicks, [29, 40, 50, 60, 70, 80, 90, 100]);
    assert.deepEqual(layout.xTicks, computeAtlasRydbergLayout({ points, pairs, width: 640 }).xTicks);
    for (const point of points) {
      const x = layout.xForN(point.n);
      const y = layout.yForBinding(point.binding_GHz);
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
      assert.ok(x >= layout.left - 1e-9 && x <= layout.left + layout.plotWidth + 1e-9);
      assert.ok(y >= layout.mainTop - 1e-9 && y <= layout.mainBottom + 1e-9);
      assert.ok(point.binding_GHz <= layout.bindingMax);
    }
    for (const pair of pairs) {
      const y = layout.yForDelta(pair.deltaLevel_GHz);
      assert.ok(y >= layout.deltaTop - 1e-9 && y <= layout.deltaBottom + 1e-9);
    }
    // The ionization threshold sits at 0 binding energy, at the bottom of the main panel.
    assert.equal(layout.yForBinding(0), layout.mainBottom);
    assert.ok(layout.yForBinding(6000) < layout.yForBinding(1000));
    assert.ok(layout.yForBinding(1000) < layout.yForBinding(0));
    // Larger n → closer to the threshold (lower on the inverted axis); higher n → further right.
    assert.ok(layout.xForN(100) > layout.xForN(29));
    assert.ok(layout.yForBinding(357.09494677775) > layout.yForBinding(5457.58016561575));
    assert.ok(layout.mainBottom < layout.deltaTitleY && layout.deltaTitleY < layout.deltaTop);
    assert.ok(layout.deltaBottom < layout.xAxisTitleY && layout.xAxisTitleY < layout.height);
    assert.ok(layout.dotRadius > 0 && layout.ringRadius > layout.dotRadius);
  }
  const narrow = computeAtlasRydbergLayout({ points, pairs, width: 296 });
  const wide = computeAtlasRydbergLayout({ points, pairs, width: 900 });
  assert.ok(narrow.height < wide.height);
  assert.ok(wide.xForN(100) - wide.xForN(29) > narrow.xForN(100) - narrow.xForN(29));
});

test('SVG draws 144 state points, both F′ branches, the ionization threshold and selection guides', () => {
  const selected = { n: 50, Fp: 0.5 };
  const layout = computeAtlasRydbergLayout({ points, pairs, width: 640 });
  const svg = renderAtlasRydbergConvergenceSVG({ points, pairs, selected, inspectedN: 80, layout });
  const ionHz = seriesJson.spectroscopy.ionCentroid_Hz;
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes('aria-labelledby="atlasRcSvgTitle atlasRcSvgDesc"'));
  assert.ok(svg.includes(`data-point-count="144"`));
  assert.ok(svg.includes(`data-width="640"`));
  assert.ok(svg.includes('<title id="atlasRcSvgTitle">¹⁷¹Yb 里德堡系列收敛图（29S–100S，144 个态）</title>'));
  assert.ok(svg.includes('共 144 个态全部绘出'));
  assert.ok(!svg.includes('NaN') && !svg.includes('undefined'));

  const dotMatches = [...svg.matchAll(/<circle class="([^"]*atlas-rc-dot--[^"]*)" data-point-id="([^"]+)" data-n="(\d+)" data-fp="([^"]+)"/g)];
  assert.equal(dotMatches.length, 144);
  assert.equal(dotMatches.filter(match => match[1].includes('atlas-rc-dot--f12')).length, 72);
  assert.equal(dotMatches.filter(match => match[1].includes('atlas-rc-dot--f32')).length, 72);
  assert.equal(dotMatches.filter(match => match[4] === '0.5').length, 72);
  assert.equal(dotMatches.filter(match => match[4] === '1.5').length, 72);
  assert.deepEqual([...new Set(dotMatches.map(match => match[2]))].length, 144);
  assert.equal((svg.match(/data-selected-n="true"/g) || []).length, 2);
  assert.equal((svg.match(/data-selected-branch="true"/g) || []).length, 1);
  const selectedDots = dotMatches.filter(match => match[1].includes('is-selected-n'));
  assert.equal(selectedDots.length, 2);
  assert.deepEqual(selectedDots.map(match => match[3]), ['50', '50']);
  const activeDots = dotMatches.filter(match => match[1].includes('is-selected-branch'));
  assert.equal(activeDots.length, 1);
  assert.equal(activeDots[0][4], '0.5');

  assert.ok(svg.includes(`class="atlas-rc-limit-line" data-limit-hz="${ionHz}"`));
  assert.ok(svg.includes('电离极限 E_ion/h（束缚能 = 0）'));
  assert.equal((svg.match(/class="atlas-rc-line atlas-rc-line--/g) || []).length, 2);
  assert.equal((svg.match(/class="atlas-rc-delta-dot[ "]/g) || []).length, 72);
  assert.ok(svg.includes('class="atlas-rc-delta-line"'));
  assert.ok(svg.includes('<g class="atlas-rc-selection" data-selected-n="50" data-selected-fp="0.5">'));
  assert.ok(svg.includes('当前 n = 50 · F′ = 1/2'));
  assert.equal((svg.match(/class="atlas-rc-select-ring atlas-rc-select-ring--/g) || []).length, 2);
  assert.equal((svg.match(/class="atlas-rc-select-ring[^"]*is-active-branch/g) || []).length, 1);
  assert.ok(svg.includes('<g class="atlas-rc-hover is-visible" data-inspected-n="80">'));
  assert.ok(svg.includes('class="atlas-rc-hover-line" data-inspected-n="80"'));
  assert.equal((svg.match(/class="atlas-rc-hover-ring atlas-rc-hover-ring--/g) || []).length, 2);
  assert.ok(svg.includes('当前读数 n = 80'));
  // No lower-case delta, quantum-defect label or fitted parameter appears in the figure.
  assert.ok(!svg.includes('δ'));
  assert.ok(!svg.includes('量子亏损'));
});

test('readout shows n, F′, ν, THz, nm, dipole and source/review fields for hovered and selected n', () => {
  const selected = { n: 65, Fp: 1.5 };
  const current = renderAtlasRydbergReadoutHTML({ points, pairs, selected, inspectedN: 65 });
  assert.ok(current.includes('data-role="readout-title">读数 · n = 65</h3>'));
  assert.ok(current.includes('data-role="readout-tag">当前选择</span>'));
  assert.ok(!current.includes('data-rc-reset'));
  assert.ok(current.includes('id="atlasRcReadoutHint"'));
  assert.ok(current.includes('role="status" aria-live="polite"'));
  assert.ok(current.includes('两支能级差 ΔE/h = (E(F′=3/2) − E(F′=1/2))/h = 11.513 GHz'));
  assert.equal((current.match(/class="atlas-rc-branch /g) || []).length, 2);
  assert.equal((current.match(/data-selected-branch="true"/g) || []).length, 1);
  assert.equal((current.match(/data-selected-branch="false"/g) || []).length, 1);
  assert.equal((current.match(/>当前所选分支<\/span>/g) || []).length, 1);
  assert.ok(current.includes('class="atlas-rc-branch atlas-rc-branch--f32 is-selected-branch" data-fp="1.5" data-selected-branch="true"'));

  for (const point of points.filter(item => item.n === 65)) {
    assert.ok(current.includes(point.sourceStateId));
    assert.ok(current.includes(point.originalSelection));
    assert.ok(current.includes(point.identityReview));
    assert.ok(current.includes(point.numericalReview));
    assert.ok(current.includes(point.sourceId));
    assert.ok(current.includes(`${point.frequency_THz.toFixed(6)} THz`));
    assert.ok(current.includes(`${point.wavelength_nm.toFixed(6)} nm`));
    assert.ok(current.includes(`${point.dipole_ea0.toExponential(6)} ea₀`));
    assert.ok(current.includes(`${point.binding_GHz.toFixed(1)} GHz`));
    assert.ok(current.includes(String(point.nu)));
    assert.ok(current.includes(point.branchLabel));
  }
  for (const field of ['nu', 'frequency', 'wavelength', 'dipole', 'binding', 'sourceStateId', 'originalSelection', 'identityReview', 'numericalReview', 'source', 'delta']) {
    assert.equal((current.match(new RegExp(`data-field="${field}"`, 'g')) || []).length >= 1, true, field);
  }
  assert.ok(current.includes(`href="#diagram-source-${seriesJson.sourceId}"`));
  assert.ok(current.includes(`[${diagramSourceNumber(seriesJson.sourceId)}]`));

  const inspected = renderAtlasRydbergReadoutHTML({ points, pairs, selected, inspectedN: 50 });
  assert.ok(inspected.includes('data-role="readout-title">读数 · n = 50</h3>'));
  assert.ok(inspected.includes('data-role="readout-tag">悬停 / 键盘读数</span>'));
  assert.ok(inspected.includes('data-rc-reset>回到当前选择 n = 65</button>'));
  assert.ok(inspected.includes('当前分支选择仍为 n = 65 · F′ = 3/2；图中选中高亮不随读数移动。'));
  assert.ok(inspected.includes('读数 n = 50：'));
  assert.ok(!inspected.includes('data-selected-branch="true"'));
  assert.equal((inspected.match(/data-selected-branch="false"/g) || []).length, 2);
  const pair50 = pairs.find(pair => pair.n === 50);
  assert.ok(inspected.includes(`${pair50.f12.frequency_THz.toFixed(6)} THz`));
  assert.ok(inspected.includes(`${pair50.f32.frequency_THz.toFixed(6)} THz`));
  assert.ok(inspected.includes(pair50.f12.sourceStateId));
  assert.ok(inspected.includes(pair50.f32.numericalReview));

  const swapped = renderAtlasRydbergReadoutHTML({ points, pairs, selected: { n: 50, Fp: 0.5 }, inspectedN: 50 });
  assert.equal((swapped.match(/data-selected-branch="true"/g) || []).length, 1);
  assert.ok(swapped.includes('data-fp="0.5" data-selected-branch="true"'));
  assert.ok(swapped.includes('当前所选分支'));
});

test('selection resolves from Rydberg calculator state, normalizes fallbacks and ignores non-Rydberg transitions', () => {
  assert.deepEqual(resolveRydbergSelectionFromState({ transition: { id: 'NS-50-F12', n: 50, Fp: 0.5 } }, { points }), {
    n: 50, Fp: 0.5, transitionId: 'NS-50-F12',
  });
  assert.deepEqual(resolveRydbergSelectionFromState({ transition: { id: 'NS-100-F32', n: 100, Fp: 1.5 } }, { points }), {
    n: 100, Fp: 1.5, transitionId: 'NS-100-F32',
  });
  assert.equal(resolveRydbergSelectionFromState({ transition: { id: 'T2', n: 65, Fp: 1.5 } }, { points }), null);
  assert.equal(resolveRydbergSelectionFromState({ transition: { id: 'NS-50-F12', n: 51, Fp: 0.5 } }, { points }), null);
  assert.equal(resolveRydbergSelectionFromState({ transition: { id: 'NS-101-F12', n: 101, Fp: 0.5 } }, { points }), null);
  assert.equal(resolveRydbergSelectionFromState({ transition: null }, { points }), null);
  assert.equal(resolveRydbergSelectionFromState(null, { points }), null);

  assert.deepEqual(normalizeRydbergSelection({ n: 80, Fp: 1.5 }, points), {
    n: 80, Fp: 1.5, transitionId: 'NS-80-F32',
  });
  assert.deepEqual(normalizeRydbergSelection({ n: 80, Fp: 9 }, points), {
    n: 80, Fp: 0.5, transitionId: 'NS-80-F12',
  });
  assert.deepEqual(normalizeRydbergSelection({ n: 999, Fp: 1.5 }, points), {
    n: 65, Fp: 1.5, transitionId: 'NS-65-F32',
  });
  assert.deepEqual(normalizeRydbergSelection(null, points), {
    n: ATLAS_RC_DEFAULT_SELECTION.n,
    Fp: ATLAS_RC_DEFAULT_SELECTION.Fp,
    transitionId: 'NS-65-F32',
  });
});

test('section shell carries legend, caption, source and threshold basis without unverified quantum defects', () => {
  const html = renderAtlasRydbergConvergenceSectionHTML({ points, pairs, selected: { n: 65, Fp: 1.5 }, width: 900 });
  const ionHz = seriesJson.spectroscopy.ionCentroid_Hz;
  assert.ok(html.includes(`<h2 id="atlasRydbergConvergenceTitle" class="atlas-rc-title">${ATLAS_RYDBERG_CONVERGENCE_TITLE}</h2>`));
  assert.equal((html.match(/data-legend="/g) || []).length, 5);
  assert.ok(html.includes('F′ = 1/2 · 实线 + 实心圆点'));
  assert.ok(html.includes('F′ = 3/2 · 虚线 + 空心圆环'));
  assert.ok(html.includes('电离极限（束缚能 = 0）'));
  assert.ok(html.includes('当前选择 n（两个 F′ 点同时强调）'));
  assert.ok(html.includes('副图：两支能级差 ΔE/h'));
  assert.ok(html.includes('id="atlasRcChart"'));
  assert.ok(html.includes('id="atlasRcReadout" tabindex="0" role="region"'));
  assert.ok(html.includes('29S–100S'));
  assert.ok(html.includes('144 个态'));
  assert.ok(html.includes('零场光谱'));
  assert.ok(html.includes('B_T = 0'));
  assert.ok(html.includes('E_V_m = 0'));
  assert.ok(html.includes(seriesJson.nuReference));
  assert.ok(html.includes(seriesJson.sourceId));
  assert.ok(html.includes(`href="#diagram-source-${seriesJson.sourceId}"`));
  assert.ok(html.includes(`[${diagramSourceNumber(seriesJson.sourceId)}]`));
  assert.ok(html.includes('physicalUncertainty: null'));
  assert.ok(html.includes(`spectroscopy.ionCentroid_Hz = ${ionHz} Hz`));
  assert.ok(html.includes(`E_ion/h = ${ionHz / 1e9} GHz`));
  assert.ok(html.includes('0–6000 GHz'));
  assert.ok(html.includes('0–12 GHz'));
  assert.ok(html.includes('副图用成对 level_Hz 直接相减'));
  assert.ok(html.includes('未绘制拟合曲线、未推算额外参数，因此不绘制残差'));

  const wikiDerivationLink = 'href="#wikiQuantumDefect" data-selection-link';
  assert.ok(html.includes(wikiDerivationLink));
  const combined = `${html.replace(wikiDerivationLink, '')}\n${moduleSource.replace(wikiDerivationLink, '')}`;
  assert.ok(!combined.includes('δ'));
  assert.ok(!/量子亏损/.test(combined));
  assert.ok(!/quantum.?defect/i.test(combined));
  assert.ok(!combined.includes('QUANTUM_DEFECTS'));
  assert.ok(!combined.includes('4.2721'));
  assert.ok(!combined.includes('3.9535'));
  assert.ok(!combined.includes('2.523'));
});
