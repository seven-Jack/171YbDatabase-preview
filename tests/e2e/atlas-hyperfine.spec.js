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
  await expect(section).toContainText('F 能级劈裂已并入上方 mF 分量图');
  await expect(section.locator('#atlasHyperfineSplit, .atlas-hf-split, .atlas-hf-level-card')).toHaveCount(0);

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

  // The F-level splitting now lives inside the merged mF diagram.
  const diagram = page.locator('#atlasMfDiagram');
  const svg = diagram.locator('svg');
  const note = diagram.locator('.atlas-mf-hf-note');
  await expect(note).toContainText('T2 · ¹S₀ → ³P₁');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ³P₁', '初态 · ¹S₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = +3957.85 MHz · ± 0.05', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-shift-label')).toHaveText(['+1978.925', '−3957.85', '0']);
  await expect(svg.locator('.hf-mf-centroid-line')).toHaveCount(2);
  await expect(svg.locator('.hf-mf-centroid-label')).toHaveText(['重心 0']);
  await expect(svg).toHaveAttribute('aria-label', /初态 ¹S₀：A = 0 MHz.*末态 ³P₁：A = \+3957\.85 MHz，± 0\.05，F = 1\/2：−3957\.85 MHz；F = 3\/2：\+1978\.925 MHz/);
  const cgLabels = await svg.locator('.hf-trans-cg').allTextContents();
  expect(cgLabels.length).toBeGreaterThan(0);
  expect(cgLabels.some(text => text.includes('√'))).toBe(true);
  expect(errors).toEqual([]);

  // The legacy 65S table stays present and opens from the new table's pointer.
  await expect(page.locator('#ryd65HyperfineData')).toHaveCount(1);
  await expect(page.locator('#ryd65HyperfineRows tr')).toHaveCount(2);
  await section.locator('.atlas-hf-a-note a[href="#ryd65HyperfineData"]').click();
  await expect(page.locator('#ryd65HyperfineData')).toHaveAttribute('open', '');
  await expect(page.locator('#ryd65HyperfineRows tr').first()).toContainText('F=1/2');
  await expect(page.locator('#ryd65HyperfineRows tr').nth(1)).toContainText('F=3/2');
  expect(errors).toEqual([]);
});

test('merged mF diagram carries A constants, F shifts and centroid lines for T1, T2, T3, T5, T7 and Rydberg states', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasHyperfineSection');
  const table = section.locator('.atlas-hf-table');
  const diagram = page.locator('#atlasMfDiagram');
  const svg = diagram.locator('svg');
  const note = diagram.locator('.atlas-mf-hf-note');
  const shifts = () => svg.locator('.hf-mf-shift-label').evaluateAll(nodes => nodes.map(node => ({
    text: node.textContent,
    y: node.getBoundingClientRect().top,
  })));

  // Default T2: ¹S₀ lower (A = 0), ³P₁ upper (A = +3957.85 ± 0.05).
  await expect(note).toContainText('T2 · ¹S₀ → ³P₁');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ³P₁', '初态 · ¹S₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = +3957.85 MHz · ± 0.05', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=1/2']);
  const t2Shifts = await shifts();
  expect(t2Shifts.map(item => item.text)).toEqual(['+1978.925', '−3957.85', '0']);
  expect(t2Shifts[0].y).toBeLessThan(t2Shifts[1].y); // A > 0: F′ = 3/2 is above F′ = 1/2
  await expect(svg.locator('.hf-mf-group[data-hyperfine="record"]')).toHaveCount(3);
  await expect(svg.locator('.hf-mf-group[data-shift]')).toHaveCount(3);
  await expect(svg.locator('.hf-mf-centroid-label')).toHaveText(['重心 0']);
  await expect(table.locator('tr.is-lower')).toHaveCount(1);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(1);
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₁');

  // T1: ¹P₁ has A = −214.06 MHz < 0, so F′ = 1/2 (low F) sits on top.
  await pick(page, 'T1');
  await expect(note).toContainText('T1 · ¹S₀ → ¹P₁');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ¹P₁', '初态 · ¹S₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = −214.06 MHz · ± 0.17', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=1/2', 'F′=3/2', 'F=1/2']);
  const t1Shifts = await shifts();
  expect(t1Shifts.map(item => item.text)).toEqual(['+214.06', '−107.03', '0']);
  expect(t1Shifts[0].y).toBeLessThan(t1Shifts[1].y); // A < 0: F′ = 1/2 is above F′ = 3/2
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '¹P₁');

  // T5: ³D₁ also has A < 0; ³P₀ lower has A = 0.
  await pick(page, 'T5');
  await expect(note).toContainText('T5 · ³P₀ → ³D₁');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ³D₁', '初态 · ³P₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = −2038.3 MHz · ± 0.11', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=1/2', 'F′=3/2', 'F=1/2']);
  const t5Shifts = await shifts();
  expect(t5Shifts.map(item => item.text)).toEqual(['+2038.3', '−1019.15', '0']);
  expect(t5Shifts[0].y).toBeLessThan(t5Shifts[1].y); // A < 0: F′ = 1/2 is above F′ = 3/2
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₀');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³D₁');

  // T3 (hyperfine-induced, J = 0 ↔ J′ = 0) keeps its F = 1/2 ↔ F′ = 1/2 diagram and A = 0 annotations.
  await pick(page, 'T3');
  await expect(note).toContainText('T3 · ¹S₀ → ³P₀');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ³P₀', '初态 · ¹S₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = 0 MHz · 不确定度未给出', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-shift-label')).toHaveText(['0', '0']);
  await expect(svg.locator('.hf-mf-side-missing')).toHaveCount(0);
  await expect(svg.locator('.hf-trans-cg')).toHaveCount(2);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₀');

  // T4 remains the E1-unavailable special case: no fabricated F/A annotations or SVG.
  await pick(page, 'T4');
  await expect(diagram).toContainText('尚未收录按 F 分辨的超精细诱导 E1 矩阵元');
  await expect(diagram.locator('svg')).toHaveCount(0);
  await expect(diagram.locator('.hf-mf-side-head, .atlas-mf-hf-note')).toHaveCount(0);

  // T7: multi-manifold on both sides; ³P₂ A > 0 and ³S₁ A > 0 put the higher F on top.
  await pick(page, 'T7');
  await expect(note).toContainText('T7 · ³P₂ → ³S₁');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · ³S₁', '初态 · ³P₂']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = +6838.41 MHz · ± 0.26', 'A = +2680.9 MHz · ± 2']);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=5/2', 'F=3/2']);
  const t7Shifts = await shifts();
  expect(t7Shifts.map(item => item.text)).toEqual(['+3419.205', '−6838.41', '+2680.9', '−4021.35']);
  expect(t7Shifts[0].y).toBeLessThan(t7Shifts[1].y); // ³S₁ A > 0
  expect(t7Shifts[2].y).toBeLessThan(t7Shifts[3].y); // ³P₂ A > 0
  await expect(svg.locator('.hf-mf-centroid-line')).toHaveCount(2);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₂');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³S₁');

  // NS-65-F32: saved 65S zero-field record uses effective A_eff and marks F′ = 3/2.
  await pick(page, 'NS-65-F32');
  await expect(note).toContainText('NS-65-F32 · ³P₀ → 65S · F′=3/2');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · 6s65s ³S₁', '初态 · ³P₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText([
    '有效 A_eff = +7675.164379 MHz · 不确定度未给出',
    'A = 0 MHz · 不确定度未给出',
  ]);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=1/2']);
  const ns65Shifts = await shifts();
  expect(ns65Shifts.map(item => item.text)).toEqual(['+3837.582189', '−7675.164379', '0']);
  expect(ns65Shifts[0].y).toBeLessThan(ns65Shifts[1].y); // effective A_eff > 0
  const selected = svg.locator('.hf-mf-group.is-selected');
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAttribute('data-f', '1.5');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(note).toContainText('当前所选分支：F′ = 3/2');
  await expect(note.locator('a[href="#ryd65HyperfineData"]')).toHaveCount(1);
  await expect(note).toContainText(/有效 A\s*eff = \+7675\.164379 MHz · 不确定度未给出/);
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '65³S₁');

  // n = 70S has no hyperfine record: explicit missing message, no SVG A/F shifts fabricated.
  await page.locator('#rydbergN').fill('70');
  await expect(note).toContainText('NS-70-F32 · ³P₀ → 70S · F′=3/2');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · 70S · F′=3/2', '初态 · ³P₀']);
  await expect(svg.locator('.hf-mf-side-missing')).toHaveText(['该能级无超精细记录']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-shift-label')).toHaveText(['0']);
  await expect(svg.locator('.hf-mf-group[data-missing="true"]')).toHaveCount(2); // F′ = 3/2 and 1/2 still drawn
  await expect(svg.locator('.hf-mf-group[data-missing="true"][data-shift]')).toHaveCount(0);
  await expect(svg).toHaveAttribute('aria-label', /末态 70S · F′=3\/2：该能级无超精细记录/);
  const upperMissing = note.locator('.atlas-mf-hf-note-side[data-role="upper"]');
  await expect(upperMissing).toHaveAttribute('data-missing', 'true');
  await expect(upperMissing).toContainText('该能级无超精细记录');
  await expect(upperMissing).toContainText('data/hyperfine.json 未收录此能级（能级 ID：yb171-6s70s-f32）');
  await expect(upperMissing).not.toContainText('A =');
  await expect(upperMissing).not.toContainText('MHz');
  await expect(upperMissing).not.toContainText('±');
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(0);

  // n = 50S maps through its existing scaling-estimate row.
  await page.locator('#rydbergN').fill('50');
  await expect(note).toContainText('NS-50-F32 · ³P₀ → 50S · F′=3/2');
  await expect(svg.locator('.hf-mf-side-head')).toHaveText(['末态 · 50³S₁', '初态 · ³P₀']);
  await expect(svg.locator('.hf-mf-side-a')).toHaveText(['A = +5.734 MHz · 不确定度未给出', 'A = 0 MHz · 不确定度未给出']);
  await expect(svg.locator('.hf-mf-shift-label')).toHaveText(['+2.867', '−5.734', '0']);
  await expect(svg.locator('.hf-mf-side-missing')).toHaveCount(0);
  await expect(note).toContainText('当前所选分支：F′ = 3/2');
  await expect(note.locator('.atlas-mf-hf-effective-note')).toHaveCount(0);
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
    const children = [...section.querySelectorAll('.atlas-hf-head, .atlas-hf-table-head, .atlas-hf-table-note, .atlas-hf-table-scroll, .atlas-hf-footnote')];
    const escaped = children
      .map(element => ({ className: element.className, box: element.getBoundingClientRect() }))
      .filter(({ box: child }) => child.left < box.left - 1 || child.right > box.right + 1)
      .map(({ className }) => className);
    const scroll = section.querySelector('.atlas-hf-table-scroll');
    const table = section.querySelector('.atlas-hf-table');
    const mfWrap = document.querySelector('#atlasMfDiagram');
    const mfPanel = document.querySelector('#atlasMfPanel');
    const mfBox = mfWrap.getBoundingClientRect();
    const mfPanelBox = mfPanel.getBoundingClientRect();
    const labels = [...document.querySelectorAll('#atlasMfDiagram svg .hf-mf-f-label, #atlasMfDiagram svg .hf-mf-shift-label')];
    const labelHeights = labels.map(label => label.getBoundingClientRect().height);
    const svgTexts = [...document.querySelectorAll('#atlasMfDiagram svg text')];
    const mfTextOutside = svgTexts
      .filter(text => {
        const rect = text.getBoundingClientRect();
        return rect.left < mfBox.left - 1 || rect.right > mfBox.right + 1 || rect.top < mfBox.top - 1 || rect.bottom > mfBox.bottom + 1;
      })
      .map(text => text.textContent);
    const mfNote = mfWrap.querySelector('.atlas-mf-hf-note');
    const noteBox = mfNote?.getBoundingClientRect();
    const noteEscaped = !noteBox || noteBox.left < mfPanelBox.left - 1 || noteBox.right > mfPanelBox.right + 1;
    const splitRemnants = document.querySelectorAll('#atlasHyperfineSplit, .atlas-hf-split, .atlas-hf-level-card').length;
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
      mfTextOutside,
      noteEscaped,
      splitRemnants,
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
  expect(report.mfTextOutside).toEqual([]);
  expect(report.noteEscaped).toBe(false);
  expect(report.splitRemnants).toBe(0);
  expect(report.labelCount).toBeGreaterThanOrEqual(6);
  expect(report.labelMinHeight).toBeGreaterThanOrEqual(9);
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
