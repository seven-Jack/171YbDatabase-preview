import { test, expect } from '@playwright/test';
import { CATALOG, getQuantity } from '../../src/data/catalog.js';
import { diagramSourceNumber } from '../../src/ui/diagram-references.js';

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#levelDiagram .transition-line')).toHaveCount(8);
  await expect(page.locator('#atlasLegendLevels #atlasLegendTitle')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./#secLevel');
  await ready(page);
});

const LEGEND_LABELS = [
  '单重态 / 基态', '三重态', '里德堡态',
  '强', '弱', '禁戒（虚线）', '里德堡 / 耦合未分级',
];

test('legend key and selection-rule disclosure are visible, accessible and collapsible', async ({ page }) => {
  const section = page.locator('#atlasLegendLevels');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { level: 2, name: '图例与选择定则' })).toBeVisible();
  const key = section.locator('.atlas-legend-key');
  await expect(key).toBeVisible();
  for (const label of LEGEND_LABELS) await expect(key).toContainText(label);
  await expect(key.locator('.atlas-legend-swatch')).toHaveCount(7);

  const rules = page.locator('#atlasRulesDisclosure');
  await expect(rules).toHaveJSProperty('open', true);
  await expect(rules.locator('.atlas-rules-grid')).toBeVisible();
  for (const heading of ['强度分级与线型', '选择定则与偏振', '超精细诱导的禁戒跃迁', '来源编号 [n]', '能量标尺与里德堡分支']) {
    await expect(rules.getByRole('heading', { level: 3, name: heading })).toBeVisible();
  }
  await expect(rules).toContainText('原跃迁记录对耦合强度的分级，本页不重新计算');
  await expect(rules).toContainText('ΔJ = 0, ±1');
  await expect(rules).toContainText('ΔF = 0, ±1');
  await expect(rules).toContainText('ΔmF = 0');
  await expect(rules).toContainText('ΔmF = +1');
  await expect(rules).toContainText('ΔmF = −1');
  const dReduced = getQuantity('T3', 'd_num');
  await expect(rules).toContainText('9.19 × 10⁻⁵ ea₀');
  await expect(rules.locator(`a[href="#diagram-source-${dReduced.sourceId}"]`)).toHaveText('[34]');
  await expect(rules).toContainText('M2 激发不适用当前单光子 E1 模型');
  await expect(rules).toContainText('[1]–[29]');
  await expect(rules).toContainText('[30]–[37]');
  await expect(rules.locator('a[href="#secBibliography"]')).toHaveCount(0);
  await expect(rules).toContainText('#secBibliography');
  await expect(rules).toContainText('n = 29–100');
  await expect(rules).toContainText('#rydbergDiagramSelection');
  await expect(rules).toContainText('E/h（GHz）');

  const summary = rules.locator(':scope > summary');
  await summary.click();
  await expect(rules).toHaveJSProperty('open', false);
  await expect(rules.locator('.atlas-rules-grid')).toBeHidden();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(rules).toHaveJSProperty('open', true);
  await expect(rules.locator('.atlas-rules-grid')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(rules).toHaveJSProperty('open', false);
  await page.keyboard.press('Space');
  await expect(rules).toHaveJSProperty('open', true);
  await expect(summary).toBeFocused();
});

test('level table starts collapsed and expands to the 12 catalog records in energy order', async ({ page }) => {
  const details = page.locator('#atlasLevelsDisclosure');
  const table = page.locator('.atlas-levels-table');
  const summary = details.locator(':scope > summary');
  await expect(details).toHaveJSProperty('open', false);
  await expect(table).toBeHidden();
  await expect(summary).toContainText('能级总表');
  await expect(summary).toContainText('12 条能级');

  await summary.click();
  await expect(details).toHaveJSProperty('open', true);
  await expect(table).toBeVisible();
  await expect(table.locator('thead th')).toHaveCount(7);
  await expect(table.locator('thead')).toContainText('组态配置');
  await expect(table.locator('thead')).toContainText('项符号');
  await expect(table.locator('thead')).toContainText('宇称');
  await expect(table.locator('thead')).toContainText('能量（cm⁻¹ / eV）');
  await expect(table.locator('thead')).toContainText('角色');
  await expect(table.locator('thead')).toContainText('类型 / 说明');

  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(CATALOG.levels.records.length);
  const rendered = await rows.evaluateAll(elements => elements.map(row => ({
    id: row.dataset.levelId,
    missing: row.dataset.missing,
    cells: [...row.children].map(cell => cell.textContent.replace(/\s+/g, ' ').trim()),
    sourceHref: row.querySelector('.diagram-source-marks a')?.getAttribute('href') || null,
    sourceText: row.querySelector('.diagram-source-marks a')?.textContent || null,
  })));

  const expectedOrder = CATALOG.levels.records
    .map((record, index) => ({
      record,
      index,
      value: Number.isFinite(record.quantities.energy_cm?.value) ? record.quantities.energy_cm.value : null,
    }))
    .sort((left, right) => {
      if (left.value !== null && right.value !== null) return left.value - right.value;
      if (left.value !== null) return -1;
      if (right.value !== null) return 1;
      return left.index - right.index;
    });
  expect(rendered.map(row => row.id)).toEqual(expectedOrder.map(item => item.record.id));
  const lowRoles = new Map(CATALOG.levels.lowStateRoles.map(item => [item.levelId, item.role]));
  for (const [index, item] of expectedOrder.entries()) {
    const record = item.record;
    const row = rendered[index];
    const attributes = record.attributes;
    const cm = record.quantities.energy_cm;
    expect(row.cells[0], record.id).toBe(attributes.config);
    expect(row.cells[1], record.id).toBe(attributes.term);
    expect(row.cells[2], record.id).toBe(String(attributes.J));
    expect(row.cells[3], record.id).toBe(attributes.parity === 'even' ? '偶宇称' : '奇宇称');
    expect(row.cells[5], record.id).toBe(attributes.role || lowRoles.get(record.id) || '缺失');
    expect(row.sourceHref, record.id).toBe(`#diagram-source-${cm.sourceId}`);
    expect(row.sourceText, record.id).toBe(`[${diagramSourceNumber(cm.sourceId)}]`);
    if (cm.value === null) {
      expect(row.missing, record.id).toBe('true');
      expect(row.cells[4], record.id).toBe(`缺失[${diagramSourceNumber(cm.sourceId)}]`);
      expect(row.cells[6], record.id).toContain('三重态');
    } else {
      expect(row.missing, record.id).toBe('false');
      expect(row.cells[4], record.id).toContain('cm⁻¹');
      expect(row.cells[4], record.id).toContain('eV');
      if (cm.uncertainty === null || cm.uncertainty === undefined) {
        expect(row.cells[4], record.id).toContain('不确定度未给出');
      } else {
        expect(row.cells[4], record.id).toContain('±');
      }
      expect(row.cells[4], record.id).toContain(`[${diagramSourceNumber(cm.sourceId)}]`);
    }
  }
  expect(rendered.filter(row => row.missing === 'true')).toHaveLength(4);
  const p0 = rendered.find(row => row.id === 'yb171-6s6p-3p0');
  expect(p0.cells[0]).toBe('6s6p');
  expect(p0.cells[1]).toBe('³P₀');
  expect(p0.cells[4]).toContain('17288.48818 cm⁻¹');
  expect(p0.cells[4]).toContain('± 3 × 10⁻¹²');
  expect(p0.cells[4]).toContain('2.143499349 eV');
  expect(p0.cells[6]).toContain('三重态');
  expect(p0.cells[6]).toContain('寿命：21.0 s');

  await summary.focus();
  await page.keyboard.press('Space');
  await expect(details).toHaveJSProperty('open', false);
  await expect(table).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(details).toHaveJSProperty('open', true);
  await expect(table).toBeVisible();
});

test('level table source marks jump to the real bibliography entries', async ({ page }) => {
  await page.locator('#atlasLevelsDisclosure > summary').click();
  const mark = page.locator('.atlas-levels-table tr[data-level-id="yb171-6s6p-3p0"] .diagram-source-marks a');
  await expect(mark).toHaveText('[1]');
  await expect(mark).toHaveAttribute('href', '#diagram-source-ref-01');
  const legacy = page.locator('.atlas-levels-table tr[data-level-id="yb171-6s50s-3s1"] .diagram-source-marks a');
  await expect(legacy).toHaveText(`[${diagramSourceNumber('legacy-levels')}]`);
  await expect(legacy).toHaveAttribute('href', '#diagram-source-legacy-levels');
  await mark.click();
  await expect(page.locator('.docs-page[data-page="reference"]')).toBeVisible();
  await expect(page.locator('#bibliographyDisclosure')).toHaveJSProperty('open', true);
  await expect(page.locator('#diagram-source-ref-01')).toBeVisible();
  await expect(page.locator('#diagram-source-ref-01')).toContainText('Kroeze');
});

test('legend and expanded level table stay inside the page at every viewport without console errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.reload();
  await ready(page);
  await page.locator('#atlasLevelsDisclosure > summary').click();
  await expect(page.locator('#atlasLevelsDisclosure')).toHaveJSProperty('open', true);
  await page.locator('#atlasLegendLevels').scrollIntoViewIfNeeded();

  const report = await page.evaluate(() => {
    const rect = selector => {
      const element = document.querySelector(selector);
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const chrome = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return {
        borderTop: style.borderTopWidth,
        padding: style.padding,
        radius: style.borderTopLeftRadius,
        background: style.backgroundColor,
      };
    };
    const container = document.querySelector('#atlasLegendLevels');
    const containerBox = container.getBoundingClientRect();
    const escaped = [...container.querySelectorAll('.atlas-legend-head, .atlas-legend-key, .atlas-rules-grid, .atlas-levels-note, .atlas-levels-disclosure > summary')]
      .map(element => ({ className: element.className, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.left < containerBox.left - 1 || box.right > containerBox.right + 1)
      .map(({ className }) => className);
    const scroll = document.querySelector('.atlas-levels-scroll');
    const table = document.querySelector('.atlas-levels-table');
    const cg = document.querySelector('.atlas-cg-scroll');
    const plot = document.querySelector('#atlasMfDiagram')?.getBoundingClientRect();
    const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group')?.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      legend: rect('#atlasLegendLevels'),
      merged: rect('.atlas-merged-layout'),
      legendChrome: chrome('#atlasLegendLevels'),
      mergedChrome: chrome('.atlas-merged-layout'),
      escaped,
      scroll: {
        clientWidth: scroll.clientWidth,
        scrollWidth: scroll.scrollWidth,
        clientHeight: scroll.clientHeight,
        scrollHeight: scroll.scrollHeight,
      },
      tableWidth: table.getBoundingClientRect().width,
      tableMinWidth: getComputedStyle(table).minWidth,
      wide: getComputedStyle(document.querySelector('.atlas-merged-grid')).gridTemplateColumns.trim().split(/\s+/).length >= 2,
      plotY: plot?.top ?? null,
      firstGroupY: firstGroup?.top ?? null,
      cg: cg ? { scrollHeight: cg.scrollHeight, clientHeight: cg.clientHeight, scrollTop: cg.scrollTop } : null,
      cgOverflowY: cg ? getComputedStyle(cg).overflowY : null,
    };
  });

  expect(errors).toEqual([]);
  expect(report.docScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.bodyScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.legend.left).toBeGreaterThanOrEqual(0);
  expect(report.legend.right).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(Math.abs(report.legend.left - report.merged.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(report.legend.width - report.merged.width)).toBeLessThanOrEqual(1);
  expect(report.escaped).toEqual([]);
  expect(report.legendChrome.borderTop).toBe('1px');
  expect(parseFloat(report.legendChrome.padding)).toBe(16);
  expect(report.legendChrome.radius).toBe(report.mergedChrome.radius);
  expect(report.legendChrome.background).toBe(report.mergedChrome.background);
  expect(report.scroll.clientWidth).toBeLessThanOrEqual(Math.ceil(report.legend.width));
  expect(report.tableWidth).toBeGreaterThanOrEqual(759);
  if (report.scroll.scrollWidth > report.scroll.clientWidth + 1) {
    // Only the table wrapper may scroll horizontally on narrow viewports.
    expect(report.scroll.clientWidth).toBeLessThan(760);
  }
  if (report.wide) {
    expect(report.firstGroupY).not.toBeNull();
    expect(report.plotY).not.toBeNull();
    expect(Math.abs(report.firstGroupY - report.plotY)).toBeLessThanOrEqual(1);
    expect(report.cgOverflowY).not.toBe('auto');
    expect(report.cgOverflowY).not.toBe('scroll');
    expect(report.cg.scrollHeight).toBeLessThanOrEqual(report.cg.clientHeight + 1);
    expect(report.cg.scrollTop).toBe(0);
  }
});

test('opening the level table keeps the wide coefficient alignment and page scrolling intact', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'Measures the wide desktop alignment.');
  await page.locator('#levelDiagram .transition-line[data-id="T2"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#atlasSelectionDetails')).toContainText('T2');
  await page.locator('#atlasLevelsDisclosure > summary').click();
  await expect(page.locator('#atlasLevelsDisclosure')).toHaveJSProperty('open', true);
  const metrics = await page.evaluate(() => {
    const plot = document.querySelector('#atlasMfDiagram').getBoundingClientRect();
    const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group').getBoundingClientRect();
    const cg = document.querySelector('.atlas-cg-scroll');
    return {
      deviation: Math.abs(firstGroup.top - plot.top),
      scrollHeight: cg.scrollHeight,
      clientHeight: cg.clientHeight,
      overflowY: getComputedStyle(cg).overflowY,
      docWidth: document.documentElement.scrollWidth,
      innerWidth,
      legendBelowMerged: document.querySelector('#atlasLegendLevels').getBoundingClientRect().top
        >= document.querySelector('.atlas-merged-layout').getBoundingClientRect().bottom + 16,
    };
  });
  expect(metrics.deviation).toBeLessThanOrEqual(1);
  expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 1);
  expect(metrics.overflowY).toBe('visible');
  expect(metrics.docWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(metrics.legendBelowMerged).toBe(true);
});
