import {
  CATALOG,
  HYPERFINE_DATA,
  getLevelRecord,
  getTransitionRecord,
} from '../data/catalog.js';
import { renderDiagramSourceMarks } from './diagram-references.js';
import { escapeHTML, evidenceLabel, reviewLabel } from './source-panel.js';

export const ATLAS_HYPERFINE_TITLE = '超精细结构';
export const ATLAS_HF_MISSING_TEXT = '该能级无超精细记录';

const F_TEXT = Object.freeze({ 0.5: '1/2', 1.5: '3/2', 2.5: '5/2', 3.5: '7/2' });

const finiteNumber = value => typeof value === 'number' && Number.isFinite(value);
const plainNumber = value => (finiteNumber(value) ? String(Number(value.toPrecision(10))) : '缺失');

function signedNumber(value) {
  if (!finiteNumber(value)) return '缺失';
  if (value === 0) return '0';
  return `${value < 0 ? '−' : '+'}${plainNumber(Math.abs(value))}`;
}

function fText(value) {
  return F_TEXT[value] || plainNumber(value);
}

function uncertaintyText(value) {
  if (!finiteNumber(value)) return '不确定度未给出';
  if (value === 0) return '± 0';
  return `± ${plainNumber(Math.abs(value))}`;
}

function energyCmValue(levelRecord) {
  const value = levelRecord?.quantities?.energy_cm?.value;
  return finiteNumber(value) ? value : null;
}

function makeLevel(level) {
  const F = finiteNumber(level?.F) ? level.F : null;
  const shift = finiteNumber(level?.shift) ? level.shift : null;
  return {
    F,
    FText: F === null ? '缺失' : fText(F),
    shift,
    shiftText: signedNumber(shift),
  };
}

/**
 * Build one row per hyperfine state in data/hyperfine.json: the 11 `states`
 * entries plus the saved 65S zero-field data. Values come from the catalog
 * projection only; nothing is typed in the view layer.
 */
export function buildAtlasHyperfineRows({
  states = CATALOG.hyperfine.states,
  saved65S = CATALOG.hyperfine.saved65S,
  saved65Data = HYPERFINE_DATA['65³S₁'],
} = {}) {
  const rows = [];
  Object.entries(states || {}).forEach(([term, entry]) => {
    const legacy = entry.legacy || {};
    const levelRecord = getLevelRecord(entry.levelId);
    const attributes = levelRecord?.attributes || {};
    const sourceIds = entry.sourceId ? [entry.sourceId] : [];
    const levels = (legacy.levels || []).map(makeLevel);
    rows.push({
      key: term,
      term,
      levelId: entry.levelId,
      effective: false,
      config: attributes.config || '缺失',
      J: finiteNumber(attributes.J) ? attributes.J : null,
      JText: finiteNumber(attributes.J) ? String(attributes.J) : '缺失',
      A: finiteNumber(legacy.A) ? legacy.A : null,
      AText: signedNumber(legacy.A),
      uncertainty: finiteNumber(entry.uncertainty) ? entry.uncertainty : null,
      AUncertaintyText: uncertaintyText(entry.uncertainty),
      levels,
      levelsText: levels.map(level => `F = ${level.FText}：${level.shiftText} MHz`).join('；'),
      sourceId: entry.sourceId || null,
      sourceIds,
      sourceMarksHTML: renderDiagramSourceMarks(sourceIds),
      evidenceKind: entry.evidenceKind || null,
      evidenceText: evidenceLabel(entry.evidenceKind),
      reviewStatus: entry.reviewStatus || null,
      reviewText: reviewLabel(entry.reviewStatus, entry.evidenceKind === 'internal-calculation'),
      energyCmValue: energyCmValue(levelRecord),
      order: rows.length,
    });
  });

  if (saved65S) {
    const term = '65³S₁';
    const levelRecord = getLevelRecord(saved65S.levelId);
    const attributes = levelRecord?.attributes || {};
    const savedLevels = (saved65Data?.levels || saved65S.csv?.rows?.map(row => ({
      F: Number(row.F),
      shift: Number(row.shift_over_h_MHz),
    })) || []).map(makeLevel);
    const savedA = finiteNumber(saved65Data?.A)
      ? saved65Data.A
      : Number(saved65S.csv?.rows?.[0]?.A_eff_over_h_MHz);
    const A = finiteNumber(savedA) ? savedA : null;
    const sourceIds = saved65S.sourceId ? [saved65S.sourceId] : [];
    rows.push({
      key: term,
      term,
      levelId: saved65S.levelId,
      effective: true,
      config: attributes.config || '缺失',
      J: finiteNumber(attributes.J) ? attributes.J : null,
      JText: finiteNumber(attributes.J) ? String(attributes.J) : '缺失',
      A,
      AText: signedNumber(A),
      uncertainty: null,
      AUncertaintyText: uncertaintyText(null),
      levels: savedLevels,
      levelsText: savedLevels.map(level => `F = ${level.FText}：${level.shiftText} MHz`).join('；'),
      sourceId: saved65S.sourceId || null,
      sourceIds,
      sourceMarksHTML: renderDiagramSourceMarks(sourceIds),
      evidenceKind: saved65S.evidenceKind || null,
      evidenceText: evidenceLabel(saved65S.evidenceKind),
      reviewStatus: saved65S.reviewStatus || null,
      reviewText: reviewLabel(saved65S.reviewStatus, saved65S.evidenceKind === 'internal-calculation'),
      energyCmValue: energyCmValue(levelRecord),
      order: rows.length,
    });
  }

  return rows.sort((left, right) => {
    const leftHas = left.energyCmValue !== null;
    const rightHas = right.energyCmValue !== null;
    if (leftHas && rightHas) return left.energyCmValue - right.energyCmValue || left.order - right.order;
    if (leftHas !== rightHas) return leftHas ? -1 : 1;
    return left.order - right.order;
  });
}

function rowForLevelId(rows, levelId) {
  if (!levelId) return { row: null, matchType: null };
  const direct = rows.find(row => row.levelId === levelId);
  if (direct) return { row: direct, matchType: 'levelId' };
  const level = getLevelRecord(levelId);
  const config = level?.attributes?.config;
  if (level?.attributes?.type === 'rydberg' && config) {
    // Rydberg series entries describe a single F′ component (for example
    // 65S · F′=3/2). The zero-field hyperfine record is kept per term/config,
    // so resolve it through the generated level's configuration.
    const candidates = rows.filter(row => row.config === config);
    if (candidates.length === 1) return { row: candidates[0], matchType: 'rydberg-config' };
  }
  return { row: null, matchType: null };
}

function sideLevelId(record, transition, role) {
  if (record) return role === 'lower' ? record.lowerLevelId || null : record.upperLevelId || null;
  const label = role === 'lower' ? transition.lower : transition.upper;
  return CATALOG.levels.records.find(item => item.attributes?.term === label)?.id || null;
}

function resolveSide(role, transition, record, rows) {
  const levelId = sideLevelId(record, transition, role);
  const level = levelId ? getLevelRecord(levelId) : null;
  const { row, matchType } = rowForLevelId(rows, levelId);
  const label = level?.attributes?.term
    || (role === 'lower' ? transition.lower : transition.upper)
    || '未知能级';
  const selectedFp = role === 'upper' && finiteNumber(transition.Fp) ? transition.Fp : null;
  return {
    role,
    roleLabel: role === 'lower' ? '初态' : '末态',
    roleDetail: role === 'lower' ? '下能级' : '上能级',
    levelId,
    level,
    label,
    levelLabel: row && label !== row.term ? label : null,
    config: level?.attributes?.config || null,
    J: finiteNumber(level?.attributes?.J) ? level.attributes.J : null,
    row: row || null,
    missing: !row,
    matchType,
    selectedFp,
  };
}

/**
 * Map the currently selected transition (T1–T7, R1–R7 or a Rydberg series
 * branch) to the lower/upper hyperfine rows. Missing records stay missing.
 */
export function resolveAtlasHyperfineSelection(transition, rows = buildAtlasHyperfineRows()) {
  if (!transition) return null;
  const record = getTransitionRecord(transition.id) || null;
  return {
    transitionId: transition.id || '',
    transitionLabel: `${transition.lower || '未知'} → ${transition.upper || '未知'}`,
    lower: resolveSide('lower', transition, record, rows),
    upper: resolveSide('upper', transition, record, rows),
  };
}

function roleMap(selection) {
  const map = new Map();
  if (!selection) return map;
  for (const [role, side] of [['lower', selection.lower], ['upper', selection.upper]]) {
    if (side?.row?.levelId) {
      const list = map.get(side.row.levelId) || [];
      list.push(role);
      map.set(side.row.levelId, list);
    }
  }
  return map;
}

function renderSplittingSvg(row, side) {
  const width = 340;
  const height = 176;
  const top = 30;
  const bottom = 20;
  const plotLeft = 82;
  const plotRight = 172;
  const shiftX = 180;
  const fLabelX = 10;
  const shifts = row.levels.map(level => level.shift).filter(finiteNumber);
  const min = shifts.length ? Math.min(...shifts) : 0;
  const max = shifts.length ? Math.max(...shifts) : 0;
  const span = max - min;
  const hasSpread = span > 1e-9;
  const yFor = shift => (hasSpread
    ? top + ((max - shift) / span) * (height - top - bottom)
    : height / 2);
  const round = value => Number(value.toFixed(2));
  const zeroVisible = hasSpread && min <= 0 && max >= 0;
  const zeroMarkup = zeroVisible
    ? `<line class="atlas-hf-zero-line" x1="${plotLeft - 6}" y1="${round(yFor(0))}" x2="${width - 10}" y2="${round(yFor(0))}"><title>相对重心 0 MHz</title></line>`
    : '';
  const levelMarkup = row.levels.map(level => {
    const y = yFor(level.shift);
    const selected = side.selectedFp !== null && level.F !== null
      && Math.abs(level.F - side.selectedFp) < 1e-9;
    return `<g class="atlas-hf-fp${selected ? ' is-selected-fp' : ''}" data-f="${escapeHTML(String(level.F ?? ''))}" data-shift="${escapeHTML(String(level.shift ?? ''))}"${selected ? ' data-selected-fp="true"' : ''}>
      <text class="atlas-hf-f-label" x="${fLabelX}" y="${round(y + 4)}">F = ${escapeHTML(level.FText)}</text>
      <line class="atlas-hf-level-line" x1="${plotLeft}" y1="${round(y)}" x2="${plotRight}" y2="${round(y)}"></line>
      <text class="atlas-hf-shift-label" x="${shiftX}" y="${round(y + 4)}">${escapeHTML(level.shiftText)} MHz</text>
      ${selected ? `<text class="atlas-hf-fp-badge" x="${plotRight}" y="${round(y - 7)}" text-anchor="end">当前分支 F′</text>` : ''}
    </g>`;
  }).join('');
  const aLabel = row.effective ? '有效 A_eff' : 'A';
  const aria = `${row.term} F 能级劈裂：${aLabel} = ${row.AText} MHz，${row.levelsText}`;
  return `<svg class="atlas-hf-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHTML(aria)}" focusable="false">
    <title>${escapeHTML(row.term)} F 能级劈裂（相对位移 / MHz）</title>
    ${zeroMarkup}${levelMarkup}
  </svg>`;
}

function renderMissingCard(side) {
  return `<article class="atlas-hf-level-card atlas-hf-level-card--${side.role}" data-role="${side.role}" data-missing="true" data-level-label="${escapeHTML(side.label)}">
    <header class="atlas-hf-level-head">
      <span class="atlas-hf-role">${escapeHTML(side.roleLabel)} · ${escapeHTML(side.roleDetail)}</span>
      <strong class="atlas-hf-term">${escapeHTML(side.label)}</strong>
      ${side.config ? `<span class="atlas-hf-meta">${escapeHTML(side.config)}${side.J !== null ? ` · J = ${escapeHTML(String(side.J))}` : ''}</span>` : ''}
    </header>
    <div class="atlas-hf-missing-box">
      <p class="atlas-hf-missing">${escapeHTML(ATLAS_HF_MISSING_TEXT)}</p>
      <p class="atlas-hf-missing-note">data/hyperfine.json 未收录此能级${side.levelId ? `（能级 ID：${escapeHTML(side.levelId)}）` : ''}；不显示、也不推算 F 位移。</p>
    </div>
  </article>`;
}

function renderLevelCard(side) {
  if (side.missing) return renderMissingCard(side);
  const row = side.row;
  const metaParts = [];
  if (row.config && row.config !== '缺失') metaParts.push(row.config);
  if (row.JText !== '缺失') metaParts.push(`J = ${row.JText}`);
  if (side.levelLabel) metaParts.push(`当前跃迁：${side.levelLabel}`);
  const aPrefix = row.effective ? '有效 A<sub>eff</sub>' : 'A';
  const effectiveNote = row.effective
    ? `<p class="atlas-hf-effective-note">有效 A<sub>eff</sub> = (2/3)ΔE/h 仅适用于 65S 零场两支，非纯 J 模型裸常数；独立实验验证与总模型不确定度尚未建立。详见 <a href="#ryd65HyperfineData">65S 零场超精细数据</a>。</p>`
    : '';
  const selectedFpNote = side.selectedFp !== null && row.levels.some(level => level.F !== null && Math.abs(level.F - side.selectedFp) < 1e-9)
    ? `<p class="atlas-hf-branch-note">当前所选分支：F′ = ${escapeHTML(fText(side.selectedFp))}（图中加粗标记）。</p>`
    : '';
  return `<article class="atlas-hf-level-card atlas-hf-level-card--${side.role}" data-role="${side.role}" data-missing="false" data-term="${escapeHTML(row.term)}">
    <header class="atlas-hf-level-head">
      <span class="atlas-hf-role">${escapeHTML(side.roleLabel)} · ${escapeHTML(side.roleDetail)}</span>
      <strong class="atlas-hf-term">${escapeHTML(row.term)}</strong>
      ${metaParts.length ? `<span class="atlas-hf-meta">${escapeHTML(metaParts.join(' · '))}</span>` : ''}
    </header>
    <p class="atlas-hf-constants">
      <span class="atlas-hf-a">${aPrefix} = ${escapeHTML(row.AText)} MHz</span>
      <span class="atlas-hf-unc">${escapeHTML(row.AUncertaintyText)}</span>
      ${row.sourceMarksHTML}
    </p>
    ${effectiveNote}
    ${selectedFpNote}
    ${renderSplittingSvg(row, side)}
  </article>`;
}

/** Render the selected-transition F splitting figure (lower + upper cards). */
export function renderAtlasHyperfineSplitHTML({ selection = null } = {}) {
  if (!selection) {
    return `<div class="atlas-hf-split-head">
      <h3 class="atlas-hf-split-title" id="atlasHyperfineSplitTitle">所选跃迁的 F 能级劈裂</h3>
    </div>
    <p class="atlas-hf-empty">当前未选择跃迁；选择能级图中的跃迁（T1–T7、R1–R7 或里德堡分支）后显示其初态与末态的 F 位移。</p>`;
  }
  return `<div class="atlas-hf-split-head">
    <h3 class="atlas-hf-split-title" id="atlasHyperfineSplitTitle">所选跃迁的 F 能级劈裂</h3>
    <p class="atlas-hf-split-transition">${escapeHTML(selection.transitionId)} · ${escapeHTML(selection.transitionLabel)}</p>
  </div>
  <div class="atlas-hf-split-grid">
    ${renderLevelCard(selection.lower)}
    ${renderLevelCard(selection.upper)}
  </div>
  <p class="atlas-hf-split-note">初态与末态分别用蓝 / 紫区分；纵轴为各能级内相对超精细重心的 F 位移（MHz，零场 B = 0）。两个能级各自按相对比例绘制，纵向不代表能级间绝对能量差；虚线为相对重心 0。</p>`;
}

function renderShiftItems(row) {
  return row.levels.map(level =>
    `<li>F = ${escapeHTML(level.FText)}：${escapeHTML(level.shiftText)} MHz</li>`,
  ).join('');
}

function renderA(row) {
  const prefix = row.effective ? '有效 A<sub>eff</sub>' : 'A';
  return `<span class="atlas-hf-a-main">${prefix} = ${escapeHTML(row.AText)} MHz</span>
    <span class="atlas-hf-a-unc">${escapeHTML(row.AUncertaintyText)}</span>
    ${row.effective ? '<span class="atlas-hf-a-note">混合态间隔定义；见 <a href="#ryd65HyperfineData">65S 零场超精细数据</a></span>' : ''}`;
}

function renderHyperfineRow(row, roles) {
  const classes = ['atlas-hf-row'];
  for (const role of roles) classes.push(`is-${role}`);
  return `<tr id="atlas-hyperfine-${escapeHTML(row.levelId)}" class="${classes.join(' ')}" data-term="${escapeHTML(row.term)}" data-level-id="${escapeHTML(row.levelId)}" data-effective="${row.effective ? 'true' : 'false'}">
    <th scope="row" class="atlas-hf-term">${escapeHTML(row.term)}${row.effective ? '<span class="atlas-hf-term-tag">保存的零场数据</span>' : ''}</th>
    <td class="atlas-hf-config">${escapeHTML(row.config)}</td>
    <td class="atlas-hf-j">${escapeHTML(row.JText)}</td>
    <td class="atlas-hf-a">${renderA(row)}</td>
    <td class="atlas-hf-shifts"><ul class="atlas-hf-shift-list">${renderShiftItems(row)}</ul></td>
    <td class="atlas-hf-source">${row.sourceMarksHTML || '缺失'}</td>
    <td class="atlas-hf-evidence"><strong>${escapeHTML(row.evidenceText)}</strong><span>${escapeHTML(row.reviewText)}</span></td>
  </tr>`;
}

/** Render the summary table of all states with hyperfine data. */
export function renderAtlasHyperfineTableHTML({ rows = buildAtlasHyperfineRows(), selection = null } = {}) {
  const roles = roleMap(selection);
  const count = rows.length;
  return `<div class="atlas-hf-table-head">
      <h3 class="atlas-hf-table-title" id="atlasHyperfineTableTitle">超精细参数总表</h3>
      <p class="atlas-hf-table-meta">${count} 条记录 · 按能级能量升序（缺失列末）</p>
    </div>
    <p class="atlas-hf-table-note">来自 data/hyperfine.json 的 11 个态与保存的 65³S₁ 零场数据。A 与 F 位移单位 MHz；位移为相对各能级超精细重心的零场（B = 0）值。证据状态取自记录的 evidenceKind / reviewStatus，[n] 为可点击的来源编号。</p>
    <div class="atlas-hf-table-scroll" role="region" tabindex="0" aria-label="可滚动的超精细参数总表">
      <table class="atlas-hf-table" aria-label="¹⁷¹Yb 超精细参数总表（${count} 条）">
        <thead><tr>
          <th scope="col">态 / 项符号</th>
          <th scope="col">组态配置</th>
          <th scope="col">J</th>
          <th scope="col">A 常数（MHz ± 不确定度）</th>
          <th scope="col">F 能级与位移（MHz）</th>
          <th scope="col">来源</th>
          <th scope="col">证据状态</th>
        </tr></thead>
        <tbody>${rows.map(row => renderHyperfineRow(row, roles.get(row.levelId) || [])).join('')}</tbody>
      </table>
    </div>
    <p class="atlas-hf-footnote">65³S₁ 行的 A 为有效 A<sub>eff</sub> = (2/3)ΔE/h（混合态间隔定义），只适用于零场两支，不是纯 J 模型裸常数；其独立实验验证与总模型不确定度尚未建立，零场分支能量见 <a href="#ryd65HyperfineData">65S 零场超精细数据</a>。其余 11 个态保持原记录的证据与核查状态（文献记录 / 标度估算），本表不重新拟合或升级证据等级。</p>`;
}

/** Render the complete new atlas hyperfine section. */
export function renderAtlasHyperfineSectionHTML({
  rows = buildAtlasHyperfineRows(),
  selection = null,
} = {}) {
  const effectiveCount = rows.filter(row => row.effective).length;
  const stateCount = rows.length - effectiveCount;
  return `<div class="atlas-hf-head">
      <h2 id="atlasHyperfineTitle" class="atlas-hf-title">${escapeHTML(ATLAS_HYPERFINE_TITLE)}</h2>
      <p class="atlas-hf-intro">「超精细结构与 m<sub>F</sub> 分量」模块：汇总 hyperfine.json 的 ${stateCount} 个态与 ${effectiveCount} 条保存的 65S 零场数据（共 ${rows.length} 条）；F 能级劈裂图与参数总表同上方 m<sub>F</sub> 分量图、系数表随同一所选跃迁更新。</p>
    </div>
    <div class="atlas-hf-split" id="atlasHyperfineSplit">${renderAtlasHyperfineSplitHTML({ selection })}</div>
    ${renderAtlasHyperfineTableHTML({ rows, selection })}`;
}

function applyHighlight(host, selection) {
  const roles = roleMap(selection);
  for (const tr of host.querySelectorAll('tr[data-level-id]')) {
    const list = roles.get(tr.dataset.levelId) || [];
    tr.classList.toggle('is-lower', list.includes('lower'));
    tr.classList.toggle('is-upper', list.includes('upper'));
  }
}

export function initAtlasHyperfine({
  calculator = null,
  host = globalThis.document?.getElementById('atlasHyperfineSection'),
} = {}) {
  if (!host) return false;
  const rows = buildAtlasHyperfineRows();
  host.innerHTML = renderAtlasHyperfineSectionHTML({ rows });
  const splitHost = host.querySelector('#atlasHyperfineSplit');
  let lastKey = null;

  const apply = state => {
    const transition = state?.transition || null;
    const selection = resolveAtlasHyperfineSelection(transition, rows);
    const key = selection
      ? `${selection.transitionId}|${selection.lower.levelId || ''}|${selection.upper.levelId || ''}|${selection.upper.selectedFp ?? ''}`
      : 'none';
    if (key === lastKey) return;
    lastKey = key;
    if (splitHost) splitHost.innerHTML = renderAtlasHyperfineSplitHTML({ selection });
    applyHighlight(host, selection);
    host.dataset.transitionId = selection?.transitionId || '';
    host.dataset.lowerState = selection?.lower.row?.term || '';
    host.dataset.upperState = selection?.upper.row?.term || '';
    host.dataset.lowerMissing = String(selection ? selection.lower.missing : true);
    host.dataset.upperMissing = String(selection ? selection.upper.missing : true);
  };

  if (calculator?.onChange) calculator.onChange(apply);
  else apply({ transition: null });
  return true;
}
