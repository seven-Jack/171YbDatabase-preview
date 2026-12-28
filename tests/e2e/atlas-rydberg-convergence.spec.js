import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { diagramSourceNumber } from '../../src/ui/diagram-references.js';

const seriesJson = JSON.parse(fs.readFileSync(new URL('../../data/rydberg-series.json', import.meta.url), 'utf8'));
const ionHz = seriesJson.spectroscopy.ionCentroid_Hz;
const stateFor = (n, Fp) => seriesJson.states.find(state => state.n === n && state.Fp === Fp);

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  const section = page.locator('#atlasRydbergConvergence');
  await expect(section.locator('#atlasRydbergConvergenceTitle')).toBeVisible();
  await expect(section.locator('.atlas-rc-svg')).toHaveCount(1);
  await expect(section.locator('.atlas-rc-dot')).toHaveCount(144);
  await expect(section).toHaveAttribute('data-point-count', '144');
}

async function open(page, errors) {
  if (errors) {
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  }
  await page.goto('./#secLevel');
  await ready(page);
}

async function expectSelected(page, n, Fp) {
  const section = page.locator('#atlasRydbergConvergence');
  const readout = section.locator('#atlasRcReadout');
  const fLabel = Fp === 0.5 ? '1/2' : '3/2';
  await expect(section).toHaveAttribute('data-selected-n', String(n));
  await expect(section).toHaveAttribute('data-selected-fp', String(Fp));
  await expect(section.locator('.atlas-rc-selection')).toHaveAttribute('data-selected-n', String(n));
  await expect(section.locator('.atlas-rc-selection')).toHaveAttribute('data-selected-fp', String(Fp));
  await expect(section.locator('.atlas-rc-dot.is-selected-n')).toHaveCount(2);
  await expect(section.locator('.atlas-rc-dot.is-selected-branch')).toHaveCount(1);
  await expect(section.locator('.atlas-rc-dot.is-selected-branch')).toHaveAttribute('data-fp', String(Fp));
  await expect(section.locator('.atlas-rc-select-band')).toHaveCount(1);
  await expect(section.locator('.atlas-rc-select-label')).toHaveText(`当前 n = ${n} · F′ = ${fLabel}`);
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText(`读数 · n = ${n}`);
  await expect(readout.locator('[data-role="readout-tag"]')).toHaveText('当前选择');
  await expect(readout.locator('.atlas-rc-branch')).toHaveCount(2);
  await expect(readout.locator('.atlas-rc-branch.is-selected-branch')).toHaveCount(1);
  await expect(readout.locator('.atlas-rc-branch.is-selected-branch')).toHaveAttribute('data-fp', String(Fp));
  await expect(readout.locator('.atlas-rc-branch[data-fp="0.5"]')).toHaveAttribute('data-selected-branch', String(Fp === 0.5));
  await expect(readout.locator('.atlas-rc-branch[data-fp="1.5"]')).toHaveAttribute('data-selected-branch', String(Fp === 1.5));
  const expected32 = stateFor(n, 1.5);
  const expected12 = stateFor(n, 0.5);
  await expect(readout.locator('.atlas-rc-branch[data-fp="0.5"] [data-field="frequency"]')).toHaveText(`${(expected12.frequency_Hz / 1e12).toFixed(6)} THz`);
  await expect(readout.locator('.atlas-rc-branch[data-fp="1.5"] [data-field="frequency"]')).toHaveText(`${(expected32.frequency_Hz / 1e12).toFixed(6)} THz`);
  await expect(readout.locator('.atlas-rc-branch[data-fp="0.5"] [data-field="dipole"]')).toHaveText(`${expected12.dipole_ea0.toExponential(6)} ea₀`);
  await expect(readout.locator('.atlas-rc-branch[data-fp="1.5"] [data-field="dipole"]')).toHaveText(`${expected32.dipole_ea0.toExponential(6)} ea₀`);
}

test('convergence figure renders all 144 states, both F′ branches, threshold and source caption', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasRydbergConvergence');
  const svg = section.locator('.atlas-rc-svg');

  await expect(section.getByRole('heading', { level: 2, name: '里德堡系列收敛图' })).toBeVisible();
  await expect(section).toHaveAttribute('data-point-count', '144');
  await expect(section).toHaveAttribute('data-branch-count', '2');
  await expect(section).toHaveAttribute('data-delta-count', '72');
  await expect(section).toHaveAttribute('data-ion-hz', String(ionHz));
  await expect(section.locator('.atlas-rc-legend-item')).toHaveCount(5);
  await expect(section.locator('.atlas-rc-legend')).toContainText('F′ = 1/2 · 实线 + 实心圆点');
  await expect(section.locator('.atlas-rc-legend')).toContainText('F′ = 3/2 · 虚线 + 空心圆环');
  await expect(section.locator('.atlas-rc-legend')).toContainText('电离极限（束缚能 = 0）');

  // Accessible chart: role=img with title/desc; existing table remains the table equivalent.
  await expect(svg).toHaveAttribute('role', 'img');
  await expect(svg).toHaveAttribute('aria-labelledby', 'atlasRcSvgTitle atlasRcSvgDesc');
  await expect(svg.locator('title')).toContainText('里德堡系列收敛图（29S–100S，144 个态）');
  await expect(svg.locator('desc')).toContainText('共 144 个态全部绘出');
  await expect(svg.locator('desc')).toContainText('蓝色实线与实心圆点表示 F′=1/2');
  await expect(section.locator('#atlasRcReadout')).toHaveAttribute('tabindex', '0');
  await expect(section.locator('#atlasRcReadout')).toHaveAttribute('role', 'region');
  await expect(section.locator('#atlasRcReadout')).toHaveAttribute('aria-describedby', 'atlasRcReadoutHint');

  // 144 point marks, 72 per F′ branch, plus 72 pair-difference marks.
  await expect(section.locator('.atlas-rc-dot')).toHaveCount(144);
  await expect(section.locator('.atlas-rc-series--f12 .atlas-rc-dot')).toHaveCount(72);
  await expect(section.locator('.atlas-rc-series--f32 .atlas-rc-dot')).toHaveCount(72);
  await expect(section.locator('.atlas-rc-delta-dot')).toHaveCount(72);
  await expect(section.locator('.atlas-rc-line')).toHaveCount(2);
  const pointIds = await section.locator('.atlas-rc-dot').evaluateAll(nodes => nodes.map(node => node.dataset.pointId));
  expect(pointIds).toHaveLength(144);
  expect(new Set(pointIds).size).toBe(144);
  expect(pointIds).toContain('NS-29-F12');
  expect(pointIds).toContain('NS-100-F32');

  // Threshold line carries the catalog ionization centroid and sits at zero binding energy.
  const limit = section.locator('.atlas-rc-limit-line');
  await expect(limit).toHaveAttribute('data-limit-hz', String(ionHz));
  const limitGeometry = await section.evaluate(host => {
    const line = host.querySelector('.atlas-rc-limit-line');
    const bg = host.querySelectorAll('.atlas-rc-plot-bg')[0];
    const plotBottom = Number(bg.getAttribute('y')) + Number(bg.getAttribute('height'));
    return { y1: Number(line.getAttribute('y1')), y2: Number(line.getAttribute('y2')), plotBottom };
  });
  expect(limitGeometry.y1).toBeCloseTo(limitGeometry.plotBottom, 6);
  expect(limitGeometry.y2).toBeCloseTo(limitGeometry.plotBottom, 6);
  await expect(section.locator('.atlas-rc-limit-label')).toHaveText('电离极限 E_ion/h（束缚能 = 0）');

  // Default selection is the existing 65S zero-field F′ = 3/2 branch.
  await expectSelected(page, 65, 1.5);
  await expect(page.locator('#rydbergN')).toHaveValue('65');
  await expect(page.locator('#rydbergDiagramSelection .transition-line')).toHaveAttribute('data-id', 'NS-65-F32');
  await expect(section.locator('.atlas-rc-hover')).toHaveAttribute('data-inspected-n', '65');
  await expect(section.locator('.atlas-rc-readout .atlas-rc-delta-note')).toContainText('11.513 GHz');
  await expect(section.locator('.atlas-rc-readout .atlas-rc-branch[data-fp="1.5"] [data-field="binding"]')).toHaveText('893.8 GHz');
  await expect(section.locator('.atlas-rc-readout .atlas-rc-branch[data-fp="0.5"] [data-field="binding"]')).toHaveText('905.3 GHz');

  // Source + review fields are present for both branches.
  for (const Fp of [0.5, 1.5]) {
    const raw = stateFor(65, Fp);
    const branch = section.locator(`#atlasRcReadout .atlas-rc-branch[data-fp="${Fp}"]`);
    await expect(branch.locator('[data-field="nu"]')).toHaveText(String(raw.nu));
    await expect(branch.locator('[data-field="wavelength"]')).toHaveText(`${raw.wavelength_nm.toFixed(6)} nm`);
    await expect(branch.locator('[data-field="sourceStateId"]')).toHaveText(raw.sourceStateId);
    await expect(branch.locator('[data-field="originalSelection"]')).toHaveText(raw.originalSelection);
    await expect(branch.locator('[data-field="identityReview"]')).toHaveText(raw.identityReview);
    await expect(branch.locator('[data-field="numericalReview"]')).toHaveText(raw.numericalReview);
    await expect(branch.locator('[data-field="source"]')).toContainText(seriesJson.sourceId);
    await expect(branch.locator('[data-field="source"] .diagram-source-marks a')).toHaveAttribute('href', `#diagram-source-${seriesJson.sourceId}`);
    await expect(branch.locator('[data-field="source"] .diagram-source-marks a')).toHaveText(`[${diagramSourceNumber(seriesJson.sourceId)}]`);
  }

  // Caption: data range, zero field, threshold basis and the no-fit/no-residual rationale.
  const caption = section.locator('.atlas-rc-caption');
  await expect(caption).toContainText('29S–100S 零场光谱');
  await expect(caption).toContainText('F′ = 1/2 与 F′ = 3/2 两支共 144 个态');
  await expect(caption).toContainText(`spectroscopy.ionCentroid_Hz = ${ionHz} Hz`);
  await expect(caption).toContainText('E_ion/h = 1512246.45536 GHz');
  await expect(caption).toContainText('副图用成对 level_Hz 直接相减');
  await expect(caption).toContainText('未绘制拟合曲线、未推算额外参数，因此不绘制残差');
  await expect(caption).not.toContainText('δ');
  await expect(caption).not.toContainText('量子亏损');

  // The full series table retains both branches and their values when filtered by n.
  await expect(page.locator('#rydbergSeriesTable')).toHaveAttribute('id', 'rydbergSeriesTable');
  await page.locator('#rydbergSeriesTable summary').click();
  await expect(page.locator('#rydbergAllRows tr')).toHaveCount(144);
  await page.locator('#rydbergSearch').fill('65s');
  await expect(page.locator('#rydbergAllRows tr')).toHaveCount(2);
  await expect(page.locator('#rydbergSearchCount')).toHaveText('2 条分支');
  for (const [Fp, branchId] of [[0.5, 'NS-65-F12'], [1.5, 'NS-65-F32']]) {
    const raw = stateFor(65, Fp);
    const row = page.locator('#rydbergAllRows tr').filter({ has: page.locator(`button[data-rydberg-id="${branchId}"]`) });
    await expect(row.locator('td')).toHaveText([
      String(raw.nu), (raw.frequency_Hz / 1e12).toFixed(6),
      raw.wavelength_nm.toFixed(6), raw.dipole_ea0.toExponential(6),
    ]);
  }
  await page.locator('#rydbergSearch').fill('');
  await expect(page.locator('#rydbergAllRows tr')).toHaveCount(144);
  expect(errors).toEqual([]);
});

test('n input and mF F′ selector drive the figure selection and readout', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasRydbergConvergence');
  const line = page.locator('#rydbergDiagramSelection .transition-line');

  // n = 65 → 50 → 80 with the F′ branch preserved.
  await page.locator('#rydbergN').fill('50');
  await expect(section).toHaveAttribute('data-selected-n', '50');
  await expectSelected(page, 50, 1.5);
  await expect(line).toHaveAttribute('data-id', 'NS-50-F32');
  await expect(page.locator('#atlasSelectionDetails')).toContainText('NS-50-F32');
  await expect(section.locator('.atlas-rc-hover')).toHaveAttribute('data-inspected-n', '50');
  await expect(section.locator('.atlas-rc-readout [data-role="readout-tag"]')).toHaveText('当前选择');

  await page.locator('#rydbergN').fill('80');
  await expect(section).toHaveAttribute('data-selected-n', '80');
  await expectSelected(page, 80, 1.5);
  await expect(line).toHaveAttribute('data-id', 'NS-80-F32');
  const xs = await section.evaluate(host => ({
    selectedLine: Number(host.querySelector('.atlas-rc-select-line').getAttribute('x1')),
    n80: Number(host.querySelector('.atlas-rc-dot[data-point-id="NS-80-F12"]').getAttribute('cx')),
    n50: Number(host.querySelector('.atlas-rc-dot[data-point-id="NS-50-F12"]').getAttribute('cx')),
    n65: Number(host.querySelector('.atlas-rc-dot[data-point-id="NS-65-F12"]').getAttribute('cx')),
  }));
  expect(xs.selectedLine).toBeCloseTo(xs.n80, 0);
  expect(xs.n80).toBeGreaterThan(xs.n65);
  expect(xs.n65).toBeGreaterThan(xs.n50);

  // F′ selection from the mF module terminal selector updates n = 80 F′ = 1/2.
  await expect(page.locator('#atlasMfFpSeg [data-fp="0.5"]')).toBeVisible();
  await page.locator('#atlasMfFpSeg [data-fp="0.5"]').click();
  await expect(page.locator('#atlasMfFpSeg [data-fp="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section).toHaveAttribute('data-selected-fp', '0.5');
  await expectSelected(page, 80, 0.5);
  await expect(line).toHaveAttribute('data-id', 'NS-80-F12');

  // Switch back to F′ = 3/2 through the same terminal selector, then n = 70 via the ν input.
  await page.locator('#atlasMfFpSeg [data-fp="1.5"]').click();
  await expectSelected(page, 80, 1.5);
  const nu70 = String(stateFor(70, 1.5).nu);
  await page.locator('#rydbergNu').fill(nu70);
  await expect(page.locator('#rydbergN')).toHaveValue('70');
  await expectSelected(page, 70, 1.5);
  await expect(line).toHaveAttribute('data-id', 'NS-70-F32');
  await expect(page.locator('#atlasSelectionDetails')).toContainText('NS-70-F32');

  // Table row selection from the collapsed full table also links back to the figure.
  await page.locator('#rydbergSeriesTable summary').click();
  await page.locator('#rydbergAllRows button[data-rydberg-id="NS-70-F12"]').click();
  await expect(page.locator('#rydbergAllRows button[aria-pressed="true"]')).toHaveAttribute('data-rydberg-id', 'NS-70-F12');
  await expectSelected(page, 70, 0.5);
  await expect(page.locator('#rydbergN')).toHaveValue('70');
  expect(errors).toEqual([]);
});

test('hover, tap, keyboard and reset read out n, F′, ν, frequency, wavelength, dipole and source fields', async ({ page }, testInfo) => {
  const errors = [];
  await open(page, errors);
  const section = page.locator('#atlasRydbergConvergence');
  const readout = section.locator('#atlasRcReadout');
  await section.locator('#atlasRcChart').scrollIntoViewIfNeeded();
  const point75 = section.locator('.atlas-rc-dot[data-point-id="NS-75-F12"]');
  const box75 = await point75.boundingBox();
  expect(box75).not.toBeNull();
  const hoverX = box75.x + box75.width / 2;
  const hoverY = box75.y + box75.height / 2;

  if (testInfo.project.name === 'mobile-390') {
    await page.touchscreen.tap(hoverX, hoverY);
    await expect(section).toHaveAttribute('data-inspected-n', '75');
    await expect(section).toHaveAttribute('data-inspection-mode', 'keyboard');
  } else {
    await page.mouse.move(hoverX, hoverY);
    await expect(section).toHaveAttribute('data-inspected-n', '75');
    await expect(section).toHaveAttribute('data-inspection-mode', 'hover');
  }

  // Readout follows the hovered/tapped n while the selected branch remains n = 65, F′ = 3/2.
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 75');
  await expect(readout.locator('[data-role="readout-tag"]')).toHaveText('悬停 / 键盘读数');
  await expect(readout.locator('[data-rc-reset]')).toHaveText('回到当前选择 n = 65');
  await expect(readout.locator('.atlas-rc-current-note')).toContainText('当前分支选择仍为 n = 65 · F′ = 3/2');
  await expect(readout.locator('.atlas-rc-branch[data-selected-branch="true"]')).toHaveCount(0);
  await expect(section.locator('.atlas-rc-selection')).toHaveAttribute('data-selected-n', '65');
  await expect(section.locator('.atlas-rc-hover')).toHaveAttribute('data-inspected-n', '75');
  await expect(section.locator('.atlas-rc-hover-line')).toHaveAttribute('data-inspected-n', '75');
  const hoverXCoord = await section.evaluate(host => ({
    hover: Number(host.querySelector('.atlas-rc-hover-line').getAttribute('x1')),
    dot: Number(host.querySelector('.atlas-rc-dot[data-point-id="NS-75-F12"]').getAttribute('cx')),
  }));
  expect(hoverXCoord.hover).toBeCloseTo(hoverXCoord.dot, 0);

  for (const Fp of [0.5, 1.5]) {
    const raw = stateFor(75, Fp);
    const branch = readout.locator(`.atlas-rc-branch[data-fp="${Fp}"]`);
    await expect(branch.locator('[data-field="nu"]')).toHaveText(String(raw.nu));
    await expect(branch.locator('[data-field="frequency"]')).toHaveText(`${(raw.frequency_Hz / 1e12).toFixed(6)} THz`);
    await expect(branch.locator('[data-field="wavelength"]')).toHaveText(`${raw.wavelength_nm.toFixed(6)} nm`);
    await expect(branch.locator('[data-field="dipole"]')).toHaveText(`${raw.dipole_ea0.toExponential(6)} ea₀`);
    await expect(branch.locator('[data-field="binding"]')).toHaveText(`${((ionHz - raw.level_Hz) / 1e9).toFixed(1)} GHz`);
    await expect(branch.locator('[data-field="sourceStateId"]')).toHaveText(raw.sourceStateId);
    await expect(branch.locator('[data-field="originalSelection"]')).toHaveText(raw.originalSelection);
    await expect(branch.locator('[data-field="identityReview"]')).toHaveText(raw.identityReview);
    await expect(branch.locator('[data-field="numericalReview"]')).toHaveText(raw.numericalReview);
  }

  if (testInfo.project.name !== 'mobile-390') {
    // Leaving the chart reverts hover inspection to the current selection.
    await page.mouse.move(4, 4);
    await expect(section).toHaveAttribute('data-inspected-n', '65');
    await expect(section).toHaveAttribute('data-inspection-mode', 'selection');
    await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 65');
    await expect(readout.locator('[data-role="readout-tag"]')).toHaveText('当前选择');

    // Pointer press pins a reading; leaving the chart does not clear it.
    const point72 = section.locator('.atlas-rc-dot[data-point-id="NS-72-F12"]');
    const box72 = await point72.boundingBox();
    await page.mouse.click(box72.x + box72.width / 2, box72.y + box72.height / 2);
    await expect(section).toHaveAttribute('data-inspected-n', '72');
    await expect(section).toHaveAttribute('data-inspection-mode', 'keyboard');
    await page.mouse.move(4, 4);
    await expect(section).toHaveAttribute('data-inspected-n', '72');
    await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 72');
  } else {
    await readout.locator('[data-rc-reset]').click();
    await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 65');
  }

  // Reset button returns to the current selection and focuses the readout panel.
  if (testInfo.project.name !== 'mobile-390') {
    await readout.locator('[data-rc-reset]').click();
  }
  await expect(section).toHaveAttribute('data-inspected-n', '65');
  await expect(section).toHaveAttribute('data-inspection-mode', 'selection');
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 65');
  await expect(readout.locator('[data-role="readout-tag"]')).toHaveText('当前选择');
  await expect(readout).toBeFocused();

  // Keyboard: ArrowRight/ArrowLeft, Home/End, Escape on the focused readout.
  await page.keyboard.press('ArrowRight');
  await expect(section).toHaveAttribute('data-inspected-n', '66');
  await expect(section).toHaveAttribute('data-inspection-mode', 'keyboard');
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 66');
  await page.keyboard.press('ArrowLeft');
  await expect(section).toHaveAttribute('data-inspected-n', '65');
  await page.keyboard.press('ArrowLeft');
  await expect(section).toHaveAttribute('data-inspected-n', '64');
  await page.keyboard.press('Home');
  await expect(section).toHaveAttribute('data-inspected-n', '29');
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 29');
  await page.keyboard.press('End');
  await expect(section).toHaveAttribute('data-inspected-n', '100');
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 100');
  await page.keyboard.press('ArrowLeft');
  await expect(section).toHaveAttribute('data-inspected-n', '99');
  await page.keyboard.press('Escape');
  await expect(section).toHaveAttribute('data-inspected-n', '65');
  await expect(section).toHaveAttribute('data-inspection-mode', 'selection');
  await expect(readout.locator('[data-role="readout-title"]')).toHaveText('读数 · n = 65');
  await expect(readout.locator('[data-role="readout-tag"]')).toHaveText('当前选择');
  await expect(section.locator('.atlas-rc-selection')).toHaveAttribute('data-selected-n', '65');
  expect(errors).toEqual([]);
});

test('convergence figure fits every viewport and keeps wide mF alignment and coefficient scrolling intact', async ({ page }, testInfo) => {
  const errors = [];
  await open(page, errors);
  await expectSelected(page, 65, 1.5);
  await page.locator('#atlasRydbergConvergence').scrollIntoViewIfNeeded();
  await expect(page.locator('#atlasRcChart svg')).toBeVisible();
  await expect(page.locator('#atlasMfDiagram svg')).toBeVisible();

  const report = await page.evaluate(() => {
    const boxFor = element => {
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const rect = selector => {
      const element = document.querySelector(selector);
      return element ? boxFor(element) : null;
    };
    const chrome = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return { borderTop: style.borderTopWidth, padding: style.padding, radius: style.borderTopLeftRadius, background: style.backgroundColor };
    };
    const section = document.querySelector('#atlasRydbergConvergence');
    const sectionBox = section.getBoundingClientRect();
    const children = [...section.querySelectorAll('.atlas-rc-head, .atlas-rc-legend, .atlas-rc-layout, .atlas-rc-chart, .atlas-rc-svg, .atlas-rc-readout, .atlas-rc-caption, .atlas-rc-branch')];
    const escaped = children
      .map(element => ({ className: element.className?.baseVal || element.className, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.left < sectionBox.left - 1 || box.right > sectionBox.right + 1)
      .map(({ className }) => className);
    const svgText = [...section.querySelectorAll('.atlas-rc-svg text')].map(text => ({
      text: text.textContent,
      box: text.getBoundingClientRect(),
    }));
    const escapedText = svgText
      .filter(({ box }) => box.left < sectionBox.left - 1 || box.right > sectionBox.right + 1)
      .map(({ text }) => text);
    const layout = section.querySelector('.atlas-rc-layout');
    const svg = section.querySelector('.atlas-rc-svg');
    const svgBox = svg.getBoundingClientRect();
    const readout = section.querySelector('.atlas-rc-readout');
    const readoutBox = readout.getBoundingClientRect();
    const chartBox = section.querySelector('.atlas-rc-chart').getBoundingClientRect();
    const dots = [...section.querySelectorAll('.atlas-rc-dot')];
    const dotsInside = dots.every(dot => {
      const box = dot.getBoundingClientRect();
      return box.left >= svgBox.left - 6 && box.right <= svgBox.right + 6 && box.top >= svgBox.top - 6 && box.bottom <= svgBox.bottom + 6;
    });
    const tickLabels = [...section.querySelectorAll('.atlas-rc-tick-label')];
    const tickFont = tickLabels.length ? parseFloat(getComputedStyle(tickLabels[0]).fontSize) : null;
    const cg = document.querySelector('.atlas-cg-scroll');
    const plot = document.querySelector('#atlasMfDiagram')?.getBoundingClientRect();
    const firstGroup = document.querySelector('.atlas-cg-table .atlas-cg-group')?.getBoundingClientRect();
    const mergedGrid = document.querySelector('.atlas-merged-grid');
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      section: rect('#atlasRydbergConvergence'),
      merged: rect('.atlas-merged-layout'),
      sectionChrome: chrome('#atlasRydbergConvergence'),
      escaped,
      escapedText,
      layoutColumns: getComputedStyle(layout).gridTemplateColumns.trim().split(/\s+/).length,
      svgWidthAttr: Number(svg.getAttribute('data-width')),
      svgBox: { left: svgBox.left, top: svgBox.top, right: svgBox.right, bottom: svgBox.bottom, width: svgBox.width, height: svgBox.height },
      svgViewBox: svg.getAttribute('viewBox'),
      chartBox: { left: chartBox.left, top: chartBox.top, right: chartBox.right, bottom: chartBox.bottom, width: chartBox.width, height: chartBox.height },
      readoutBox: { left: readoutBox.left, top: readoutBox.top, right: readoutBox.right, bottom: readoutBox.bottom, width: readoutBox.width, height: readoutBox.height },
      readoutColumns: getComputedStyle(section.querySelector('.atlas-rc-branches')).gridTemplateColumns.trim().split(/\s+/).filter(token => parseFloat(token) > 1).length,
      dotCount: dots.length,
      dotsInside,
      tickFont,
      wide: mergedGrid ? getComputedStyle(mergedGrid).gridTemplateColumns.trim().split(/\s+/).length >= 2 : false,
      plotTop: plot?.top ?? null,
      firstGroupTop: firstGroup?.top ?? null,
      cg: cg ? {
        overflowY: getComputedStyle(cg).overflowY,
        scrollHeight: cg.scrollHeight,
        clientHeight: cg.clientHeight,
        scrollTop: cg.scrollTop,
        scrollWidth: cg.scrollWidth,
        clientWidth: cg.clientWidth,
      } : null,
    };
  });

  console.log(`atlas-rydberg-convergence layout [${testInfo.project.name}] ${JSON.stringify(report)}`);
  expect(errors).toEqual([]);
  expect(report.docScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.bodyScrollWidth).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.section.left).toBeGreaterThanOrEqual(0);
  expect(report.section.right).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(Math.abs(report.section.left - report.merged.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(report.section.width - report.merged.width)).toBeLessThanOrEqual(1);
  expect(report.escaped).toEqual([]);
  expect(report.escapedText).toEqual([]);
  expect(report.sectionChrome.borderTop).toBe('1px');
  expect(parseFloat(report.sectionChrome.padding)).toBe(16);
  expect(report.dotCount).toBe(144);
  expect(report.dotsInside).toBe(true);
  expect(Math.abs(report.svgBox.width - report.svgWidthAttr)).toBeLessThanOrEqual(2);
  expect(Math.abs(report.chartBox.width - report.svgBox.width)).toBeLessThanOrEqual(1);
  expect(report.tickFont).toBeGreaterThanOrEqual(10);
  expect(report.readoutBox.left).toBeGreaterThanOrEqual(report.section.left);
  expect(report.readoutBox.right).toBeLessThanOrEqual(report.section.right + 1);
  expect(report.svgViewBox.startsWith(`0 0 ${report.svgWidthAttr} `)).toBe(true);
  expect(report.readoutColumns).toBeGreaterThanOrEqual(1);

  await test.step('chart and readout stack vertically at every viewport', async () => {
    expect(report.layoutColumns).toBe(1);
    expect(report.readoutBox.top).toBeGreaterThanOrEqual(report.chartBox.bottom);
    if (testInfo.project.name === 'desktop-1440') expect(report.readoutColumns).toBe(2);
    if (testInfo.project.name === 'mobile-390') expect(report.readoutColumns).toBe(1);
  });

  if (report.wide) {
    // Regression: the first mF coefficient group stays aligned with the mF diagram,
    // and the coefficient table keeps scrolling with the page (no internal scroll box).
    expect(report.firstGroupTop).not.toBeNull();
    expect(report.plotTop).not.toBeNull();
    expect(Math.abs(report.firstGroupTop - report.plotTop)).toBeLessThanOrEqual(1);
    expect(report.cg.overflowY).not.toBe('auto');
    expect(report.cg.overflowY).not.toBe('scroll');
    expect(report.cg.scrollHeight).toBeLessThanOrEqual(report.cg.clientHeight + 1);
    expect(report.cg.scrollTop).toBe(0);
  }
  if (testInfo.project.name === 'desktop-1440') {
    expect(report.wide).toBe(true);
    expect(report.cg.scrollWidth).toBeLessThanOrEqual(report.cg.clientWidth + 1);
  }
});
