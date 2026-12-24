import {
  CATALOG,
  CORE_TRANSITIONS,
  RYDBERG_QC_TRANSITIONS,
  RYDBERG_SERIES_TRANSITIONS,
  ESTIMATE_CONFIG,
  getQuantity,
} from '../data/catalog.js';
import { diagramSourceNumber, renderDiagramSourceMarks } from './diagram-references.js';
import { escapeHTML } from './source-panel.js';
import { T4_E1_UNAVAILABLE } from './hyperfine-diagram.js';

export const ATLAS_LEGEND_TITLE = '图例与选择定则';
export const ATLAS_LEVELS_SUMMARY = '能级总表';

const PARITY_TEXT = { even: '偶宇称', odd: '奇宇称' };
const TYPE_TEXT = { singlet: '单重态', triplet: '三重态' };
const UNIT_TEXT = { 'cm^-1': 'cm⁻¹' };

const finiteNumber = value => typeof value === 'number' && Number.isFinite(value);
const plainNumber = value => (finiteNumber(value) ? String(Number(value.toPrecision(10))) : '缺失');

function superscript(text) {
  return String(text).replace(/[-+0-9]/g, character =>
    ({ '-': '⁻', '+': '⁺' }[character] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(character)]));
}

export function formatAtlasScientific(value, digits = 3) {
  if (!finiteNumber(value)) return '缺失';
  if (value === 0) return '0';
  const [mantissa, exponent] = Number(Math.abs(value).toPrecision(digits)).toExponential().split('e');
  return `${value < 0 ? '−' : ''}${mantissa} × 10${superscript(exponent)}`;
}

export function formatAtlasUncertainty(value) {
  if (!finiteNumber(value)) return '不确定度未给出';
  if (value === 0) return '± 0';
  const abs = Math.abs(value);
  if (abs >= 0.001 && abs < 1000) return `± ${plainNumber(value)}`;
  return `± ${formatAtlasScientific(value, 3)}`;
}

function formatEnergy(value, unit) {
  if (!finiteNumber(value)) return '缺失';
  return `${plainNumber(value)} ${UNIT_TEXT[unit] || unit || ''}`.trim();
}

/**
 * Build the 12-row atlas level table from the catalog records (never from
 * hand-written HTML values). Finite energies sort ascending; missing energies
 * stay in catalog order at the end.
 */
export function buildAtlasLevelRows(
  records = CATALOG.levels.records,
  lowStateRoles = CATALOG.levels.lowStateRoles,
) {
  const lowRoleById = new Map((lowStateRoles || []).map(item => [item.levelId, item.role]));
  const rows = records.map(record => {
    const attributes = record.attributes || {};
    const cm = record.quantities?.energy_cm || null;
    const eV = record.quantities?.energy_eV || null;
    const cmValue = finiteNumber(cm?.value) ? cm.value : null;
    const eVValue = finiteNumber(eV?.value) ? eV.value : null;
    const sourceIds = [...new Set([cm?.sourceId, eV?.sourceId].filter(Boolean))];
    const typeLabel = TYPE_TEXT[attributes.type] || attributes.type || '缺失';
    const lifetime = attributes.lifetime || null;
    const descriptionParts = [typeLabel];
    if (lifetime) descriptionParts.push(lifetime === 'stable' ? '寿命：稳定' : `寿命：${lifetime}`);
    const role = attributes.role || lowRoleById.get(record.id) || '缺失';
    return {
      id: record.id,
      config: attributes.config || '缺失',
      term: attributes.term || '缺失',
      J: finiteNumber(attributes.J) ? String(attributes.J) : '缺失',
      parity: PARITY_TEXT[attributes.parity] || '缺失',
      role,
      lowRole: lowRoleById.get(record.id) || null,
      description: descriptionParts.join(' · '),
      typeLabel,
      lifetime,
      energyCmValue: cmValue,
      energyEvValue: eVValue,
      energyCmText: cmValue === null ? '缺失' : formatEnergy(cmValue, cm?.unit || 'cm^-1'),
      energyEvText: eVValue === null ? '缺失' : formatEnergy(eVValue, 'eV'),
      uncertaintyCm: cmValue === null ? null : formatAtlasUncertainty(cm?.uncertainty),
      uncertaintyEv: eVValue === null ? null : formatAtlasUncertainty(eV?.uncertainty),
      sourceIds,
      sourceMarksHTML: renderDiagramSourceMarks(sourceIds),
      missingEnergy: cmValue === null,
    };
  });
  return rows.sort((left, right) => {
    const leftHas = left.energyCmValue !== null;
    const rightHas = right.energyCmValue !== null;
    if (leftHas && rightHas) return left.energyCmValue - right.energyCmValue;
    if (leftHas !== rightHas) return leftHas ? -1 : 1;
    return 0;
  });
}

/** Facts quoted by the legend, derived from the catalog so copy cannot drift. */
export function buildAtlasLegendFacts() {
  const references = CATALOG.sources.references;
  const referenceNumbers = references.map(reference => reference.referenceNumber).filter(finiteNumber);
  const supplementalNumbers = CATALOG.sources.sources
    .map(source => diagramSourceNumber(source.id)).filter(finiteNumber);
  const staticTransitions = [...new Map(
    [...CORE_TRANSITIONS, ...RYDBERG_QC_TRANSITIONS].map(transition => [transition.id, transition]),
  ).values()];
  const idsMatching = predicate => staticTransitions.filter(predicate).map(transition => transition.id);
  const rydbergN = RYDBERG_SERIES_TRANSITIONS.map(transition => transition.n).filter(finiteNumber);
  const dReduced = getQuantity('T3', 'd_num');
  const legacyNumber = diagramSourceNumber('legacy-levels');
  return {
    referenceMin: Math.min(...referenceNumbers),
    referenceMax: Math.max(...referenceNumbers),
    supplementalMin: Math.min(...supplementalNumbers),
    supplementalMax: Math.max(...supplementalNumbers),
    legacyNumber,
    strongIds: idsMatching(transition => transition.classification?.startsWith('强')),
    weakIds: idsMatching(transition => transition.classification?.startsWith('弱')),
    forbiddenIds: idsMatching(transition =>
      transition.classification?.startsWith('禁戒')
      || transition.multipole?.includes('M2')
      || transition.multipole?.includes('双光子')),
    rydbergNMin: Math.min(...rydbergN),
    rydbergNMax: Math.max(...rydbergN),
    dReducedText: formatAtlasScientific(dReduced?.value, 3),
    dReducedUnit: 'ea₀',
    dReducedSourceMarks: renderDiagramSourceMarks(dReduced?.sourceId ? [dReduced.sourceId] : []),
    ionizationEnergyEV: ESTIMATE_CONFIG.constants.E_I_EV,
    levelCount: CATALOG.levels.records.length,
  };
}

function renderLegendKey() {
  const groups = [
    {
      title: '能级',
      items: [
        ['level-singlet', '单重态 / 基态'],
        ['level-triplet', '三重态'],
        ['level-rydberg', '里德堡态'],
      ],
    },
    {
      title: '跃迁线（颜色按波长；线宽 / 虚线按原记录分级）',
      items: [
        ['strong', '强'],
        ['weak', '弱'],
        ['forbidden', '禁戒（虚线）'],
        ['ungraded', '里德堡 / 耦合未分级'],
      ],
    },
  ];
  return `<ul class="atlas-legend-key" aria-label="能级与跃迁线图例">${groups.map(group =>
    `<li class="atlas-legend-key-group"><span class="atlas-legend-key-title">${escapeHTML(group.title)}</span>${group.items.map(([sample, label]) =>
      `<span class="atlas-legend-item" data-legend-sample="${sample}"><svg class="atlas-legend-swatch" data-sample="${sample}" viewBox="0 0 36 10" aria-hidden="true" focusable="false"><line x1="2" y1="5" x2="34" y2="5"></line></svg><span>${escapeHTML(label)}</span></span>`,
    ).join('')}</li>`,
  ).join('')}</ul>`;
}

function exampleText(ids) {
  return ids.length ? `例：${ids.join('、')}` : '当前无条目';
}

function renderRules(facts) {
  const refRange = `[${facts.referenceMin}]–[${facts.referenceMax}]`;
  const supplementalRange = `[${facts.supplementalMin}]–[${facts.supplementalMax}]`;
  const supplementalCount = facts.supplementalMax - facts.supplementalMin + 1;
  const legacyExample = Number.isFinite(facts.legacyNumber)
    ? `（如 legacy-levels 为 [${facts.legacyNumber}]）` : '';
  const strongCount = facts.strongIds.length;
  const strongDetail = strongCount ? `当前 ${strongCount} 条` : '当前无条目';
  return `<div class="atlas-rules-grid">
    <section class="atlas-rule-section" aria-label="强度分级与线型">
      <h3>强度分级与线型</h3>
      <ul class="atlas-rule-list">
        <li><span class="atlas-rule-key">强：</span>记录 classification 以「强」开头（${escapeHTML(strongDetail)}）；主图线宽 3.4px，实线。</li>
        <li><span class="atlas-rule-key">弱：</span>记录 classification 以「弱」开头（${escapeHTML(exampleText(facts.weakIds))}）；主图线宽 2.9px，实线。</li>
        <li><span class="atlas-rule-key">禁戒：</span>记录 classification 以「禁戒」开头，或线型判定中 multipole 含 M2 / 双光子（${escapeHTML(exampleText(facts.forbiddenIds))}）；主图线宽 1.8px，虚线。</li>
        <li><span class="atlas-rule-key">里德堡 / 耦合未分级：</span>含主量子数 n 的 nS 系列，记录写为「E1 允许（强度未分级）」；筛选栏称「里德堡」，数据表显示「E1 允许 · 耦合未分级」（旧 R2 记录同样按未分级展示），主图线宽 2.9px，实线。</li>
      </ul>
      <p class="atlas-rule-foot">强 / 弱 / 禁戒 / 里德堡是原跃迁记录对耦合强度的分级，本页不重新计算。筛选栏的「强 / 弱 / 禁戒 / 里德堡」按钮分别对应主图 transition-line 的 data-strength = strong / weak / forbidden / ungraded；未命中的线淡化至 0.08 且不可点击，不改变当前选中跃迁。线条颜色按波长着色，不代表强度。</p>
    </section>
    <section class="atlas-rule-section" aria-label="选择定则与偏振">
      <h3>选择定则与偏振</h3>
      <ul class="atlas-rule-list">
        <li><span class="atlas-rule-key">E1 电偶极：</span>宇称改变；ΔJ = 0, ±1（J = 0 ↔ J′ = 0 禁戒）；ΔF = 0, ±1（F = 0 ↔ F′ = 0 禁戒）。</li>
        <li><span class="atlas-rule-key">偏振：</span>π（q = 0）Δm<sub>F</sub> = 0；σ⁺（q = +1）Δm<sub>F</sub> = +1；σ⁻（q = −1）Δm<sub>F</sub> = −1。</li>
        <li><span class="atlas-rule-key">与系数表对应：</span>系数表列出所选跃迁全部 F → F′ 分组和 π / σ⁺ / σ⁻ 通道（初态 m<sub>F</sub>、末态 m<sub>F</sub>′、偏振、角向因子 M<sub>fi</sub> / d<sub>reduced</sub>，保留符号）；m<sub>F</sub> 分量图按当前偏振显示通道；点选图中连线或表中分量会同步偏振与选中通道。</li>
        <li><span class="atlas-rule-key">角向因子：</span>F 级约化输入为 CG / √(2F′+1)；J 级约化输入由 6-j 耦合换算（见下方计算口径）；J = 0 ↔ J′ = 0 时 E1 严格禁戒、无通道。</li>
      </ul>
    </section>
    <section class="atlas-rule-section" aria-label="超精细诱导的禁戒跃迁">
      <h3>超精细诱导的禁戒跃迁</h3>
      <ul class="atlas-rule-list">
        <li><span class="atlas-rule-key">T3 ¹S₀ → ³P₀（钟跃迁）：</span>纯 LS 下自旋禁戒且 J = 0 ↔ J′ = 0 禁戒；¹⁷¹Yb 超精细混合开启有效 F=1/2 → F′=1/2 通道，取有效 F 级约化矩阵元 d<sub>reduced</sub> = ${escapeHTML(facts.dReducedText)} ${escapeHTML(facts.dReducedUnit)}${facts.dReducedSourceMarks}。</li>
        <li>各 m<sub>F</sub> 子通道 M<sub>fi</sub> = CG(F m<sub>F</sub>; 1 q | F′ m<sub>F</sub>′) × d<sub>reduced</sub> / √(2F′+1)；角向因子 σ 通道 ±1/√3、π 通道 ±1/√6。分量图标为「超精细诱导允许跃迁」，副标题为「超精细混合开启 · 使用有效 F 级约化矩阵元」。</li>
        <li>能量图上 T3 仍沿用记录分级「禁戒」并画虚线；超精细分量图与系数表按上述有效通道处理。</li>
        <li><span class="atlas-rule-key">T4 ¹S₀ → ³P₂：</span>${escapeHTML(T4_E1_UNAVAILABLE)}</li>
      </ul>
    </section>
    <section class="atlas-rule-section" aria-label="来源编号">
      <h3>来源编号 [n]</h3>
      <p>图上的 [n] 与能级总表的 [n] 是来源编号：主文献按记录的 referenceNumber 编号（${escapeHTML(refRange)}），补充与内部记录接续编号（${escapeHTML(supplementalRange)}，共 ${supplementalCount} 项${escapeHTML(legacyExample)}）。同一编号出现在「所选跃迁 · 数据与性质」下方的「来源索引」中，并指向「方法与文献」页的完整书目（#secBibliography）；点击 [n] 会展开并定位到对应书目条目。</p>
    </section>
    <section class="atlas-rule-section" aria-label="能量标尺与里德堡分支">
      <h3>能量标尺与里德堡分支</h3>
      <ul class="atlas-rule-list">
        <li><span class="atlas-rule-key">能量轴：</span>主图纵轴为能量（eV），采用两段式非线性标尺：低能段线性拉伸以分辨精细结构，高能段压缩至电离极限（${escapeHTML(String(facts.ionizationEnergyEV))} eV）；能级按列排布（¹P 奇宇称、偶宇称 S/D、³P 奇宇称）。</li>
        <li><span class="atlas-rule-key">里德堡分支（³P₀ → nS）：</span>nS 能级画在电离极限附近，所选分支由独立叠加层（#rydbergDiagramSelection）呈现，位置按 F′=1/2 与 3/2 两分支的 (2F′+1) 加权质心示意；各 F′ 分组位置仅作示意。</li>
        <li><span class="atlas-rule-key">n / ν 选择：</span>由能级图上方的「里德堡分支 · ³P₀ → nS」输入（n = ${facts.rydbergNMin}–${facts.rydbergNMax}，n 与有效主量子数 ν 双向联动）；下方分支表给出各 F′ 的频率（THz）、真空波长（nm）与 D<sub>F</sub>（ea₀）。65S 零场超精细数据的能量单独以 E/h（GHz）展示。</li>
      </ul>
    </section>
  </div>`;
}

function renderLevelRow(row) {
  const marks = row.sourceMarksHTML;
  const missing = '<span class="atlas-levels-missing">缺失</span>';
  const energy = row.energyCmValue === null
    ? `${missing}${marks}`
    : `<span class="atlas-level-energy-main">${escapeHTML(row.energyCmText)}${marks}</span>
      <span class="atlas-level-energy-sub"><span class="atlas-level-unc">${escapeHTML(row.uncertaintyCm)}</span></span>
      <span class="atlas-level-energy-sub">${escapeHTML(row.energyEvText)}${row.uncertaintyEv ? ` <span class="atlas-level-unc">${escapeHTML(row.uncertaintyEv)}</span>` : ''}</span>`;
  const role = row.role === '缺失' ? missing : escapeHTML(row.role);
  return `<tr data-level-id="${escapeHTML(row.id)}" data-missing="${row.missingEnergy ? 'true' : 'false'}">
    <th scope="row" class="atlas-level-config">${escapeHTML(row.config)}</th>
    <td class="atlas-level-term">${escapeHTML(row.term)}</td>
    <td class="atlas-level-j">${escapeHTML(row.J)}</td>
    <td class="atlas-level-parity">${escapeHTML(row.parity)}</td>
    <td class="atlas-level-energy">${energy}</td>
    <td class="atlas-level-role">${role}</td>
    <td class="atlas-level-desc">${escapeHTML(row.description)}</td>
  </tr>`;
}

/**
 * Render the legend, selection-rule disclosure and the collapsible all-level
 * table. Pure function so unit tests can compare the copy with the catalog.
 */
export function renderAtlasLegendLevelsHTML({
  rows = buildAtlasLevelRows(),
  facts = buildAtlasLegendFacts(),
} = {}) {
  const levelCount = rows.length;
  const rules = renderRules(facts);
  return `<div class="atlas-legend-head">
    <h2 id="atlasLegendTitle" class="atlas-legend-title">${escapeHTML(ATLAS_LEGEND_TITLE)}</h2>
    <p class="atlas-legend-intro">读图约定与原记录分级说明；下方可展开 ${levelCount} 条能级总表。</p>
  </div>
  ${renderLegendKey()}
  <details class="atlas-rules-disclosure" id="atlasRulesDisclosure" open>
    <summary>选择定则与读图说明</summary>
    ${rules}
  </details>
  <details class="atlas-levels-disclosure" id="atlasLevelsDisclosure">
    <summary><span>${escapeHTML(ATLAS_LEVELS_SUMMARY)}</span><span class="atlas-levels-badge">${levelCount} 条能级</span></summary>
    <p class="atlas-levels-note">来自 data/levels.json 的 ${levelCount} 条记录，按能量升序排列（能量缺失的条目列在末尾）；能量以 cm⁻¹ 为主并附 eV，[n] 为来源编号。</p>
    <div class="atlas-levels-scroll" role="region" tabindex="0" aria-label="可滚动的能级总表">
      <table class="atlas-levels-table" aria-label="¹⁷¹Yb 能级总表（${levelCount} 条）">
        <thead><tr>
          <th scope="col">组态配置</th>
          <th scope="col">项符号</th>
          <th scope="col">J</th>
          <th scope="col">宇称</th>
          <th scope="col">能量（cm⁻¹ / eV）</th>
          <th scope="col">角色</th>
          <th scope="col">类型 / 说明</th>
        </tr></thead>
        <tbody>${rows.map(renderLevelRow).join('')}</tbody>
      </table>
    </div>
  </details>`;
}

export function initAtlasLegendLevels({
  host = globalThis.document?.getElementById('atlasLegendLevels'),
} = {}) {
  if (!host) return false;
  const rows = buildAtlasLevelRows();
  host.innerHTML = renderAtlasLegendLevelsHTML({ rows });
  host.dataset.levelCount = String(rows.length);
  return true;
}
