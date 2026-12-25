import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { CATALOG, getLevelRecord } from '../../src/data/catalog.js';
import { diagramSourceNumber } from '../../src/ui/diagram-references.js';
import { sidebarLink } from './docs-sidebar.js';

const hyperfineJson = JSON.parse(fs.readFileSync(new URL('../../data/hyperfine.json', import.meta.url), 'utf8'));
const lineFor = (page, id) => page.locator(`#levelDiagram .transition-line[data-id="${id}"]`);

function signed(value) {
  if (value === 0) return '0';
  return `${value < 0 ? '−' : '+'}${Number(Math.abs(value).toPrecision(10))}`;
}

function uncertaintyText(value) {
  if (!Number.isFinite(value)) return '不确定度未给出';
  return value === 0 ? '± 0' : `± ${Number(Math.abs(value).toPrecision(10))}`;
}

function fText(value) {
  return ({ 0.5: '1/2', 1.5: '3/2', 2.5: '5/2' })[value] || String(value);
}

function expectedRows() {
  const rows = [];
  for (const [term, state] of Object.entries(hyperfineJson.states)) {
    const attributes = CATALOG.levels.records.find(record => record.id === state.levelId).attributes;
    rows.push({
      term,
      levelId: state.levelId,
      config: attributes.config,
      J: String(attributes.J),
      effective: 'false',
      aMain: `A = ${signed(state.legacy.A)} MHz`,
      aUncertainty: uncertaintyText(state.uncertainty),
      shifts: state.legacy.levels.map(level => `F = ${fText(level.F)}：${signed(level.shift)} MHz`),
      sourceHref: `#diagram-source-${state.sourceId}`,
      sourceText: `[${diagramSourceNumber(state.sourceId)}]`,
      evidence: state.evidenceKind === 'literature-reported' ? '文献记录' : '标度估算',
      review: state.reviewStatus === 'original-source-located' ? '已定位原文' : '定义待核查',
      energy: getLevelRecord(state.levelId).quantities.energy_cm.value,
      order: rows.length,
    });
  }
  const saved = hyperfineJson.saved65S;
  const csvRows = saved.csv.rows;
  const savedAttributes = CATALOG.levels.records.find(record => record.id === saved.levelId).attributes;
  rows.push({
    term: '65³S₁',
    levelId: saved.levelId,
    config: savedAttributes.config,
    J: String(savedAttributes.J),
    effective: 'true',
    aMain: `有效 Aeff = ${signed(Number(csvRows[0].A_eff_over_h_MHz))} MHz`,
    aUncertainty: '不确定度未给出',
    shifts: csvRows.map(row => `F = ${fText(Number(row.F))}：${signed(Number(row.shift_over_h_MHz))} MHz`),
    sourceHref: `#diagram-source-${saved.sourceId}`,
    sourceText: `[${diagramSourceNumber(saved.sourceId)}]`,
    evidence: '本工作计算',
    review: '定义待核查',
    energy: getLevelRecord(saved.levelId).quantities.energy_cm.value,
    order: rows.length,
  });
  return rows.sort((left, right) => {
    if (left.energy !== null && right.energy !== null) return left.energy - right.energy || left.order - right.order;
    if (left.energy !== null) return -1;
    if (right.energy !== null) return 1;
    return left.order - right.order;
  });
}

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#levelDiagram .transition-line')).toHaveCount(8);
  await expect(page.locator('#atlasHyperfineSection #atlasHyperfineTitle')).toBeVisible();
  await expect(page.locator('#atlasHyperfineSection .atlas-hf-table tbody tr')).toHaveCount(12);
}

async function open(page, errors) {
  if (errors) {
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  }
  await page.goto('./#secLevel');
  await ready(page);
}

async function pick(page, id, key = 'Enter') {
  const line = lineFor(page, id);
  await line.scrollIntoViewIfNeeded();
  await line.focus();
  await page.keyboard.press(key);
  await expect(line).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#atlasSelectionDetails')).toContainText(id);
  await expect(page.locator('#levelDiagram .transition-line[aria-pressed="true"]')).toHaveCount(1);
}

test('hyperfine summary table mirrors hyperfine.json and keeps the 65S zero-field record reachable', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasHyperfineSection');
  await expect(section.getByRole('heading', { level: 2, name: '超精细结构' })).toBeVisible();
  await expect(section).toContainText('汇总 hyperfine.json 的 11 个态与 1 条保存的 65S 零场数据（共 12 条）');
  await expect(section.locator('.atlas-hf-split')).toBeVisible();
  await expect(section.locator('.atlas-hf-split')).toContainText('T2 · ¹S₀ → ³P₁');

  const table = section.locator('.atlas-hf-table');
  await expect(table.locator('thead th')).toHaveCount(7);
  for (const heading of ['态 / 项符号', '组态配置', 'J', 'A 常数（MHz ± 不确定度）', 'F 能级与位移（MHz）', '来源', '证据状态']) {
    await expect(table.locator('thead')).toContainText(heading);
  }
  const rendered = await table.locator('tbody tr').evaluateAll(rows => rows.map(row => ({
    term: row.dataset.term,
    levelId: row.dataset.levelId,
    effective: row.dataset.effective,
    termText: row.querySelector('.atlas-hf-term').textContent.replace(/\s+/g, ' ').trim(),
    config: row.querySelector('.atlas-hf-config').textContent.trim(),
    j: row.querySelector('.atlas-hf-j').textContent.trim(),
    aMain: row.querySelector('.atlas-hf-a-main').textContent.trim(),
    aUncertainty: row.querySelector('.atlas-hf-a-unc').textContent.trim(),
    aNote: row.querySelector('.atlas-hf-a-note')?.textContent.replace(/\s+/g, ' ').trim() || null,
    aNoteHref: row.querySelector('.atlas-hf-a-note a')?.getAttribute('href') || null,
    shifts: [...row.querySelectorAll('.atlas-hf-shift-list li')].map(item => item.textContent.trim()),
    sourceHref: row.querySelector('.atlas-hf-source .diagram-source-marks a')?.getAttribute('href') || null,
    sourceText: row.querySelector('.atlas-hf-source .diagram-source-marks a')?.textContent || null,
    evidence: row.querySelector('.atlas-hf-evidence strong').textContent.trim(),
    review: row.querySelector('.atlas-hf-evidence span').textContent.trim(),
  })));
  const expected = expectedRows();
  expect(rendered.map(row => row.term)).toEqual(expected.map(row => row.term));
  for (const [index, item] of expected.entries()) {
    const row = rendered[index];
    expect(row.levelId, item.term).toBe(item.levelId);
    expect(row.effective, item.term).toBe(item.effective);
    expect(row.termText, item.term).toContain(item.term);
    if (item.effective === 'true') expect(row.termText, item.term).toContain('保存的零场数据');
    expect(row.config, item.term).toBe(item.config);
    expect(row.j, item.term).toBe(item.J);
    expect(row.aMain, item.term).toBe(item.aMain);
    expect(row.aUncertainty, item.term).toBe(item.aUncertainty);
    expect(row.shifts, item.term).toEqual(item.shifts);
    expect(row.sourceHref, item.term).toBe(item.sourceHref);
    expect(row.sourceText, item.term).toBe(item.sourceText);
    expect(row.evidence, item.term).toBe(item.evidence);
    expect(row.review, item.term).toBe(item.review);
    if (item.effective === 'true') {
      expect(row.aNote).toContain('混合态间隔定义');
      expect(row.aNote).toContain('65S 零场超精细数据');
      expect(row.aNoteHref).toBe('#ryd65HyperfineData');
    } else {
      expect(row.aNote).toBeNull();
    }
  }

  // Every state from hyperfine.json has a row and the table remains data-linked.
  expect(rendered.filter(row => row.effective === 'false')).toHaveLength(11);
  expect(rendered.filter(row => row.effective === 'true')).toHaveLength(1);
  await expect(section.locator('.atlas-hf-footnote')).toContainText('有效 Aeff = (2/3)ΔE/h');
  await expect(section.locator('.atlas-hf-footnote a[href="#ryd65HyperfineData"]')).toHaveCount(1);
  await expect(section.locator('.atlas-hf-split')).toContainText('A = +3957.85 MHz');
  await expect(section.locator('.atlas-hf-split')).toContainText('± 0.05');
  await expect(section.locator('.atlas-hf-split')).toContainText('−3957.85 MHz');
  await expect(section.locator('.atlas-hf-split')).toContainText('+1978.925 MHz');

  // The legacy 65S table stays present and opens from the new table's pointer.
  await expect(page.locator('#ryd65HyperfineData')).toHaveCount(1);
  await expect(page.locator('#ryd65HyperfineRows tr')).toHaveCount(2);
  await section.locator('.atlas-hf-a-note a[href="#ryd65HyperfineData"]').click();
  await expect(page.locator('#ryd65HyperfineData')).toHaveAttribute('open', '');
  await expect(page.locator('#ryd65HyperfineRows tr').first()).toContainText('F=1/2');
  await expect(page.locator('#ryd65HyperfineRows tr').nth(1)).toContainText('F=3/2');
  expect(errors).toEqual([]);
});

test('splitting figure follows T2, T7 and Rydberg selection including missing-state messaging', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasHyperfineSection');
  const split = page.locator('#atlasHyperfineSplit');
  const lower = split.locator('.atlas-hf-level-card--lower');
  const upper = split.locator('.atlas-hf-level-card--upper');
  const table = section.locator('.atlas-hf-table');

  // Default T2: ¹S₀ lower, ³P₁ upper, highlighted in the table.
  await expect(split).toContainText('T2 · ¹S₀ → ³P₁');
  await expect(lower).toHaveAttribute('data-role', 'lower');
  await expect(upper).toHaveAttribute('data-role', 'upper');
  await expect(lower).toContainText('初态 · 下能级');
  await expect(upper).toContainText('末态 · 上能级');
  await expect(lower).toContainText('¹S₀');
  await expect(upper).toContainText('³P₁');
  await expect(lower.locator('svg')).toHaveCount(1);
  await expect(upper.locator('svg')).toHaveCount(1);
  await expect(lower.locator('.atlas-hf-f-label')).toHaveText(['F = 1/2']);
  await expect(lower.locator('.atlas-hf-shift-label')).toHaveText(['0 MHz']);
  await expect(upper.locator('.atlas-hf-f-label')).toHaveText(['F = 1/2', 'F = 3/2']);
  await expect(upper.locator('.atlas-hf-shift-label')).toHaveText(['−3957.85 MHz', '+1978.925 MHz']);
  await expect(table.locator('tr.is-lower')).toHaveCount(1);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(1);
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₁');

  // T7: ³P₂ lower, ³S₁ upper.
  await pick(page, 'T7');
  await expect(split).toContainText('T7 · ³P₂ → ³S₁');
  await expect(lower).toHaveAttribute('data-term', '³P₂');
  await expect(upper).toHaveAttribute('data-term', '³S₁');
  await expect(upper.locator('.atlas-hf-f-label')).toHaveText(['F = 1/2', 'F = 3/2']);
  await expect(upper.locator('.atlas-hf-shift-label')).toHaveText(['−6838.41 MHz', '+3419.205 MHz']);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₂');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³S₁');

  // Rydberg branch NS-65-F32 maps to the saved 65³S₁ record and marks F′ = 3/2.
  await pick(page, 'NS-65-F32');
  await expect(split).toContainText('NS-65-F32 · ³P₀ → 65S · F′=3/2');
  await expect(lower).toHaveAttribute('data-term', '³P₀');
  await expect(upper).toHaveAttribute('data-term', '65³S₁');
  await expect(upper).toContainText('当前跃迁：65S · F′=3/2');
  await expect(upper).toContainText('有效 Aeff = +7675.164379 MHz');
  await expect(upper.locator('.atlas-hf-fp.is-selected-fp')).toHaveCount(1);
  await expect(upper.locator('.atlas-hf-fp.is-selected-fp')).toHaveAttribute('data-f', '1.5');
  await expect(upper.locator('.atlas-hf-fp-badge')).toHaveText('当前分支 F′');
  await expect(upper.locator('.atlas-hf-shift-label')).toHaveText(['−7675.164379 MHz', '+3837.582189 MHz']);
  await expect(upper.locator('a[href="#ryd65HyperfineData"]')).toHaveCount(1);
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '65³S₁');

  // n = 70S has no hyperfine record: explicit missing message, no SVG or fabricated shift.
  await page.locator('#rydbergN').fill('70');
  await expect(split).toContainText('NS-70-F32 · ³P₀ → 70S · F′=3/2');
  await expect(lower).toHaveAttribute('data-missing', 'false');
  await expect(lower).toHaveAttribute('data-term', '³P₀');
  await expect(upper).toHaveAttribute('data-missing', 'true');
  await expect(upper).toContainText('该能级无超精细记录');
  await expect(upper).toContainText('70S · F′=3/2');
  await expect(upper).toContainText('data/hyperfine.json 未收录此能级（能级 ID：yb171-6s70s-f32）');
  await expect(upper.locator('svg')).toHaveCount(0);
  await expect(split).not.toContainText('±');
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(0);

  // n = 50S maps through its existing scaling-estimate row.
  await page.locator('#rydbergN').fill('50');
  await expect(split).toContainText('NS-50-F32 · ³P₀ → 50S · F′=3/2');
  await expect(upper).toHaveAttribute('data-missing', 'false');
  await expect(upper).toHaveAttribute('data-term', '50³S₁');
  await expect(upper).toContainText('A = +5.734 MHz');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '50³S₁');
  expect(errors).toEqual([]);
});

test('hyperfine source marks open real bibliography entries and the sidebar points at the new section', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const mark = page.locator('.atlas-hf-table tr[data-level-id="yb171-6s6p-3p1"] .diagram-source-marks a');
  await expect(mark).toHaveText('[1]');
  await expect(mark).toHaveAttribute('href', '#diagram-source-ref-01');
  const legacy = page.locator('.atlas-hf-table tr[data-level-id="yb171-6s50s-3s1"] .diagram-source-marks a');
  await expect(legacy).toHaveText(`[${diagramSourceNumber('legacy-hfs')}]`);
  await expect(legacy).toHaveAttribute('href', '#diagram-source-legacy-hfs');
  const saved = page.locator('.atlas-hf-table tr[data-level-id="yb171-6s65s-3s1-triplet-connected"] .diagram-source-marks a');
  await expect(saved).toHaveAttribute('href', '#diagram-source-this-work-hyperfine-65s');

  const link = page.locator('#docsSidebar [data-menu-page="levels"] a[data-section-link][href="#atlasHyperfineSection"]');
  await expect(link).toHaveText('超精细结构');
  await sidebarLink(page, '[data-menu-page="levels"] a[href="#atlasHyperfineSection"]').click();
  await expect(page.locator('#atlasHyperfineSection')).toBeInViewport();
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('超精细结构');
  await expect(page.locator('#docsSidebar a[data-section-link][aria-current]')).toHaveCount(1);

  await mark.click();
  await expect(page.locator('.docs-page[data-page="reference"]')).toBeVisible();
  await expect(page.locator('#bibliographyDisclosure')).toHaveJSProperty('open', true);
  await expect(page.locator('#diagram-source-ref-01')).toBeVisible();
  await expect(page.locator('#diagram-source-ref-01')).toContainText('Kroeze');
  expect(errors).toEqual([]);
});

test('hyperfine section and table fit each viewport without overflow and keep wide alignment', async ({ page }, testInfo) => {
  const errors = [];
  await open(page, errors);
  await pick(page, 'T2');
  await page.locator('#atlasHyperfineSection').scrollIntoViewIfNeeded();

  const report = await page.evaluate(() => {
    const rect = selector => {
      const element = document.querySelector(selector);
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const chrome = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return { borderTop: style.borderTopWidth, padding: style.padding, radius: style.borderTopLeftRadius, background: style.backgroundColor };
    };
    const section = document.querySelector('#atlasHyperfineSection');
    const box = section.getBoundingClientRect();
    const children = [...section.querySelectorAll('.atlas-hf-head, .atlas-hf-split, .atlas-hf-level-card, .atlas-hf-table-head, .atlas-hf-table-note, .atlas-hf-table-scroll, .atlas-hf-footnote')];
    const escaped = children
      .map(element => ({ className: element.className, box: element.getBoundingClientRect() }))
      .filter(({ box: child }) => child.left < box.left - 1 || child.right > box.right + 1)
      .map(({ className }) => className);
    const scroll = section.querySelector('.atlas-hf-table-scroll');
    const table = section.querySelector('.atlas-hf-table');
    const grid = section.querySelector('.atlas-hf-split-grid');
    const labels = [...section.querySelectorAll('.atlas-hf-f-label, .atlas-hf-shift-label')];
    const labelHeights = labels.map(label => label.getBoundingClientRect().height);
    const cg = document.querySelector('.atlas-cg-scroll');
    const plot = document.querySelector('#atlasMfDiagram')?.getBoundingClientRect();
    const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group')?.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      section: rect('#atlasHyperfineSection'),
      merged: rect('.atlas-merged-layout'),
      grid: rect('.atlas-merged-grid'),
      main: rect('.atlas-merged-main'),
      data: rect('#atlasSelectionPanel'),
      module: rect('#atlasHyperfineMfModule'),
      mf: rect('#atlasMfPanel'),
      coeff: rect('#atlasMfCoefficients'),
      legend: rect('#atlasLegendLevels'),
      evidence: rect('#atlasEvidenceSection'),
      sectionChrome: chrome('#atlasHyperfineSection'),
      sectionInsideMergedGrid: document.querySelector('.atlas-merged-grid').contains(section),
      moduleTitle: document.querySelector('#atlasHyperfineMfTitle')?.textContent.trim() ?? null,
      escaped,
      splitColumns: getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length,
      scroll: {
        clientWidth: scroll.clientWidth,
        scrollWidth: scroll.scrollWidth,
        clientHeight: scroll.clientHeight,
        scrollHeight: scroll.scrollHeight,
        overflowX: getComputedStyle(scroll).overflowX,
      },
      tableWidth: table.getBoundingClientRect().width,
      tableMinWidth: getComputedStyle(table).minWidth,
      labelMinHeight: labelHeights.length ? Math.min(...labelHeights) : null,
      labelCount: labelHeights.length,
      wide: getComputedStyle(document.querySelector('.atlas-merged-grid')).gridTemplateColumns.trim().split(/\s+/).length >= 2,
      plotTop: plot?.top ?? null,
      firstGroupTop: firstGroup?.top ?? null,
      cg: cg ? {
        overflowY: getComputedStyle(cg).overflowY,
        scrollHeight: cg.scrollHeight,
        clientHeight: cg.clientHeight,
        scrollTop: cg.scrollTop,
      } : null,
      tableScrolls: scroll.scrollWidth > scroll.clientWidth + 1,
    };
  });

  expect(errors).toEqual([]);
  expect(report.docScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.bodyScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.section.left).toBeGreaterThanOrEqual(0);
  expect(report.section.right).toBeLessThanOrEqual(report.innerWidth + 1);
  // The hyperfine section is the full-width lower row of the merged atlas grid.
  expect(report.sectionInsideMergedGrid).toBe(true);
  expect(Math.abs(report.section.left - report.grid.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(report.section.width - report.grid.width)).toBeLessThanOrEqual(1);
  expect(report.moduleTitle).toBe('超精细结构与 mF 分量');
  expect(report.module.top).toBeGreaterThanOrEqual(report.data.bottom + 16);
  expect(report.mf.top).toBeGreaterThanOrEqual(report.module.bottom + 16);
  expect(report.section.top).toBeGreaterThanOrEqual(Math.max(report.mf.bottom, report.coeff.bottom) + 16);
  expect(report.legend.top).toBeGreaterThanOrEqual(report.merged.bottom + 16);
  expect(report.evidence.top).toBeGreaterThanOrEqual(report.legend.bottom + 16);
  expect(report.escaped).toEqual([]);
  expect(report.sectionChrome.borderTop).toBe('1px');
  expect(parseFloat(report.sectionChrome.padding)).toBe(16);
  expect(report.sectionChrome.radius).toBe('0px');
  expect(report.sectionChrome.background).toBe('rgba(0, 0, 0, 0)');
  expect(report.scroll.overflowX).toBe('auto');
  expect(report.scroll.clientWidth).toBeLessThanOrEqual(Math.ceil(report.section.width));
  expect(report.tableWidth).toBeGreaterThanOrEqual(899);
  expect(report.tableMinWidth).toBe('900px');
  if (report.tableScrolls) {
    // Only the table wrapper may scroll horizontally on narrow viewports.
    expect(report.scroll.clientWidth).toBeLessThan(901);
  }
  expect(report.splitColumns).toBeGreaterThanOrEqual(1);
  expect(report.labelCount).toBeGreaterThanOrEqual(3);
  expect(report.labelMinHeight).toBeGreaterThanOrEqual(9);
  if (report.innerWidth >= 1440) {
    expect(report.splitColumns).toBe(2);
  }
  if (report.wide) {
    expect(report.firstGroupTop).not.toBeNull();
    expect(report.plotTop).not.toBeNull();
    expect(Math.abs(report.firstGroupTop - report.plotTop)).toBeLessThanOrEqual(1);
    expect(report.cg.overflowY).not.toBe('auto');
    expect(report.cg.overflowY).not.toBe('scroll');
    expect(report.cg.scrollHeight).toBeLessThanOrEqual(report.cg.clientHeight + 1);
    expect(report.cg.scrollTop).toBe(0);
  }
  if (testInfo.project.name === 'desktop-1440') {
    expect(report.tableScrolls).toBe(false);
  }
  testInfo.annotations.push({ type: 'layout', description: JSON.stringify({
    project: testInfo.project.name,
    wide: report.wide,
    alignmentDeviation: report.firstGroupTop === null || report.plotTop === null ? null : Math.abs(report.firstGroupTop - report.plotTop),
    cgOverflowY: report.cg?.overflowY ?? null,
    cgScrollHeight: report.cg?.scrollHeight ?? null,
    cgClientHeight: report.cg?.clientHeight ?? null,
  }) });
});
