import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CATALOG, CORE_TRANSITIONS } from '../../src/data/catalog.js';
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
  evidenceKindLabel,
  evidenceLabel,
  reviewLabel,
} from '../../src/ui/source-panel.js';
import { ADOPTION_LABELS, getRecordAdoption } from '../../src/ui/record-adoption.js';
import { renderAtlasSelectionHTML } from '../../src/ui/atlas-selection.js';
import { buildAtlasLegendFacts, formatAtlasUncertainty } from '../../src/ui/atlas-legend-levels.js';
import {
  ATLAS_EVIDENCE_ABSENT,
  ATLAS_EVIDENCE_TITLE,
  ATLAS_UNCERTAINTY_NOTATION,
  buildEvidenceLegendFacts,
  initAtlasEvidenceLegend,
  renderAtlasEvidenceLegendHTML,
} from '../../src/ui/atlas-evidence-legend.js';

const allQuantities = () => [
  ...CATALOG.transitions.records.flatMap(record => Object.values(record.quantities || {})),
  ...CATALOG.levels.records.flatMap(record => Object.values(record.quantities || {})),
  ...Object.values(CATALOG.hyperfine.states || {}),
  CATALOG.hyperfine.saved65S,
].filter(Boolean);

test('label vocabularies are exported single sources and field views keep their contextual wording', () => {
  for (const table of [EVIDENCE_LABELS, REVIEW_LABELS, CONTEXTUAL_EVIDENCE_LABELS, MISSING_LABELS, ADOPTION_LABELS]) {
    assert.equal(Object.isFrozen(table), true);
  }
  assert.equal(reviewLabel('original-source-located', true), INTERNAL_REVIEW_LABEL);
  assert.equal(reviewLabel('original-source-located'), REVIEW_LABELS['original-source-located']);
  assert.equal(evidenceLabel(undefined), '证据类型待核查');

  assert.equal(createFieldView('T2', 'd_num').kind, CONTEXTUAL_EVIDENCE_LABELS.compilationDerived);
  assert.equal(createFieldView('T1', 'frequency_THz').kind, CONTEXTUAL_EVIDENCE_LABELS.compilation);
  assert.equal(createFieldView('T1', 'd_num').kind, CONTEXTUAL_EVIDENCE_LABELS.theory);
  assert.equal(createFieldView('R2', 'lifetime_ns').kind, CONTEXTUAL_EVIDENCE_LABELS.legacyScalingDerived);
  assert.equal(createFieldView('T3', 'd_num').kind, EVIDENCE_LABELS['internal-calculation']);
  assert.equal(createFieldView('R2', 'wavelength_vac_nm').kind, EVIDENCE_LABELS['scaling-estimate']);
  assert.equal(createFieldView('T4', 'wavelength_vac_nm').kind, EVIDENCE_LABELS.derived);
  assert.equal(createFieldView('T4', 'wavelength_air_nm').kind, EVIDENCE_LABELS['literature-reported']);
  assert.equal(evidenceKindLabel({ evidenceKind: 'internal-calculation' }), EVIDENCE_LABELS['internal-calculation']);

  for (const record of CATALOG.transitions.records) {
    const adoption = getRecordAdoption(record.id, record.Fp);
    assert.equal(adoption.label, ADOPTION_LABELS[adoption.status]);
  }
  assert.equal(ADOPTION_LABELS.current, '当前版本采用');
  assert.equal(ADOPTION_LABELS.historical, '历史对照');
  assert.equal(ADOPTION_LABELS.pending, '暂不用于 E1 计算');
});

test('legend facts derive every label and presence flag from current catalog data', () => {
  const facts = buildEvidenceLegendFacts();
  const raw = allQuantities();
  const rawKinds = new Set(raw.map(quantity => quantity.evidenceKind).filter(Boolean));
  const rawReviews = new Set(raw.map(quantity => quantity.reviewStatus).filter(Boolean));
  const renderedKinds = new Set(CATALOG.transitions.records.flatMap(record =>
    Object.keys(record.quantities || {}).map(key => createFieldView(record.id, key)).filter(Boolean)
      .map(view => view.kind)));
  const renderedReviews = new Set(CATALOG.transitions.records.flatMap(record =>
    Object.keys(record.quantities || {}).map(key => createFieldView(record.id, key)).filter(Boolean)
      .map(view => view.review)));
  const reasons = new Set(raw.filter(quantity => quantity.value === null && quantity.missingReason)
    .map(quantity => quantity.missingReason));

  assert.deepEqual(facts.evidence.map(item => item.key), Object.keys(EVIDENCE_LABELS));
  for (const item of facts.evidence) {
    assert.equal(item.label, EVIDENCE_LABELS[item.key]);
    assert.equal(item.present, rawKinds.has(item.key) || renderedKinds.has(item.label), item.key);
  }
  assert.deepEqual(facts.contextual.map(item => item.key), Object.keys(CONTEXTUAL_EVIDENCE_LABELS));
  for (const item of facts.contextual) {
    assert.equal(item.label, CONTEXTUAL_EVIDENCE_LABELS[item.key]);
    assert.equal(item.present, renderedKinds.has(item.label), item.key);
  }
  assert.deepEqual(facts.reviews.map(item => item.key), Object.keys(REVIEW_LABELS));
  for (const item of facts.reviews) {
    assert.equal(item.label, REVIEW_LABELS[item.key]);
    assert.equal(item.present, rawReviews.has(item.key), item.key);
  }
  assert.equal(facts.internalReview.label, reviewLabel('original-source-located', true));
  assert.equal(facts.internalReview.present, renderedReviews.has(INTERNAL_REVIEW_LABEL));
  assert.deepEqual(facts.adoptions.map(item => item.key), Object.keys(ADOPTION_LABELS));
  for (const item of facts.adoptions) assert.equal(item.label, ADOPTION_LABELS[item.key]);
  assert.deepEqual(facts.missingReasons.map(item => item.key), Object.keys(MISSING_LABELS));
  for (const item of facts.missingReasons) {
    assert.equal(item.label, MISSING_LABELS[item.key]);
    assert.equal(item.present, reasons.has(item.key), item.key);
  }
  assert.equal(facts.evidence.find(item => item.key === 'internal-calibration').present, false);
  assert.equal(facts.reviews.find(item => item.key === 'legacy-not-rechecked').present, false);
  assert.equal(facts.missingReasons.find(item => item.key === 'not-provided-in-original-record').present, false);
});

test('rendered legend lists exactly the exported labels and marks absent entries honestly', () => {
  const facts = buildEvidenceLegendFacts();
  const html = renderAtlasEvidenceLegendHTML({ facts });
  assert.match(html, new RegExp(`<h2 id="atlasEvidenceTitle"[^>]*>${escapeHTML(ATLAS_EVIDENCE_TITLE)}</h2>`));
  assert.match(html, /<details class="atlas-evidence-disclosure" id="atlasEvidenceLegend" open>/);

  const absentKeys = new Set([
    ...facts.evidence.filter(item => !item.present).map(item => item.key),
    ...facts.contextual.filter(item => !item.present).map(item => item.key),
    ...facts.reviews.filter(item => !item.present).map(item => item.key),
    ...facts.missingReasons.filter(item => !item.present).map(item => item.key),
  ]);
  const expectRow = (attribute, key, label, present) => {
    const pattern = new RegExp(`<tr[^>]*${attribute}="${key}"[^>]*>[\\s\\S]*?${escapeHTML(label)}[\\s\\S]*?</tr>`);
    const match = html.match(pattern);
    assert.ok(match, `${attribute}=${key} row must render label ${label}`);
    if (!present) {
      assert.equal(match[0].includes(escapeHTML(ATLAS_EVIDENCE_ABSENT)), true, `${key} must be marked absent`);
    }
  };
  for (const item of facts.evidence) expectRow('data-evidence-kind', item.key, item.label, item.present);
  for (const item of facts.reviews) expectRow('data-review-status', item.key, item.label, item.present);
  expectRow('data-review-status', 'original-source-located', facts.internalReview.label, true);
  assert.match(html, new RegExp(`data-review-status="original-source-located" data-internal="true"[^>]*>[\\s\\S]*?${escapeHTML(facts.internalReview.label)}`));
  for (const item of facts.adoptions) expectRow('data-adoption-status', item.key, item.label, item.present);
  for (const item of facts.missingReasons) expectRow('data-missing-reason', item.key, item.label, item.present);
  for (const item of facts.contextual) {
    const pattern = new RegExp(`data-context-key="${item.key}"[^>]*>[\\s\\S]*?${escapeHTML(item.label)}[\\s\\S]*?</li>`);
    const match = html.match(pattern);
    assert.ok(match, `contextual label ${item.label} must render`);
    if (!item.present) assert.equal(match[0].includes(escapeHTML(ATLAS_EVIDENCE_ABSENT)), true);
  }
  const labelsInHtml = [...Object.values(EVIDENCE_LABELS), ...Object.values(CONTEXTUAL_EVIDENCE_LABELS),
    ...Object.values(REVIEW_LABELS), INTERNAL_REVIEW_LABEL, ...Object.values(ADOPTION_LABELS),
    ...Object.values(MISSING_LABELS)];
  for (const label of labelsInHtml) assert.equal(html.includes(escapeHTML(label)), true, label);
  const badgeCount = (html.match(new RegExp(escapeHTML(ATLAS_EVIDENCE_ABSENT), 'g')) || []).length;
  assert.equal(badgeCount, absentKeys.size);
});

test('uncertainty and missing copy uses actual notation, constants and uncertaintyNote data', () => {
  const facts = buildEvidenceLegendFacts();
  const html = renderAtlasEvidenceLegendHTML({ facts });
  assert.equal(facts.uncertainty.plusMinus, ATLAS_UNCERTAINTY_NOTATION);
  assert.equal(facts.uncertainty.notGiven, formatAtlasUncertainty(undefined));
  assert.equal(facts.uncertainty.notGiven, '不确定度未给出');
  assert.equal(facts.uncertainty.unestablished, UNCERTAINTY_UNESTABLISHED);
  assert.equal(facts.uncertainty.totalUnset, TOTAL_UNCERTAINTY_UNSET);
  assert.equal(facts.uncertainty.unestablished, '不确定度未建立');
  assert.equal(facts.uncertainty.totalUnset, '总不确定度未建立');
  assert.equal(MISSING_VALUE_LABEL, '缺失');
  assert.equal(MISSING_FALLBACK, '缺失：原因待补充');
  for (const text of [ATLAS_UNCERTAINTY_NOTATION, '不确定度未给出', '不确定度未建立', '总不确定度未建立',
    MISSING_VALUE_LABEL, MISSING_FALLBACK, '不等于零', '不按零参与推断', ATLAS_EVIDENCE_ABSENT]) {
    assert.equal(html.includes(escapeHTML(text)), true, text);
  }

  const expectedNotes = new Set();
  for (const record of CATALOG.transitions.records) {
    for (const key of Object.keys(record.quantities || {})) {
      const view = createFieldView(record.id, key);
      if (view?.uncertaintyNote) expectedNotes.add(view.uncertaintyNote);
    }
  }
  for (const entry of Object.values(CATALOG.hyperfine.states || {})) {
    if (entry?.uncertaintyNote) expectedNotes.add(entry.uncertaintyNote);
  }
  if (CATALOG.hyperfine.saved65S?.uncertaintyNote) expectedNotes.add(CATALOG.hyperfine.saved65S.uncertaintyNote);
  for (const record of CATALOG.levels.records) {
    for (const quantity of Object.values(record.quantities || {})) {
      if (quantity?.uncertaintyNote) expectedNotes.add(quantity.uncertaintyNote);
    }
  }
  assert.deepEqual(facts.uncertainty.notes, [...expectedNotes].sort());
  assert.ok(facts.uncertainty.notes.some(note => note.includes('compilation/model systematics are not independently re-evaluated')));
  assert.ok(facts.uncertainty.notes.some(note => note.includes('retain unknown, never zero')));
  for (const note of facts.uncertainty.notes) assert.equal(html.includes(escapeHTML(note)), true, note);
});

test('source numbering section links to the full bibliography and derives ranges from legend facts', () => {
  const facts = buildEvidenceLegendFacts();
  const legendFacts = buildAtlasLegendFacts();
  const html = renderAtlasEvidenceLegendHTML({ facts });
  assert.deepEqual(facts.sources, {
    referenceMin: legendFacts.referenceMin,
    referenceMax: legendFacts.referenceMax,
    supplementalMin: legendFacts.supplementalMin,
    supplementalMax: legendFacts.supplementalMax,
  });
  assert.match(html, /href="#secBibliography"/);
  assert.equal(html.includes(`[${legendFacts.referenceMin}]–[${legendFacts.referenceMax}]`), true);
  assert.equal(html.includes(`[${legendFacts.supplementalMin}]–[${legendFacts.supplementalMax}]`), true);
  assert.match(html, /来源索引/);
  assert.match(html, /所选跃迁 · 数据与性质/);
});

test('selection panel exposes the evidence entry link without changing field content', () => {
  const state = {
    transition: CORE_TRANSITIONS.find(row => row.id === 'T2'),
    F_lower: 0.5, F_upper: 1.5, pol: 'pi', dEff: 0.01, P_mW: 1, w_um: 50, selectedChannel: null,
  };
  const selected = renderAtlasSelectionHTML(state);
  assert.match(selected.html, /<a href="#atlasEvidenceLegend"[^>]*data-atlas-evidence-link[^>]*>证据与不确定度说明/);
  assert.match(selected.html, /<a href="#selectedSource">查看完整数值与来源/);
  assert.match(selected.html, /data-field="d_num"/);
  assert.match(selected.html, /data-field="wavelength_vac_nm"/);
  const empty = renderAtlasSelectionHTML({});
  assert.match(empty.html, /<a href="#atlasEvidenceLegend"[^>]*data-atlas-evidence-link[^>]*>证据与不确定度说明/);
});

test('initAtlasEvidenceLegend fills its host and index.html keeps the section outside the merged grid', () => {
  const host = { innerHTML: '' };
  assert.equal(initAtlasEvidenceLegend({ host }), true);
  assert.match(host.innerHTML, /id="atlasEvidenceLegend"/);
  assert.equal(initAtlasEvidenceLegend({ host: null }), false);

  const index = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const merged = index.indexOf('class="atlas-merged-layout"');
  const hyperfine = index.indexOf('id="atlasHyperfineSection"');
  const legend = index.indexOf('id="atlasLegendLevels"');
  const evidence = index.indexOf('id="atlasEvidenceSection"');
  assert.ok(merged > 0 && hyperfine > merged, 'the hyperfine section lives inside the merged atlas frame');
  assert.ok(legend > hyperfine && evidence > legend, 'hyperfine/mF module precedes legend and evidence');
  assert.match(index, /<section class="atlas-evidence-section" id="atlasEvidenceSection" aria-labelledby="atlasEvidenceTitle">/);
});
