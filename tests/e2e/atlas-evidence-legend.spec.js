import { test, expect } from '@playwright/test';
import {
  CONTEXTUAL_EVIDENCE_LABELS,
  EVIDENCE_LABELS,
  INTERNAL_REVIEW_LABEL,
  MISSING_LABELS,
  REVIEW_LABELS,
} from '../../src/ui/source-panel.js';
import { ADOPTION_LABELS } from '../../src/ui/record-adoption.js';
import {
  ATLAS_EVIDENCE_ABSENT,
  ATLAS_EVIDENCE_SUMMARY,
  ATLAS_EVIDENCE_TITLE,
  buildEvidenceLegendFacts,
} from '../../src/ui/atlas-evidence-legend.js';

const lineFor = (page, id) => page.locator(`#levelDiagram .transition-line[data-id="${id}"]`);

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#levelDiagram .transition-line')).toHaveCount(8);
  await expect(page.locator('#atlasEvidenceSection #atlasEvidenceTitle')).toBeVisible();
  await expect(page.locator('#atlasEvidenceLegend')).toBeVisible();
}

async function pick(page, id, key = 'Enter') {
  const line = lineFor(page, id);
  await line.scrollIntoViewIfNeeded();
  await line.focus();
  await page.keyboard.press(key);
  await expect(line).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#atlasSelectionDetails')).toContainText(id);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./#secLevel');
  await ready(page);
});

test('evidence legend is visible, matches exported label tables and stays collapsible', async ({ page }) => {
  const section = page.locator('#atlasEvidenceSection');
  const details = page.locator('#atlasEvidenceLegend');
  const summary = details.locator(':scope > summary');
  const facts = buildEvidenceLegendFacts();

  await expect(section.getByRole('heading', { level: 2, name: ATLAS_EVIDENCE_TITLE })).toBeVisible();
  await expect(details).toHaveJSProperty('open', true);
  await expect(summary).toContainText(ATLAS_EVIDENCE_SUMMARY);
  await expect(summary).toContainText('读法说明');
  await expect(section.locator('.atlas-evidence-card')).toHaveCount(6);
  await expect(section.locator('[data-evidence-kind]')).toHaveCount(Object.keys(EVIDENCE_LABELS).length);
  await expect(section.locator('[data-context-key]')).toHaveCount(Object.keys(CONTEXTUAL_EVIDENCE_LABELS).length);
  await expect(section.locator('[data-review-status]')).toHaveCount(Object.keys(REVIEW_LABELS).length + 1);
  await expect(section.locator('[data-adoption-status]')).toHaveCount(Object.keys(ADOPTION_LABELS).length);
  await expect(section.locator('[data-missing-reason]')).toHaveCount(Object.keys(MISSING_LABELS).length);

  for (const label of [
    ...Object.values(EVIDENCE_LABELS), ...Object.values(CONTEXTUAL_EVIDENCE_LABELS),
    ...Object.values(REVIEW_LABELS), INTERNAL_REVIEW_LABEL, ...Object.values(ADOPTION_LABELS),
    ...Object.values(MISSING_LABELS),
  ]) {
    await expect(section).toContainText(label);
  }
  for (const item of facts.evidence.filter(entry => !entry.present)) {
    const row = section.locator(`[data-evidence-kind="${item.key}"]`);
    await expect(row).toHaveAttribute('data-present', 'false');
    await expect(row).toContainText(ATLAS_EVIDENCE_ABSENT);
  }
  for (const item of facts.reviews.filter(entry => !entry.present)) {
    const row = section.locator(`[data-review-status="${item.key}"]`);
    await expect(row).toHaveAttribute('data-present', 'false');
    await expect(row).toContainText(ATLAS_EVIDENCE_ABSENT);
  }
  for (const item of facts.missingReasons.filter(entry => !entry.present)) {
    const row = section.locator(`[data-missing-reason="${item.key}"]`);
    await expect(row).toHaveAttribute('data-present', 'false');
    await expect(row).toContainText(ATLAS_EVIDENCE_ABSENT);
  }
  await expect(section.locator('[data-review-status="original-source-located"][data-internal="true"]')).toContainText(INTERNAL_REVIEW_LABEL);
  await expect(section.locator('[data-notation="plus-minus"]')).toContainText('± 数值 单位');
  await expect(section.locator('[data-notation="not-given"]')).toContainText('不确定度未给出');
  await expect(section.locator('[data-notation="unestablished"]')).toContainText('不确定度未建立');
  await expect(section).toContainText('总不确定度未建立');
  await expect(section).toContainText('不等于零');
  await expect(section.locator('[data-uncertainty-notes] li')).toHaveCount(facts.uncertainty.notes.length);
  for (const note of facts.uncertainty.notes) await expect(section.locator('[data-uncertainty-notes]')).toContainText(note);
  await expect(section.locator('a[href="#secBibliography"]')).toHaveCount(1);

  // Labels visible in the selected-transition panel and hyperfine table all resolve here.
  await pick(page, 'T2');
  const adoption = page.locator('#atlasSelectionDetails .record-status');
  const adoptionStatus = await adoption.getAttribute('data-adoption');
  await expect(adoption).toHaveText(ADOPTION_LABELS[adoptionStatus]);
  await expect(section.locator(`[data-adoption-status="${adoptionStatus}"]`)).toContainText(ADOPTION_LABELS[adoptionStatus]);
  const hyperfineLabels = await page.locator('#atlasHyperfineSection .atlas-hf-evidence')
    .evaluateAll(cells => cells.flatMap(cell => [...cell.querySelectorAll('strong, span')].map(node => node.textContent.trim())).filter(Boolean));
  expect(hyperfineLabels.length).toBeGreaterThan(0);
  const knownLabels = new Set([
    ...Object.values(EVIDENCE_LABELS), ...Object.values(REVIEW_LABELS), INTERNAL_REVIEW_LABEL,
  ]);
  for (const label of new Set(hyperfineLabels)) {
    expect(knownLabels.has(label), label).toBe(true);
    await expect(section).toContainText(label);
  }
  await pick(page, 'T3', ' ');
  const missingField = page.locator('#atlasSelectionDetails tr[data-field="oscillator_strength_f_num"]');
  await expect(missingField).toHaveAttribute('data-missing', 'true');
  await expect(missingField).toContainText(MISSING_LABELS['not-provided-in-cited-source']);
  await expect(section.locator('[data-missing-reason="not-provided-in-cited-source"]')).toContainText(MISSING_LABELS['not-provided-in-cited-source']);

  await summary.click();
  await expect(details).toHaveJSProperty('open', false);
  await expect(section.locator('.atlas-evidence-grid')).toBeHidden();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveJSProperty('open', true);
  await expect(section.locator('.atlas-evidence-grid')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(details).toHaveJSProperty('open', false);
  await page.keyboard.press('Space');
  await expect(details).toHaveJSProperty('open', true);
  await expect(summary).toBeFocused();
});

test('selection panel entry link opens and scrolls to the legend, and the legend links to the bibliography', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.reload();
  await ready(page);

  await expect(page.locator('.atlas-merged-grid #atlasEvidenceSection')).toHaveCount(0);
  await expect(page.locator('.atlas-merged-grid').locator('#atlasEvidenceLegend')).toHaveCount(0);
  await pick(page, 'T2');
  const link = page.locator('#atlasSelectionDetails a[data-atlas-evidence-link]');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', '#atlasEvidenceLegend');
  await expect(link).toContainText('证据与不确定度说明');

  const details = page.locator('#atlasEvidenceLegend');
  const summary = details.locator(':scope > summary');
  await summary.click();
  await expect(details).toHaveJSProperty('open', false);
  await expect(page.locator('#atlasEvidenceSection .atlas-evidence-grid')).toBeHidden();

  await link.click();
  await expect(page).toHaveURL(/#atlasEvidenceLegend$/);
  await expect(details).toHaveJSProperty('open', true);
  await expect(page.locator('#atlasEvidenceSection .atlas-evidence-grid')).toBeVisible();
  await expect(summary).toBeInViewport();
  const viewport = page.viewportSize();
  const summaryBox = await summary.boundingBox();
  expect(summaryBox).toBeTruthy();
  expect(summaryBox.y).toBeGreaterThanOrEqual(0);
  expect(summaryBox.y + summaryBox.height).toBeLessThanOrEqual(viewport.height);

  await details.locator('a[href="#secBibliography"]').click();
  await expect(page.locator('.docs-page[data-page="reference"]')).toBeVisible();
  await expect(page).toHaveURL(/#secBibliography$/);
  await expect(page.locator('#secBibliography')).toBeVisible();
  expect(errors).toEqual([]);
});

test('evidence legend keeps three-viewport layout, wide alignment and page scrolling intact', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.reload();
  await ready(page);
  await pick(page, 'T2');

  const report = await page.evaluate(() => {
    const rect = selector => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const chrome = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return { borderTop: style.borderTopWidth, padding: style.padding, radius: style.borderTopLeftRadius, background: style.backgroundColor };
    };
    const section = document.querySelector('#atlasEvidenceSection');
    const box = section.getBoundingClientRect();
    const escaped = [...section.querySelectorAll(
      '.atlas-evidence-head, .atlas-evidence-disclosure > summary, .atlas-evidence-grid, .atlas-evidence-card, .atlas-evidence-table, .atlas-evidence-list > li, .atlas-evidence-note-list > li, .atlas-evidence-badge',
    )].map(element => ({ className: element.className, box: element.getBoundingClientRect() }))
      .filter(({ box: item }) => item.left < box.left - 1 || item.right > box.right + 1)
      .map(({ className }) => className);
    const cg = document.querySelector('.atlas-cg-scroll');
    const plot = document.querySelector('#atlasMfDiagram')?.getBoundingClientRect();
    const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group')?.getBoundingClientRect();
    return {
      innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      evidence: rect('#atlasEvidenceSection'),
      legend: rect('#atlasLegendLevels'),
      merged: rect('.atlas-merged-layout'),
      hyperfine: rect('#atlasHyperfineSection'),
      evidenceChrome: chrome('#atlasEvidenceSection'),
      mergedChrome: chrome('.atlas-merged-layout'),
      escaped,
      wide: getComputedStyle(document.querySelector('.atlas-merged-grid')).gridTemplateColumns.trim().split(/\s+/).length >= 2,
      plotY: plot?.top ?? null,
      firstGroupY: firstGroup?.top ?? null,
      cg: cg ? {
        scrollHeight: cg.scrollHeight,
        clientHeight: cg.clientHeight,
        scrollTop: cg.scrollTop,
        overflowY: getComputedStyle(cg).overflowY,
      } : null,
      sectionInsideMergedGrid: document.querySelector('.atlas-merged-grid').contains(section),
      hyperfineInsideMergedGrid: document.querySelector('.atlas-merged-grid').contains(document.querySelector('#atlasHyperfineSection')),
      cards: section.querySelectorAll('.atlas-evidence-card').length,
      notes: section.querySelectorAll('[data-uncertainty-notes] li').length,
      detailsOpen: document.querySelector('#atlasEvidenceLegend').open,
    };
  });

  expect(errors).toEqual([]);
  expect(report.sectionInsideMergedGrid).toBe(false);
  expect(report.detailsOpen).toBe(true);
  expect(report.cards).toBe(6);
  expect(report.notes).toBe(buildEvidenceLegendFacts().uncertainty.notes.length);
  expect(report.docScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.bodyScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.evidence.left).toBeGreaterThanOrEqual(0);
  expect(report.evidence.right).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(Math.abs(report.evidence.left - report.merged.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(report.evidence.width - report.merged.width)).toBeLessThanOrEqual(1);
  expect(report.hyperfineInsideMergedGrid).toBe(true);
  expect(report.hyperfine.top).toBeLessThan(report.legend.top);
  expect(report.hyperfine.bottom).toBeLessThanOrEqual(report.merged.bottom + 1);
  expect(report.legend.top).toBeGreaterThanOrEqual(report.merged.bottom + 16);
  expect(report.evidence.top).toBeGreaterThanOrEqual(report.legend.bottom + 16);
  expect(report.escaped).toEqual([]);
  expect(report.evidenceChrome.borderTop).toBe('1px');
  expect(parseFloat(report.evidenceChrome.padding)).toBe(16);
  expect(report.evidenceChrome.radius).toBe(report.mergedChrome.radius);
  expect(report.evidenceChrome.background).toBe(report.mergedChrome.background);
  if (report.wide) {
    expect(report.firstGroupY).not.toBeNull();
    expect(report.plotY).not.toBeNull();
    expect(Math.abs(report.firstGroupY - report.plotY)).toBeLessThanOrEqual(1);
    expect(report.cg.overflowY).not.toBe('auto');
    expect(report.cg.overflowY).not.toBe('scroll');
    expect(report.cg.scrollHeight).toBeLessThanOrEqual(report.cg.clientHeight + 1);
    expect(report.cg.scrollTop).toBe(0);
  }
  testInfo.annotations.push({ type: 'alignment', description: JSON.stringify({
    project: testInfo.project.name,
    wide: report.wide,
    deviation: report.firstGroupY === null || report.plotY === null ? null : Math.abs(report.firstGroupY - report.plotY),
    cgSite: report.cg ? report.cg.scrollHeight - report.cg.clientHeight : null,
  }) });
});
