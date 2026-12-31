import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { chooseRabiChannel, goRabiPage, gotoRabiRecord, showRabiChart } from '../../helpers/docs-sidebar.js';

const removedControls = [
  '.chart-presentation', '#powerAxisConvention', '#powerConvention', '#chartTheme', '#chartRangeMode',
  '#heatColorMode', '#chartColorLimits', '#heatColorLow', '#heatColorHigh', '#heatColorApply', '#heatColorStatus',
  '#chartExportWidth', '#chartExportHeight', '#chartExportFont', '#chartExportBackground', '[data-color-unit]',
];

async function openRabi(page) {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await goRabiPage(page);
  await chooseRabiChannel(page);
}

async function downloadChart(page, kind, format) {
  await showRabiChart(page, kind);
  const control = page.locator(`#${kind}ChartExport`);
  if (await control.getAttribute('open') === null) await control.locator(':scope > summary').click();
  const pending = page.waitForEvent('download');
  await page.locator(`#${kind}Export${format.toUpperCase()}`).click();
  const download = await pending;
  return { filename: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

async function svgDocument(page, bytes) {
  return page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw Error('Invalid SVG XML');
    const metadata = JSON.parse(doc.querySelector('metadata').textContent);
    return {
      width: Number(doc.documentElement.getAttribute('width')),
      height: Number(doc.documentElement.getAttribute('height')),
      metadata,
      text: doc.documentElement.textContent,
      background: doc.querySelector('svg > rect')?.getAttribute('fill'),
      font: doc.querySelector('svg > g')?.getAttribute('font-family'),
    };
  }, bytes.toString('utf8'));
}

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

async function exportConfig(page) {
  const svg = await svgDocument(page, (await downloadChart(page, 'curve', 'svg')).bytes);
  return svg.metadata.record.configuration;
}

test('chart display and export settings module is gone while card-corner export menus and charts remain usable', async ({ page, hasTouch }) => {
  await openRabi(page);
  for (const selector of removedControls) await expect(page.locator(selector)).toHaveCount(0);
  await expect(page.locator('#rabiScan')).not.toContainText('图表显示与导出设置');
  const scanButtons = await page.locator('#rabiScan button').allInnerTexts();
  expect(scanButtons).not.toContain('应用色限');
  const focusables = await page.evaluate(() => [...document.querySelectorAll('#rabiScan button, #rabiScan select, #rabiScan input, #rabiScan summary, #rabiScan a, #rabiScan [tabindex]')]
    .filter(node => !node.disabled && node.tabIndex >= 0 && (node.offsetWidth || node.offsetHeight || node.getClientRects().length))
    .map(node => node.id || node.className));
  for (const id of ['powerAxisConvention','chartTheme','chartRangeMode','heatColorMode','heatColorLow','heatColorHigh','heatColorApply','chartExportWidth','chartExportHeight','chartExportFont','chartExportBackground']) {
    expect(focusables).not.toContain(id);
  }
  const layout = await page.evaluate(() => {
    const tools = document.querySelector('.chart-readout-tools');
    const siblings = [...tools.parentElement.children];
    const next = siblings.slice(siblings.indexOf(tools) + 1).find(node => node.getClientRects().length);
    const a = tools.getBoundingClientRect(), b = next.getBoundingClientRect();
    const curveSummary = document.querySelector('#rabiCurveCard .chart-title-row #curveChartExport > summary').getBoundingClientRect();
    const heatSummary = document.querySelector('#rabiHeatCard .chart-title-row #heatChartExport > summary').getBoundingClientRect();
    const curveCard = document.getElementById('rabiCurveCard').getBoundingClientRect();
    const heatCard = document.getElementById('rabiHeatCard').getBoundingClientRect();
    const curveTitle = document.querySelector('#rabiCurveCard .chart-title-row').getBoundingClientRect();
    const heatTitle = document.querySelector('#rabiHeatCard .chart-title-row').getBoundingClientRect();
    const inside = (summary, title, card) => summary.top >= title.top - 1 && summary.bottom <= title.bottom + 1
      && summary.left >= title.left - 1 && summary.right <= card.right + 1;
    return {
      nextClass: next.className, gap: b.top - a.bottom, overflow: document.documentElement.scrollWidth - window.innerWidth,
      curveInTitle: inside(curveSummary, curveTitle, curveCard), heatInTitle: inside(heatSummary, heatTitle, heatCard),
      curveTopRight: curveSummary.right >= curveCard.right - 20, heatTopRight: heatSummary.right >= heatCard.right - 20,
    };
  });
  expect(layout.nextClass).not.toContain('chart-presentation');
  expect(layout.gap).toBeLessThanOrEqual(20);
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.curveInTitle).toBe(true);
  expect(layout.heatInTitle).toBe(true);
  if (page.viewportSize().width > 1024) {
    expect(layout.curveTopRight).toBe(true);
    expect(layout.heatTopRight).toBe(true);
  }
  await expect(page.locator('.rabi-figure-actions')).toHaveCount(0);
  await expect(page.locator('#rabiCurveCard .chart-title-row #curveChartExport')).toHaveCount(1);
  await expect(page.locator('#rabiCurveCard .chart-title-row [data-axis-title], #rabiHeatCard .chart-title-row [data-axis-title]')).toHaveCount(0);
  await expect(page.locator('#rabiCurveCard .chart-axis-title-layer [data-axis-title]')).toHaveCount(2);
  await expect(page.locator('#rabiHeatCard .chart-axis-title-layer [data-axis-title]')).toHaveCount(2);
  await expect(page.locator('#rabiHeatCard .chart-title-row #heatChartExport')).toHaveCount(1);
  await expect(page.locator('#curveChartExport > summary')).toHaveText('导出功率曲线');
  await expect(page.locator('#heatChartExport > summary')).toHaveText('导出束腰热图');

  // Open the card-corner menu by keyboard or touch; it stays inside the viewport and clear of axis units.
  await page.locator('#rabiCurveCard').scrollIntoViewIfNeeded();
  const curveSummary = page.locator('#curveChartExport > summary');
  if (hasTouch) await curveSummary.tap();
  else { await curveSummary.focus(); await page.keyboard.press('Enter'); }
  await expect(page.locator('#curveChartExport')).toHaveAttribute('open', '');
  const menuLayout = await page.evaluate(() => {
    const panel = document.querySelector('#curveChartExport .chart-result-export-panel').getBoundingClientRect();
    const axes = [...document.querySelectorAll('#rabiCurveCard [data-axis-title]')].map(node => node.getBoundingClientRect());
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    return {
      insideViewport: panel.left >= -1 && panel.right <= innerWidth + 1 && panel.top >= -1 && panel.bottom <= innerHeight + 1,
      clearOfAxes: axes.every(axis => !overlaps(panel, axis)),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(menuLayout.insideViewport).toBe(true);
  expect(menuLayout.clearOfAxes).toBe(true);
  expect(menuLayout.overflow).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#curveChartExport')).not.toHaveAttribute('open', '');
  await expect(curveSummary).toBeFocused();

  for (const kind of ['Curve', 'Heat']) {
    await showRabiChart(page, kind.toLowerCase());
    const canvas = page.locator(`#rp${kind}Canvas`), readout = page.locator(`#rp${kind}Readout`);
    await canvas.focus();
    await canvas.press('ArrowRight');
    await canvas.press('Enter');
    await expect(readout).toHaveAttribute('data-mode', 'pinned');
    await canvas.press('Escape');
    await expect(readout).toHaveAttribute('data-mode', 'empty');
  }

  const curveSvg = await svgDocument(page, (await downloadChart(page, 'curve', 'svg')).bytes);
  expect(curveSvg.metadata.view.powerConvention).toBe('Pq');
  expect(curveSvg.metadata.view.displayTheme).toBe('screen');
  expect(curveSvg.metadata.view.axesLocked).toBe(false);
  expect(curveSvg.metadata.view.figure).toMatchObject({ font: 'Arial, Helvetica, sans-serif' });
  expect(curveSvg.font).toContain('Arial');
  const curveCsv = parseCSV((await downloadChart(page, 'curve', 'csv')).bytes.toString('utf8'));
  expect(curveCsv[0].power_axis_convention).toBe('Pq');
  expect(JSON.parse(curveCsv[0].context_json).configuration.parameters.power_W).toBeCloseTo(.001, 12);
  const heatSvg = await svgDocument(page, (await downloadChart(page, 'heat', 'svg')).bytes);
  expect(heatSvg.metadata.view.colorMode).toBe('quantile');
  expect(heatSvg.metadata.view.colorQuantiles).toEqual([.02, .98]);
  const heatPng = await downloadChart(page, 'heat', 'png');
  expect(heatPng.bytes.readUInt32BE(16)).toBe(heatSvg.width * 2);
  expect(heatPng.bytes.readUInt32BE(20)).toBe(heatSvg.height * 2);
  const heatCsv = parseCSV((await downloadChart(page, 'heat', 'csv')).bytes.toString('utf8'));
  expect(heatCsv).toHaveLength(15000);
  expect(heatCsv[0].color_scale_mode).toBe('quantile');

  // On narrow screens only the active chart card and its own export entry remain visible.
  await showRabiChart(page, 'heat');
  await expect(page.locator('#rabiHeatCard #heatChartExport > summary')).toBeVisible();
  if (page.viewportSize().width <= 640) {
    await expect(page.locator('#rabiCurveCard #curveChartExport > summary')).toBeHidden();
  } else {
    await expect(page.locator('#rabiCurveCard #curveChartExport > summary')).toBeVisible();
  }
  const heatSummary = page.locator('#rabiHeatCard #heatChartExport > summary');
  if (hasTouch) await heatSummary.tap();
  else { await heatSummary.focus(); await page.keyboard.press('Enter'); }
  await expect(page.locator('#heatChartExport')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('#heatChartExport')).not.toHaveAttribute('open', '');
});

test('old saved chart settings restore and default exports keep data and image precision', async ({ page }) => {
  await openRabi(page);
  await chooseRabiChannel(page, '0.5|0.5|1.5|1.5|1');
  const saved = await exportConfig(page);
  expect(saved.chartView.powerAxis).toBe('component');
  expect(saved.chartView.color).toBeNull();
  saved.chartView.powerAxis = 'sigma-double';
  saved.chartView.theme = 'paper';
  saved.chartView.fixedAxes = { curveMin: 0, curveMax: 2, rabiMax: 100, heatMin: 0, heatMax: 2, waistMin: 25, waistMax: 75 };
  saved.chartView.color = { low: 1, high: 100 };
  saved.chartView.focus = null;
  saved.chartView.rangeMode = 'global';
  await gotoRabiRecord(page, saved);
  await expect(page.locator('#configStatus')).toContainText('已恢复工作点');
  for (const selector of removedControls) await expect(page.locator(selector)).toHaveCount(0);
  const geometry = await page.evaluate(() => ({
    curve: { ...document.getElementById('rpCurveCanvas').dataset },
    heat: { ...document.getElementById('rpHeatCanvas').dataset },
    xReadonly: document.getElementById('rpCurveXMax').readOnly,
    logDisabled: document.getElementById('rpScaleLog').disabled,
  }));
  expect(geometry.curve.xMin).toBe('0');
  expect(Number(geometry.curve.xMax) / Number(geometry.curve.xFactor)).toBeCloseTo(2, 9);
  expect(Number(geometry.curve.yMax) / Number(geometry.curve.yFactor)).toBeCloseTo(100, 9);
  expect(Number(geometry.heat.yMin) / Number(geometry.heat.yFactor)).toBeCloseTo(25, 9);
  expect(Number(geometry.heat.yMax) / Number(geometry.heat.yFactor)).toBeCloseTo(75, 9);
  expect(geometry.xReadonly).toBe(true);
  expect(geometry.logDisabled).toBe(true);

  const curveSvg = await svgDocument(page, (await downloadChart(page, 'curve', 'svg')).bytes);
  expect(curveSvg.metadata.view.powerConvention).toBe('2Pq');
  expect(curveSvg.metadata.view.displayTheme).toBe('paper');
  expect(curveSvg.metadata.view.axesLocked).toBe(true);
  expect(curveSvg.background).toBe('#ffffff');
  expect(curveSvg.metadata.view.figure).toMatchObject({ width: curveSvg.width, height: curveSvg.height, font: 'Arial, Helvetica, sans-serif', background: '#ffffff' });
  const curveCsv = parseCSV((await downloadChart(page, 'curve', 'csv')).bytes.toString('utf8'));
  expect(curveCsv[0].power_axis_convention).toBe('2Pq');
  expect(curveCsv[0].axes_locked).toBe('true');
  const curveSample = curveCsv.find(row => Number(row.atom_component_power_W) > 0);
  expect(Number(curveSample.power_axis_value)).toBeCloseTo(2 * Number(curveSample.atom_component_power_W) / 1e-3, 9);
  expect(JSON.parse(curveCsv[0].context_json).configuration.result.frequency_Hz).toBeCloseTo(saved.result.frequency_Hz, 6);

  const heatSvg = await svgDocument(page, (await downloadChart(page, 'heat', 'svg')).bytes);
  expect(heatSvg.metadata.view.colorMode).toBe('fixed');
  expect(heatSvg.metadata.view.colorLimits_MHz).toEqual([1, 100]);
  expect(heatSvg.metadata.view.axesLocked).toBe(true);
  expect(heatSvg.metadata.view.figure).toMatchObject({ width: heatSvg.width, height: heatSvg.height, font: 'Arial, Helvetica, sans-serif', background: '#ffffff' });
  const heatPng = await downloadChart(page, 'heat', 'png');
  expect(heatPng.bytes.readUInt32BE(16)).toBe(heatSvg.width * 2);
  expect(heatPng.bytes.readUInt32BE(20)).toBe(heatSvg.height * 2);
  const heatCsv = parseCSV((await downloadChart(page, 'heat', 'csv')).bytes.toString('utf8'));
  expect(heatCsv[0].color_scale_mode).toBe('fixed');
  expect(Number(heatCsv[0].color_low_Hz)).toBe(1e6);
  expect(Number(heatCsv[0].color_high_Hz)).toBe(1e8);
  expect(heatCsv[0].axes_locked).toBe('true');
  expect(JSON.parse(heatCsv[0].context_json).configuration.result.frequency_Hz).toBeCloseTo(saved.result.frequency_Hz, 6);
});

test('axis titles stay on their axes without top duplicates, clipping, overlap or horizontal overflow', async ({ page }) => {
  await openRabi(page);
  for (const kind of ['curve', 'heat']) {
    await showRabiChart(page, kind);
    const card = page.locator(kind === 'curve' ? '#rabiCurveCard' : '#rabiHeatCard');
    await card.scrollIntoViewIfNeeded();
    const layout = await page.evaluate(kind => {
      const wrap = document.querySelector(kind === 'curve' ? '#rpCurveWrap' : '#rpHeatWrap');
      const card = wrap.closest('.rabi-chart-card');
      const wrapRect = wrap.getBoundingClientRect();
      const box = element => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left - wrapRect.left, top: rect.top - wrapRect.top, right: rect.right - wrapRect.left, bottom: rect.bottom - wrapRect.top };
      };
      const contentBox = element => {
        const rects = [...element.children].map(box);
        return {
          left: Math.min(...rects.map(rect => rect.left)), top: Math.min(...rects.map(rect => rect.top)),
          right: Math.max(...rects.map(rect => rect.right)), bottom: Math.max(...rects.map(rect => rect.bottom)),
        };
      };
      const overlaps = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const xTitle = wrap.querySelector('[data-axis-title="x"]');
      const yTitle = wrap.querySelector('[data-axis-title="y"]');
      const xContent = contentBox(xTitle), yContent = contentBox(yTitle);
      const xEndpoint = box(wrap.querySelector('.chart-axis-endpoint-x'));
      const yEndpoint = box(wrap.querySelector('.chart-axis-endpoint-y'));
      const canvas = wrap.querySelector('canvas');
      const plotBottom = Number(canvas.dataset.plotTop) + Number(canvas.dataset.plotHeight);
      const plotLeft = Number(canvas.dataset.plotLeft);
      return {
        topDuplicates: card.querySelectorAll('.chart-title-row [data-axis-title]').length,
        inAxisLayer: !!xTitle.closest('.chart-axis-title-layer') && !!yTitle.closest('.chart-axis-title-layer'),
        xBelowTicks: xContent.top > plotBottom + 20,
        yLeftOfTicks: yContent.right < plotLeft - 8,
        xInside: xContent.left >= 0 && xContent.right <= wrapRect.width && xContent.bottom <= wrapRect.height,
        yInside: yContent.left >= 0 && yContent.top >= 0 && yContent.bottom <= wrapRect.height,
        xClearOfEndpoint: !overlaps(xContent, xEndpoint),
        yClearOfEndpoint: !overlaps(yContent, yEndpoint),
        xOverflow: xTitle.scrollWidth - xTitle.clientWidth,
        yOverflow: yTitle.scrollWidth - yTitle.clientWidth,
        selectsOperable: [...wrap.querySelectorAll('.chart-axis-title select')].every(select => {
          const rect = select.getBoundingClientRect();
          return !select.disabled && rect.width > 20 && rect.height >= 24 && rect.left >= wrapRect.left - 1 && rect.right <= wrapRect.right + 1;
        }),
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    }, kind);
    expect(layout.topDuplicates).toBe(0);
    expect(layout.inAxisLayer).toBe(true);
    expect(layout.xBelowTicks).toBe(true);
    expect(layout.yLeftOfTicks).toBe(true);
    expect(layout.xInside).toBe(true);
    expect(layout.yInside).toBe(true);
    expect(layout.xClearOfEndpoint).toBe(true);
    expect(layout.yClearOfEndpoint).toBe(true);
    expect(layout.xOverflow).toBeLessThanOrEqual(1);
    expect(layout.yOverflow).toBeLessThanOrEqual(1);
    expect(layout.selectsOperable).toBe(true);
    expect(layout.docOverflow).toBeLessThanOrEqual(1);
  }
});
