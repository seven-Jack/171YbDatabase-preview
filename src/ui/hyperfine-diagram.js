import { I } from '../physics/constants.js';
import { cg, matrixElement_F_q, getFs, formatCG, computeHfChannels as angularHfChannels, computeCGChannels as angularChannels, computeDEff as angularDEff } from '../physics/angular.js';
import { spRabi } from '../physics/rabi.js';
import { rabiToDisplay as displayRabi } from '../physics/units.js';
import { createCalculatorStore } from '../state/store.js';
import { getDipoleQuantity, getRydbergPair } from '../data/catalog.js';
import { DEFAULT_BEAM_DEFINITION } from '../physics/beam-conventions.js';
import {
  ATLAS_HF_MISSING_TEXT,
  buildAtlasHyperfineDiagramModel,
} from './atlas-hyperfine.js';

const fraction = value => ({0.5:'1/2', 1.5:'3/2', 2.5:'5/2'}[value] ?? String(value));

const finiteNumber = value => typeof value === 'number' && Number.isFinite(value);

/**
 * Place F manifolds on one side of the merged diagram.
 *
 * When every drawn F has a finite hyperfine shift, manifold centres are laid
 * out linearly with the shift (MHz): y = zeroY − k·shift, so the vertical order
 * follows energy for both A > 0 and A < 0 and relative spacings are
 * proportional. The scale k is chosen per side as the smallest value that keeps
 * manifold bodies, labels and the centroid line from overlapping; each side is
 * scaled independently, so vertical distances never imply level-to-level
 * absolute energy differences. Without a hyperfine record the manifolds fall
 * back to a schematic spacing with no shifts and no centroid line.
 */
export function layoutHyperfineManifolds(Fs, levels = [], options = {}) {
  const subSpacing = options.subSpacing ?? 20;
  const manifoldGap = options.manifoldGap ?? 18;
  const zeroGap = options.zeroGap ?? 6;
  const labelPad = options.labelPad ?? 16;
  const byF = new Map((levels || []).filter(level => finiteNumber(level?.F)).map(level => [level.F, level]));
  const items = (Fs || []).map(F => {
    const n = Math.round(2 * F + 1);
    const halfH = (n - 1) * subSpacing / 2;
    const level = byF.get(F);
    return {
      F,
      n,
      halfH,
      shift: finiteNumber(level?.shift) ? level.shift : null,
      shiftText: level?.shiftText ?? null,
    };
  });
  const allKnown = items.length >= 1 && items.every(item => item.shift !== null);
  const shiftSpread = allKnown
    ? Math.max(...items.map(item => item.shift)) - Math.min(...items.map(item => item.shift))
    : 0;
  const proportional = allKnown && (items.length === 1 || shiftSpread > 1e-9);
  if (proportional) {
    let k = 0;
    for (const item of items) {
      if (Math.abs(item.shift) > 1e-12) {
        k = Math.max(k, (item.halfH + zeroGap) / Math.abs(item.shift));
      }
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const diff = Math.abs(a.shift - b.shift);
        if (diff > 1e-12) {
          k = Math.max(k, (a.halfH + b.halfH + manifoldGap) / diff);
        }
      }
    }
    const ordered = items
      .slice()
      .sort((a, b) => b.shift - a.shift || a.F - b.F)
      .map(item => ({ ...item, relY: -k * item.shift, hasShiftLabel: true }));
    let topExtent = 6;
    let bottomExtent = 6;
    for (const item of ordered) {
      const extent = Math.max(item.halfH, labelPad);
      topExtent = Math.max(topExtent, -item.relY + extent);
      bottomExtent = Math.max(bottomExtent, item.relY + extent);
    }
    return {
      mode: 'proportional',
      items: ordered,
      contentH: topExtent + bottomExtent,
      zeroOffset: topExtent,
      zeroLine: true,
      zeroLabelVisible: !ordered.some(item => Math.abs(item.shift) < 1e-9),
      scale: k,
    };
  }
  let cursor = 0;
  const ordered = items.map(item => {
    const h = (item.n - 1) * subSpacing;
    const centerRel = cursor + h / 2;
    cursor += h + manifoldGap;
    return { ...item, centerRel, hasShiftLabel: false };
  });
  const rawH = ordered.length ? cursor - manifoldGap : 0;
  const contentH = Math.max(rawH, 28);
  const pad = (contentH - rawH) / 2;
  for (const item of ordered) item.centerRel += pad;
  return {
    mode: 'fallback',
    items: ordered,
    contentH,
    zeroOffset: null,
    zeroLine: false,
    zeroLabelVisible: false,
    scale: 0,
  };
}
const magnetic = value => `${value < 0 ? '−' : value > 0 ? '+' : ''}${fraction(Math.abs(value))}`;
export const T4_E1_UNAVAILABLE = 'M2 激发不适用当前单光子 E1 模型。尚未收录按 F 分辨的超精细诱导 E1 矩阵元。';

// The displayed result is a channel calculation; references identify its
// retained input matrix element rather than asserting a measured Rabi result.
export function buildHyperfineTooltipModel(transition, channel, polarization, hfInduced=false) {
  const dipole=getDipoleQuantity(transition?.id,channel.Fp);
  const sourceId=dipole?.sourceId;
  const sourceIds=sourceId?[sourceId]:[];
  const matrix=Number.isFinite(channel.matEl)
    ? `${channel.matEl<0?'−':'+'}${dipole?.convention==='F-reduced'?Math.abs(channel.matEl).toExponential(6):hfInduced?Math.abs(channel.matEl).toExponential(2):Math.abs(channel.matEl).toFixed(5)} ea₀`
    : '—';
  return {
    id:transition?.id||'',title:`${polarization} 超精细分量`,
    rows:[
      {label:'初态',value:`|F=${fraction(channel.F)}, mF=${magnetic(channel.m)}⟩`},
      {label:'末态',value:`|F′=${fraction(channel.Fp)}, mF′=${magnetic(channel.mp)}⟩`},
      {label:'d_eff',value:matrix,sourceIds},
      {label:'Ω/2π',value:channel.rabiStr||'—',sourceIds}
    ],
    footnote:`输入 d：${dipole?.convention==='F-reduced'?`F′=${fraction(channel.Fp)} 的 F`:hfInduced?'有效 F':'J'} 级约化量 · 模型换算`
  };
}
export function syncPolarizationView(buttons, rule, pol) {
  const ruleMap = { pi: 'Δm<sub>F</sub> = 0', sigmap: 'Δm<sub>F</sub> = +1', sigmam: 'Δm<sub>F</sub> = −1' };
  if (!Object.hasOwn(ruleMap, pol)) throw new RangeError('未知偏振');
  buttons.forEach(button => {
    const active = button.dataset.pol === pol;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (rule) rule.innerHTML = ruleMap[pol];
}

const POLARIZATION_ORDER = new Map([[0, 0], [1, 1], [-1, 2]]);

/**
 * Group one selected transition's full set of hyperfine channels by F → F′.
 * Every branch and polarization stays in the result; rows inside a group are
 * ordered π, σ⁺, σ⁻ and then by mF. Returns new arrays without mutating the
 * channel list supplied by the angular module.
 */
export function buildAtlasCoefficientGroups(channels) {
  const groups = new Map();
  for (const channel of channels) {
    const key = `${channel.F}|${channel.Fp}`;
    let group = groups.get(key);
    if (!group) groups.set(key, group = { F: channel.F, Fp: channel.Fp, rows: [] });
    group.rows.push(channel);
  }
  return [...groups.values()]
    .sort((a, b) => a.F - b.F || a.Fp - b.Fp)
    .map(group => ({
      ...group,
      rows: group.rows.slice().sort((a, b) =>
        (POLARIZATION_ORDER.get(a.q) ?? 3) - (POLARIZATION_ORDER.get(b.q) ?? 3)
        || a.m - b.m || a.mp - b.mp),
    }));
}

export function initHyperfineCalculator({CORE_LEVELS,CORE_TRANSITIONS,RYDBERG_QC_DATA,HYPERFINE_DATA,RYDBERG_QC_TRANSITIONS=[],RYDBERG_SERIES_TRANSITIONS=[]}, {showCompactTooltip,scheduleTooltipHide}, {onChannelSelected, chooseFp}={}) {
  // ---- State ----
  const store = createCalculatorStore({
    transition: null, // { id, lower, upper, ... }
    dReduced: 0,      // default reduced element in ea0
    dEff: 0,          // current effective matrix element (ea0)
    gamma_kHz: null,  // Γ/2π in kHz
    wavelength_nm: 0,
    J_lower: 0, J_upper: 0,
    F_lower: 0.5,
    F_upper: 0.5,
    diagF_lower: 'all',
    diagF_upper: 'all',
    pol: 'pi', // pi, sigmap, sigmam
    mode: 'sp', // supported single-photon mode
    calcMode: 'power', // 'power' (P→Ω) or 'rabi' (Ω→P)
    powerUnit: 'mW',   // 'µW', 'mW', 'W'
    rabiUnit: 'MHz',   // 'Hz', 'kHz', 'MHz'
    P_mW: 1,
    fR_MHz: 55.3,
    w_um: 50,
    beamDefinition: { ...DEFAULT_BEAM_DEFINITION },
    beamInput: { power_mW: 1, size_um: 50 },
    delta_MHz: 180,
    selectedChannel: null // {F, m, Fp, mp, q, cgVal, matEl}
  }, error => { console.error(error); document.getElementById("appError").hidden=false; });
  const state=store.editor;

  function computeHfChannels(allPol) { return angularHfChannels(state, allPol); }
  function selectedRydbergPair() {
    if (state.transition?.n !== undefined) return getRydbergPair(state.transition.n);
    if (state.transition?.id === 'R2') return getRydbergPair(65);
    return [];
  }
  function computeCGChannels() {
    const pair = getRydbergPair(state.transition?.n);
    return pair.length
      ? pair.toReversed().flatMap(transition => angularChannels({ ...state, transition }))
      : angularChannels(state);
  }
  function computeDEff() { return angularDEff(state); }
  // ---- Unit conversion helpers (internal: mW, MHz) ----
  function rabiToDisplay(fR_MHz) { return displayRabi(fR_MHz,state.rabiUnit); }

  // ---- DOM refs ----
  // The same state drives two renderings: the calculation workspace and the
  // in-place atlas view. Both refresh together so a transition or channel
  // selected in either place stays consistent.
  const diagramViews = [
    {
      key: 'tools',
      origin: 'diagram',
      root: document.getElementById('hfTransLines'),
      lower: document.getElementById('hfDiagFLower'),
      upper: document.getElementById('hfDiagFUpper'),
      pol: document.getElementById('hfTransPolSeg'),
      rule: document.getElementById('hfTransRule'),
      controls: 'rabiResult',
      actionLabel: '选择跃迁线进入 Rabi 计算',
    },
    {
      key: 'atlas',
      origin: 'atlas-diagram',
      root: document.getElementById('atlasMfDiagram'),
      lower: document.getElementById('atlasMfFLower'),
      upper: document.getElementById('atlasMfFUpper'),
      pol: document.getElementById('atlasMfPolSeg'),
      fpGroup: document.getElementById('atlasMfFpGroup'),
      fp: document.getElementById('atlasMfFpSeg'),
      rule: document.getElementById('atlasMfRule'),
      controls: 'atlasMfCoefficientRows atlasSelectionDetails',
      actionLabel: '选择跃迁线，同步查看角向因子和通道数据',
      compact: true,
    },
  ].filter(view => view.root);
  const elCGTableBody = document.getElementById('hfCGTableBody');
  const atlasCGTableBody = document.getElementById('atlasMfCoefficientRows');
  let lastRevealedChannelKey = null;

  // ---- Format helpers ----

  // ---- Populate F selectors based on J values ----
  const availableUpperFs = () => getFs(state.J_upper);
  function populateFSelects() {
    state.F_lower=getFs(state.J_lower)[0];
    state.F_upper=state.transition.Fp ?? availableUpperFs()[0];
    state.diagF_lower='all';state.diagF_upper='all';
    populateDiagFSelects();
  }

  function fStr(F) { return F === 0.5 ? '1/2' : F === 1.5 ? '3/2' : F === 2.5 ? '5/2' : F; }
  function mStr(m) {
    if (m === 0.5) return '+½';
    if (m === -0.5) return '−½';
    if (m === 1.5) return '+³⁄₂';
    if (m === -1.5) return '−³⁄₂';
    if (m === 2.5) return '+⁵⁄₂';
    if (m === -2.5) return '−⁵⁄₂';
    return (m > 0 ? '+' : '') + m;
  }
  function polLabel(q) { return q === 0 ? 'π' : q === 1 ? 'σ⁺' : 'σ⁻'; }
  const NS_SVG = 'http://www.w3.org/2000/svg';

  function appendOverlayHeaders(svgEl, overlay, { NS = NS_SVG, W = 360, upper = false } = {}) {
    if (!overlay) return;
    const side = overlay.side;
    const headerTop = overlay.blockTop;
    const roleLabel = side?.roleLabel || (upper ? '末态' : '初态');
    const termLabel = side?.termText || side?.label || '';
    const headerHalo = 'paint-order: stroke; stroke: rgba(255,255,255,0.96); stroke-width: 3.5px; stroke-linejoin: round; pointer-events: none;';
    const line1 = document.createElementNS(NS, 'text');
    line1.setAttribute('class', 'hf-mf-side-head');
    line1.setAttribute('x', '10');
    line1.setAttribute('y', headerTop + 12);
    line1.setAttribute('fill', 'var(--text-0)');
    line1.setAttribute('font-size', '11');
    line1.setAttribute('font-weight', '600');
    line1.setAttribute('font-family', 'Noto Serif SC, serif');
    line1.setAttribute('style', headerHalo);
    line1.textContent = `${roleLabel} · ${termLabel}`;
    svgEl.appendChild(line1);

    if (side && !side.missing) {
      const unit = document.createElementNS(NS, 'text');
      unit.setAttribute('class', 'hf-mf-side-unit');
      unit.setAttribute('x', String(W - 10));
      unit.setAttribute('y', headerTop + 12);
      unit.setAttribute('text-anchor', 'end');
      unit.setAttribute('fill', 'var(--text-2)');
      unit.setAttribute('font-size', '10');
      unit.setAttribute('font-family', 'Noto Serif SC, serif');
      unit.setAttribute('style', headerHalo);
      unit.textContent = 'F 位移 / MHz（虚线 = 重心 0）';
      svgEl.appendChild(unit);

      const line2 = document.createElementNS(NS, 'text');
      line2.setAttribute('class', 'hf-mf-side-a');
      line2.setAttribute('x', '10');
      line2.setAttribute('y', headerTop + 27);
      line2.setAttribute('fill', 'var(--text-1)');
      line2.setAttribute('font-size', '11');
      line2.setAttribute('font-family', "'JetBrains Mono', monospace");
      line2.setAttribute('style', headerHalo);
      line2.textContent = `${side.aMainText} · ${side.AUncertaintyText}`;
      svgEl.appendChild(line2);
    } else {
      const missing = document.createElementNS(NS, 'text');
      missing.setAttribute('class', 'hf-mf-side-missing');
      missing.setAttribute('x', '10');
      missing.setAttribute('y', headerTop + 27);
      missing.setAttribute('fill', 'var(--text-0)');
      missing.setAttribute('font-size', '11');
      missing.setAttribute('font-weight', '600');
      missing.setAttribute('font-family', 'Noto Serif SC, serif');
      missing.setAttribute('style', headerHalo);
      missing.textContent = side?.missingText || ATLAS_HF_MISSING_TEXT;
      svgEl.appendChild(missing);
    }
  }

  function avoidOverlayHeaderBands(labelY, y1, y2, gapHalf, overlays = []) {
    // Keep rotated CG labels out of the state header bands so header text and
    // arrow labels never sit on top of one another where arrows cross them.
    const low = Math.min(y1, y2);
    const high = Math.max(y1, y2);
    let chosen = labelY;
    for (const overlay of overlays) {
      if (!overlay) continue;
      const bandTop = overlay.blockTop - 1;
      const bandBottom = overlay.blockTop + 35;
      if (chosen + gapHalf < bandTop || chosen - gapHalf > bandBottom) continue;
      const candidates = [bandTop - gapHalf - 3, bandBottom + gapHalf + 3]
        .filter(y => y - gapHalf >= low + 3 && y + gapHalf <= high - 3)
        .sort((a, b) => Math.abs(a - chosen) - Math.abs(b - chosen));
      if (candidates.length) chosen = candidates[0];
    }
    return chosen;
  }

  function liftOverlayText(svgEl) {
    // Draw state headers and the centroid label above transition arrows so
    // their white halo keeps them legible where arrows cross the header band.
    const top = document.createElementNS(NS_SVG, 'g');
    top.setAttribute('class', 'hf-mf-overlay-text');
    top.setAttribute('pointer-events', 'none');
    svgEl.querySelectorAll('.hf-mf-side-head, .hf-mf-side-unit, .hf-mf-side-a, .hf-mf-side-missing, .hf-mf-centroid-label')
      .forEach(el => top.appendChild(el));
    if (top.childNodes.length) svgEl.appendChild(top);
  }

  function appendOverlayCentroid(svgEl, overlay, { NS = NS_SVG, lineX1 = 98, lineX2 = 294 } = {}) {
    if (!overlay || !overlay.plan.zeroLine || overlay.zeroY === null) return;
    const y = Number(overlay.zeroY.toFixed(2));
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('class', 'hf-mf-centroid-line');
    line.setAttribute('x1', String(lineX1 - 4));
    line.setAttribute('x2', String(lineX2 + 4));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'var(--text-2)');
    line.setAttribute('stroke-width', '1');
    line.setAttribute('stroke-dasharray', '4 3');
    line.setAttribute('data-centroid-mhz', '0');
    const title = document.createElementNS(NS, 'title');
    title.textContent = '相对超精细重心 0 MHz（零场 B = 0）';
    line.appendChild(title);
    svgEl.appendChild(line);
    if (overlay.plan.zeroLabelVisible) {
      const label = document.createElementNS(NS, 'text');
      label.setAttribute('class', 'hf-mf-centroid-label');
      label.setAttribute('x', String((lineX1 + lineX2) / 2));
      label.setAttribute('y', String(Number((y - 4).toFixed(2))));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', 'var(--text-2)');
      label.setAttribute('font-size', '10');
      label.setAttribute('font-family', 'Noto Serif SC, serif');
      label.setAttribute('style', 'paint-order: stroke; stroke: rgba(255,255,255,0.94); stroke-width: 3px; stroke-linejoin: round;');
      label.textContent = '重心 0';
      svgEl.appendChild(label);
    }
  }
  // Reuse the main Grotrian diagram's strength palette so a transition keeps
  // one ink in both the energy-level and the mF component view.
  const CORE_INK = { strong: '#047857', weak: '#8a5a00', forbidden: '#b91c1c', ungraded: '#6d28d9' };
  function transitionInk(t) {
    if (!t) return '#475569';
    const classification = String(t.classification || '');
    const key = t.n !== undefined ? 'ungraded'
      : classification.startsWith('强') ? 'strong'
      : classification.startsWith('弱') ? 'weak' : 'forbidden';
    return CORE_INK[key];
  }





  // ---- Populate diagram F selectors (with "all" option) ----
  function populateDiagFSelects() {
    const lowerFs = getFs(state.J_lower);
    const upperFs = availableUpperFs();
    function opts(Fs, prime) {
      let html = '<option value="all">全部</option>';
      for (const F of Fs) html += `<option value="${F}">F${prime ? '′' : ''} = ${fStr(F)}</option>`;
      return html;
    }
    for (const view of diagramViews) {
      if (view.lower) view.lower.innerHTML = opts(lowerFs, false);
      if (view.upper) view.upper.innerHTML = opts(upperFs, true);
    }
  }

  function syncFilterControls() {
    for (const view of diagramViews) {
      if (view.lower) view.lower.value = String(state.diagF_lower);
      if (view.upper) view.upper.value = String(state.diagF_upper);
    }
  }

  function syncFpControl() {
    const pair = selectedRydbergPair();
    for (const view of diagramViews) {
      if (!view.fpGroup || !view.fp) continue;
      const show = pair.length > 1;
      view.fpGroup.hidden = !show;
      const buttons = [...view.fp.querySelectorAll('button[data-fp]')];
      for (const button of buttons) {
        const Fp = Number(button.dataset.fp);
        const selected = show && Fp === state.F_upper;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
        button.disabled = !show || !pair.some(branch => branch.Fp === Fp);
      }
    }
  }

  // ---- Compute all allowed hyperfine channels across all F, F' and polarizations ----
  function isHfInduced() {
    return !!(state.transition && state.transition.hf_induced);
  }

  // HF-induced clock transition (J=0→0, e.g. ¹⁷¹Yb ¹S₀–³P₀): E1 forbidden in pure LS,
  // but hyperfine mixing opens an effective F=1/2→F′=1/2 channel with hyperfine
  // reduced matrix element d_reduced = 9.19×10⁻⁵ ea₀. Per-mF-sub-channel matrix
  // element goes through the SAME Wigner-Eckart chain as J-level transitions
  // (matrixElement_F_q): matEl = CG(F mF; 1 q | F′ mF′) × d_reduced / √(2F′+1).
  // Angular factor = matEl / d_reduced: ±1/√3 for the σ channels (π: ±1/√6);
  // anchor: σ⁻ +1/2→−1/2 = 9.19×10⁻⁵/√3 ≈ 5.30×10⁻⁵ ea₀.
  function hfInducedDRed() { return state.dReduced; }




  // ---- Select a specific hyperfine channel from the diagram ----
  function channelKey(ch) {
    return [ch.F, ch.m, ch.Fp, ch.mp, ch.q].join('|');
  }
  function selectHFChannel(ln, origin) {
    const q = state.pol === 'pi' ? 0 : state.pol === 'sigmap' ? 1 : -1;
    const branch = getRydbergPair(state.transition.n).find(transition => transition.Fp === ln.Fp);
    if (branch && branch.id !== state.transition.id) setTransition(branch, false);
    state.selectedChannel = { F: ln.F, m: ln.m, Fp: ln.Fp, mp: ln.mp, q: q, cgVal: ln.cgVal, matEl: ln.matEl };
    state.F_lower = ln.F;
    state.F_upper = ln.Fp;
    // An explicit selection always brings its row into view in the full table.
    lastRevealedChannelKey = null;
    recalc();
    notifyChanged();
    onChannelSelected?.(origin);
  }

  function appendChannelHit(view, svg, parent, channel, y1, y2, polarization, laneStep) {
    const key = channelKey(channel);
    const hit = document.createElementNS(svg.namespaceURI, 'line');
    hit.setAttribute('x1', channel._x);
    hit.setAttribute('x2', channel._x);
    hit.setAttribute('y1', y1);
    hit.setAttribute('y2', y2);
    hit.setAttribute('stroke', 'transparent');
    hit.setAttribute('stroke-width', '18');
    // In a narrow viewport each channel can use its lane without covering its neighbour.
    hit.style.setProperty('--channel-hit-width', String(Math.min(laneStep || 80, 80)));
    hit.setAttribute('stroke-linecap', 'round');
    hit.style.pointerEvents = 'stroke';
    hit.style.cursor = 'pointer';
    hit.dataset.channelKey = key;
    hit.setAttribute('role', 'button');
    hit.setAttribute('tabindex', '0');
    hit.setAttribute('aria-controls', view.controls);
    hit.setAttribute('aria-pressed', String(!!state.selectedChannel && channelKey(state.selectedChannel) === key));
    hit.setAttribute('aria-label', `${polarization} 跃迁，从 F=${fraction(channel.F)}，mF=${magnetic(channel.m)} 到 F′=${fraction(channel.Fp)}，mF′=${magnetic(channel.mp)}`);
    const choose = () => selectHFChannel(channel, view.origin);
    hit.addEventListener('click', choose);
    hit.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) choose();
    });
    // Keep the workspace's compact channel preview. The merged atlas rail has
    // its data panel below the diagram, so it must not cover it with a card.
    if (view.key === 'tools') {
      hit.addEventListener('mouseenter', event => {
        const branch = getRydbergPair(state.transition.n).find(transition => transition.Fp === channel.Fp);
        const model = buildHyperfineTooltipModel(branch ?? state.transition, channel, polarization, isHfInduced());
        showCompactTooltip(event, model, {target: hit, plot: svg});
      });
      hit.addEventListener('mouseleave', scheduleTooltipHide);
    }
    parent.appendChild(hit);
  }

  // ---- Render hyperfine transition diagram (filtered by selected polarization and F display) ----
  // Hyperfine mixing opens the clock transition with an effective F-reduced matrix element.
  function renderHfInducedLines(view) {
    const elTL = view.root;
    if (!elTL) return;
    if (!state.transition || state.dReduced <= 0) {
      elTL.innerHTML = '<div class="trans-empty">选择跃迁后自动显示超精细跃迁图</div>';
      return;
    }
    const polInfo = {
      pi: { label: 'π', color: transitionInk(state.transition), rule: 'ΔmF = 0' },
      sigmap: { label: 'σ⁺', color: transitionInk(state.transition), rule: 'ΔmF = +1' },
      sigmam: { label: 'σ⁻', color: transitionInk(state.transition), rule: 'ΔmF = −1' }
    }[state.pol];
    // Polarization controls and rule are synchronized at the recalc boundary.

    // For J=0→0 with I=1/2, F=F'=1/2 only; enumerate the allowed channels for the selected pol.
    const q = state.pol === 'pi' ? 0 : state.pol === 'sigmap' ? 1 : -1;
    const dRed = hfInducedDRed();
    const lines = [];
    for (let m = -0.5; m <= 0.5 + 1e-9; m += 1) {
      const mp = m + q;
      if (mp < -0.5 - 1e-9 || mp > 0.5 + 1e-9) continue;
      const cgVal = cg(0.5, m, 1, q, 0.5, mp);
      if (!isFinite(cgVal) || Math.abs(cgVal) < 1e-10) continue;
      const matEl = matrixElement_F_q(0.5, m, 0.5, mp, q, dRed); // CG × d_red / √(2F'+1)
      let rabiStr = '—';
      if (state.P_mW !== null && state.P_mW >= 0 && state.w_um > 0) {
        const r = spRabi(Math.abs(matEl), state.P_mW, state.w_um);
        rabiStr = rabiToDisplay(r.fR / 1e6).toPrecision(4) + ' ' + state.rabiUnit;
      }
      lines.push({ F: 0.5, Fp: 0.5, m, mp, q, cgVal, matEl, rabiStr });
    }
    if (lines.length === 0) {
      elTL.innerHTML = `<div class="trans-empty">${polInfo.label} 偏振下无允许跃迁</div>`;
      return;
    }

    // ---- SVG layout for F=1/2 ↔ F'=1/2 ----
    const NS = 'http://www.w3.org/2000/svg';
    const compact = !!view.compact;
    const hfOverlay = view.key === 'atlas';
    const hfModel = hfOverlay ? buildAtlasHyperfineDiagramModel(state.transition) : null;
    const W = compact ? 360 : 560;
    const subSpacing = 22;
    // Atlas overlay reserves a left column for the F level line (fLineX1→fLineX2)
    // and its label/shift text; the tools workspace keeps its original layout.
    const labelX = compact ? (hfOverlay ? 92 : 58) : 108;
    const fLineX1 = 96;
    const fLineX2 = 114;
    const lineX1 = compact ? (hfOverlay ? 120 : 68) : 124;
    const lineX2 = compact ? (hfOverlay ? 294 : 292) : 430;
    const mLabelX = compact ? (hfOverlay ? 300 : 298) : 437;
    let upperLevels;
    let lowerLevels;
    let H;
    let upperOverlay = null;
    let lowerOverlay = null;
    let bottomPad = 20;
    if (hfOverlay) {
      const SIDE_HEADER = 36;
      const SIDE_PAD_TOP = 6;
      const SIDE_PAD_BOTTOM = 8;
      const SIDE_GAP = 36;
      const TITLE_BOTTOM = 32;
      bottomPad = 24;
      const upperSide = hfModel?.upper || null;
      const lowerSide = hfModel?.lower || null;
      const upperPlan = layoutHyperfineManifolds([0.5], upperSide && !upperSide.missing ? upperSide.levels : [], {
        subSpacing,
        manifoldGap: 18,
      });
      const lowerPlan = layoutHyperfineManifolds([0.5], lowerSide && !lowerSide.missing ? lowerSide.levels : [], {
        subSpacing,
        manifoldGap: 18,
      });
      const upperBlockTop = TITLE_BOTTOM;
      const upperBlockH = SIDE_HEADER + SIDE_PAD_TOP + upperPlan.contentH + SIDE_PAD_BOTTOM;
      const lowerBlockTop = upperBlockTop + upperBlockH + SIDE_GAP;
      const lowerBlockH = SIDE_HEADER + SIDE_PAD_TOP + lowerPlan.contentH + SIDE_PAD_BOTTOM;
      H = Math.round(lowerBlockTop + lowerBlockH + bottomPad);
      const placePlan = (plan, blockTop, side) => {
        const contentTop = blockTop + SIDE_HEADER + SIDE_PAD_TOP;
        const zeroY = plan.mode === 'proportional' ? contentTop + plan.zeroOffset : null;
        const items = plan.items.map(it => {
          const centerY = plan.mode === 'proportional'
            ? zeroY + it.relY
            : contentTop + it.centerRel;
          const startY = centerY - (it.n - 1) * subSpacing / 2;
          const levels = [];
          for (let i = 0; i < it.n; i++) {
            levels.push({ m: it.F - i, y: startY + i * subSpacing });
          }
          return { ...it, centerY, levels };
        });
        return { blockTop, contentTop, plan, side, zeroY, items };
      };
      upperOverlay = placePlan(upperPlan, upperBlockTop, upperSide);
      lowerOverlay = placePlan(lowerPlan, lowerBlockTop, lowerSide);
      upperLevels = upperOverlay.items[0]?.levels || [];
      lowerLevels = lowerOverlay.items[0]?.levels || [];
    } else {
      upperLevels = [{ m: 0.5, y: 50 }, { m: -0.5, y: 50 + subSpacing }];
      lowerLevels = [{ m: 0.5, y: 180 }, { m: -0.5, y: 180 + subSpacing }];
      H = 180 + subSpacing + 20;
    }

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hf-trans-svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    // F-labels and F-levels for upper F'=1/2
    const upColor = '#6d28d9';
    const lowColor = '#1d4ed8';
    function drawFGroup(Fval, centerY, levels, color, fLabel, { side = null, overlay = false, item = null } = {}) {
      const g = document.createElementNS(NS, 'g');
      const showShift = overlay && !!side && !side.missing && finiteNumber(item?.shift);
      g.setAttribute('class', 'hf-mf-group is-static');
      g.setAttribute('data-f', String(Fval));
      if (overlay && side) {
        g.setAttribute('data-hyperfine', side.missing ? 'missing' : 'record');
        if (showShift) g.setAttribute('data-shift', String(item.shift));
        if (side.missing) g.setAttribute('data-missing', 'true');
      }
      const titleEl = document.createElementNS(NS, 'title');
      titleEl.textContent = overlay && side
        ? (side.missing
          ? `${fLabel}：${side.missingText || ATLAS_HF_MISSING_TEXT}`
          : showShift
            ? `${fLabel}：相对超精细重心 ${item.shiftText ?? String(item.shift)} MHz（零场 B = 0）`
            : fLabel)
        : fLabel;
      g.appendChild(titleEl);
      const fLab = document.createElementNS(NS, 'text');
      fLab.setAttribute('class', 'hf-mf-f-label');
      fLab.setAttribute('x', labelX);
      fLab.setAttribute('y', centerY + (showShift ? -3 : 4));
      fLab.setAttribute('text-anchor', 'end');
      fLab.setAttribute('fill', 'var(--text-0)');
      fLab.setAttribute('font-weight', '600');
      fLab.setAttribute('font-family', 'Noto Serif SC, serif');
      fLab.setAttribute('font-size', '11');
      fLab.textContent = fLabel;
      g.appendChild(fLab);
      if (showShift) {
        const shiftLab = document.createElementNS(NS, 'text');
        shiftLab.setAttribute('class', 'hf-mf-shift-label');
        shiftLab.setAttribute('x', labelX);
        shiftLab.setAttribute('y', centerY + 12);
        shiftLab.setAttribute('text-anchor', 'end');
        shiftLab.setAttribute('fill', 'var(--text-1)');
        shiftLab.setAttribute('font-size', '10');
        shiftLab.setAttribute('font-family', "'JetBrains Mono', monospace");
        shiftLab.textContent = item.shiftText ?? String(item.shift);
        g.appendChild(shiftLab);
      }
      if (overlay) {
        const fLine = document.createElementNS(NS, 'line');
        fLine.setAttribute('class', 'hf-mf-flevel-line');
        fLine.setAttribute('x1', fLineX1); fLine.setAttribute('x2', fLineX2);
        fLine.setAttribute('y1', centerY); fLine.setAttribute('y2', centerY);
        fLine.setAttribute('stroke', color);
        fLine.setAttribute('stroke-width', '2.4');
        fLine.setAttribute('stroke-linecap', 'round');
        fLine.setAttribute('opacity', '0.95');
        g.appendChild(fLine);
      }
      levels.forEach(lv => {
        const conn = document.createElementNS(NS, 'line');
        conn.setAttribute('class', 'hf-mf-connector');
        conn.setAttribute('x1', overlay ? fLineX2 : labelX + 4); conn.setAttribute('x2', lineX1);
        conn.setAttribute('y1', centerY); conn.setAttribute('y2', lv.y);
        conn.setAttribute('stroke', color);
        conn.setAttribute('stroke-width', '0.6');
        conn.setAttribute('opacity', '0.3');
        g.appendChild(conn);
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('class', 'hf-mf-level-line');
        line.setAttribute('x1', lineX1); line.setAttribute('x2', lineX2);
        line.setAttribute('y1', lv.y); line.setAttribute('y2', lv.y);
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', '1.4');
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('opacity', '0.75');
        g.appendChild(line);
        const mLab = document.createElementNS(NS, 'text');
        mLab.setAttribute('class', 'hf-mf-mlabel');
        mLab.setAttribute('x', mLabelX);
        mLab.setAttribute('y', lv.y + 3);
        mLab.setAttribute('fill', 'var(--text-1)');
        mLab.setAttribute('font-size', '10');
        mLab.setAttribute('font-family', "'JetBrains Mono', monospace");
        mLab.textContent = 'mF=' + mStr(lv.m);
        g.appendChild(mLab);
      });
      return g;
    }
    if (hfOverlay) {
      appendOverlayHeaders(svg, upperOverlay, { NS, W, upper: true });
      appendOverlayHeaders(svg, lowerOverlay, { NS, W, upper: false });
      appendOverlayCentroid(svg, upperOverlay, { NS, lineX1, lineX2 });
      appendOverlayCentroid(svg, lowerOverlay, { NS, lineX1, lineX2 });
    }
    const upCenterY = (upperLevels[0].y + upperLevels[1].y) / 2;
    const lowCenterY = (lowerLevels[0].y + lowerLevels[1].y) / 2;
    svg.appendChild(drawFGroup(0.5, upCenterY, upperLevels, upColor, "F′=1/2", {
      side: upperOverlay?.side || null,
      overlay: hfOverlay,
      item: upperOverlay?.items[0] || null,
    }));
    svg.appendChild(drawFGroup(0.5, lowCenterY, lowerLevels, lowColor, "F=1/2", {
      side: lowerOverlay?.side || null,
      overlay: hfOverlay,
      item: lowerOverlay?.items[0] || null,
    }));

    const upY = {}, lowY = {};
    upperLevels.forEach(l => upY[l.m] = l.y);
    lowerLevels.forEach(l => lowY[l.m] = l.y);

    // Title
    const title = document.createElementNS(NS, 'text');
    title.setAttribute('class', 'hf-diagram-title');
    title.setAttribute('x', W / 2);
    title.setAttribute('y', hfOverlay ? 22 : 18);
    title.setAttribute('text-anchor', 'middle');
    title.setAttribute('fill', 'var(--text-0)');
    title.setAttribute('font-size', '12');
    title.setAttribute('font-weight', '600');
    title.setAttribute('font-family', 'Noto Serif SC, serif');
    title.textContent = `${polInfo.label} 偏振 · ${lines.length} 条超精细诱导允许跃迁`;
    svg.appendChild(title);

    // Subtitle: E1 forbidden, hf-mixed channel note
    const sub = document.createElementNS(NS, 'text');
    sub.setAttribute('x', W / 2);
    sub.setAttribute('y', H - (hfOverlay ? 6 : 4));
    sub.setAttribute('text-anchor', 'middle');
    sub.setAttribute('fill', 'var(--text-2)');
    sub.setAttribute('font-size', '10');
    sub.setAttribute('font-family', 'Times New Roman, SimSun, Songti SC, serif');
    sub.textContent = '超精细混合开启 · 使用有效 F 级约化矩阵元';
    svg.appendChild(sub);

    // Sort lines by m ascending for stable layout
    lines.sort((a, b) => a.m - b.m);

    // Lane x positions
    const laneStart = compact ? (hfOverlay ? 126 : 78) : 150;
    const laneEnd = compact ? (hfOverlay ? 288 : 282) : 410;
    const laneStep = lines.length > 1 ? (laneEnd - laneStart) / (lines.length + 1) : 0;
    lines.forEach((ln, i) => { ln._x = lines.length > 1 ? laneStart + (i + 1) * laneStep : (laneStart + laneEnd) / 2; });

    // Arrow head
    function drawVertHead(x, y, dirY, key) {
      const angle = dirY > 0 ? Math.PI / 2 : -Math.PI / 2;
      const spread = 0.45;
      const legLen = 6;
      [angle + spread, angle - spread].forEach(a => {
        const leg = document.createElementNS(NS, 'line');
        leg.setAttribute('x1', x); leg.setAttribute('y1', y);
        leg.setAttribute('x2', x + legLen * Math.cos(a));
        leg.setAttribute('y2', y + legLen * Math.sin(a));
        leg.setAttribute('stroke', polInfo.color);
        leg.setAttribute('stroke-width', '1.8');
        leg.setAttribute('stroke-linecap', 'round');
        leg.setAttribute('class', 'hf-trans-arrow');
        if (key) leg.setAttribute('data-key', key);
        arrowG.appendChild(leg);
      });
    }

    const arrowG = document.createElementNS(NS, 'g');
    lines.forEach(ln => {
      const x = ln._x;
      const y1 = lowY[ln.m];
      const y2 = upY[ln.mp];
      const midY = (y1 + y2) / 2;
      const lineLen = Math.abs(y2 - y1) || 1;
      const key = channelKey({ F: ln.F, m: ln.m, Fp: ln.Fp, mp: ln.mp, q: ln.q });

      // Line label: angular factor matEl / d_reduced = CG / √(2F′+1) — same
      // convention as the CG matrix table's angular-factor column (σ → ±√3/3,
      // π → ±√6/6); chosen via the Wigner-Eckart chain, not the bare CG.
      const textStr = formatCG(ln.matEl / dRed);
      const textW = textStr.length * 5.8;
      const gapHalf = Math.min(textW / 2 + 2, lineLen / 2 - 4);
      const labelY = hfOverlay
        ? avoidOverlayHeaderBands(midY, y1, y2, gapHalf, [upperOverlay, lowerOverlay])
        : midY;

      const seg1 = document.createElementNS(NS, 'line');
      seg1.setAttribute('x1', x); seg1.setAttribute('y1', y1);
      seg1.setAttribute('x2', x); seg1.setAttribute('y2', labelY + gapHalf);
      seg1.setAttribute('stroke', polInfo.color);
      if(state.transition.spectrum?.dash)seg1.setAttribute('stroke-dasharray',state.transition.spectrum.dash);
      seg1.setAttribute('stroke-width', '2');
      seg1.setAttribute('stroke-linecap', 'round');
      seg1.setAttribute('class', 'hf-trans-arrow');
      seg1.setAttribute('data-key', key);
      arrowG.appendChild(seg1);

      const seg2 = document.createElementNS(NS, 'line');
      seg2.setAttribute('x1', x); seg2.setAttribute('y1', labelY - gapHalf);
      seg2.setAttribute('x2', x); seg2.setAttribute('y2', y2);
      seg2.setAttribute('stroke', polInfo.color);
      if(state.transition.spectrum?.dash)seg2.setAttribute('stroke-dasharray',state.transition.spectrum.dash);
      seg2.setAttribute('stroke-width', '2');
      seg2.setAttribute('stroke-linecap', 'round');
      seg2.setAttribute('class', 'hf-trans-arrow');
      seg2.setAttribute('data-key', key);
      arrowG.appendChild(seg2);

      drawVertHead(x, y1, -1, key);
      drawVertHead(x, y2, 1, key);

      const text = document.createElementNS(NS, 'text');
      text.setAttribute('fill', polInfo.color);
      text.setAttribute('font-size', '9');
      text.setAttribute('font-weight', '600');
      text.setAttribute('font-family', 'Times New Roman, SimSun, Songti SC, serif');
      text.setAttribute('style', 'paint-order: stroke; stroke: rgba(255,255,255,0.96); stroke-width: 3px; stroke-linejoin: round;');
      text.setAttribute('transform', `translate(${x},${labelY}) rotate(-90)`);
      text.setAttribute('x', 0);
      text.setAttribute('y', 3);
      text.setAttribute('class', 'hf-trans-cg');
      text.setAttribute('data-key', key);
      text.setAttribute('text-anchor', 'middle');
      text.textContent = textStr;
      arrowG.appendChild(text);

      appendChannelHit(view, svg, arrowG, ln, y1, y2, polInfo.label, laneStep);
    });

    // Selection highlight / dimming
    const selKey = state.selectedChannel ? channelKey(state.selectedChannel) : null;
    arrowG.querySelectorAll('.hf-trans-arrow, .hf-trans-cg').forEach(el => {
      const k = el.getAttribute('data-key');
      if (selKey) {
        el.classList.toggle('selected', k === selKey);
        el.classList.toggle('dimmed', k !== selKey);
      } else {
        el.classList.remove('selected', 'dimmed');
      }
    });

    svg.appendChild(arrowG);
    if (hfOverlay) liftOverlayText(svg);
    svg.setAttribute('role','group');
    const hfAria = hfModel
      ? `；${hfModel.lower.ariaLabel}；${hfModel.upper.ariaLabel}；虚线为相对超精细重心 0 MHz（零场 B = 0）`
      : '';
    svg.setAttribute('aria-label', `${state.transition.lower} → ${state.transition.upper} ${polInfo.label} 偏振分量图，${view.actionLabel}${hfAria}`);
    svg.querySelectorAll('text').forEach(text=>text.setAttribute('font-size',Math.max(compact ? 11.5 : 13,Number(text.getAttribute('font-size'))||11.5)));
    elTL.innerHTML = '';
    elTL.appendChild(svg);
  }

  function renderTransitionLines() {
    syncFilterControls();
    for (const view of diagramViews) renderTransitionLinesFor(view);
  }

  function renderTransitionLinesFor(view) {
    const elTL = view.root;
    if (!elTL) return;
    if (state.transition?.id === 'T4') {
      elTL.innerHTML = `<div class="trans-empty">${T4_E1_UNAVAILABLE}</div>`;
      return;
    }
    if (!state.transition || (!state.transition.fReducedDipoles && state.dReduced <= 0)) {
      elTL.innerHTML = '<div class="trans-empty">选择跃迁后自动显示超精细跃迁图</div>';
      return;
    }
    if (isHfInduced()) { renderHfInducedLines(view); return; }
    const J = state.J_lower, Jp = state.J_upper;
    if (J === 0 && Jp === 0) {
      elTL.innerHTML = '<div class="trans-empty">J=0 ↔ J′=0：E1 严格禁戒，无超精细跃迁线</div>';
      return;
    }

    const q = state.pol === 'pi' ? 0 : state.pol === 'sigmap' ? 1 : -1;
    const polInfo = {
      pi: { label: 'π', color: transitionInk(state.transition), rule: 'ΔmF = 0' },
      sigmap: { label: 'σ⁺', color: transitionInk(state.transition), rule: 'ΔmF = +1' },
      sigmam: { label: 'σ⁻', color: transitionInk(state.transition), rule: 'ΔmF = −1' }
    }[state.pol];

    // Polarization controls and rule are synchronized at the recalc boundary.

    const lowerFs = state.diagF_lower === 'all' ? getFs(J) : [parseFloat(state.diagF_lower)];
    // Sort upper F′ manifolds by hyperfine energy shift (descending ⇒ highest energy on top).
    // Correct for both A>0 (higher F′ on top) and A<0 (lower F′ on top, e.g. ¹P₁ A=−214 MHz ⇒ F′=1/2 上、F′=3/2 下),
    // consistent with the core-diagram hyperfine hover panel. Falls back to .reverse() if no A data.
    const _upperFsRaw = state.diagF_upper === 'all' ? availableUpperFs() : [parseFloat(state.diagF_upper)];
    const _hfsUp = HYPERFINE_DATA[state.transition.upper];
    const upperFs = _hfsUp
      ? _upperFsRaw.slice().sort((a, b) => {
          const sa = _hfsUp.levels.find(l => l.F === a);
          const sb = _hfsUp.levels.find(l => l.F === b);
          return (sb ? sb.shift : 0) - (sa ? sa.shift : 0);
        })
      : _upperFsRaw.slice().reverse();

    const lines = computeCGChannels().filter(ch => ch.q === q && lowerFs.includes(ch.F) && upperFs.includes(ch.Fp));
    for (const line of lines) {
      if (Math.abs(line.matEl) > 1e-12 && state.P_mW !== null && state.P_mW >= 0 && state.w_um > 0) {
        const {fR} = spRabi(Math.abs(line.matEl), state.P_mW, state.w_um);
        line.rabiStr = rabiToDisplay(fR / 1e6).toPrecision(4) + ' ' + state.rabiUnit;
      }
    }

    if (lines.length === 0) {
      elTL.innerHTML = `<div class="trans-empty">${polInfo.label} 偏振下无允许跃迁</div>`;
      return;
    }

    // ---- Draw SVG hyperfine transition diagram (multiple F manifolds per side) ----
    const NS = 'http://www.w3.org/2000/svg';
    const compact = !!view.compact;
    // The F-level hyperfine overlay is part of the merged atlas figure only;
    // the tools workspace keeps its existing compact diagram unchanged.
    const hfOverlay = view.key === 'atlas';
    const hfModel = hfOverlay ? buildAtlasHyperfineDiagramModel(state.transition) : null;
    const W = compact ? 360 : 560;
    const subSpacing = 20;
    const manifoldGap = 26;
    // Atlas overlay reserves a left column for the F level line (fLineX1→fLineX2)
    // and its label/shift text; the tools workspace keeps its original layout.
    const labelX = compact ? (hfOverlay ? 92 : 58) : 108;
    const fLineX1 = 96;
    const fLineX2 = 114;
    const lineX1 = compact ? (hfOverlay ? 120 : 68) : 124;
    const lineX2 = compact ? (hfOverlay ? 294 : 292) : 430;
    const mLabelX = compact ? (hfOverlay ? 300 : 298) : 437;

    function sublevels(Fval, startY) {
      const n = Math.round(2 * Fval + 1);
      const arr = [];
      for (let i = 0; i < n; i++) {
        const m = Fval - i;
        arr.push({ m, y: startY + i * subSpacing });
      }
      return arr;
    }

    function layoutSide(Fs, regionTop, regionBottom) {
      const items = Fs.map(F => {
        const n = Math.round(2 * F + 1);
        const h = (n - 1) * subSpacing;
        return { F, n, h };
      });
      const totalH = items.reduce((s, it) => s + it.h, 0) + (items.length - 1) * manifoldGap;
      const regionH = regionBottom - regionTop;
      let y = regionTop + (regionH - totalH) / 2;
      for (const it of items) {
        it.centerY = y + it.h / 2;
        it.levels = sublevels(it.F, y);
        y += it.h + manifoldGap;
      }
      return { items, totalH };
    }

    let upperLayout2;
    let lowerLayout2;
    let H;
    let upperOverlay = null;
    let lowerOverlay = null;
    if (hfOverlay) {
      const SIDE_HEADER = 36;
      const SIDE_PAD_TOP = 6;
      const SIDE_PAD_BOTTOM = 8;
      const SIDE_GAP = 36;
      const TITLE_BOTTOM = 32;
      const BOTTOM_PAD = 14;
      const upperSide = hfModel?.upper || null;
      const lowerSide = hfModel?.lower || null;
      const upperPlan = layoutHyperfineManifolds(upperFs, upperSide && !upperSide.missing ? upperSide.levels : [], {
        subSpacing,
        manifoldGap: 18,
      });
      const lowerPlan = layoutHyperfineManifolds(lowerFs, lowerSide && !lowerSide.missing ? lowerSide.levels : [], {
        subSpacing,
        manifoldGap: 18,
      });
      const upperBlockTop = TITLE_BOTTOM;
      const upperBlockH = SIDE_HEADER + SIDE_PAD_TOP + upperPlan.contentH + SIDE_PAD_BOTTOM;
      const lowerBlockTop = upperBlockTop + upperBlockH + SIDE_GAP;
      const lowerBlockH = SIDE_HEADER + SIDE_PAD_TOP + lowerPlan.contentH + SIDE_PAD_BOTTOM;
      H = Math.round(lowerBlockTop + lowerBlockH + BOTTOM_PAD);
      const placePlan = (plan, blockTop, side) => {
        const contentTop = blockTop + SIDE_HEADER + SIDE_PAD_TOP;
        const zeroY = plan.mode === 'proportional' ? contentTop + plan.zeroOffset : null;
        const items = plan.items.map(it => {
          const centerY = plan.mode === 'proportional'
            ? zeroY + it.relY
            : contentTop + it.centerRel;
          const startY = centerY - (it.n - 1) * subSpacing / 2;
          return { ...it, centerY, levels: sublevels(it.F, startY) };
        });
        return { blockTop, contentTop, plan, side, zeroY, items };
      };
      upperOverlay = placePlan(upperPlan, upperBlockTop, upperSide);
      lowerOverlay = placePlan(lowerPlan, lowerBlockTop, lowerSide);
      upperLayout2 = upperOverlay;
      lowerLayout2 = lowerOverlay;
    } else {
      const upperBaseBottom = 155, lowerBaseTop = 205;
      const upperLayout = layoutSide(upperFs, 28, upperBaseBottom);
      const lowerLayout = layoutSide(lowerFs, lowerBaseTop, 330);
      const extraUpper = Math.max(0, upperLayout.totalH - (upperBaseBottom - 28));
      const extraLower = Math.max(0, lowerLayout.totalH - (330 - lowerBaseTop));
      H = 360 + Math.max(extraUpper, extraLower);
      const upperBottom = 28 + (upperBaseBottom - 28) + Math.max(extraUpper, extraLower) / 2;
      const lowerTop = lowerBaseTop - Math.max(extraUpper, extraLower) / 2;
      // Re-layout with expanded regions
      upperLayout2 = layoutSide(upperFs, 28, upperBottom);
      lowerLayout2 = layoutSide(lowerFs, lowerTop, H - 20);
    }

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hf-trans-svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const branchPair = selectedRydbergPair();
    const fpSelectable = view.key === 'atlas' && branchPair.length > 1 && typeof chooseFp === 'function';

    function drawGroup(item, fLabel, color, { interactive = false, selected = false, side = null, overlay = false } = {}) {
      const g = document.createElementNS(NS, 'g');
      const showShift = overlay && !!side && !side.missing && finiteNumber(item.shift);
      g.setAttribute('class', `hf-mf-group ${interactive ? 'is-selectable' : 'is-static'}${selected ? ' is-selected' : ''}`);
      g.setAttribute('data-f', String(item.F));
      if (overlay && side) {
        g.setAttribute('data-hyperfine', side.missing ? 'missing' : 'record');
        if (showShift) g.setAttribute('data-shift', String(item.shift));
        if (side.missing) g.setAttribute('data-missing', 'true');
      } else if (showShift) {
        g.setAttribute('data-shift', String(item.shift));
      }
      const centerY = item.centerY;
      const titleEl = document.createElementNS(NS, 'title');
      if (overlay && side) {
        titleEl.textContent = side.missing
          ? `${fLabel}：${side.missingText || ATLAS_HF_MISSING_TEXT}（mF 子能级按示意间距绘制，不推算 F 位移）`
          : showShift
            ? `${fLabel}：相对超精细重心 ${item.shiftText ?? String(item.shift)} MHz（零场 B = 0）`
            : fLabel;
      } else {
        titleEl.textContent = fLabel;
      }
      g.appendChild(titleEl);

      const levelYs = item.levels.map(lv => lv.y);
      const hitTop = showShift
        ? Math.min(Math.min(...levelYs), centerY - 16) - 2
        : Math.min(...levelYs) - 10;
      const hitBottom = showShift
        ? Math.max(Math.max(...levelYs), centerY + 16) + 2
        : Math.max(...levelYs) + 10;
      if (interactive) {
        const hit = document.createElementNS(NS, 'rect');
        hit.setAttribute('class', 'hf-mf-hit');
        hit.setAttribute('x', '6');
        hit.setAttribute('y', String(hitTop));
        hit.setAttribute('width', String(W - 12));
        hit.setAttribute('height', String(hitBottom - hitTop));
        hit.setAttribute('rx', '6');
        hit.setAttribute('fill', 'transparent');
        hit.setAttribute('pointer-events', 'all');
        g.appendChild(hit);
        g.setAttribute('role', 'button');
        g.setAttribute('tabindex', '0');
        g.setAttribute('aria-label', `末态 ${fLabel}`);
        g.setAttribute('aria-pressed', String(selected));
        g.setAttribute('aria-controls', view.controls);
        const activate = () => {
          if (state.F_upper !== item.F) chooseFp(item.F);
        };
        g.addEventListener('click', activate);
        g.addEventListener('keydown', event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) activate();
        });
      }

      const fLab = document.createElementNS(NS, 'text');
      fLab.setAttribute('class', 'hf-mf-f-label');
      fLab.setAttribute('x', labelX);
      fLab.setAttribute('y', String(centerY + (showShift ? -3 : 4)));
      fLab.setAttribute('text-anchor', 'end');
      fLab.setAttribute('fill', 'var(--text-0)');
      fLab.setAttribute('font-weight', '600');
      fLab.setAttribute('font-family', 'Noto Serif SC, serif');
      fLab.setAttribute('font-size', '11');
      fLab.textContent = fLabel;
      g.appendChild(fLab);

      if (showShift) {
        const shiftLab = document.createElementNS(NS, 'text');
        shiftLab.setAttribute('class', 'hf-mf-shift-label');
        shiftLab.setAttribute('x', labelX);
        shiftLab.setAttribute('y', String(centerY + 12));
        shiftLab.setAttribute('text-anchor', 'end');
        shiftLab.setAttribute('fill', 'var(--text-1)');
        shiftLab.setAttribute('font-size', '10');
        shiftLab.setAttribute('font-family', "'JetBrains Mono', monospace");
        shiftLab.textContent = item.shiftText ?? String(item.shift);
        g.appendChild(shiftLab);
      }

      if (overlay) {
        // The F/F′ manifold is itself a level line left of its mF sublevels.
        const fLine = document.createElementNS(NS, 'line');
        fLine.setAttribute('class', 'hf-mf-flevel-line');
        fLine.setAttribute('x1', fLineX1); fLine.setAttribute('x2', fLineX2);
        fLine.setAttribute('y1', centerY); fLine.setAttribute('y2', centerY);
        fLine.setAttribute('stroke', color);
        fLine.setAttribute('stroke-width', '2.4');
        fLine.setAttribute('stroke-linecap', 'round');
        fLine.setAttribute('opacity', '0.95');
        g.appendChild(fLine);
      }

      item.levels.forEach(lv => {
        const conn = document.createElementNS(NS, 'line');
        conn.setAttribute('class', 'hf-mf-connector');
        conn.setAttribute('x1', overlay ? fLineX2 : labelX + 4); conn.setAttribute('x2', lineX1);
        conn.setAttribute('y1', centerY); conn.setAttribute('y2', lv.y);
        conn.setAttribute('stroke', color);
        conn.setAttribute('stroke-width', '0.6');
        conn.setAttribute('opacity', '0.3');
        g.appendChild(conn);

        const line = document.createElementNS(NS, 'line');
        line.setAttribute('class', 'hf-mf-level-line');
        line.setAttribute('x1', lineX1); line.setAttribute('x2', lineX2);
        line.setAttribute('y1', lv.y); line.setAttribute('y2', lv.y);
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', '1.4');
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('opacity', '0.75');
        g.appendChild(line);

        const mLab = document.createElementNS(NS, 'text');
        mLab.setAttribute('class', 'hf-mf-mlabel');
        mLab.setAttribute('x', mLabelX);
        mLab.setAttribute('y', lv.y + 3);
        mLab.setAttribute('fill', 'var(--text-1)');
        mLab.setAttribute('font-size', '10');
        mLab.setAttribute('font-family', "'JetBrains Mono', monospace");
        mLab.textContent = 'mF=' + mStr(lv.m);
        g.appendChild(mLab);
      });
      return g;
    }

    const upColor = '#6d28d9';
    const lowColor = '#1d4ed8';
    if (hfOverlay) {
      appendOverlayHeaders(svg, upperOverlay, { NS, W, upper: true });
      appendOverlayHeaders(svg, lowerOverlay, { NS, W, upper: false });
      appendOverlayCentroid(svg, upperOverlay, { NS, lineX1, lineX2 });
      appendOverlayCentroid(svg, lowerOverlay, { NS, lineX1, lineX2 });
    }
    upperLayout2.items.forEach(it => svg.appendChild(drawGroup(it, `F′=${fStr(it.F)}`, upColor, {
      interactive: fpSelectable,
      selected: fpSelectable && it.F === state.F_upper,
      side: upperOverlay?.side || null,
      overlay: hfOverlay,
    })));
    lowerLayout2.items.forEach(it => svg.appendChild(drawGroup(it, `F=${fStr(it.F)}`, lowColor, {
      side: lowerOverlay?.side || null,
      overlay: hfOverlay,
    })));

    const upY = {}, lowY = {};
    upperLayout2.items.forEach(it => it.levels.forEach(l => upY[`${it.F},${l.m}`] = l.y));
    lowerLayout2.items.forEach(it => it.levels.forEach(l => lowY[`${it.F},${l.m}`] = l.y));

    const title = document.createElementNS(NS, 'text');
    title.setAttribute('class', 'hf-diagram-title');
    title.setAttribute('x', W / 2);
    title.setAttribute('y', '22');
    title.setAttribute('text-anchor', 'middle');
    title.setAttribute('fill', 'var(--text-0)');
    title.setAttribute('font-size', '12');
    title.setAttribute('font-weight', '600');
    title.setAttribute('font-family', 'Noto Serif SC, serif');
    title.textContent = compact
      ? `${polInfo.label} 偏振 · ${lines.length} 条允许跃迁 · ${polInfo.rule}`
      : `${polInfo.label} 偏振 · ${lines.length} 条允许跃迁 · ${polInfo.rule} · 线标 CG 系数`;
    svg.appendChild(title);

    // Sort transitions for logical left-to-right ordering: by lower F, then lower mF, then upper F', then upper mF'
    lines.sort((a, b) => a.F - b.F || a.m - b.m || a.Fp - b.Fp || a.mp - b.mp);

    // Assign each transition a unique x position — vertical lines, no crossing
    const laneStart = compact ? (hfOverlay ? 126 : 78) : 140;
    const laneEnd = compact ? (hfOverlay ? 288 : 282) : 420;
    const laneStep = lines.length > 1 ? (laneEnd - laneStart) / (lines.length + 1) : 0;
    lines.forEach((ln, i) => { ln._x = lines.length > 1 ? laneStart + (i + 1) * laneStep : (laneStart + laneEnd) / 2; });

    // Chevron arrow head: tip on the level line, legs pointing inward
    function drawVertHead(x, y, dirY, key) {
      const angle = dirY > 0 ? Math.PI / 2 : -Math.PI / 2;
      const spread = 0.45;
      const legLen = 6;
      [angle + spread, angle - spread].forEach(a => {
        const leg = document.createElementNS(NS, 'line');
        leg.setAttribute('x1', x); leg.setAttribute('y1', y);
        leg.setAttribute('x2', x + legLen * Math.cos(a));
        leg.setAttribute('y2', y + legLen * Math.sin(a));
        leg.setAttribute('stroke', polInfo.color);
        leg.setAttribute('stroke-width', '1.8');
        leg.setAttribute('stroke-linecap', 'round');
        leg.setAttribute('class', 'hf-trans-arrow');
        if (key) leg.setAttribute('data-key', key);
        arrowG.appendChild(leg);
      });
    }

    const arrowG = document.createElementNS(NS, 'g');
    lines.forEach(ln => {
      const x = ln._x;
      const y1 = lowY[`${ln.F},${ln.m}`];
      const y2 = upY[`${ln.Fp},${ln.mp}`];
      const midY = (y1 + y2) / 2;
      const lineLen = Math.abs(y2 - y1) || 1;
      const q = state.pol === 'pi' ? 0 : state.pol === 'sigmap' ? 1 : -1;
      const key = channelKey({ F: ln.F, m: ln.m, Fp: ln.Fp, mp: ln.mp, q: q });

      const textStr = formatCG(ln.angFactor);
      const textW = textStr.length * 5.8;
      const gapHalf = Math.min(textW / 2 + 2, lineLen / 2 - 4);
      const labelY = hfOverlay
        ? avoidOverlayHeaderBands(midY, y1, y2, gapHalf, [upperOverlay, lowerOverlay])
        : midY;

      // Two vertical segments with a gap for the label
      const seg1 = document.createElementNS(NS, 'line');
      seg1.setAttribute('x1', x); seg1.setAttribute('y1', y1);
      seg1.setAttribute('x2', x); seg1.setAttribute('y2', labelY + gapHalf);
      seg1.setAttribute('stroke', polInfo.color);
      if(state.transition.spectrum?.dash)seg1.setAttribute('stroke-dasharray',state.transition.spectrum.dash);
      seg1.setAttribute('stroke-width', '2');
      seg1.setAttribute('stroke-linecap', 'round');
      seg1.setAttribute('class', 'hf-trans-arrow');
      seg1.setAttribute('data-key', key);
      arrowG.appendChild(seg1);

      const seg2 = document.createElementNS(NS, 'line');
      seg2.setAttribute('x1', x); seg2.setAttribute('y1', labelY - gapHalf);
      seg2.setAttribute('x2', x); seg2.setAttribute('y2', y2);
      seg2.setAttribute('stroke', polInfo.color);
      if(state.transition.spectrum?.dash)seg2.setAttribute('stroke-dasharray',state.transition.spectrum.dash);
      seg2.setAttribute('stroke-width', '2');
      seg2.setAttribute('stroke-linecap', 'round');
      seg2.setAttribute('class', 'hf-trans-arrow');
      seg2.setAttribute('data-key', key);
      arrowG.appendChild(seg2);

      // Arrow heads at both endpoints — tips exactly on level lines, legs inward
      drawVertHead(x, y1, -1, key);  // tip at lower level, legs pointing up (inward)
      drawVertHead(x, y2, 1, key);   // tip at upper level, legs pointing down (inward)

      // Label along the vertical line (rotated -90°), in the gap
      const text = document.createElementNS(NS, 'text');
      text.setAttribute('fill', polInfo.color);
      text.setAttribute('font-size', '9');
      text.setAttribute('font-weight', '600');
      text.setAttribute('font-family', 'Times New Roman, SimSun, Songti SC, serif');
      text.setAttribute('style', 'paint-order: stroke; stroke: rgba(255,255,255,0.96); stroke-width: 3px; stroke-linejoin: round;');
      text.setAttribute('transform', `translate(${x},${labelY}) rotate(-90)`);
      text.setAttribute('x', 0);
      text.setAttribute('y', 3);
      text.setAttribute('class', 'hf-trans-cg');
      text.setAttribute('data-key', key);
      text.setAttribute('text-anchor', 'middle');
      text.textContent = textStr;
      arrowG.appendChild(text);

      appendChannelHit(view, svg, arrowG, ln, y1, y2, polInfo.label, laneStep);
    })

    // Apply selection highlight / dimming
    const selKey = state.selectedChannel ? channelKey(state.selectedChannel) : null;
    arrowG.querySelectorAll('.hf-trans-arrow, .hf-trans-cg').forEach(el => {
      const k = el.getAttribute('data-key');
      if (selKey) {
        el.classList.toggle('selected', k === selKey);
        el.classList.toggle('dimmed', k !== selKey);
      } else {
        el.classList.remove('selected', 'dimmed');
      }
    });

    svg.appendChild(arrowG);
    if (hfOverlay) liftOverlayText(svg);
    svg.setAttribute('role','group');
    const hfAria = hfModel
      ? `；${hfModel.lower.ariaLabel}；${hfModel.upper.ariaLabel}；虚线为相对超精细重心 0 MHz（零场 B = 0）`
      : '';
    svg.setAttribute('aria-label', `${state.transition.lower} → ${state.transition.upper} ${polInfo.label} 偏振分量图，${view.actionLabel}${hfAria}`);
    svg.querySelectorAll('text').forEach(text=>text.setAttribute('font-size',Math.max(compact ? 11.5 : 13,Number(text.getAttribute('font-size'))||11.5)));
    elTL.innerHTML = '';
    elTL.appendChild(svg);
  }

  // Both tables use the signed angular factor plotted next to each mF line.
  // The atlas table is complete: it groups every F → F′ branch and every
  // π / σ⁺ / σ⁻ channel of the selected transition instead of filtering to the
  // active polarization or a single F pair.
  function renderCGTable(body, channels, atlas = false) {
    const focusedChannel = body.querySelector('button:focus')?.dataset.channelKey;
    const countEl = atlas ? document.getElementById('atlasMfCoefficientCount') : null;
    if (!channels.length) {
      const reason = state.transition?.id === 'T4' ? T4_E1_UNAVAILABLE
        : atlas ? '当前跃迁的 F → F′ 无可用角向因子。' : 'E1 禁戒 (J=0 ↔ J′=0 或约化矩阵元为零)';
      body.innerHTML = atlas ? `<tr><td colspan="4" class="coefficient-empty">${reason}</td></tr>`
        : `<tr><td colspan="5" style="padding:16px;color:var(--text-2)">${reason}</td></tr>`;
      if (countEl) countEl.textContent = '';
      return;
    }
    const selKey = state.selectedChannel ? channelKey(state.selectedChannel) : null;
    const hfMode = isHfInduced();
    const branchMode = !!state.transition.fReducedDipoles;
    const controls = atlas ? 'atlasMfDiagram atlasSelectionDetails' : 'rabiResult';
    const action = atlas ? '选择此分量' : '查看此通道的 Rabi 结果';
    const rowHtml = ch => {
      const key = channelKey(ch);
      const cls = key === selKey ? 'selected-cg' : '';
      const lower = atlas ? mStr(ch.m) : `|F=${fStr(ch.F)}, m<sub>F</sub>=${mStr(ch.m)}⟩`;
      const upper = atlas ? mStr(ch.mp) : `|F′=${fStr(ch.Fp)}, m<sub>F</sub>′=${mStr(ch.mp)}⟩`;
      const polClass = atlas ? ` class="${ch.q === 0 ? 'pi' : 'sigma'}"` : '';
      let html = `<tr class="${cls}" data-key="${key}">
        <td><button type="button" class="channel-select" data-channel-key="${key}" aria-label="从 F=${fraction(ch.F)}，mF=${magnetic(ch.m)} 到 F′=${fraction(ch.Fp)}，mF′=${magnetic(ch.mp)}，${polLabel(ch.q)}" aria-pressed="${key === selKey}" aria-controls="${controls}" title="${action}">${lower}</button></td>
        <td>${upper}</td>
        <td${polClass}>${polLabel(ch.q)}</td>
        <td style="font-family:var(--mono)">${formatCG(ch.angFactor)}</td>`;
      if (!atlas) {
        const matCell = hfMode || branchMode
          ? '<span style="font-family:var(--mono);color:var(--accent)">' + (ch.matEl >= 0 ? '+' : '−') + Math.abs(ch.matEl).toExponential(branchMode ? 6 : 2) + '</span>'
          : '<span style="font-family:var(--mono)">' + (ch.matEl >= 0 ? '+' : '−') + Math.abs(ch.matEl).toFixed(4) + '</span>';
        html += `<td>${matCell} <span style="color:var(--text-2);font-size:12px">ea₀</span></td>`;
      }
      html += '</tr>';
      return html;
    };
    let html = '';
    if (atlas) {
      for (const group of buildAtlasCoefficientGroups(channels)) {
        const current = group.F === state.F_lower && group.Fp === state.F_upper;
        const polarizations = [...new Set(group.rows.map(ch => polLabel(ch.q)))].join(' / ');
        html += `<tr class="atlas-cg-group${current ? ' is-current' : ''}" data-group-key="${group.F}|${group.Fp}">
          <th scope="rowgroup" colspan="4">
            <span class="atlas-cg-group-inner">
              <span class="atlas-cg-group-pair">F = ${fStr(group.F)} → F′ = ${fStr(group.Fp)}</span>
              <span class="atlas-cg-group-meta">${group.rows.length} 条 · ${polarizations}${current ? ' · 当前 F→F′' : ''}</span>
            </span>
          </th>
        </tr>`;
        for (const ch of group.rows) html += rowHtml(ch);
      }
      if (countEl) countEl.textContent = `全部偏振 · ${channels.length} 条允许通道`;
    } else {
      for (const ch of channels) html += rowHtml(ch);
    }
    body.innerHTML = html;
    const channelsByKey = new Map(channels.map(ch => [channelKey(ch), ch]));
    Array.from(body.querySelectorAll('tr[data-key]')).forEach(row => {
      const channel = channelsByKey.get(row.dataset.key);
      if (!channel) return;
      row.addEventListener('click', event => {
        // Let researchers select and copy cell text without activating the row.
        const selection = window.getSelection();
        if (!event.target.closest('button') && selection && !selection.isCollapsed && selection.containsNode(row, true)) return;
        state.pol = channel.q === 0 ? 'pi' : channel.q === 1 ? 'sigmap' : 'sigmam';
        selectHFChannel(channel, atlas ? 'atlas-table' : 'table');
      });
      if (row.dataset.key === focusedChannel) row.querySelector('button')?.focus({preventScroll:true});
    });
  }

  function revealSelectedAtlasRow() {
    const key = state.selectedChannel ? channelKey(state.selectedChannel) : null;
    if (!key) { lastRevealedChannelKey = null; return; }
    if (key === lastRevealedChannelKey) return;
    lastRevealedChannelKey = key;
    if (!atlasCGTableBody) return;
    const row = [...atlasCGTableBody.querySelectorAll('tr[data-key]')].find(item => item.dataset.key === key);
    const scroller = atlasCGTableBody.closest('.atlas-cg-scroll');
    if (!row || !scroller || scroller.scrollHeight <= scroller.clientHeight + 1) return;
    const head = atlasCGTableBody.closest('table')?.querySelector('thead');
    const headHeight = head ? head.getBoundingClientRect().height : 0;
    const box = scroller.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    const visibleTop = box.top + headHeight;
    if (rect.top < visibleTop) scroller.scrollTop += rect.top - visibleTop - 2;
    else if (rect.bottom > box.bottom) scroller.scrollTop += rect.bottom - box.bottom + 2;
  }
  // ---- Compute effective dipole for selected F, F', polarization ----


  // ---- Full recalc & render ----
  function recalc() {
    syncPolarizationButtons();
    syncFpControl();
    // Matrix elements (effective dipole; drives Rabi-P viz via state.dEff)
    const { dEff } = computeDEff();
    state.dEff = dEff;

    const channels = computeCGChannels();
    renderCGTable(elCGTableBody, channels);
    if (atlasCGTableBody) {
      // Complete table for the selected transition: every F → F′ branch (both
      // saved Rydberg F′ branches included) and every π / σ⁺ / σ⁻ channel,
      // matching the full CG matrix in #secCalc row for row.
      renderCGTable(atlasCGTableBody, channels, true);
      revealSelectedAtlasRow();
    }
    // Transition lines (π / σ⁺ / σ⁻)
    renderTransitionLines();
    store.publish();
  }

  // ---- Find level J (checks CORE_LEVELS then RYDBERG_QC_DATA) ----
  function findLevelJ(term) {
    var core = CORE_LEVELS.find(l => l.term === term);
    if (core) return core.J;
    var ryd = RYDBERG_QC_DATA.rydStates.find(s => s.label === term);
    if (ryd) return ryd.J;
    return null;
  }

  // ---- Load transition ----
  function setTransition(t, resetFilters = true) {
    var lowerJ = findLevelJ(t.lower);
    var upperJ = t.upperJ ?? findLevelJ(t.upper);
    if (lowerJ === null || upperJ === null) return;

    state.transition = t;
    state.selectedChannel = null;
    state.J_lower = lowerJ;
    state.J_upper = upperJ;
    state.wavelength_nm = t.wavelength_vac_nm;

    // d_reduced — keep numeric for computation, display uses original formatted value
    const d = t.d_num || 0;
    state.dReduced = d;
    state.dReduced_display = typeof t.d_reduced_ea0 === 'string' ? t.d_reduced_ea0 : null;

    // linewidth
    if (t.Gamma_per_s_num && t.Gamma_per_s_num > 0) {
      state.gamma_kHz = t.Gamma_per_s_num / 1e3; // angular? No, Gamma is in per second (angular rate)
      // Wait: Gamma_per_s is the angular decay rate Γ. The linewidth FWHM is Γ/2π.
      // But from the data: T2 says linewidth_FWHM = 2π × 182.4 kHz, so Γ/2π = 182.4 kHz → Γ = 2π·182.4e3 rad/s
      // And Gamma_per_s_num = 1.146e6 = 2π * 182.4e3 ≈ 1.146e6. Yes! Gamma_per_s is angular rate Γ.
      // So linewidth in Hz (Γ/2π) = Gamma_per_s_num / (2π).
      // But for d_cyc formula we need angular rate Γ = Gamma_per_s_num.
      // Actually we want gamma_Hz = Γ/2π = linewidth FWHM in Hz.
      state.gamma_kHz = t.Gamma_per_s_num / (2 * Math.PI) / 1e3;
    } else {
      state.gamma_kHz = null;
    }

    // F selects
    if (resetFilters) populateFSelects();
    return true;
  }

  function loadTransition(t) {
    if (setTransition(t)) recalc();
  }

  // ---- Event handlers ----
  for (const view of diagramViews) {
    view.lower?.addEventListener('change', e => {
      state.diagF_lower = e.target.value==='all'?'all':Number(e.target.value);
      renderTransitionLines();
      store.publish();
    });
    view.upper?.addEventListener('change', e => {
      state.diagF_upper = e.target.value==='all'?'all':Number(e.target.value);
      renderTransitionLines();
      store.publish();
    });
    view.pol?.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (btn) setPolarization(btn.dataset.pol);
    });
    view.fp?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-fp]');
      if (!btn || btn.disabled || typeof chooseFp !== 'function') return;
      const Fp = Number(btn.dataset.fp);
      if (state.F_upper !== Fp) chooseFp(Fp);
    });
  }

  // Polarization segment (shared between input panel and diagram toolbar)
  function setPolarization(pol) {
    if (!['pi', 'sigmap', 'sigmam'].includes(pol)) throw new RangeError('未知偏振');
    state.pol = pol;
    // Changing polarization invalidates a previously selected channel
    state.selectedChannel = null;
    recalc();
    if (typeof notifyChanged === 'function') notifyChanged();
  }

  function syncPolarizationButtons() {
    for (const view of diagramViews) {
      syncPolarizationView(view.pol ? [...view.pol.querySelectorAll('button')] : [], view.rule, state.pol);
    }
  }
  function notifyChanged() { store.publish(); }
  const api = Object.freeze({
    loadTransition,
    getState: store.getState,
    onChange: store.subscribe,
    patchInputs(patch) { for(const [key,value] of Object.entries(patch)) state[key]=value; recalc(); },
    restore(snapshot) {
      const t=CORE_TRANSITIONS.find(t=>t.id===snapshot.transition.id)||
        RYDBERG_QC_TRANSITIONS.find(t=>t.id===snapshot.transition.id)||
        RYDBERG_SERIES_TRANSITIONS.find(t=>t.id===snapshot.transition.id);
      if(!t)throw Error('当前数据中不存在待恢复的跃迁');
      loadTransition(t);
      for(const key of ['F_lower','F_upper','diagF_lower','diagF_upper','pol','P_mW','w_um','fR_MHz','selectedChannel','calcMode','powerUnit','rabiUnit','solveFor','calculatorUnits','beamDefinition','beamInput'])if(key in snapshot)state[key]=snapshot[key];
      syncFilterControls();
      recalc();
    },
    channels: () => computeCGChannels(),
    setPolarization,
  });
  elCGTableBody.setAttribute('aria-label','全部允许偏振分量，选择通道查看 Rabi 结果');
  const defaultT=CORE_TRANSITIONS.find(t=>t.id==='T2');
  api.loadTransition(defaultT);
  return api;

}
