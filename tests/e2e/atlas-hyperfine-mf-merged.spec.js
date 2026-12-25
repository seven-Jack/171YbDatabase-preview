import { test, expect } from '@playwright/test';
import { sidebarLink } from './docs-sidebar.js';

const lineFor = (page, id) => page.locator(`#levelDiagram .transition-line[data-id="${id}"]`);

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#levelDiagram .transition-line')).toHaveCount(8);
  await expect(page.locator('#atlasHyperfineSection #atlasHyperfineTitle')).toBeVisible();
  await expect(page.locator('#atlasHyperfineSection .atlas-hf-table tbody tr')).toHaveCount(12);
  await expect(page.locator('#atlasMfDiagram svg')).toBeVisible();
  await expect(page.locator('#atlasMfCoefficientRows tr[data-key]').first()).toBeVisible();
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

test('hyperfine and mF panels form one module in reading order at every viewport', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('./#secLevel');
  await ready(page);
  await pick(page, 'T2');

  await expect(page.locator('#atlasHyperfineMfTitle')).toHaveText('超精细结构与 mF 分量');
  await expect(page.locator('#atlasHyperfineMfModule')).toContainText('由同一所选跃迁驱动');
  await expect(page.locator('#atlasHyperfineSection')).toBeAttached();
  await expect(page.locator('#atlasMfPanel')).toBeVisible();
  await expect(page.locator('#atlasMfCoefficients')).toBeVisible();
  await expect(page.locator('#atlasHyperfineSection')).toBeVisible();

  const report = await page.evaluate(() => {
    const rect = selector => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const grid = document.querySelector('.atlas-merged-grid');
    const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
    const selectors = ['.atlas-merged-main', '#atlasSelectionPanel', '#atlasHyperfineMfModule', '#atlasMfPanel', '#atlasMfCoefficients', '#atlasHyperfineSection', '#atlasSourceIndex'];
    return {
      innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      ids,
      duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index),
      domOrder: selectors.map(selector => [...document.querySelectorAll('*')].indexOf(document.querySelector(selector))),
      insideGrid: selectors.map(selector => grid.contains(document.querySelector(selector))),
      main: rect('.atlas-merged-main'),
      data: rect('#atlasSelectionPanel'),
      module: rect('#atlasHyperfineMfModule'),
      mf: rect('#atlasMfPanel'),
      coeff: rect('#atlasMfCoefficients'),
      hyper: rect('#atlasHyperfineSection'),
      grid: rect('.atlas-merged-grid'),
      merged: rect('.atlas-merged-layout'),
      legend: rect('#atlasLegendLevels'),
      evidence: rect('#atlasEvidenceSection'),
      broadHeading: document.querySelector('#atlasHyperfineTitle')?.textContent.trim() ?? null,
      sectionsAfterMerged: [...document.querySelectorAll('#secLevel > .atlas-legend-levels, #secLevel > .atlas-evidence-section')].map(element => element.id),
      wide: getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length >= 2,
    };
  });

  expect(errors).toEqual([]);
  expect(report.duplicateIds).toEqual([]);
  expect(report.ids.length).toBeGreaterThan(50);
  expect(report.domOrder).toEqual([...report.domOrder].sort((left, right) => left - right));
  expect(report.insideGrid).toEqual([true, true, true, true, true, true, true]);
  expect(report.broadHeading).toBe('超精细结构');
  expect(report.sectionsAfterMerged).toEqual(['atlasLegendLevels', 'atlasEvidenceSection']);
  expect(report.docScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.bodyScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.module.top).toBeGreaterThanOrEqual(Math.max(report.main.bottom, report.data.bottom) + 16);
  expect(report.mf.top).toBeGreaterThanOrEqual(report.module.bottom + 16);
  expect(report.hyper.top).toBeGreaterThanOrEqual(Math.max(report.mf.bottom, report.coeff.bottom) + 16);
  expect(report.legend.top).toBeGreaterThanOrEqual(report.merged.bottom + 16);
  expect(report.evidence.top).toBeGreaterThanOrEqual(report.legend.bottom + 16);
  for (const box of [report.module, report.mf, report.coeff, report.hyper]) {
    expect(box.left).toBeGreaterThanOrEqual(Math.floor(report.grid.left) - 1);
    expect(box.right).toBeLessThanOrEqual(report.grid.right + 1);
  }
  if (report.wide) {
    expect(Math.abs(report.mf.left - report.main.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(report.coeff.left - report.data.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(report.mf.top - report.coeff.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(report.hyper.width - report.grid.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(report.hyper.left - report.grid.left)).toBeLessThanOrEqual(1);
  } else {
    expect(report.data.top).toBeGreaterThanOrEqual(report.main.bottom + 16);
    expect(report.mf.top).toBeGreaterThanOrEqual(report.data.bottom + 16);
    expect(report.coeff.top).toBeGreaterThanOrEqual(report.mf.bottom + 16);
    for (const box of [report.data, report.mf, report.coeff, report.hyper]) {
      expect(Math.abs(box.left - report.main.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(box.width - report.main.width)).toBeLessThanOrEqual(1);
    }
  }
  testInfo.annotations.push({ type: 'merged-order', description: JSON.stringify({
    project: testInfo.project.name,
    wide: report.wide,
    moduleTop: report.module.top,
    mfTop: report.mf.top,
    coeffTop: report.coeff.top,
    hyperTop: report.hyper.top,
    legendTop: report.legend.top,
  }) });
});

test('sidebar, section and table deep links still land on the merged module', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('./#secLevel');
  await ready(page);

  // Sidebar entry still points at #atlasHyperfineSection and owns highlight + breadcrumb.
  const link = page.locator('#docsSidebar [data-menu-page="levels"] a[data-section-link][href="#atlasHyperfineSection"]');
  await expect(link).toHaveText('2. 超精细结构');
  await sidebarLink(page, '[data-menu-page="levels"] a[href="#atlasHyperfineSection"]').click();
  await expect(page.locator('#atlasHyperfineSection')).toBeInViewport();
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('2. 超精细结构');
  await expect(page.locator('#docsSidebar a[data-section-link][aria-current]')).toHaveCount(1);
  expect(new URL(page.url()).hash).toBe('#atlasHyperfineSection');
  expect(await page.evaluate(() => document.querySelector('.atlas-merged-grid').contains(document.querySelector('#atlasHyperfineSection')))).toBe(true);

  // The unified module heading is a direct deep link inside the same atlas page.
  await page.goto('./#atlasHyperfineMfModule');
  await ready(page);
  await expect(page.locator('.docs-page[data-page="levels"]')).toBeVisible();
  await expect(page.locator('#atlasHyperfineMfModule')).toBeInViewport();
  await expect(page.locator('#atlasHyperfineMfTitle')).toBeVisible();
  await expect(page.locator('#docsSidebar [data-page-link="levels"]')).toHaveAttribute('aria-current', 'page');

  // Row-level global-search targets still scroll to the row inside the relocated table.
  await page.goto('./#atlas-hyperfine-yb171-6s6p-3p1');
  await ready(page);
  await expect(page.locator('#atlas-hyperfine-yb171-6s6p-3p1')).toBeVisible();
  await expect(page.locator('#atlas-hyperfine-yb171-6s6p-3p1')).toBeInViewport();
  await expect(page.locator('#atlas-hyperfine-yb171-6s6p-3p1')).toHaveClass(/is-upper/);
  expect(await page.evaluate(() => document.querySelectorAll('#atlas-hyperfine-yb171-6s6p-3p1').length)).toBe(1);

  await page.goto('./#secLevel');
  await ready(page);
  await expect(page.getByRole('form', { name: '里德堡跃迁选择' })).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test('one selected transition keeps the merged mF figure, hyperfine table, diagram and coefficients in sync', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('./#secLevel');
  await ready(page);

  const diagram = page.locator('#atlasMfDiagram');
  const graph = diagram.locator('svg');
  const noteHost = diagram.locator('.atlas-mf-hf-note, .atlas-mf-hf-note-host');
  const hfTable = page.locator('#atlasHyperfineSection .atlas-hf-table');
  const rows = page.locator('#atlasMfCoefficientRows');
  const details = page.locator('#atlasSelectionDetails');
  const currentGroup = rows.locator('tr.atlas-cg-group.is-current');
  await expect(page.locator('#atlasHyperfineSplit, .atlas-hf-split, .atlas-hf-level-card')).toHaveCount(0);

  await pick(page, 'T2');
  await expect(noteHost).toHaveCount(0);
  await expect(graph.locator('.hf-mf-side-head')).toHaveText(['末态 · ³P₁', '初态 · ¹S₀']);
  await expect(graph.locator('.hf-mf-side-a')).toHaveText(['A = +3957.85 MHz · ± 0.05', 'A = 0 MHz · 不确定度未给出']);
  await expect(graph.locator('.hf-mf-shift-label')).toHaveText(['+1978.925', '−3957.85', '0']);
  await expect(hfTable.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(hfTable.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₁');
  await expect(graph).toHaveAttribute('aria-label', /¹S₀ → ³P₁/);
  await expect(graph).toHaveAttribute('aria-label', /末态 ³P₁：A = \+3957\.85 MHz，± 0\.05/);
  await expect(rows.locator('tr[data-key]')).toHaveCount(10);
  await expect(currentGroup).toContainText('F′ = 1/2');
  await expect(details).toContainText('T2');

  await pick(page, 'T7');
  await expect(noteHost).toHaveCount(0);
  await expect(graph.locator('.hf-mf-side-head')).toHaveText(['末态 · ³S₁', '初态 · ³P₂']);
  await expect(graph.locator('.hf-mf-side-a')).toHaveText(['A = +6838.41 MHz · ± 0.26', 'A = +2680.9 MHz · ± 2']);
  await expect(graph.locator('.hf-mf-shift-label')).toHaveText(['+3419.205', '−6838.41', '+2680.9', '−4021.35']);
  await expect(hfTable.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₂');
  await expect(hfTable.locator('tr.is-upper')).toHaveAttribute('data-term', '³S₁');
  await expect(graph).toHaveAttribute('aria-label', /³P₂ → ³S₁/);
  await expect(rows.locator('tr[data-key]')).toHaveCount(28);
  await expect(rows.locator('tr.atlas-cg-group')).toHaveCount(3);
  await expect(currentGroup).toContainText('F = 3/2 → F′ = 1/2');
  await expect(details).toContainText('T7');

  await pick(page, 'NS-65-F32');
  await expect(noteHost).toHaveCount(0);
  await expect(graph.locator('.hf-mf-side-head')).toHaveText(['末态 · 6s65s ³S₁', '初态 · ³P₀']);
  await expect(graph.locator('.hf-mf-side-a')).toHaveText([
    '有效 A_eff = +7675.164379 MHz · 不确定度未给出',
    'A = 0 MHz · 不确定度未给出',
  ]);
  await expect(graph.locator('.hf-mf-group.is-selected')).toHaveCount(1);
  await expect(graph.locator('.hf-mf-group.is-selected')).toHaveAttribute('data-f', '1.5');
  await expect(graph.locator('.hf-mf-group.is-selected')).toHaveAttribute('aria-pressed', 'true');
  await expect(graph.locator('.hf-mf-group.is-selected .hf-mf-shift-label')).toHaveText('+3837.582189');
  await expect(hfTable.locator('tr.is-upper')).toHaveAttribute('data-term', '65³S₁');
  await expect(graph).toHaveAttribute('aria-label', /³P₀ → 65S · F′=3\/2/);
  await expect(rows.locator('tr[data-key]')).toHaveCount(10);
  await expect(currentGroup).toContainText('F′ = 3/2');
  await expect(details).toContainText('NS-65-F32');

  // Confirm the shared selection also drives the fourth panel through the n input.
  await page.locator('#rydbergN').fill('50');
  await expect(noteHost).toHaveCount(0);
  await expect(graph.locator('.hf-mf-side-head')).toHaveText(['末态 · 50³S₁', '初态 · ³P₀']);
  await expect(graph.locator('.hf-mf-side-a')).toContainText(['A = +5.734 MHz · 不确定度未给出']);
  await expect(graph.locator('.hf-mf-shift-label')).toHaveText(['+2.867', '−5.734', '0']);
  await expect(hfTable.locator('tr.is-upper')).toHaveAttribute('data-term', '50³S₁');
  await expect(graph).toHaveAttribute('aria-label', /³P₀ → 50S · F′=3\/2/);
  await expect(currentGroup).toContainText('F′ = 3/2');
  await expect(details).toContainText('NS-50-F32');

  await page.locator('#rydbergN').fill('70');
  await expect(noteHost).toHaveCount(0);
  await expect(graph.locator('.hf-mf-side-head')).toHaveText(['末态 · 70S · F′=3/2', '初态 · ³P₀']);
  await expect(graph.locator('.hf-mf-side-missing')).toHaveText(['该能级无超精细记录']);
  await expect(graph.locator('.hf-mf-side-unit')).toHaveText(['F 位移 / MHz（相对超精细重心）']);
  await expect(graph.locator('.hf-mf-group[data-missing="true"]')).toHaveCount(2);
  await expect(graph.locator('.hf-mf-group[data-missing="true"][data-shift]')).toHaveCount(0);
  await expect(graph.locator('.hf-mf-group[data-missing="true"] .hf-mf-flevel-line')).toHaveCount(2);
  await expect(graph.locator('.hf-mf-group[data-missing="true"] .hf-mf-shift-label')).toHaveCount(0);
  await expect(graph.locator('.hf-mf-shift-label')).toHaveText(['0']);
  const upperMissing = graph.locator('.hf-mf-group[data-missing="true"]').first();
  await expect(upperMissing.locator('title')).toContainText('该能级无超精细记录');
  await expect(upperMissing.locator('title')).toContainText('不推算 F 位移');
  await expect(upperMissing.locator('title')).not.toContainText('MHz');
  await expect(hfTable.locator('tr.is-upper')).toHaveCount(0);
  await expect(graph).toHaveAttribute('aria-label', /³P₀ → 70S · F′=3\/2/);
  await expect(graph).toHaveAttribute('aria-label', /末态 70S · F′=3\/2：该能级无超精细记录，不推算 A 常数与 F 位移/);
  await expect(currentGroup).toContainText('F′ = 3/2');
  await expect(details).toContainText('NS-70-F32');
  expect(errors).toEqual([]);
});

test('wide merged module keeps the coefficient table page-scrolled and level with the mF plot for T2, T7 and Rydberg', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'Checks the wide desktop two-column alignment.');
  await page.goto('./#secLevel');
  await ready(page);
  const results = [];
  const measure = async label => {
    const probe = await page.evaluate(() => {
      const cg = document.querySelector('.atlas-cg-scroll');
      const plot = document.querySelector('#atlasMfDiagram').getBoundingClientRect();
      const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group').getBoundingClientRect();
      const grid = document.querySelector('.atlas-merged-grid').getBoundingClientRect();
      const hyper = document.querySelector('#atlasHyperfineSection').getBoundingClientRect();
      return {
        deviation: Math.abs(firstGroup.top - plot.top),
        overflowY: getComputedStyle(cg).overflowY,
        scrollHeight: cg.scrollHeight,
        clientHeight: cg.clientHeight,
        scrollTop: cg.scrollTop,
        hyperInside: document.querySelector('.atlas-merged-grid').contains(document.querySelector('#atlasHyperfineSection')),
        hyperWidthDelta: Math.abs(hyper.width - grid.width),
      };
    });
    expect(probe.deviation).toBeLessThanOrEqual(1);
    expect(probe.overflowY).not.toBe('auto');
    expect(probe.overflowY).not.toBe('scroll');
    expect(probe.scrollHeight).toBeLessThanOrEqual(probe.clientHeight + 1);
    expect(probe.scrollTop).toBe(0);
    expect(probe.hyperInside).toBe(true);
    expect(probe.hyperWidthDelta).toBeLessThanOrEqual(1);
    results.push({ label, ...probe });
  };

  await pick(page, 'T2');
  await measure('T2');
  await pick(page, 'T7');
  await measure('T7');
  await pick(page, 'NS-65-F32');
  await measure('NS-65-F32');
  await page.locator('#rydbergN').fill('50');
  await expect(page.locator('#atlasMfDiagram svg .hf-mf-side-head')).toHaveText(['末态 · 50³S₁', '初态 · ³P₀']);
  await expect(page.locator('#atlasSelectionDetails')).toContainText('NS-50-F32');
  await measure('NS-50-F32');
  await expect(results.map(item => item.label)).toEqual(['T2', 'T7', 'NS-65-F32', 'NS-50-F32']);
  testInfo.annotations.push({ type: 'wide-alignment', description: JSON.stringify(results) });
});
