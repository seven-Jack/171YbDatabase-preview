import {test, expect} from '@playwright/test';
import {rabiHz} from '../../../src/physics/rabi.js';
import {
  chooseRabiChannel, downloadRabiChart, exportRabiConfig, goLevelsPage, goRabiPage,
  openPolarizationDiagram, rabiCalculationState, rabiDirection, rabiInputUnit, selectRabiUnit, showRabiChart,
} from '../../helpers/docs-sidebar.js';

const problems = new WeakMap();
const goRabi = page => goRabiPage(page);

function parseCSV(input) {
  const text = input.replace(/^\uFEFF/, ''), rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (c === ',' && !quoted) { row.push(cell); cell = ''; }
    else if (c === '\n' && !quoted) { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  return rows.slice(1).map(values => Object.fromEntries(rows[0].map((key, index) => [key, values[index]])));
}
function close(actual, expected) {
  expect(Math.abs(actual - expected) / Math.max(1e-30, Math.abs(expected))).toBeLessThan(1e-9);
}
async function svgDocument(page, bytes) {
  return page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw Error('Invalid SVG XML');
    const metadata = JSON.parse(doc.querySelector('metadata').textContent);
    const texts = [...doc.querySelectorAll('svg > g > g text')].map(node => {
      const transform = node.getAttribute('transform');
      const translate = transform?.match(/translate\(([-\d.]+)\s+([-\d.]+)\)/);
      return {
        text: node.textContent, x: Number(node.getAttribute('x') ?? NaN), y: Number(node.getAttribute('y') ?? NaN),
        tx: translate ? Number(translate[1]) : NaN, ty: translate ? Number(translate[2]) : NaN,
        transform, anchor: node.getAttribute('text-anchor'), className: node.getAttribute('class'),
      };
    });
    return {
      width: Number(doc.documentElement.getAttribute('width')),
      height: Number(doc.documentElement.getAttribute('height')),
      metadata, images: doc.querySelectorAll('image').length, polylines: doc.querySelectorAll('polyline').length,
      legend: doc.querySelectorAll('.export-legend-item').length, text: doc.documentElement.textContent,
      texts, font: doc.querySelector('svg > g')?.getAttribute('font-family'),
    };
  }, bytes.toString('utf8'));
}
async function choose(page, id, key) {
  if (await page.locator('.docs-page[data-page="levels"]').isHidden()) await goLevelsPage(page);
  await page.locator(`#levelDiagram .transition-line[data-id="${id}"]`).press('Enter');
  await openPolarizationDiagram(page);
  if (key) await page.locator(`#atlasMfCoefficientRows [data-channel-key="${key}"]`).click();
  await goRabi(page);
}
function axisTitle(svg, label) {
  return svg.texts.find(item => item.text === label);
}
function expectAxisTitlePositions(svg, kind, xLabel, yLabel) {
  const g = svg.metadata.view.geometry;
  const xTitle = axisTitle(svg, xLabel), yTitle = axisTitle(svg, yLabel);
  expect(xTitle, `x axis title ${xLabel}`).toBeTruthy();
  expect(yTitle, `y axis title ${yLabel}`).toBeTruthy();
  const xTickY = g.top + g.plotH + 20;
  expect(xTitle.y).toBeGreaterThan(xTickY + 8);
  expect(xTitle.x).toBeCloseTo(g.left + g.plotW / 2, 6);
  expect(yTitle.transform).toMatch(/rotate\(-90\)/);
  expect(yTitle.tx).toBeLessThan(g.left - 8);
  expect(yTitle.ty).toBeCloseTo(g.top + g.plotH / 2, 6);
}

test.beforeEach(async ({ page }) => {
  const errors = [];
  problems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && /\.(?:js|json|css|csv)(?:\?|$)/.test(response.url())) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await goRabi(page);
  await chooseRabiChannel(page);
});
test.afterEach(async ({ page }) => {
  expect(problems.get(page), 'No production exception or missing export resource').toEqual([]);
});

test('curve and heat exports use current units, place axis titles on the axes and keep CSV units consistent', async ({ page }) => {
  await rabiInputUnit(page, 'power').selectOption('µW');
  await rabiInputUnit(page, 'waist').selectOption('mm');
  await showRabiChart(page, 'curve');
  await expect(page.locator('#rpCurveWrap [data-axis-title="x"]')).toHaveText('Power (µW)');
  await expect(page.locator('#rpCurveWrap [data-axis-title="y"]')).toHaveText('Rabi frequency (MHz)');
  const curveSvg = await svgDocument(page, (await downloadRabiChart(page, 'curve', 'svg')).bytes);
  expect(curveSvg.metadata.record.configuration.transitionId).toBe('T2');
  expect(curveSvg.metadata.view.geometry.pUnit).toBe('µW');
  expect(curveSvg.metadata.view.geometry.rUnit).toBe('MHz');
  expectAxisTitlePositions(curveSvg, 'curve', 'Power (µW)', 'Rabi frequency (MHz)');
  const curveRows = parseCSV((await downloadRabiChart(page, 'curve', 'csv')).bytes.toString('utf8'));
  expect(curveRows[0].power_axis_unit).toBe('µW');
  expect(curveRows[0].value_axis_unit).toBe('MHz');
  expect(curveRows[0].power_axis_convention).toBe('Pq');
  expect(curveRows[0].wavelength_source_id).toBe('ref-01');
  expect(curveRows[0].dipole_source_id).toBe('ref-01');
  expect(Number(curveRows[0].atom_component_power_W)).toBe(0);
  const curvePng = await downloadRabiChart(page, 'curve', 'png');
  expect([...curvePng.bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(curvePng.bytes.readUInt32BE(16)).toBe(curveSvg.width * 2);

  await showRabiChart(page, 'heat');
  await expect(page.locator('#rpHeatWrap [data-axis-title="x"]')).toHaveText('Power (µW)');
  await expect(page.locator('#rpHeatWrap [data-axis-title="y"]')).toHaveText('Beam waist (mm)');
  await expect(page.locator('.chart-frame #heatColorQuantity')).toHaveText('Rabi frequency (MHz)');
  const heatSvg = await svgDocument(page, (await downloadRabiChart(page, 'heat', 'svg')).bytes);
  expect(heatSvg.metadata.view.geometry.pUnit).toBe('µW');
  expect(heatSvg.metadata.view.geometry.wUnit).toBe('mm');
  expect(heatSvg.metadata.view.geometry.rUnit).toBe('MHz');
  const colorTitles = heatSvg.texts.filter(item => item.className === 'export-color-title');
  expect(colorTitles.map(item => item.text)).toEqual(['Rabi frequency (MHz)']);
  expect(colorTitles[0].y).toBeLessThan(heatSvg.metadata.view.geometry.top);
  expect(colorTitles[0].x).toBeGreaterThan(heatSvg.metadata.view.geometry.left + heatSvg.metadata.view.geometry.plotW);
  expectAxisTitlePositions(heatSvg, 'heat', 'Power (µW)', 'Beam waist (mm)');
  const heatRows = parseCSV((await downloadRabiChart(page, 'heat', 'csv')).bytes.toString('utf8'));
  expect(heatRows).toHaveLength(15000);
  expect(heatRows[0].power_axis_unit).toBe('µW');
  expect(heatRows[0].value_axis_unit).toBe('mm');
  expect(heatRows[0].color_scale_mode).toBe('quantile');
  expect(heatRows[0].color_unit).toBe('MHz');
  close(Number(heatRows.at(-1).color_value) * 1e6, Number(heatRows.at(-1).frequency_Hz));
  const heatPng = await downloadRabiChart(page, 'heat', 'png');
  expect(heatPng.bytes.readUInt32BE(16)).toBe(heatSvg.width * 2);
  expect(heatPng.bytes.readUInt32BE(20)).toBe(heatSvg.height * 2);
  await rabiDirection(page, 'waist').check();
  await rabiInputUnit(page, 'rabi').selectOption('kHz');
  await expect(page.locator('#heatColorQuantity')).toHaveText('Rabi frequency (kHz)');
  const convertedSvg = await svgDocument(page, (await downloadRabiChart(page, 'heat', 'svg')).bytes);
  expect(convertedSvg.texts.filter(item => item.className === 'export-color-title').map(item => item.text))
    .toEqual(['Rabi frequency (kHz)']);
});

test('curve SVG reflects log axes, shared units, hidden series and a pinned model reading with a coloured legend', async ({ page }) => {
  await rabiInputUnit(page, 'power').selectOption('W');
  await page.locator('#rpScaleLog').click();
  await page.locator('#rpLegend .lg-visibility[data-idx="0"]').click();
  const reference = (await svgDocument(page, (await downloadRabiChart(page, 'curve', 'svg')).bytes)).metadata.record;
  const canvas = page.locator('#rpCurveCanvas'), box = await canvas.boundingBox();
  const g = await canvas.evaluate(el => ({ ...el.dataset }));
  const P = reference.configuration.parameters.power_W * 1000 * Number(g.xFactor);
  const x = Number(g.plotLeft) + (Math.log10(P) - Math.log10(Number(g.xMin))) / (Math.log10(Number(g.xMax)) - Math.log10(Number(g.xMin))) * Number(g.plotWidth);
  const y = Number(g.plotTop) + Number(g.plotHeight) - reference.configuration.result.frequency_Hz / 1e6 * Number(g.yFactor) / Number(g.yMax) * Number(g.plotHeight);
  await page.mouse.move(box.x + x, box.y + y);
  await canvas.click({ position: { x, y } });
  await expect(page.locator('#rpCurveReadout')).toHaveAttribute('data-mode', 'pinned');
  const before = await rabiCalculationState(page);
  const saved = await downloadRabiChart(page, 'curve', 'svg');
  const parsed = await svgDocument(page, saved.bytes);
  expect(parsed.polylines).toBe(5);
  expect(parsed.legend).toBe(5);
  expect(parsed.images).toBe(0);
  expect(parsed.metadata.view.geometry.scale).toBe('log');
  expect(parsed.metadata.view.geometry.pUnit).toBe('W');
  expect(parsed.metadata.view.geometry.rUnit).toBe('MHz');
  expect(parsed.metadata.view.visibleWaists_um).not.toContain(25);
  expect(parsed.metadata.view.visibleSeries.every(item => item.color)).toBe(true);
  expect(parsed.metadata.view.pinned).toBeTruthy();
  close(parsed.metadata.record.configuration.result.frequency_Hz, reference.configuration.result.frequency_Hz);
  expectAxisTitlePositions(parsed, 'curve', 'Power (W)', 'Rabi frequency (MHz)');
  expect(await rabiCalculationState(page)).toEqual(before);
});

test('heat SVG embeds only the field and colour strip while grid CSV preserves unsaturated values', async ({ page }) => {
  const svg = await svgDocument(page, (await downloadRabiChart(page, 'heat', 'svg')).bytes);
  const reference = svg.metadata.record;
  expect(svg.images).toBe(2);
  expect(svg.text).toContain('2%–98%');
  expect(svg.text).toContain('≤');
  expect(svg.text).toContain('≥');
  expect(svg.text).toContain('采样位图');
  const png = await downloadRabiChart(page, 'heat', 'png');
  expect(png.bytes.readUInt32BE(16)).toBe(svg.width * 2);
  const rows = parseCSV((await downloadRabiChart(page, 'heat', 'csv')).bytes.toString('utf8'));
  expect(rows).toHaveLength(15000);
  const last = rows.at(-1), g = svg.metadata.view.geometry;
  close(Number(last.frequency_Hz), rabiHz(reference.resolvedChannel.dEff_ea0, g.Pmax / g.pf, g.Wmax / g.wf));
  expect(rows.some(row => Number(row.frequency_Hz) > Number(row.color_high_Hz) && row.color_saturated === 'true')).toBe(true);
  expect(JSON.parse(rows[0].context_json).primaryQuantity.sourceId).toBe(reference.primaryQuantity.sourceId);
  expectAxisTitlePositions(svg, 'heat', 'Power (mW)', 'Beam waist (µm)');
});

test('invalid and unsupported inputs disable every export while zero power remains exportable', async ({ page }) => {
  await page.locator('#rpCalcP').fill('');
  for (const kind of ['curve', 'heat']) {
    await showRabiChart(page, kind);
    const control = page.locator(`#${kind}ChartExport`);
    if (await control.getAttribute('open') === null) await control.locator(':scope > summary').click();
    for (const format of ['PNG', 'SVG', 'CSV']) await expect(page.locator(`#${kind}Export${format}`)).toBeDisabled();
    await page.keyboard.press('Escape');
  }
  await page.locator('#rpCalcP').fill('0');
  const zero = await svgDocument(page, (await downloadRabiChart(page, 'curve', 'svg')).bytes);
  expect(zero.metadata.record.configuration.result.frequency_Hz).toBe(0);
  expect(zero.text).toContain('零耦合');
  await choose(page, 'T4');
  await expect(page.locator('#rabiScanStatus')).toContainText(/M2.*当前单光子 E1 计算不适用/);
  await expect(page.locator('#heatChartExport')).toBeHidden();
  await expect(page.locator('#heatExportPNG')).toBeDisabled();
  await expect(page.locator('#heatExportCSV')).toBeDisabled();
});

test('the lazy renderer keeps the click-time chart and record together if inputs change while it loads', async ({ page }) => {
  const before = await exportRabiConfig(page);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/src/visualization/chart-export.js', async route => { await gate; await route.continue(); });
  const requested = page.waitForRequest('**/src/visualization/chart-export.js'), pending = page.waitForEvent('download');
  const control = page.locator('#curveChartExport');
  if (await control.getAttribute('open') === null) await control.locator(':scope > summary').click();
  await page.locator('#curveExportSVG').click();
  await requested;
  await page.locator('#rpCalcP').fill('4');
  release();
  const downloaded = await pending, bytes = await (await import('node:fs/promises')).readFile(await downloaded.path());
  const parsed = await svgDocument(page, bytes);
  close(parsed.metadata.record.configuration.parameters.power_W, before.parameters.power_W);
  close(parsed.metadata.record.configuration.result.frequency_Hz, before.result.frequency_Hz);
  const current = await exportRabiConfig(page);
  close(current.parameters.power_W, 4e-3);
});

test('both export menus stay keyboard accessible and preserve matched plots without page overflow', async ({ page }) => {
  for (const kind of ['curve', 'heat']) {
    await showRabiChart(page, kind);
    const control = page.locator(`#${kind}ChartExport`);
    if (await control.getAttribute('open') === null) await control.locator(':scope > summary').click();
    const panel = control.locator('.chart-result-export-panel');
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox(), width = page.viewportSize().width;
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    await page.locator(`#${kind}ExportSVG`).focus();
    await page.keyboard.press('Escape');
    await expect(control).not.toHaveAttribute('open');
    await expect(control.locator(':scope > summary')).toBeFocused();
  }
  const sizes = await page.locator('#rpCurveCanvas,#rpHeatCanvas').evaluateAll(nodes => nodes.map(node => {
    const r = node.getBoundingClientRect();
    return { width: r.width, height: r.height };
  }));
  expect(Math.abs(sizes[0].width - sizes[1].width)).toBeLessThanOrEqual(1);
  expect(Math.abs(sizes[0].height - sizes[1].height)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
});
