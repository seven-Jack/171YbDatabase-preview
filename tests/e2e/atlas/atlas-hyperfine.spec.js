import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { CATALOG, getLevelRecord } from '../../../src/catalog/catalog.js';
import { diagramSourceNumber } from '../../../src/features/references/diagram-references.js';
import { sidebarLink } from '../../helpers/docs-sidebar.js';

const hyperfineJson = JSON.parse(fs.readFileSync(new URL('../../../data/hyperfine.json', import.meta.url), 'utf8'));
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

test('hyperfine summary table mirrors hyperfine.json including the saved 65S record', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasHyperfineSection');
  await expect(page.locator('#ryd65HyperfineData, a[href="#ryd65HyperfineData"]')).toHaveCount(0);
  await expect(section.getByRole('heading', { level: 2, name: '超精细与塞曼结构' })).toBeVisible();
  await expect(section.locator('.atlas-hf-intro')).toHaveText('图中用 F/F′ 标出超精细能级，用 mF 标出对应的磁子能级。超精细常数和能级位移见下表。');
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
      expect(row.aNote).toBe('混合态间隔定义');
    } else {
      expect(row.aNote).toBeNull();
    }
  }

  // Every state from hyperfine.json has a row and the table remains data-linked.
  expect(rendered.filter(row => row.effective === 'false')).toHaveLength(11);
  expect(rendered.filter(row => row.effective === 'true')).toHaveLength(1);
  await expect(section.locator('.atlas-hf-footnote')).toContainText('有效 Aeff = (2/3)ΔE/h');

  // The F-level splitting now lives inside the merged mF diagram; no note is appended below it.
  const diagram = page.locator('#atlasMfDiagram');
  const svg = diagram.locator('svg');
  await expect(diagram.locator('.atlas-mf-hf-note, .atlas-mf-hf-note-host')).toHaveCount(0);
  await expect(svg.locator("text:not(.hf-mf-f-label, .hf-mf-mlabel)")).toHaveCount(0);
  await expect(page.locator("#atlasMfPanel .channel-color-key")).toHaveCount(0);
  await expect(svg).toHaveAttribute('aria-label', /初态 ¹S₀：A = 0 MHz.*末态 ³P₁：A = \+3957\.85 MHz，± 0\.05，F = 1\/2：−3957\.85 MHz；F = 3\/2：\+1978\.925 MHz/);
  const cgLabels = await page.locator('#atlasMfCoefficientRows tr[data-key] td:nth-child(4)').allTextContents();
  expect(cgLabels.length).toBeGreaterThan(0);
  expect(cgLabels.some(text => text.includes('√'))).toBe(true);
  expect(errors).toEqual([]);
});

test('merged mF diagram preserves accessible A constants and F shifts for T1, T2, T3, T5, T7 and Rydberg states', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasHyperfineSection');
  const table = section.locator('.atlas-hf-table');
  const diagram = page.locator('#atlasMfDiagram');
  const svg = diagram.locator('svg');
  const noteHost = diagram.locator('.atlas-mf-hf-note, .atlas-mf-hf-note-host');
  const shifts = async () => {
    const levels = await svg.locator(".hf-mf-group[data-shift]").evaluateAll(groups => groups.map(group => ({
      shift: Number(group.dataset.shift),
      y: group.querySelector(".hf-mf-flevel-line").getBoundingClientRect().top,
    })));
    return levels.map(({shift, y}) => ({text: signed(shift), y}));
  };

  // Default T2: ¹S₀ lower (A = 0), ³P₁ upper (A = +3957.85 ± 0.05).
  await expect(noteHost).toHaveCount(0);
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=1/2']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(3);
  const t2Shifts = await shifts();
  expect(t2Shifts.map(item => item.text)).toEqual(['+1978.925', '−3957.85', '0']);
  expect(t2Shifts[0].y).toBeLessThan(t2Shifts[1].y); // A > 0: F′ = 3/2 is above F′ = 1/2
  await expect(svg.locator('.hf-mf-group[data-hyperfine="record"]')).toHaveCount(3);
  await expect(svg.locator('.hf-mf-group[data-shift]')).toHaveCount(3);
  await expect(table.locator('tr.is-lower')).toHaveCount(1);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(1);
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₁');

  // T1: ¹P₁ has A = −214.06 MHz < 0, so F′ = 1/2 (low F) sits on top.
  await pick(page, 'T1');
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=1/2', 'F′=3/2', 'F=1/2']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(3);
  const t1Shifts = await shifts();
  expect(t1Shifts.map(item => item.text)).toEqual(['+214.06', '−107.03', '0']);
  expect(t1Shifts[0].y).toBeLessThan(t1Shifts[1].y); // A < 0: F′ = 1/2 is above F′ = 3/2
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '¹P₁');

  // T5: ³D₁ also has A < 0; ³P₀ lower has A = 0.
  await pick(page, 'T5');
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=1/2', 'F′=3/2', 'F=1/2']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(3);
  const t5Shifts = await shifts();
  expect(t5Shifts.map(item => item.text)).toEqual(['+2038.3', '−1019.15', '0']);
  expect(t5Shifts[0].y).toBeLessThan(t5Shifts[1].y); // A < 0: F′ = 1/2 is above F′ = 3/2
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₀');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³D₁');

  // T3 (hyperfine-induced, J = 0 ↔ J′ = 0) keeps its F = 1/2 ↔ F′ = 1/2 diagram with zero shifts.
  await pick(page, 'T3');
  expect((await shifts()).map(item => item.text)).toEqual(['0', '0']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(2);
  await expect(svg.locator('line[data-channel-key]')).toHaveCount(2);
  await expect(svg).toHaveAttribute('aria-label', /初态 ¹S₀：A = 0 MHz.*末态 ³P₀：A = 0 MHz/);
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '¹S₀');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³P₀');

  // T4 remains the E1-unavailable special case: no fabricated F/A annotations or SVG.
  await pick(page, 'T4');
  await expect(diagram).toContainText('尚未收录按 F 分辨的超精细诱导 E1 矩阵元');
  await expect(diagram.locator('svg')).toHaveCount(0);

  // T7: multi-manifold on both sides; ³P₂ A > 0 and ³S₁ A > 0 put the higher F on top.
  await pick(page, 'T7');
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=5/2', 'F=3/2']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(4);
  const t7Shifts = await shifts();
  expect(t7Shifts.map(item => item.text)).toEqual(['+3419.205', '−6838.41', '+2680.9', '−4021.35']);
  expect(t7Shifts[0].y).toBeLessThan(t7Shifts[1].y); // ³S₁ A > 0
  expect(t7Shifts[2].y).toBeLessThan(t7Shifts[3].y); // ³P₂ A > 0
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₂');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '³S₁');

  // NS-65-F32: saved 65S zero-field record uses effective A_eff and marks F′ = 3/2.
  await pick(page, 'NS-65-F32');
  await expect(svg.locator('.hf-mf-f-label')).toHaveText(['F′=3/2', 'F′=1/2', 'F=1/2']);
  await expect(svg.locator('.hf-mf-flevel-line')).toHaveCount(3);
  const ns65Shifts = await shifts();
  expect(ns65Shifts.map(item => item.text)).toEqual(['+3837.582189', '−7675.164379', '0']);
  expect(ns65Shifts[0].y).toBeLessThan(ns65Shifts[1].y); // effective A_eff > 0
  const selected = svg.locator('.hf-mf-group.is-selected');
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAttribute('data-f', '1.5');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(selected.locator('.hf-mf-flevel-line')).toHaveCount(1);
  await expect(selected.locator('title')).toContainText('+3837.582189 MHz');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '65³S₁');

  // n = 70S has no hyperfine record: missing metadata and no fabricated shifts.
  await page.locator('#rydbergN').fill('70');
  expect((await shifts()).map(item => item.text)).toEqual(['0']);
  await expect(svg.locator('.hf-mf-group[data-missing="true"]')).toHaveCount(2); // F′ = 3/2 and 1/2 still drawn
  await expect(svg.locator('.hf-mf-group[data-missing="true"] .hf-mf-flevel-line')).toHaveCount(2);
  await expect(svg.locator('.hf-mf-group[data-missing="true"][data-shift]')).toHaveCount(0);
  await expect(svg).toHaveAttribute('aria-label', /末态 70S · F′=3\/2：该能级无超精细记录，不推算 A 常数与 F 位移/);
  const upperMissing = svg.locator('.hf-mf-group[data-missing="true"]').first();
  await expect(upperMissing.locator('title')).toContainText('该能级无超精细记录');
  await expect(upperMissing.locator('title')).toContainText('不推算 F 位移');
  await expect(upperMissing.locator('title')).not.toContainText('A =');
  await expect(upperMissing.locator('title')).not.toContainText('MHz');
  await expect(table.locator('tr.is-lower')).toHaveAttribute('data-term', '³P₀');
  await expect(table.locator('tr.is-upper')).toHaveCount(0);

  // n = 50S maps through its existing scaling-estimate row.
  await page.locator('#rydbergN').fill('50');
  expect((await shifts()).map(item => item.text)).toEqual(['+2.867', '−5.734', '0']);
  await expect(svg.locator('.hf-mf-group.is-selected')).toHaveCount(1);
  await expect(svg.locator('.hf-mf-group.is-selected')).toHaveAttribute('data-f', '1.5');
  await expect(table.locator('tr.is-upper')).toHaveAttribute('data-term', '50³S₁');
  expect(errors).toEqual([]);
});

test('every F/F′ manifold draws its level line left of the mF sublevels and matches hyperfine.json', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const diagram = page.locator('#atlasMfDiagram');

  async function geometry() {
    return page.evaluate(() => {
      const svgEl = document.querySelector('#atlasMfDiagram svg');
      if (!svgEl) return null;
      const frame = svgEl.getBoundingClientRect();
      const scale = svgEl.getScreenCTM().a;
      const box = el => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
      const groups = [...svgEl.querySelectorAll('.hf-mf-group')].map(g => {
        const fLines = [...g.querySelectorAll('.hf-mf-flevel-line')].map(l => {
          const strokeWidth = parseFloat(getComputedStyle(l).strokeWidth);
          const frame = box(l);
          return {
            x1: +l.getAttribute('x1'), x2: +l.getAttribute('x2'), y: +l.getAttribute('y1'),
            left: frame.left - scale * strokeWidth / 2, right: frame.right + scale * strokeWidth / 2, strokeWidth,
          };
        });
        const levelLines = [...g.querySelectorAll('.hf-mf-level-line')].map(l => ({
          x1: +l.getAttribute('x1'), x2: +l.getAttribute('x2'), y: +l.getAttribute('y1'),
          left: box(l).left, right: box(l).right, strokeWidth: parseFloat(getComputedStyle(l).strokeWidth),
        }));
        const fLabel = g.querySelector('.hf-mf-f-label');
        return {
          f: Number(g.getAttribute('data-f')),
          missing: g.getAttribute('data-missing') === 'true',
          selected: g.classList.contains('is-selected'),
          fLines,
          levelLines,
          fLabel: fLabel ? box(fLabel) : null,
          shift: g.hasAttribute('data-shift') ? Number(g.dataset.shift) : null,
        };
      });
      const textOverflow = [...svgEl.querySelectorAll('text')].filter(t => {
        const b = t.getBoundingClientRect();
        return b.left < frame.left - 0.5 || b.right > frame.right + 0.5 || b.top < frame.top - 0.5 || b.bottom > frame.bottom + 0.5;
      }).map(t => t.textContent);
      return {
        groups,
        textOverflow,
        noteNodes: document.querySelectorAll('#atlasMfDiagram .atlas-mf-hf-note, #atlasMfDiagram .atlas-mf-hf-note-host').length,
      };
    });
  }

  async function expectGeometry() {
    const report = await geometry();
    expect(report).not.toBeNull();
    expect(report.noteNodes).toBe(0);
    expect(report.textOverflow).toEqual([]);
    await expect(diagram.locator('svg text:not(.hf-mf-f-label, .hf-mf-mlabel)')).toHaveCount(0);
    await expect(diagram.locator('.hf-mf-centroid-line, .hf-mf-centroid-label')).toHaveCount(0);
    expect(report.groups.length).toBeGreaterThan(0);
    for (const group of report.groups) {
      expect(group.fLines).toHaveLength(1);
      const [fLine] = group.fLines;
      expect(fLine.x2 - fLine.x1).toBeGreaterThanOrEqual(45);
      expect(group.levelLines.length).toBeGreaterThan(0);
      for (const line of group.levelLines) {
        expect(fLine.x2).toBeLessThan(line.x1);
        expect(fLine.right).toBeLessThanOrEqual(line.left);
      }
      expect(fLine.strokeWidth).toBeGreaterThan(group.levelLines[0].strokeWidth);
      const ys = group.levelLines.map(line => line.y);
      expect(Math.abs(fLine.y - (Math.min(...ys) + Math.max(...ys)) / 2)).toBeLessThan(0.01);
      expect(group.fLabel).not.toBeNull();
      expect(group.fLabel.right).toBeLessThanOrEqual(fLine.left);
    }
    return report;
  }

  const expectedShifts = term => {
    if (term === null) return [];
    if (term === "65³S₁") {
      return hyperfineJson.saved65S.csv.rows.map(row => Number(row.shift_over_h_MHz)).sort((a, b) => b - a);
    }
    return hyperfineJson.states[term].legacy.levels.map(level => level.shift).sort((a, b) => b - a);
  };

  // T3 keeps its hyperfine-induced diagram with F lines; T4 stays an empty state.
  await pick(page, 'T3');
  const t3 = await expectGeometry();
  expect(t3.groups).toHaveLength(2);
  expect(t3.groups.map(group => group.shift)).toEqual([0, 0]);
  await pick(page, 'T4');
  await expect(diagram.locator('svg')).toHaveCount(0);
  await expect(diagram.locator('.atlas-mf-hf-note, .atlas-mf-hf-note-host')).toHaveCount(0);

  const cases = {
    T2: { upper: '³P₁', lower: '¹S₀' },
    T7: { upper: '³S₁', lower: '³P₂' },
    T1: { upper: '¹P₁', lower: '¹S₀' },
    'NS-65-F32': { upper: '65³S₁', lower: '³P₀' },
    'NS-70-F32': { upper: null, lower: '³P₀' },
  };
  for (const [id, terms] of Object.entries(cases)) {
    if (id === 'NS-70-F32') {
      await page.locator('#rydbergN').fill('70');
      await expect(page.locator('#atlasSelectionDetails')).toContainText(id);
    } else {
      await pick(page, id);
    }
    const report = await expectGeometry();
    const shifts = report.groups.flatMap(group => group.shift === null ? [] : [signed(group.shift)]);
    expect(shifts).toEqual([...expectedShifts(terms.upper), ...expectedShifts(terms.lower)].map(signed));
    expect(report.groups.some(group => group.missing)).toBe(terms.upper === null);
    expect(report.groups.filter(group => group.missing).every(group => group.shift === null)).toBe(true);
  }

  // The selected F′ branch keeps a thicker F line than the unselected branch.
  await page.locator('#rydbergN').fill('65');
  await expect(page.locator('#atlasSelectionDetails')).toContainText('NS-65-F32');
  const selectedReport = await geometry();
  const selectedGroup = selectedReport.groups.find(g => g.selected);
  const unselectedUpper = selectedReport.groups.find(g => !g.selected && g.shift !== null && g.shift !== 0);
  expect(selectedGroup).toBeTruthy();
  expect(unselectedUpper).toBeTruthy();
  expect(selectedGroup.fLines[0].strokeWidth).toBeGreaterThan(unselectedUpper.fLines[0].strokeWidth);
  expect(selectedGroup.fLabel.right).toBeLessThanOrEqual(selectedGroup.fLines[0].left);
  expect(errors).toEqual([]);
});

test('atlas ΔmF rule follows the polarization controls and each mF arrow joins its labeled levels', async ({ page }, testInfo) => {
  const errors = [];
  await open(page, errors);
  await page.evaluate(() => document.fonts.ready);
  const panel = page.locator('#atlasMfPanel');
  const table = page.getByRole('table', { name: 'mF 分量系数', exact: true });
  const removedFormula = /M\s*fi\s*\/\s*d/i;
  await expect(panel).toHaveAccessibleName(/所选跃迁.*m\s*F 分量/);
  await expect(panel.getByRole('group', { name: '偏振选择', exact: true })).toHaveAttribute('aria-labelledby', 'atlasMfPolLabel');
  await expect(panel.locator('#atlasMfPolLabel')).toBeVisible();
  await expect(table.getByRole('columnheader').last()).toHaveText('角向因子');
  await expect(table.getByRole('columnheader').last()).toHaveAccessibleName('角向因子');
  // Allow subpixel SVG and CSS layout rounding, with every offset measured in CSS pixels.
  const tolerance = 0.5;
  const measurements = [];
  const width = page.viewportSize().width;

  for (const transition of ['T2', 'T3', 'T7', 'NS-70-F32']) {
    if (transition === 'NS-70-F32') {
      await pick(page, 'NS-65-F32');
      await page.locator('#rydbergN').fill('70');
      await expect(page.locator('#atlasSelectionDetails')).toContainText(transition);
    } else {
      await pick(page, transition);
    }
    await expect(table.locator('tbody tr[data-key] td:last-child').first()).toHaveText(/\d/);
    await expect(table).not.toContainText(removedFormula);
    expect(await table.ariaSnapshot()).not.toMatch(removedFormula);
    for (const [pol, delta] of Object.entries({ pi: '0', sigmap: '+1', sigmam: '−1' })) {
      await panel.locator(`#atlasMfPolSeg [data-pol="${pol}"]`).click();
      await expect(panel.locator('.atlas-mf-polarization')).toHaveText(`偏振选择 π σ⁺ σ⁻ ΔmF = ${delta}`);
      const report = await panel.evaluate(root => {
        const box = selector => root.querySelector(selector).getBoundingClientRect();
        const centerY = rect => (rect.top + rect.bottom) / 2;
        const panel = root.getBoundingClientRect();
        const polLabel = box('#atlasMfPolLabel');
        const pol = box('#atlasMfPolSeg');
        const rule = box('#atlasMfRule');
        const svg = root.querySelector('#atlasMfDiagram svg');
        const levels = { lower: new Map(), upper: new Map() };
        const manifolds = { lower: [], upper: [] };
        const mFSpacings = [];
        const labels = Array.from(svg.querySelectorAll('.hf-mf-group'), group => {
          const label = group.querySelector('.hf-mf-f-label');
          const side = label.textContent.startsWith('F′') ? 'upper' : 'lower';
          const f = Number(group.dataset.f);
          const levelLines = [...group.querySelectorAll('.hf-mf-level-line')];
          manifolds[side].push({
            top: levelLines[0].y1.baseVal.value,
            bottom: levelLines.at(-1).y1.baseVal.value,
          });
          levelLines.forEach((line, index) => {
            levels[side].set(`${f}|${f - index}`, line.getBoundingClientRect());
            if (index > 0) mFSpacings.push(line.y1.baseVal.value - levelLines[index - 1].y1.baseVal.value);
          });
          const manifold = group.querySelector('.hf-mf-flevel-line').getBoundingClientRect();
          return Math.abs(centerY(label.getBoundingClientRect()) - centerY(manifold));
        });
        const shafts = Array.from(svg.querySelectorAll('line.hf-trans-arrow')).filter(line => line.x1.baseVal.value === line.x2.baseVal.value);
        const channels = Array.from(svg.querySelectorAll('line[data-channel-key]'), hit => {
          const key = hit.dataset.channelKey;
          const segments = shafts.filter(line => line.dataset.key === key);
          if (segments.length !== 1) return { key, segments: segments.length };
          const [f, m, fp, mp] = key.split('|');
          const lower = levels.lower.get(`${f}|${m}`);
          const upper = levels.upper.get(`${fp}|${mp}`);
          const [shaft] = segments;
          const matrix = shaft.getScreenCTM();
          const start = new DOMPoint(shaft.x1.baseVal.value, shaft.y1.baseVal.value).matrixTransform(matrix);
          const end = new DOMPoint(shaft.x2.baseVal.value, shaft.y2.baseVal.value).matrixTransform(matrix);
          return {
            key, segments: segments.length, dash: getComputedStyle(shaft).strokeDasharray,
            lowerError: Math.abs(start.y - centerY(lower)),
            upperError: Math.abs(end.y - centerY(upper)),
            insideLevels: start.x >= lower.left && start.x <= lower.right && end.x >= upper.left && end.x <= upper.right,
          };
        });
        const diagram = box('#atlasMfDiagram');
        const coefficientTable = document.querySelector('.atlas-cg-table');
        const table = coefficientTable.getBoundingClientRect();
        const svgBox = svg.getBoundingClientRect();
        const scale = svg.getScreenCTM();
        const screenY = y => new DOMPoint(0, y).matrixTransform(scale).y;
        const upperEdge = Math.min(...manifolds.upper.map(group => group.top));
        const lowerEdge = Math.max(...manifolds.lower.map(group => group.bottom));
        const sideGap = Math.min(...manifolds.lower.map(group => group.top))
          - Math.max(...manifolds.upper.map(group => group.bottom));
        const verticalSpace = {
          gapPx: sideGap * scale.d,
          topPx: screenY(upperEdge) - svgBox.top,
          bottomPx: svgBox.bottom - screenY(lowerEdge),
        };
        const manifoldGaps = Object.values(manifolds).flatMap(groups =>
          groups.slice(1).map((group, index) => group.top - groups[index].bottom));
        return {
          polLabelLeft: polLabel.left - panel.left,
          polLabelRight: polLabel.right - panel.left,
          polLabelGap: pol.left - polLabel.right,
          polLeft: pol.left - panel.left,
          polRight: pol.right - panel.left,
          ruleLeft: rule.left - panel.left,
          ruleGap: rule.left - pol.right,
          polLabelCenterY: centerY(polLabel) - panel.top,
          polCenterY: centerY(pol) - panel.top,
          ruleCenterY: centerY(rule) - panel.top,
          ruleRightInset: panel.right - rule.right,
          labelCenterError: Math.max(...labels), channels,
          sideBySide: table.left >= diagram.right,
          diagramTop: diagram.top + scrollY,
          tableTop: table.top + scrollY,
          topDelta: diagram.top - table.top,
          diagramHeight: diagram.height,
          tableHeight: table.height,
          bottomDelta: diagram.bottom - table.bottom,
          gapBelowDiagram: table.top - diagram.bottom,
          mFSpacings, manifoldGaps,
          verticalSpace,
          gapUnits: sideGap,
          topPadUnits: verticalSpace.topPx / scale.d,
          bottomPadUnits: verticalSpace.bottomPx / scale.d,
          headerRule: getComputedStyle(coefficientTable.tHead.rows[0].cells[0]).borderTop,
          bottomRules: Array.from(coefficientTable.querySelector('tbody tr:last-child').cells,
            cell => getComputedStyle(cell).borderBottom),
        };
      });
      expect(report.sideBySide).toBe(width === 1440);
      if (report.sideBySide) {
        expect(Math.abs(report.topDelta)).toBeLessThanOrEqual(1);
        expect(Math.abs(report.bottomDelta)).toBeLessThanOrEqual(2);
        expect(Math.abs(report.diagramHeight - report.tableHeight)).toBeLessThanOrEqual(2);
        const { gapPx, topPx, bottomPx } = report.verticalSpace;
        if (transition === 'T2') expect(gapPx).toBeGreaterThan(100);
        if (transition === 'T3') {
          // The shortest table still has more room than the previous 66/27/36 px.
          expect(gapPx).toBeGreaterThan(70);
          expect(topPx).toBeGreaterThan(32);
          expect(bottomPx).toBeGreaterThan(38);
        }
        if (transition === 'T7') {
          expect(gapPx).toBeGreaterThan(400);
          expect(bottomPx).toBeLessThan(120);
        }
      } else {
        expect(report.gapBelowDiagram).toBeGreaterThan(0);
      }
      expect(report.headerRule).toMatch(/^1px solid /);
      expect(report.bottomRules).toEqual(Array(4).fill(report.headerRule));
      expect(report.polLabelLeft).toBeGreaterThanOrEqual(0);
      expect(report.polLabelGap).toBeGreaterThan(0);
      expect(Math.abs(report.polLabelCenterY - report.polCenterY)).toBeLessThanOrEqual(tolerance);
      expect(report.ruleGap).toBeGreaterThan(0);
      expect(report.ruleGap).toBeLessThanOrEqual(12);
      expect(Math.abs(report.polCenterY - report.ruleCenterY)).toBeLessThanOrEqual(tolerance);
      expect(report.ruleRightInset).toBeGreaterThanOrEqual(0);
      expect(report.labelCenterError).toBeLessThanOrEqual(tolerance);
      expect(report.gapUnits).toBeGreaterThanOrEqual(67 - tolerance);
      expect(report.topPadUnits).toBeGreaterThanOrEqual(31 - tolerance);
      expect(report.bottomPadUnits).toBeGreaterThanOrEqual(37 - tolerance);
      expect(report.mFSpacings.length).toBeGreaterThan(0);
      for (const spacing of report.mFSpacings) expect(spacing).toBeCloseTo(16, 3);
      for (const gap of report.manifoldGaps) expect(gap).toBeGreaterThanOrEqual(12 - tolerance);
      if (transition === 'NS-70-F32') expect(Math.min(...report.manifoldGaps)).toBeCloseTo(12, 3);
      expect(report.channels.length).toBeGreaterThan(0);
      for (const channel of report.channels) {
        expect(channel.segments, channel.key).toBe(1);
        expect(channel.dash, channel.key).toBe('none');
        expect(channel.insideLevels, channel.key).toBe(true);
        expect(channel.lowerError, channel.key).toBeLessThanOrEqual(tolerance);
        expect(channel.upperError, channel.key).toBeLessThanOrEqual(tolerance);
      }
      measurements.push({ transition, pol, ...report });
      if (transition === 'T2' && pol === 'pi') {
        await panel.evaluate(element => element.scrollIntoView({ block: 'center' }));
        const path = testInfo.outputPath(`mf-${width}.png`);
        await panel.screenshot({ path, animations: 'disabled' });
        await testInfo.attach(`mf-${width}`, { path, contentType: 'image/png' });
      }
    }
  }
  if (width === 1440) {
    await pick(page, 'T7');
    const svg = panel.locator('svg.hf-trans-svg');
    const channel = svg.locator('line[data-channel-key]').first();
    const wideHeight = await svg.evaluate(element => element.viewBox.baseVal.height);
    await channel.focus();
    await page.setViewportSize({ width: 1024, height: page.viewportSize().height });
    await expect.poll(() => svg.evaluate(element => element.viewBox.baseVal.height)).toBeLessThan(wideHeight);
    await expect(channel).toBeFocused();
    await page.setViewportSize({ width, height: page.viewportSize().height });
    await expect.poll(() => svg.evaluate(element => element.viewBox.baseVal.height)).toBeCloseTo(wideHeight, 0);
    await expect(channel).toBeFocused();
  }
  expect(errors).toEqual([]);
  await testInfo.attach('mf-geometry', {
    body: JSON.stringify({ width, tolerance, measurements }, null, 2), contentType: 'application/json',
  });
});

test('the main and mF diagrams share frames and ink, with thinner mF lines', async ({ page }) => {
  await open(page);
  await pick(page, 'T2');
  const report = await page.evaluate(() => {
    const computed = (selector, ...properties) => {
      const style = getComputedStyle(document.querySelector(selector));
      return properties.map(property => style.getPropertyValue(property).trim());
    };
    const frame = ['background-color', 'border-color', 'border-width', 'border-radius', 'padding'];
    const type = ['font-family', 'font-size', 'font-weight', 'font-style', 'fill'];
    const line = ['stroke-width', 'stroke-linecap', 'stroke', '--atlas-level-ink'];
    const core = '#levelDiagram [data-term="³P₁"]';
    const mf = '#atlasMfDiagram .hf-mf-group[data-level-type="triplet"]';
    return {
      mainFrame: computed('.original-diagram-wrap', ...frame),
      mfFrame: computed('#atlasMfDiagram', ...frame),
      mainViewport: computed('#atlasViewport', ...frame),
      mfViewport: computed('#atlasMfDiagram .atlas-plot-viewport', ...frame),
      mainLevelLabel: computed(`${core} .core-level-label`, ...type),
      mfLevelLabel: computed(`${mf} .hf-mf-f-label`, ...type),
      mainSecondaryLabel: computed('#levelDiagram .core-level-config', ...type),
      mfSecondaryLabel: computed(`${mf} .hf-mf-mlabel`, ...type),
      mainLevel: computed(`${core} .core-level-stroke`, ...line),
      mfLevel: computed(`${mf} .hf-mf-flevel-line`, ...line),
      mainChevron: computed('#levelDiagram [data-id="T2"] .trans-arrow', 'stroke-width', 'stroke-linecap'),
      mfChevron: computed('#atlasMfDiagram .hf-trans-chevron', 'stroke-width', 'stroke-linecap'),
      mainTransitionWidth: computed('#levelDiagram [data-id="T2"]', '--atlas-transition-width')[0],
      mfTransitionWidth: computed('#atlasMfDiagram .hf-trans-shaft', 'stroke-width')[0],
      mfTransitionInk: computed('#atlasMfDiagram .hf-trans-shaft', 'stroke')[0],
    };
  });
  expect(report.mfFrame).toEqual(report.mainFrame);
  expect(report.mfViewport).toEqual(report.mainViewport);
  expect(report.mfLevelLabel).toEqual(report.mainLevelLabel);
  expect(report.mfSecondaryLabel).toEqual(report.mainSecondaryLabel);
  expect(report.mainLevel[0]).toBe('4.4px');
  expect(report.mfLevel[0]).toBe('3.4px');
  expect(report.mfLevel.slice(1)).toEqual(report.mainLevel.slice(1));
  expect(report.mainChevron[0]).toBe('1.9px');
  expect(report.mfChevron).toEqual(['1.5px', report.mainChevron[1]]);
  expect(report.mainTransitionWidth).toBe('2.9px');
  expect(report.mfTransitionWidth).toBe('2.2px');
  expect(report.mfTransitionInk).toBe('rgb(138, 90, 0)');
  await page.locator('#atlasMfDiagram line[data-channel-key]').first().evaluate(line => line.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const selectedShaft = page.locator('#atlasMfDiagram .atlas-mf-channel.selected .hf-trans-shaft');
  await expect(selectedShaft).toHaveCSS('stroke-width', '3.6px');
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

  const link = page.locator('#docsSidebar [data-menu-page="levels"] a[data-section-link][href="#atlasMfPanel"]');
  await expect(link).toHaveText('超精细与塞曼结构');
  await sidebarLink(page, '[data-menu-page="levels"] a[href="#atlasMfPanel"]').click();
  await expect(page.locator('#atlasMfPolLabel')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('超精细与塞曼结构');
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
    const mfBox = mfWrap.getBoundingClientRect();
    const labels = [...document.querySelectorAll('#atlasMfDiagram svg .hf-mf-f-label, #atlasMfDiagram svg .hf-mf-mlabel')];
    const labelHeights = labels.map(label => label.getBoundingClientRect().height);
    const svgTexts = [...document.querySelectorAll('#atlasMfDiagram svg text')];
    const mfTextOutside = svgTexts
      .filter(text => {
        const rect = text.getBoundingClientRect();
        return rect.left < mfBox.left - 1 || rect.right > mfBox.right + 1 || rect.top < mfBox.top - 1 || rect.bottom > mfBox.bottom + 1;
      })
      .map(text => text.textContent);
    const notePresent = !!mfWrap.querySelector('.atlas-mf-hf-note, .atlas-mf-hf-note-host');
    const splitRemnants = document.querySelectorAll('#atlasHyperfineSplit, .atlas-hf-split, .atlas-hf-level-card').length;
    const cg = document.querySelector('.atlas-cg-scroll');
    const plot = document.querySelector('#atlasMfDiagram')?.getBoundingClientRect();
    const coefficientTable = document.querySelector('.atlas-cg-table')?.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      section: rect('#atlasHyperfineSection'),
      grid: rect('.atlas-merged-grid'),
      main: rect('.atlas-merged-main'),
      data: rect('#atlasSelectionPanel'),
      module: rect('#atlasHyperfineMfModule'),
      mf: rect('#atlasMfPanel'),
      coeff: rect('#atlasMfCoefficients'),
      sectionChrome: chrome('#atlasHyperfineSection'),
      sectionInsideMergedGrid: document.querySelector('.atlas-merged-grid').contains(section),
      moduleTitle: document.querySelector('#atlasHyperfineMfTitle')?.textContent.trim() ?? null,
      escaped,
      mfTextOutside,
      notePresent,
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
      coefficientTableTop: coefficientTable?.top ?? null,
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
  expect(report.moduleTitle).toBe('mF 分量与超精细参数');
  expect(report.module.top).toBeGreaterThanOrEqual(report.data.bottom + 16);
  expect(report.mf.top).toBeGreaterThanOrEqual(report.module.bottom + 16);
  expect(report.section.top).toBeGreaterThanOrEqual(Math.max(report.mf.bottom, report.coeff.bottom) + 16);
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
  expect(report.notePresent).toBe(false);
  expect(report.splitRemnants).toBe(0);
  expect(report.labelCount).toBeGreaterThanOrEqual(6);
  expect(report.labelMinHeight).toBeGreaterThanOrEqual(9);
  if (report.wide) {
    expect(report.coefficientTableTop).not.toBeNull();
    expect(report.plotTop).not.toBeNull();
    expect(Math.abs(report.coefficientTableTop - report.plotTop)).toBeLessThanOrEqual(1);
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
    alignmentDeviation: report.coefficientTableTop === null || report.plotTop === null ? null : Math.abs(report.coefficientTableTop - report.plotTop),
    cgOverflowY: report.cg?.overflowY ?? null,
    cgScrollHeight: report.cg?.scrollHeight ?? null,
    cgClientHeight: report.cg?.clientHeight ?? null,
  }) });
});
