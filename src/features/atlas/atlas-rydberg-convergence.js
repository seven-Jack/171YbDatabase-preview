import { CATALOG, RYDBERG_SERIES_TRANSITIONS } from '../../catalog/catalog.js';
import { rydbergFLabel } from '../../catalog/rydberg-series.js';
import { renderDiagramSourceMarks } from '../references/diagram-references.js';
import { escapeHTML } from '../references/source-panel.js';

export const ATLAS_RYDBERG_CONVERGENCE_TITLE = '里德堡系列收敛图';
export const ATLAS_RC_DEFAULT_SELECTION = Object.freeze({ n: 65, Fp: 1.5 });

const FALLBACK_SERIES = CATALOG['rydberg-series'];

const BRANCHES = Object.freeze([
  Object.freeze({ Fp: 0.5, key: 'f12', label: 'F′ = 1/2', className: 'atlas-rc-branch--f12' }),
  Object.freeze({ Fp: 1.5, key: 'f32', label: 'F′ = 3/2', className: 'atlas-rc-branch--f32' }),
]);

const finite = value => typeof value === 'number' && Number.isFinite(value);
const round2 = value => Number(value.toFixed(2));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatRaw = value => (finite(value) ? String(value) : '缺失');
const formatFixed = (value, digits) => (finite(value) ? value.toFixed(digits) : '缺失');
const formatExponential = value => (finite(value) ? value.toExponential(6) : '缺失');
const branchFor = Fp => BRANCHES.find(branch => branch.Fp === Fp) || BRANCHES[0];

/**
 * Build the 144 plotted states (n = 29–100 × F′ = 1/2, 3/2) from the catalog's
 * rydberg-series projection. Every physics value comes from data/rydberg-series.json
 * via CATALOG; the view layer computes only the derived binding energy relative to
 * the catalog's ionization threshold.
 */
export function buildAtlasRydbergPoints({
  series = FALLBACK_SERIES,
  transitions = RYDBERG_SERIES_TRANSITIONS,
} = {}) {
  const spectroscopy = series?.spectroscopy || {};
  const ionHz = spectroscopy.ionCentroid_Hz;
  if (!finite(ionHz)) throw new Error('rydberg-series spectroscopy.ionCentroid_Hz is missing');
  const transitionById = new Map(transitions.map(transition => [transition.id, transition]));
  const points = series.states.map(state => {
    const id = `NS-${state.n}-F${state.Fp * 2}2`;
    const transition = transitionById.get(id);
    if (transition) {
      for (const [stateKey, transitionKey] of [
        ['n', 'n'], ['Fp', 'Fp'], ['nu', 'nu'],
        ['frequency_Hz', 'frequency_Hz'], ['wavelength_nm', 'wavelength_vac_nm'], ['dipole_ea0', 'd_num'],
      ]) {
        if (transition[transitionKey] !== state[stateKey]) {
          throw new Error(`Rydberg state ${id} differs from its catalog presentation (${stateKey})`);
        }
      }
    }
    for (const key of ['nu', 'level_Hz', 'frequency_Hz', 'wavelength_nm', 'dipole_ea0']) {
      if (!finite(state[key])) throw new Error(`Rydberg state ${id} has a non-finite ${key}`);
    }
    return Object.freeze({
      id,
      transitionId: id,
      n: state.n,
      Fp: state.Fp,
      FpLabel: rydbergFLabel(state.Fp),
      nu: state.nu,
      level_Hz: state.level_Hz,
      binding_Hz: ionHz - state.level_Hz,
      binding_GHz: (ionHz - state.level_Hz) / 1e9,
      frequency_Hz: state.frequency_Hz,
      frequency_THz: state.frequency_Hz / 1e12,
      wavelength_nm: state.wavelength_nm,
      dipole_ea0: state.dipole_ea0,
      sourceStateId: state.sourceStateId,
      originalSelection: state.originalSelection,
      identityReview: state.identityReview,
      numericalReview: state.numericalReview,
      sourceId: series.sourceId,
      nuReference: series.nuReference,
      branchLabel: transition?.branchLabel || '',
      conditions: Object.freeze({
        B_T: series.B_T,
        E_V_m: series.E_V_m,
        physicalUncertainty: series.physicalUncertainty ?? null,
      }),
    });
  }).sort((left, right) => left.n - right.n || left.Fp - right.Fp);
  return Object.freeze(points);
}

/** Pair the two F′ branches at each n and derive their level splitting from level_Hz. */
export function buildAtlasRydbergPairs(points = buildAtlasRydbergPoints()) {
  const byN = Map.groupBy(points, point => point.n);
  const pairs = [...byN.entries()]
    .sort(([left], [right]) => left - right)
    .map(([n, group]) => {
      const f12 = group.find(point => point.Fp === 0.5) || null;
      const f32 = group.find(point => point.Fp === 1.5) || null;
      return Object.freeze({
        n,
        f12,
        f32,
        deltaLevel_GHz: f12 && f32 ? (f32.level_Hz - f12.level_Hz) / 1e9 : null,
        deltaNu: f12 && f32 ? f32.nu - f12.nu : null,
      });
    });
  return Object.freeze(pairs);
}

function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / power;
  const nice = [1, 2, 2.5, 4, 5, 10].find(candidate => norm <= candidate + 1e-12) || 10;
  return nice * power;
}

function buildTicks(maxValue, targetIntervals) {
  const safeMax = finite(maxValue) && maxValue > 0 ? maxValue : 1;
  const step = niceStep(safeMax / targetIntervals);
  const top = Number((Math.ceil(safeMax / step - 1e-9) * step).toFixed(10));
  const ticks = [];
  for (let value = 0; value <= top + step * 1e-9; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  return { step, max: top, ticks };
}

function nTicks(minN, maxN) {
  const ticks = [minN];
  for (let n = Math.ceil((minN + 4) / 10) * 10; n < maxN; n += 10) ticks.push(n);
  if (maxN !== minN) ticks.push(maxN);
  return ticks;
}

/**
 * Pure geometry for the plot, shared by the SVG renderer and the DOM hover overlay.
 * Coordinates are in SVG viewBox units; the caller renders the viewBox at the chart's
 * measured CSS width so tick labels stay at their intended pixel size on every viewport.
 */
export function computeAtlasRydbergLayout({
  points = buildAtlasRydbergPoints(),
  pairs = buildAtlasRydbergPairs(points),
  width = 640,
} = {}) {
  const safeWidth = Math.max(260, Math.round(finite(width) ? width : 640));
  const left = 54;
  const right = 14;
  const plotWidth = Math.max(140, safeWidth - left - right);
  const mainTop = 26;
  const mainHeight = safeWidth < 380 ? 190 : 224;
  const mainBottom = mainTop + mainHeight;
  const deltaTitleY = mainBottom + 22;
  const deltaTop = mainBottom + 32;
  const deltaHeight = safeWidth < 380 ? 46 : 56;
  const deltaBottom = deltaTop + deltaHeight;
  const tickLabelY = deltaBottom + 14;
  const xAxisTitleY = deltaBottom + 30;
  const height = xAxisTitleY + 8;

  const ns = points.map(point => point.n);
  const minN = Math.min(...ns);
  const maxN = Math.max(...ns);
  const bindings = points.map(point => point.binding_GHz).filter(finite);
  const deltas = pairs.map(pair => pair.deltaLevel_GHz).filter(finite);
  const bindingScale = buildTicks(Math.max(...bindings, 0), 6);
  const deltaScale = buildTicks(Math.max(...deltas, 0), 3);

  const xForN = n => left + ((n - minN) / Math.max(1, maxN - minN)) * plotWidth;
  const yForBinding = value => mainBottom - (value / bindingScale.max) * mainHeight;
  const yForDelta = value => deltaBottom - (value / deltaScale.max) * deltaHeight;
  const markerScale = clamp(plotWidth / 520, 0.55, 1);

  return Object.freeze({
    width: safeWidth,
    height,
    left,
    right,
    plotWidth,
    mainTop,
    mainHeight,
    mainBottom,
    deltaTitleY,
    deltaTop,
    deltaHeight,
    deltaBottom,
    tickLabelY,
    xAxisTitleY,
    minN,
    maxN,
    bindingMax: bindingScale.max,
    deltaMax: deltaScale.max,
    bindingTicks: Object.freeze(bindingScale.ticks.map(value => Object.freeze({
      value, y: yForBinding(value), label: formatRaw(value),
    }))),
    deltaTicks: Object.freeze(deltaScale.ticks.map(value => Object.freeze({
      value, y: yForDelta(value), label: formatRaw(value),
    }))),
    xTicks: Object.freeze(nTicks(minN, maxN)),
    markerScale,
    dotRadius: 2.4 * markerScale,
    ringRadius: 3.9 * markerScale,
    xForN,
    yForBinding,
    yForDelta,
  });
}

export function normalizeRydbergSelection(selected, points = buildAtlasRydbergPoints()) {
  if (selected && finite(selected.n) && finite(selected.Fp)) {
    const exact = points.find(point => point.n === selected.n && point.Fp === selected.Fp);
    const sameN = exact || points.find(point => point.n === selected.n);
    if (sameN) return { n: sameN.n, Fp: sameN.Fp, transitionId: sameN.transitionId };
  }
  const fallback = points.find(point => point.n === ATLAS_RC_DEFAULT_SELECTION.n && point.Fp === ATLAS_RC_DEFAULT_SELECTION.Fp)
    || points[0];
  return fallback
    ? { n: fallback.n, Fp: fallback.Fp, transitionId: fallback.transitionId }
    : { n: null, Fp: null, transitionId: '' };
}

/** Only a real Rydberg-series transition selects an n/F′ branch in this figure. */
export function resolveRydbergSelectionFromState(state, { points = buildAtlasRydbergPoints() } = {}) {
  const transition = state?.transition || null;
  if (!transition) return null;
  const known = points.some(point => point.transitionId === transition.id && point.n === transition.n && point.Fp === transition.Fp);
  if (!known) return null;
  return { n: transition.n, Fp: transition.Fp, transitionId: transition.id };
}

function renderLegendHTML() {
  const items = [
    {
      key: 'f12',
      label: 'F′ = 1/2 · 实线 + 实心圆点',
      swatch: '<svg class="atlas-rc-legend-swatch" viewBox="0 0 38 14" aria-hidden="true" focusable="false"><line class="atlas-rc-legend-line--f12" x1="2" y1="7" x2="36" y2="7"></line><circle class="atlas-rc-legend-dot--f12" cx="19" cy="7" r="3.4"></circle></svg>',
    },
    {
      key: 'f32',
      label: 'F′ = 3/2 · 虚线 + 空心圆环',
      swatch: '<svg class="atlas-rc-legend-swatch" viewBox="0 0 38 14" aria-hidden="true" focusable="false"><line class="atlas-rc-legend-line--f32" x1="2" y1="7" x2="36" y2="7"></line><circle class="atlas-rc-legend-dot--f32" cx="19" cy="7" r="4.2"></circle></svg>',
    },
    {
      key: 'limit',
      label: '电离极限（束缚能 = 0）',
      swatch: '<svg class="atlas-rc-legend-swatch" viewBox="0 0 38 14" aria-hidden="true" focusable="false"><line class="atlas-rc-legend-limit" x1="2" y1="7" x2="36" y2="7"></line></svg>',
    },
    {
      key: 'selection',
      label: '当前选择 n（两个 F′ 点同时强调）',
      swatch: '<svg class="atlas-rc-legend-swatch" viewBox="0 0 38 14" aria-hidden="true" focusable="false"><rect class="atlas-rc-legend-band" x="13" y="1" width="12" height="12"></rect><line class="atlas-rc-legend-select" x1="19" y1="1" x2="19" y2="13"></line></svg>',
    },
    {
      key: 'delta',
      label: '副图：两支能级差 ΔE/h',
      swatch: '<svg class="atlas-rc-legend-swatch" viewBox="0 0 38 14" aria-hidden="true" focusable="false"><line class="atlas-rc-legend-delta" x1="2" y1="7" x2="36" y2="7"></line><circle class="atlas-rc-legend-delta-dot" cx="19" cy="7" r="2.2"></circle></svg>',
    },
  ];
  return `<ul class="atlas-rc-legend" aria-label="里德堡收敛图图例">${items.map(item =>
    `<li class="atlas-rc-legend-item" data-legend="${item.key}">${item.swatch}<span>${escapeHTML(item.label)}</span></li>`).join('')}</ul>`;
}

function seriesPath(points, layout, yFor) {
  return points
    .slice()
    .sort((left, right) => left.n - right.n)
    .map((point, index) => `${index ? 'L' : 'M'}${round2(layout.xForN(point.n))} ${round2(yFor(point))}`)
    .join(' ');
}

function pointY(point, layout) {
  return layout.yForBinding(point.binding_GHz);
}

function pairY(pair, layout) {
  return layout.yForDelta(pair.deltaLevel_GHz);
}

/**
 * Render the complete SVG: the binding-energy convergence plot (all 144 states),
 * the ionization threshold line, the branch-splitting strip and the selected/hover guides.
 */
export function renderAtlasRydbergConvergenceSVG({
  points = buildAtlasRydbergPoints(),
  pairs = buildAtlasRydbergPairs(points),
  selected = ATLAS_RC_DEFAULT_SELECTION,
  inspectedN = null,
  width = 640,
  layout = null,
  series = FALLBACK_SERIES,
} = {}) {
  const geometry = layout || computeAtlasRydbergLayout({points, pairs, width});
  const selection = normalizeRydbergSelection(selected, points);
  const pairNs = new Set(pairs.map(pair => pair.n));
  const inspected = finite(inspectedN) && pairNs.has(inspectedN) ? inspectedN : selection.n;
  const ionHz = series.spectroscopy.ionCentroid_Hz;
  const esc = value => escapeHTML(String(value ?? ''));
  const selectedPoints = points.filter(point => point.n === selection.n);
  const inspectedPoints = points.filter(point => point.n === inspected);
  const selectedPair = pairs.find(pair => pair.n === selection.n) || null;
  const inspectedPair = pairs.find(pair => pair.n === inspected) || null;
  const selectionBandWidth = Math.max(6, Math.min(16, (geometry.plotWidth / Math.max(1, geometry.maxN - geometry.minN)) * 0.8));
  const selectionX = geometry.xForN(selection.n);
  const inspectedX = geometry.xForN(inspected);

  const gridParts = [];
  for (const tick of geometry.bindingTicks) {
    gridParts.push(`<line class="atlas-rc-grid" x1="${geometry.left}" y1="${round2(tick.y)}" x2="${geometry.left + geometry.plotWidth}" y2="${round2(tick.y)}"></line>`);
    gridParts.push(`<text class="atlas-rc-tick-label" x="${geometry.left - 7}" y="${round2(tick.y + 3.5)}" text-anchor="end">${esc(tick.label)}</text>`);
  }
  for (const tick of geometry.deltaTicks) {
    gridParts.push(`<line class="atlas-rc-grid" x1="${geometry.left}" y1="${round2(tick.y)}" x2="${geometry.left + geometry.plotWidth}" y2="${round2(tick.y)}"></line>`);
    gridParts.push(`<text class="atlas-rc-tick-label" x="${geometry.left - 7}" y="${round2(tick.y + 3.5)}" text-anchor="end">${esc(tick.label)}</text>`);
  }
  for (const n of geometry.xTicks) {
    const x = round2(geometry.xForN(n));
    gridParts.push(`<line class="atlas-rc-grid" x1="${x}" y1="${geometry.mainTop}" x2="${x}" y2="${geometry.mainBottom}"></line>`);
    gridParts.push(`<line class="atlas-rc-grid" x1="${x}" y1="${geometry.deltaTop}" x2="${x}" y2="${geometry.deltaBottom}"></line>`);
    gridParts.push(`<text class="atlas-rc-tick-label" x="${x}" y="${geometry.tickLabelY}" text-anchor="middle">${esc(n)}</text>`);
  }

  const seriesParts = BRANCHES.map(branch => {
    const branchPoints = points.filter(point => point.Fp === branch.Fp);
    const path = seriesPath(branchPoints, geometry, point => pointY(point, geometry));
    const dots = branchPoints.map(point => {
      const x = round2(geometry.xForN(point.n));
      const y = round2(pointY(point, geometry));
      const isSelectedN = point.n === selection.n;
      const isSelectedBranch = isSelectedN && point.Fp === selection.Fp;
      const classes = ['atlas-rc-dot', `atlas-rc-dot--${branch.key}`];
      if (isSelectedN) classes.push('is-selected-n');
      if (isSelectedBranch) classes.push('is-selected-branch');
      const radius = branch.Fp === 0.5 ? geometry.dotRadius : geometry.ringRadius;
      return `<circle class="${classes.join(' ')}" data-point-id="${esc(point.id)}" data-n="${point.n}" data-fp="${point.Fp}" cx="${x}" cy="${y}" r="${round2(radius)}"${isSelectedN ? ' data-selected-n="true"' : ''}${isSelectedBranch ? ' data-selected-branch="true"' : ''}></circle>`;
    }).join('');
    return `<g class="atlas-rc-series atlas-rc-series--${branch.key}" data-fp="${branch.Fp}"><path class="atlas-rc-line atlas-rc-line--${branch.key}" d="${path}"></path>${dots}</g>`;
  }).join('');

  const deltaPath = pairs
    .filter(pair => finite(pair.deltaLevel_GHz))
    .map((pair, index) => `${index ? 'L' : 'M'}${round2(geometry.xForN(pair.n))} ${round2(pairY(pair, geometry))}`)
    .join(' ');
  const deltaDots = pairs
    .filter(pair => finite(pair.deltaLevel_GHz))
    .map(pair => `<circle class="atlas-rc-delta-dot${pair.n === selection.n ? ' is-selected-n' : ''}" data-n="${pair.n}" cx="${round2(geometry.xForN(pair.n))}" cy="${round2(pairY(pair, geometry))}" r="${round2(1.9 * geometry.markerScale)}"></circle>`)
    .join('');

  const selectionMarkers = selectedPoints.map(point => {
    const x = round2(geometry.xForN(point.n));
    const y = round2(pointY(point, geometry));
    const branch = branchFor(point.Fp);
    const active = point.Fp === selection.Fp;
    return `<circle class="atlas-rc-select-ring atlas-rc-select-ring--${branch.key}${active ? ' is-active-branch' : ''}" data-fp="${point.Fp}" cx="${x}" cy="${y}" r="${active ? 7.2 : 5.6}"></circle>${active
      ? `<circle class="atlas-rc-select-core atlas-rc-select-core--${branch.key}" cx="${x}" cy="${y}" r="3.2"></circle>`
      : ''}`;
  }).join('');
  const selectionDelta = selectedPair && finite(selectedPair.deltaLevel_GHz)
    ? `<circle class="atlas-rc-select-delta" cx="${round2(geometry.xForN(selectedPair.n))}" cy="${round2(pairY(selectedPair, geometry))}" r="4.2"></circle>`
    : '';

  const hoverRings = inspectedPoints.map(point => {
    const branch = branchFor(point.Fp);
    return `<circle class="atlas-rc-hover-ring atlas-rc-hover-ring--${branch.key}" data-fp="${point.Fp}" cx="${round2(geometry.xForN(point.n))}" cy="${round2(pointY(point, geometry))}" r="${round2(branch.Fp === 0.5 ? 5.4 : 7.2)}"></circle>`;
  }).join('');
  const hoverDelta = inspectedPair && finite(inspectedPair.deltaLevel_GHz)
    ? `<circle class="atlas-rc-hover-delta" cx="${round2(geometry.xForN(inspectedPair.n))}" cy="${round2(pairY(inspectedPair, geometry))}" r="3.6"></circle>`
    : '';
  const hoverBandWidth = Math.max(5, Math.min(14, (geometry.plotWidth / Math.max(1, geometry.maxN - geometry.minN)) * 0.7));

  const desc = `横轴为主量子数 n（${geometry.minN}–${geometry.maxN}），主图纵轴为相对电离阈值 E_ion/h 的束缚能（GHz，0 为电离极限），副图为两支能级差 ΔE/h（GHz）。蓝色实线与实心圆点表示 F′=1/2，琥珀色虚线与空心圆环表示 F′=3/2，共 ${points.length} 个态全部绘出。当前选择 n = ${selection.n}，F′ = ${rydbergFLabel(selection.Fp)}${inspected !== selection.n ? `；当前读数 n = ${inspected}` : ''}。`;

  return `<svg class="atlas-rc-svg" viewBox="0 0 ${geometry.width} ${geometry.height}" role="img" aria-labelledby="atlasRcSvgTitle atlasRcSvgDesc" focusable="false" data-width="${geometry.width}" data-point-count="${points.length}">
    <title id="atlasRcSvgTitle">¹⁷¹Yb 里德堡系列收敛图（${geometry.minN}S–${geometry.maxN}S，${points.length} 个态）</title>
    <desc id="atlasRcSvgDesc">${esc(desc)}</desc>
    <rect class="atlas-rc-plot-bg" x="${geometry.left}" y="${geometry.mainTop}" width="${geometry.plotWidth}" height="${geometry.mainHeight}" rx="4"></rect>
    <rect class="atlas-rc-plot-bg" x="${geometry.left}" y="${geometry.deltaTop}" width="${geometry.plotWidth}" height="${geometry.deltaHeight}" rx="4"></rect>
    <g class="atlas-rc-grid-layer">${gridParts.join('')}</g>
    <text class="atlas-rc-axis-title" x="${geometry.left}" y="13">束缚能 (E_ion − E_n)/h / GHz</text>
    <text class="atlas-rc-delta-title" x="${geometry.left}" y="${geometry.deltaTitleY}">两支能级差 ΔE/h / GHz</text>
    <line class="atlas-rc-select-band" x1="${round2(selectionX - selectionBandWidth / 2)}" y1="${geometry.mainTop}" x2="${round2(selectionX + selectionBandWidth / 2)}" y2="${geometry.deltaBottom}" stroke-width="${round2(selectionBandWidth)}"></line>
    <line class="atlas-rc-select-line" x1="${round2(selectionX)}" y1="${geometry.mainTop}" x2="${round2(selectionX)}" y2="${geometry.deltaBottom}"></line>
    <line class="atlas-rc-limit-line" data-limit-hz="${esc(ionHz)}" x1="${geometry.left}" y1="${geometry.mainBottom}" x2="${geometry.left + geometry.plotWidth}" y2="${geometry.mainBottom}"></line>
    <text class="atlas-rc-limit-label" x="${geometry.left + 4}" y="${geometry.mainBottom - 6}">电离极限 E_ion/h（束缚能 = 0）</text>
    ${seriesParts}
    <path class="atlas-rc-delta-line" d="${deltaPath}"></path>
    <g class="atlas-rc-delta-dots">${deltaDots}</g>
    <g class="atlas-rc-selection" data-selected-n="${selection.n}" data-selected-fp="${selection.Fp}">
      ${selectionMarkers}${selectionDelta}
      <text class="atlas-rc-select-label" x="${geometry.left + geometry.plotWidth - 4}" y="${geometry.mainTop + 13}" text-anchor="end">当前 n = ${selection.n} · F′ = ${rydbergFLabel(selection.Fp)}</text>
    </g>
    <g class="atlas-rc-hover is-visible" data-inspected-n="${inspected}">
      <line class="atlas-rc-hover-band" x1="${round2(inspectedX - hoverBandWidth / 2)}" y1="${geometry.mainTop}" x2="${round2(inspectedX + hoverBandWidth / 2)}" y2="${geometry.deltaBottom}" stroke-width="${round2(hoverBandWidth)}"></line>
      <line class="atlas-rc-hover-line" data-inspected-n="${inspected}" x1="${round2(inspectedX)}" y1="${geometry.mainTop}" x2="${round2(inspectedX)}" y2="${geometry.deltaBottom}"></line>
      ${hoverRings}${hoverDelta}
    </g>
    <text class="atlas-rc-axis-label" x="${round2(geometry.left + geometry.plotWidth / 2)}" y="${geometry.xAxisTitleY}" text-anchor="middle">主量子数 n（${geometry.minN}–${geometry.maxN}）</text>
  </svg>`;
}

function renderBranchBlock(point, isSelectedBranch) {
  const branch = branchFor(point.Fp);
  const sourceMark = renderDiagramSourceMarks([point.sourceId]);
  const branchLabel = point.branchLabel
    ? `<span class="atlas-rc-branch-note">${escapeHTML(point.branchLabel)}</span>`
    : '';
  const tag = isSelectedBranch ? '<span class="atlas-rc-branch-tag">当前所选分支</span>' : '';
  const field = (name, label, value, code = false) => `<div class="atlas-rc-field"><dt>${label}</dt><dd data-field="${name}">${code ? `<code>${escapeHTML(value)}</code>` : escapeHTML(value)}</dd></div>`;
  return `<section class="atlas-rc-branch ${branch.className}${isSelectedBranch ? ' is-selected-branch' : ''}" data-fp="${point.Fp}" data-selected-branch="${isSelectedBranch ? 'true' : 'false'}" aria-label="n = ${point.n}，F′ = ${point.FpLabel}">
    <header class="atlas-rc-branch-head">
      <span class="atlas-rc-branch-swatch atlas-rc-branch-swatch--${branch.key}" aria-hidden="true"></span>
      <strong class="atlas-rc-branch-title">F′ = ${escapeHTML(point.FpLabel)}</strong>
      ${tag}${branchLabel}
    </header>
    <dl class="atlas-rc-fields">
      ${field('nu', 'ν（有效主量子数）', formatRaw(point.nu))}
      ${field('frequency', '频率', `${formatFixed(point.frequency_THz, 6)} THz`)}
      ${field('wavelength', '真空波长', `${formatFixed(point.wavelength_nm, 6)} nm`)}
      ${field('dipole', '偶极矩阵元 D<sub>F</sub>', `${formatExponential(point.dipole_ea0)} ea₀`)}
      ${field('binding', '束缚能 (E<sub>ion</sub> − E<sub>n</sub>)/h', `${formatFixed(point.binding_GHz, 1)} GHz`)}
      ${field('sourceStateId', 'sourceStateId', point.sourceStateId, true)}
      ${field('originalSelection', 'originalSelection', point.originalSelection, true)}
      ${field('identityReview', 'identityReview', point.identityReview, true)}
      ${field('numericalReview', 'numericalReview', point.numericalReview, true)}
      <div class="atlas-rc-field"><dt>数据来源</dt><dd data-field="source">${sourceMark} <code>${escapeHTML(point.sourceId)}</code></dd></div>
    </dl>
  </section>`;
}

/** Render the hover/focus readout: both F′ branches at the inspected n, with all source/review fields. */
export function renderAtlasRydbergReadoutHTML({
  points = buildAtlasRydbergPoints(),
  pairs = buildAtlasRydbergPairs(points),
  selected = ATLAS_RC_DEFAULT_SELECTION,
  inspectedN = null,
} = {}) {
  const selection = normalizeRydbergSelection(selected, points);
  const pairByN = new Map(pairs.map(pair => [pair.n, pair]));
  const n = finite(inspectedN) && pairByN.has(inspectedN) ? inspectedN : selection.n;
  const pair = pairByN.get(n);
  if (!pair || !pair.f12 || !pair.f32) return '<p class="atlas-rc-empty">无可用读数。</p>';
  const isCurrent = n === selection.n;
  const branchBlocks = BRANCHES.map(branch => {
    const point = branch.Fp === 0.5 ? pair.f12 : pair.f32;
    return renderBranchBlock(point, isCurrent && point.Fp === selection.Fp);
  }).join('');
  const selectedLabel = rydbergFLabel(selection.Fp);
  const minN = Math.min(...pairs.map(item => item.n));
  const maxN = Math.max(...pairs.map(item => item.n));
  return `<div class="atlas-rc-readout-head">
      <h3 class="atlas-rc-readout-title" data-role="readout-title">读数 · n = ${n}</h3>
      <span class="atlas-rc-tag${isCurrent ? '' : ' atlas-rc-tag--inspect'}" data-role="readout-tag">${isCurrent ? '当前选择' : '悬停 / 键盘读数'}</span>
      ${isCurrent ? '' : `<button type="button" class="atlas-rc-reset" data-rc-reset>回到当前选择 n = ${selection.n}</button>`}
    </div>
    ${isCurrent ? '' : `<p class="atlas-rc-current-note">当前分支选择仍为 n = ${selection.n} · F′ = ${escapeHTML(selectedLabel)}；图中选中高亮不随读数移动。</p>`}
    <p class="atlas-rc-delta-note" data-field="delta">两支能级差 ΔE/h = (E(F′=3/2) − E(F′=1/2))/h = ${escapeHTML(formatFixed(pair.deltaLevel_GHz, 3))} GHz（由成对 level_Hz 直接相减）</p>
    <p class="atlas-rc-hint" id="atlasRcReadoutHint">悬停或点按图中任意 n 查看读数；聚焦本面板后可用 ← → 键切换 n，Home / End 跳到 ${minN} / ${maxN}，Esc 回到当前选择。</p>
    <div class="atlas-rc-branches">${branchBlocks}</div>
    <p class="atlas-rc-live sr-only" role="status" aria-live="polite">读数 n = ${n}：F′ = 1/2，ν = ${escapeHTML(formatRaw(pair.f12.nu))}；F′ = 3/2，ν = ${escapeHTML(formatRaw(pair.f32.nu))}。${isCurrent
      ? `当前所选分支 F′ = ${escapeHTML(selectedLabel)}。`
      : `当前选择为 n = ${selection.n}，F′ = ${escapeHTML(selectedLabel)}。`}</p>`;
}

/**
 * Render the complete section shell (title, legend, chart, readout, caption).
 * The caption states the data range, threshold basis, source and the axis/residual choice.
 */
export function renderAtlasRydbergConvergenceSectionHTML({
  points = buildAtlasRydbergPoints(),
  pairs = buildAtlasRydbergPairs(points),
  selected = ATLAS_RC_DEFAULT_SELECTION,
  inspectedN = null,
  width = 640,
  series = FALLBACK_SERIES,
} = {}) {
  const selection = normalizeRydbergSelection(selected, points);
  const layout = computeAtlasRydbergLayout({points, pairs, width});
  const spectroscopy = series.spectroscopy;
  const ionHz = spectroscopy.ionCentroid_Hz;
  const ionGHz = ionHz / 1e9;
  const relativeDiffs = pairs
    .filter(pair => pair.f12 && finite(pair.deltaLevel_GHz) && pair.f12.binding_GHz > 0)
    .map(pair => (pair.deltaLevel_GHz / pair.f12.binding_GHz) * 100);
  const deltas = pairs.map(pair => pair.deltaLevel_GHz).filter(finite);
  const minPct = Math.min(...relativeDiffs);
  const maxPct = Math.max(...relativeDiffs);
  const deltaMin = Math.min(...deltas);
  const deltaMax = Math.max(...deltas);
  const physical = series.physicalUncertainty;
  const physicalText = physical === null || physical === undefined
    ? '未评估（physicalUncertainty: null）'
    : `${formatRaw(physical)}（physicalUncertainty）`;
  const sourceMark = renderDiagramSourceMarks([series.sourceId]);
  const bio = points.length;
  return `<div class="atlas-rc-head">
      <h2 id="atlasRydbergConvergenceTitle" class="atlas-rc-title">${escapeHTML(ATLAS_RYDBERG_CONVERGENCE_TITLE)}</h2>
      <button type="button" class="rabi-formula-open" data-tool-formula aria-haspopup="dialog" aria-controls="rydbergSeriesFormula">计算公式 ⓘ</button>
      <p class="atlas-rc-intro">${layout.minN}S–${layout.maxN}S 零场光谱共 ${bio} 个态，绘出 F′ = 1/2（蓝）与 F′ = 3/2（琥珀）两支随 n 向电离区收敛的趋势。曲线与上方 n / ν 输入及 mF 面板的 F′ 选择联动。</p>
    </div>
    <dialog class="rabi-formula-panel" id="rydbergSeriesFormula" aria-labelledby="rydbergSeriesFormulaTitle">
      <div class="rabi-formula-header"><h4 id="rydbergSeriesFormulaTitle">里德堡光谱 · 计算公式</h4><button type="button" class="rabi-formula-close" aria-label="关闭计算公式" autofocus>×</button></div>
      <div class="rabi-formula-content calculation-formulas">
        <p>R017 光谱采用 E<sub>n</sub>/h = E<sub>F=1 离子阈</sub>/h − ℛ<sub>Yb</sub>/ν²。有效主量子数 ν 取 MQDT 根，以离子芯 F<sub>core</sub> = 1 为参照。</p>
        <p>主图以离子芯重心为统一零点，取 (E<sub>重心</sub> − E<sub>n</sub>)/h。副图用同一 n 下两支的能级频率直接相减。</p>
        <p><a href="#wikiQuantumDefect" data-selection-link>在 Wiki 查看推导</a></p>
      </div>
    </dialog>
    ${renderLegendHTML()}
    <div class="atlas-rc-layout">
      <div class="atlas-rc-chart" id="atlasRcChart">${renderAtlasRydbergConvergenceSVG({points, pairs, selected: selection, inspectedN, layout, series})}</div>
      <aside class="atlas-rc-readout" id="atlasRcReadout" tabindex="0" role="region" aria-label="里德堡收敛图读数（聚焦后可用左右方向键切换 n）" aria-describedby="atlasRcReadoutHint">${renderAtlasRydbergReadoutHTML({points, pairs, selected: selection, inspectedN})}</aside>
    </div>
    <div class="atlas-rc-caption">
      <p><strong>数据范围与来源：</strong>data/rydberg-series.json 的 ${layout.minN}S–${layout.maxN}S 零场光谱（n = ${layout.minN}–${layout.maxN}，B_T = ${escapeHTML(formatRaw(series.B_T))}，E_V_m = ${escapeHTML(formatRaw(series.E_V_m))}，ν 参考：${escapeHTML(series.nuReference)}），F′ = 1/2 与 F′ = 3/2 两支共 ${bio} 个态；来源 ${sourceMark} <code>${escapeHTML(series.sourceId)}</code>。物理不确定度：${escapeHTML(physicalText)}。</p>
      <p><strong>纵轴与电离基准：</strong>主图绘出相对离子芯重心的束缚能 (E_ion − E_n)/h。用两条频率 spectroscopy.ionCentroid_Hz 与 level_Hz 相减并换算为 GHz，线性刻度 0–${escapeHTML(formatRaw(layout.bindingMax))} GHz。图中零点取 spectroscopy.ionCentroid_Hz = ${escapeHTML(formatRaw(ionHz))} Hz（E_ion/h = ${escapeHTML(formatRaw(ionGHz))} GHz）。</p>
      <p><strong>两支差异与副图：</strong>在 0–${escapeHTML(formatRaw(layout.bindingMax))} GHz 的线性纵轴上，两支束缚能仅相差 ${minPct.toFixed(1)}%–${maxPct.toFixed(1)}%（ΔE/h = ${deltaMin.toFixed(1)}–${deltaMax.toFixed(1)} GHz），主图中两条曲线几乎重合；因此主图用不同颜色、线型与标记同时绘出 144 个点，副图用成对 level_Hz 直接相减给出 ΔE/h =（E(F′=3/2) − E(F′=1/2)）/h（线性刻度 0–${escapeHTML(formatRaw(layout.deltaMax))} GHz）。全部数值直接来自数据接口，未绘制拟合曲线、未推算额外参数，因此不绘制残差。</p>
    </div>`;
}

function readDomSelection(doc) {
  if (!doc) return null;
  const id = doc.querySelector('#rydbergDiagramSelection .transition-line')?.dataset.id;
  const match = typeof id === 'string' ? id.match(/^NS-(\d+)-F(12|32)$/) : null;
  if (match) return { n: Number(match[1]), Fp: match[2] === '12' ? 0.5 : 1.5 };
  const nValue = Number(doc.getElementById('rydbergN')?.value);
  if (Number.isFinite(nValue)) return { n: nValue, Fp: ATLAS_RC_DEFAULT_SELECTION.Fp };
  return null;
}

/**
 * Mount the convergence figure and link it to the shared calculator state plus the
 * Rydberg n/ν and F′ controls. Hover/touch/keyboard readings use delegated listeners.
 */
export function initAtlasRydbergConvergence({
  calculator = null,
  host = globalThis.document?.getElementById('atlasRydbergConvergence'),
} = {}) {
  if (!host) return false;
  const doc = host.ownerDocument || globalThis.document || null;
  const points = buildAtlasRydbergPoints();
  const pairs = buildAtlasRydbergPairs(points);
  const pointsByN = Map.groupBy(points, point => point.n);
  const pairByN = new Map(pairs.map(pair => [pair.n, pair]));
  const series = FALLBACK_SERIES;

  const initial = resolveRydbergSelectionFromState(calculator?.getState?.(), {points})
    || readDomSelection(doc)
    || ATLAS_RC_DEFAULT_SELECTION;
  let selected = normalizeRydbergSelection(initial, points);
  let inspectedN = selected.n;
  let inspectionMode = 'selection';

  const estimatedHostWidth = finite(host.clientWidth) && host.clientWidth > 0 ? host.clientWidth : 640;
  const estimatedInner = Math.max(260, estimatedHostWidth - 34);
  let width = Math.max(260, Math.round(estimatedInner));
  let layout = computeAtlasRydbergLayout({points, pairs, width});

  host.innerHTML = renderAtlasRydbergConvergenceSectionHTML({
    points, pairs, selected, inspectedN, width, series,
  });
  const chartHost = host.querySelector('#atlasRcChart');
  const readoutHost = host.querySelector('#atlasRcReadout');
  if (!chartHost || !readoutHost) return false;

  const measured = Math.round(chartHost.clientWidth || chartHost.getBoundingClientRect?.().width || 0);
  if (measured >= 200 && Math.abs(measured - width) > 2) {
    width = measured;
    layout = computeAtlasRydbergLayout({points, pairs, width});
    chartHost.innerHTML = renderAtlasRydbergConvergenceSVG({points, pairs, selected, inspectedN, layout, series});
  }

  const updateDataset = () => {
    host.dataset.pointCount = String(points.length);
    host.dataset.branchCount = String(BRANCHES.length);
    host.dataset.selectedN = String(selected.n);
    host.dataset.selectedFp = String(selected.Fp);
    host.dataset.inspectedN = String(inspectedN);
    host.dataset.inspectionMode = inspectionMode;
    host.dataset.ionHz = String(series.spectroscopy.ionCentroid_Hz);
    host.dataset.deltaCount = String(pairs.length);
  };

  const applyInspection = () => {
    const svg = chartHost.querySelector('svg');
    if (!svg) return;
    const group = svg.querySelector('.atlas-rc-hover');
    if (!group) return;
    group.setAttribute('data-inspected-n', String(inspectedN));
    const x = round2(layout.xForN(inspectedN));
    const bandWidth = Math.max(5, Math.min(14, (layout.plotWidth / Math.max(1, layout.maxN - layout.minN)) * 0.7));
    const line = group.querySelector('.atlas-rc-hover-line');
    if (line) {
      line.setAttribute('data-inspected-n', String(inspectedN));
      line.setAttribute('x1', x);
      line.setAttribute('x2', x);
    }
    const band = group.querySelector('.atlas-rc-hover-band');
    if (band) {
      band.setAttribute('x1', round2(x - bandWidth / 2));
      band.setAttribute('x2', round2(x + bandWidth / 2));
      band.setAttribute('stroke-width', round2(bandWidth));
    }
    const pairPoints = pointsByN.get(inspectedN) || [];
    for (const ring of group.querySelectorAll('.atlas-rc-hover-ring')) {
      const fp = Number(ring.getAttribute('data-fp'));
      const point = pairPoints.find(item => item.Fp === fp);
      if (!point) continue;
      ring.setAttribute('cx', round2(layout.xForN(point.n)));
      ring.setAttribute('cy', round2(layout.yForBinding(point.binding_GHz)));
    }
    const pair = pairByN.get(inspectedN);
    const delta = group.querySelector('.atlas-rc-hover-delta');
    if (delta && pair && finite(pair.deltaLevel_GHz)) {
      delta.setAttribute('cx', round2(layout.xForN(pair.n)));
      delta.setAttribute('cy', round2(layout.yForDelta(pair.deltaLevel_GHz)));
    }
  };

  const renderChart = () => {
    chartHost.innerHTML = renderAtlasRydbergConvergenceSVG({points, pairs, selected, inspectedN, layout, series});
    applyInspection();
  };
  const renderReadout = () => {
    readoutHost.innerHTML = renderAtlasRydbergReadoutHTML({points, pairs, selected, inspectedN});
  };

  const setSelected = next => {
    const normalized = normalizeRydbergSelection(next, points);
    if (normalized.n === selected.n && normalized.Fp === selected.Fp) return;
    selected = normalized;
    if (inspectionMode === 'selection') inspectedN = selected.n;
    renderChart();
    renderReadout();
    updateDataset();
  };

  const setInspection = (nextN, mode) => {
    if (!pairByN.has(nextN)) return;
    const changed = nextN !== inspectedN || mode !== inspectionMode;
    inspectedN = nextN;
    inspectionMode = mode;
    if (!changed) return;
    applyInspection();
    renderReadout();
    updateDataset();
  };

  const resetToSelection = () => {
    inspectionMode = 'selection';
    inspectedN = selected.n;
    applyInspection();
    renderReadout();
    updateDataset();
  };

  const nFromClientX = clientX => {
    const svg = chartHost.querySelector('svg');
    if (!svg || typeof svg.getBoundingClientRect !== 'function') return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return null;
    const x = (clientX - rect.left) * (layout.width / rect.width);
    if (x < layout.left - 18 || x > layout.left + layout.plotWidth + 18) return null;
    const ratio = clamp((x - layout.left) / layout.plotWidth, 0, 1);
    return Math.round(layout.minN + ratio * (layout.maxN - layout.minN));
  };

  chartHost.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const n = nFromClientX(event.clientX);
    if (n === null) return;
    setInspection(n, 'hover');
  });
  chartHost.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    if (inspectionMode === 'hover') resetToSelection();
  });
  chartHost.addEventListener('pointerdown', event => {
    const n = nFromClientX(event.clientX);
    if (n === null) return;
    setInspection(n, 'keyboard');
  });

  readoutHost.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Escape') {
      resetToSelection();
      return;
    }
    if (event.key === 'Home') {
      setInspection(layout.minN, 'keyboard');
      return;
    }
    if (event.key === 'End') {
      setInspection(layout.maxN, 'keyboard');
      return;
    }
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    const base = inspectionMode === 'selection' ? selected.n : inspectedN;
    setInspection(clamp(base + step, layout.minN, layout.maxN), 'keyboard');
  });
  readoutHost.addEventListener('click', event => {
    if (event.target?.closest?.('[data-rc-reset]')) {
      resetToSelection();
      readoutHost.focus?.({ preventScroll: true });
    }
  });

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const nextWidth = Math.round(entry.contentRect.width);
        if (nextWidth < 200 || Math.abs(nextWidth - width) <= 1) continue;
        width = nextWidth;
        layout = computeAtlasRydbergLayout({points, pairs, width});
        renderChart();
      }
    });
    observer.observe(chartHost);
  }

  const applyCalculator = state => {
    const fromState = resolveRydbergSelectionFromState(state, {points});
    const next = fromState || readDomSelection(doc) || selected;
    setSelected(next);
  };
  updateDataset();
  if (calculator?.onChange) calculator.onChange(applyCalculator);
  else applyCalculator({ transition: null });
  return true;
}
