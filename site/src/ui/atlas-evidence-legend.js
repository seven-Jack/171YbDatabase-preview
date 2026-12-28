import { CATALOG } from '../data/catalog.js';
import {
  CONTEXTUAL_EVIDENCE_LABELS,
  EVIDENCE_LABELS,
  INTERNAL_REVIEW_LABEL,
  MISSING_FALLBACK,
  MISSING_LABELS,
  MISSING_VALUE_LABEL,
  REVIEW_LABELS,
  TOTAL_UNCERTAINTY_UNSET,
  UNCERTAINTY_UNESTABLISHED,
  createFieldView,
  escapeHTML,
  reviewLabel,
} from './source-panel.js';
import { ADOPTION_LABELS, getRecordAdoption } from './record-adoption.js';
import { buildAtlasLegendFacts, formatAtlasUncertainty } from './atlas-legend-levels.js';

export const ATLAS_EVIDENCE_TITLE = '证据与不确定度';
export const ATLAS_EVIDENCE_SUMMARY = '证据类型、核查状态与不确定度口径';
export const ATLAS_EVIDENCE_ABSENT = '当前数据未出现';
export const ATLAS_UNCERTAINTY_NOTATION = '± 数值 单位';

const EVIDENCE_DESCRIPTIONS = Object.freeze({
  'literature-reported':'源自文献或文献汇编的记录；若来源证据类型进一步标明理论采用或文献汇编 / 推导，页面显示下方字段级上下文标签。',
  'internal-calibration':'历史内部校准记录，校准依据待补；不因来自内部而视为独立实验验证。',
  'internal-calculation':'本工作内部计算或保存工件的结果，不等同于独立实验测量。',
  'scaling-estimate':'标度估算或旧模型值，未经独立实验验证，保持原估算等级。',
  'derived':`由其他已记录量推导；若由旧里德堡标度模型推导，页面显示「${CONTEXTUAL_EVIDENCE_LABELS.legacyScalingDerived}」。`,
  'legacy-unclassified':'旧页面沿用的记录，证据类型尚未分类，保持待核查状态。',
});
const CONTEXT_DESCRIPTIONS = Object.freeze({
  theory:'文献记录且来源证据类型标为理论采用；沿用原文口径，本页不重新评估理论模型。',
  compilationDerived:'文献记录且来源证据类型标为文献汇编中的推导值；保留原推导口径。',
  compilation:'文献记录且来源证据类型标为文献汇编值；保留原汇编口径。',
  legacyScalingDerived:'由旧里德堡标度模型推导的量；仍属标度估算，不是独立测量。',
});
const REVIEW_DESCRIPTIONS = Object.freeze({
  'legacy-not-rechecked':'原文定位与数值尚未逐项回查原文；保留为未重核，不表示已确认或为零。',
  'definition-needs-review':'定义、约定或适用口径仍需核查；记录数值仍按原口径展示，不因此变为零。',
  'original-source-located':'已定位原始文献或出处；只说明出处可定位，不表示不确定度或模型已验证。',
  'conflict-unresolved':'原始记录之间存在未解决冲突；冲突保留并明示，不擅自取舍。',
});
const ADOPTION_DESCRIPTIONS = Object.freeze({
  current:'当前版本把该记录作为当前 E1 计算或发布的采用输入。',
  historical:'仅作历史对照保留（如旧 65S 批次、旧标度估算）；不进入当前版本默认 E1 计算。',
  pending:'暂不用于 E1 计算：缺少适用输入或尚待复核。',
});
const MISSING_DESCRIPTIONS = Object.freeze({
  'no-applicable-E1-matrix-element':'没有适用于当前 E1 模型的矩阵元输入。',
  'not-provided-in-cited-source':'引用原文没有给出该数值。',
  'not-recomputed-for-updated-vacuum-frequency':'真空频率更新后，对应空气波长尚未重算。',
  'not-provided-in-original-record':'原记录未提供该数值。',
});

const presenceBadge = present => present ? ''
  : `<span class="atlas-evidence-absent">${escapeHTML(ATLAS_EVIDENCE_ABSENT)}</span>`;

function rawQuantities(transitions, levels, hyperfine) {
  const quantities = [];
  for (const record of transitions) quantities.push(...Object.values(record.quantities || {}));
  for (const record of levels) quantities.push(...Object.values(record.quantities || {}));
  for (const entry of Object.values(hyperfine.states || {})) quantities.push(entry);
  if (hyperfine.saved65S) quantities.push(hyperfine.saved65S);
  return quantities.filter(Boolean);
}

/**
 * Collect which label values and uncertainty notes are actually present in the
 * published catalog. The legend copy lists vocabulary from the exported label
 * tables and marks entries that do not occur in current data instead of
 * inventing or silently dropping them.
 */
export function buildEvidenceLegendFacts({
  catalog = CATALOG,
  fieldViews = null,
} = {}) {
  const transitions = catalog.transitions?.records || [];
  const levels = catalog.levels?.records || [];
  const hyperfine = catalog.hyperfine || {};
  const views = fieldViews || transitions.flatMap(record =>
    Object.keys(record.quantities || {}).map(key => createFieldView(record.id, key)).filter(Boolean));
  const raw = rawQuantities(transitions, levels, hyperfine);
  const evidenceKinds = new Set(raw.map(quantity => quantity.evidenceKind).filter(Boolean));
  const reviewStatuses = new Set(raw.map(quantity => quantity.reviewStatus).filter(Boolean));
  const renderedKinds = new Set(views.map(view => view.kind));
  const renderedReviews = new Set(views.map(view => view.review));
  const adoptionStatuses = new Set(transitions.map(transition => getRecordAdoption(transition.id, transition.Fp).status));
  const missingReasons = new Set(raw.filter(quantity => quantity.value === null && quantity.missingReason)
    .map(quantity => quantity.missingReason));
  const internalLabel = reviewLabel('original-source-located', true);
  const uncertaintyNotes = new Set();
  for (const view of views) if (view.uncertaintyNote) uncertaintyNotes.add(view.uncertaintyNote);
  for (const entry of Object.values(hyperfine.states || {})) {
    if (entry?.uncertaintyNote) uncertaintyNotes.add(entry.uncertaintyNote);
  }
  if (hyperfine.saved65S?.uncertaintyNote) uncertaintyNotes.add(hyperfine.saved65S.uncertaintyNote);
  for (const record of levels) {
    for (const quantity of Object.values(record.quantities || {})) {
      if (quantity?.uncertaintyNote) uncertaintyNotes.add(quantity.uncertaintyNote);
    }
  }
  const source = buildAtlasLegendFacts();
  return {
    evidence: Object.entries(EVIDENCE_LABELS).map(([key, label]) => ({
      key, label, present: evidenceKinds.has(key) || renderedKinds.has(label),
    })),
    contextual: Object.entries(CONTEXTUAL_EVIDENCE_LABELS).map(([key, label]) => ({
      key, label, present: renderedKinds.has(label),
    })),
    reviews: Object.entries(REVIEW_LABELS).map(([key, label]) => ({
      key, label, present: reviewStatuses.has(key),
    })),
    internalReview: {
      label: internalLabel,
      present: renderedReviews.has(internalLabel) || views.some(view => view.review === internalLabel),
    },
    adoptions: Object.entries(ADOPTION_LABELS).map(([key, label]) => ({
      key, label, present: adoptionStatuses.has(key),
    })),
    missingReasons: Object.entries(MISSING_LABELS).map(([key, label]) => ({
      key, label, present: missingReasons.has(key),
    })),
    uncertainty: {
      plusMinus: ATLAS_UNCERTAINTY_NOTATION,
      notGiven: formatAtlasUncertainty(undefined),
      unestablished: UNCERTAINTY_UNESTABLISHED,
      totalUnset: TOTAL_UNCERTAINTY_UNSET,
      notes: [...uncertaintyNotes].sort(),
    },
    sources: {
      referenceMin: source.referenceMin,
      referenceMax: source.referenceMax,
      supplementalMin: source.supplementalMin,
      supplementalMax: source.supplementalMax,
    },
  };
}

function renderEvidenceCard(facts) {
  const rows = facts.evidence.map(item => `<tr data-evidence-kind="${escapeHTML(item.key)}" data-present="${item.present}">
    <th scope="row"><span class="atlas-evidence-label">${escapeHTML(item.label)}</span>${presenceBadge(item.present)}</th>
    <td>${escapeHTML(EVIDENCE_DESCRIPTIONS[item.key] || '按记录 evidenceKind 显示。')}</td>
  </tr>`).join('');
  const contextual = facts.contextual.map(item => `<li data-context-key="${escapeHTML(item.key)}" data-label="${escapeHTML(item.label)}" data-present="${item.present}">
    <div class="atlas-evidence-term"><strong>${escapeHTML(item.label)}</strong>${presenceBadge(item.present)}</div>
    <p class="atlas-evidence-desc">${escapeHTML(CONTEXT_DESCRIPTIONS[item.key] || '文献记录的字段级上下文标签。')}</p>
  </li>`).join('');
  return `<section class="atlas-evidence-card" aria-labelledby="atlasEvidenceTypeTitle">
    <h3 id="atlasEvidenceTypeTitle">证据类型</h3>
    <p>每个物理量按记录的 evidenceKind 显示证据类型；文献记录在来源证据类型更具体时改用字段级上下文标签。两者合起来是来源详情中的「依据」。</p>
    <table class="atlas-evidence-table" aria-label="证据类型词表">
      <thead><tr><th scope="col">页面标签</th><th scope="col">含义</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <h4>字段级上下文标签</h4>
    <ul class="atlas-evidence-list">${contextual}</ul>
  </section>`;
}

function renderReviewCard(facts) {
  const rows = facts.reviews.map(item => `<tr data-review-status="${escapeHTML(item.key)}" data-present="${item.present}">
    <th scope="row"><span class="atlas-evidence-label">${escapeHTML(item.label)}</span>${presenceBadge(item.present)}</th>
    <td>${escapeHTML(REVIEW_DESCRIPTIONS[item.key] || '按记录 reviewStatus 显示。')}</td>
  </tr>`).join('');
  const locationLabel = REVIEW_LABELS['original-source-located'];
  return `<section class="atlas-evidence-card" aria-labelledby="atlasEvidenceReviewTitle">
    <h3 id="atlasEvidenceReviewTitle">核查状态</h3>
    <p>来自记录的 reviewStatus；它描述原文或计算记录的核查进度，与证据类型、采用状态分开显示。</p>
    <table class="atlas-evidence-table" aria-label="核查状态词表">
      <thead><tr><th scope="col">页面标签</th><th scope="col">含义</th></tr></thead>
      <tbody>${rows}
        <tr data-review-status="original-source-located" data-internal="true" data-present="${facts.internalReview.present}">
          <th scope="row"><span class="atlas-evidence-label">${escapeHTML(facts.internalReview.label)}</span>${presenceBadge(facts.internalReview.present)}</th>
          <td>${escapeHTML(`内部形式：内部计算或内部记录的「${locationLabel}」显示为「${INTERNAL_REVIEW_LABEL}」，表示已定位保存的计算工件，不等同于已核查文献原文。`)}</td>
        </tr>
      </tbody>
    </table>
  </section>`;
}

function renderAdoptionCard(facts) {
  const rows = facts.adoptions.map(item => `<tr data-adoption-status="${escapeHTML(item.key)}" data-present="${item.present}">
    <th scope="row"><span class="atlas-evidence-label">${escapeHTML(item.label)}</span>${presenceBadge(item.present)}</th>
    <td>${escapeHTML(ADOPTION_DESCRIPTIONS[item.key] || '按记录采用状态显示。')}</td>
  </tr>`).join('');
  return `<section class="atlas-evidence-card" aria-labelledby="atlasEvidenceAdoptionTitle">
    <h3 id="atlasEvidenceAdoptionTitle">采用状态</h3>
    <p>说明本版本是否把该记录作为当前 E1 输入；采用状态与证据类型、核查状态相互独立，不替代科学核查结论。</p>
    <table class="atlas-evidence-table" aria-label="采用状态词表">
      <thead><tr><th scope="col">页面标签</th><th scope="col">含义</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>`;
}

function renderSourceNumberCard(facts) {
  const { referenceMin, referenceMax, supplementalMin, supplementalMax } = facts.sources;
  const supplementalCount = supplementalMax - supplementalMin + 1;
  return `<section class="atlas-evidence-card" aria-labelledby="atlasEvidenceSourcesTitle">
    <h3 id="atlasEvidenceSourcesTitle">来源编号 [n]</h3>
    <p>[n] 是来源编号，用于把图、能级总表、超精细参数表与字段行关联到出处，不表示证据等级或不确定度大小。主文献按 referenceNumber 编号为 [${escapeHTML(String(referenceMin))}]–[${escapeHTML(String(referenceMax))}]，补充与内部记录接续编号为 [${escapeHTML(String(supplementalMin))}]–[${escapeHTML(String(supplementalMax))}]（共 ${escapeHTML(String(supplementalCount))} 项）。</p>
    <p>同一编号出现在「所选跃迁 · 数据与性质」下方的「来源索引」中；点击 [n] 或<a href="#secBibliography">完整书目</a>会打开「方法与文献」页并定位到对应书目条目。</p>
  </section>`;
}

function renderUncertaintyCard(facts) {
  const notes = facts.uncertainty.notes.map(note => `<li><code>${escapeHTML(note)}</code></li>`).join('');
  return `<section class="atlas-evidence-card atlas-evidence-card--wide" aria-labelledby="atlasEvidenceUncertaintyTitle">
    <h3 id="atlasEvidenceUncertaintyTitle">不确定度记法</h3>
    <ul class="atlas-evidence-list">
      <li data-notation="plus-minus">
        <div class="atlas-evidence-term"><strong>${escapeHTML(facts.uncertainty.plusMinus)}</strong></div>
        <p class="atlas-evidence-desc">有报告或传播得到的不确定度，数值与单位随字段显示；<code>± 0</code> 仅表示原记录明确给出零不确定度或按定义为精确零，不代表未建立。</p>
      </li>
      <li data-notation="not-given">
        <div class="atlas-evidence-term"><strong>${escapeHTML(facts.uncertainty.notGiven)}</strong></div>
        <p class="atlas-evidence-desc">能级总表或超精细参数表中该记录没有提供可用的不确定度数值。</p>
      </li>
      <li data-notation="unestablished">
        <div class="atlas-evidence-term"><strong>${escapeHTML(facts.uncertainty.unestablished)}</strong></div>
        <p class="atlas-evidence-desc">「所选跃迁 · 数据与性质」字段没有总不确定度时显示；来源详情对应写作「${escapeHTML(facts.uncertainty.totalUnset)}」。</p>
      </li>
    </ul>
    <h4>当前记录的不确定度口径原文</h4>
    <p>以下 uncertaintyNote 原文直接取自当前数据记录，用来说明不确定度是原文报告、是否包含汇编或模型系统误差，或尚未建立；本页不重新评估这些系统误差。</p>
    <ul class="atlas-evidence-note-list" data-uncertainty-notes>${notes}</ul>
  </section>`;
}

function renderMissingCard(facts) {
  const rows = facts.missingReasons.map(item => `<tr data-missing-reason="${escapeHTML(item.key)}" data-present="${item.present}">
    <th scope="row"><span class="atlas-evidence-label">${escapeHTML(item.label)}</span>${presenceBadge(item.present)}</th>
    <td>${escapeHTML(MISSING_DESCRIPTIONS[item.key] || '缺失原因说明。')}</td>
  </tr>`).join('');
  return `<section class="atlas-evidence-card atlas-evidence-card--wide" aria-labelledby="atlasEvidenceMissingTitle">
    <h3 id="atlasEvidenceMissingTitle">缺失与「待核查」不等于零</h3>
    <p>「${escapeHTML(MISSING_VALUE_LABEL)}」「${escapeHTML(facts.uncertainty.unestablished)}」「${escapeHTML(facts.uncertainty.notGiven)}」以及「${escapeHTML(REVIEW_LABELS['definition-needs-review'])}」「${escapeHTML(REVIEW_LABELS['legacy-not-rechecked'])}」「${escapeHTML(EVIDENCE_LABELS['legacy-unclassified'])}」等状态都不代表数值为零，而是表示记录缺失、未给出或尚未建立。</p>
    <p>字段缺失时，数值位置显示下表的原因文字，行带 <code>data-missing="true"</code>；保存数值显示「${escapeHTML(MISSING_VALUE_LABEL)}」；能级总表对缺失能量显示「${escapeHTML(MISSING_VALUE_LABEL)}」；无法匹配原因时显示「${escapeHTML(MISSING_FALLBACK)}」。待核查的定义与约定保持待核查，不按零参与推断。</p>
    <table class="atlas-evidence-table" aria-label="缺失原因词表">
      <thead><tr><th scope="col">显示文字</th><th scope="col">含义</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>`;
}

/** Pure renderer so unit tests can compare the copy with exported label tables and data. */
export function renderAtlasEvidenceLegendHTML({ facts = buildEvidenceLegendFacts() } = {}) {
  return `<div class="atlas-evidence-head">
    <h2 id="atlasEvidenceTitle" class="atlas-evidence-title">${escapeHTML(ATLAS_EVIDENCE_TITLE)}</h2>
    <p class="atlas-evidence-intro">读法索引：说明「所选跃迁 · 数据与性质」、超精细参数总表与数值来源详情中的证据标签、核查状态、采用状态、来源编号与不确定度记法；不新增数据，也不改变原记录的证据等级。</p>
  </div>
  <details class="atlas-evidence-disclosure" id="atlasEvidenceLegend" open>
    <summary><span>${escapeHTML(ATLAS_EVIDENCE_SUMMARY)}</span><span class="atlas-evidence-badge">读法说明</span></summary>
    <div class="atlas-evidence-grid">
      ${renderEvidenceCard(facts)}
      ${renderReviewCard(facts)}
      ${renderAdoptionCard(facts)}
      ${renderSourceNumberCard(facts)}
      ${renderUncertaintyCard(facts)}
      ${renderMissingCard(facts)}
    </div>
  </details>`;
}

export function initAtlasEvidenceLegend({
  host = globalThis.document?.getElementById('atlasEvidenceSection'),
} = {}) {
  if (!host) return false;
  host.innerHTML = renderAtlasEvidenceLegendHTML();
  return true;
}
