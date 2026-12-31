import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openRabiRecords, rabiDirection, showRabiChart } from './docs-sidebar.js';

const t3Selection = ['T3', 0.5, 0.5, 'pi', '0.5|0.5|0.5|0.5|0', null];

async function openT3(page) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(t3Selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.locator('.rp-calc-unit[data-field="power"]').selectOption('nW');
  await page.locator('#rpCalcP').fill('70');
  await page.locator('#rpCalcW').fill('200');
  await expect(page.locator('#rabiResult strong')).toHaveText('13.9086 Hz');
}

async function geometry(page, kind = 'curve') {
  await showRabiChart(page, kind);
  return page.locator(kind === 'curve' ? '#rpCurveCanvas' : '#rpHeatCanvas').evaluate(element => {
    const values = Object.fromEntries(['xMin','xMax','xFactor','yMin','yMax','yFactor','scale'].map(key => [key, element.dataset[key]]));
    for (const key of ['xMin','xMax','xFactor','yMin','yMax','yFactor']) values[key] = Number(values[key]);
    return values;
  });
}

async function exportConfig(page) {
  await openRabiRecords(page);
  const save = page.locator('#calculationRecordExport');
  if (await save.getAttribute('open') === null) await save.locator(':scope > summary').click();
  const pending = page.waitForEvent('download');
  await page.locator('#configExport').click();
  const download = await pending;
  return JSON.parse(await readFile(await download.path(), 'utf8'));
}

test('workpoint scan has no range-mode choices and keeps T3 70 nW curve and heatmap current', async ({ page }) => {
  await openT3(page);
  await expect(page.locator('#rpFocusWorkpoint, #rpRestoreView')).toHaveCount(0);
  await expect(page.getByRole('group', { name: '扫描范围' })).toHaveCount(0);
  await expect(page.locator('#rabiScan')).not.toContainText('全局范围');
  const scanButtons = await page.locator('#rabiScan button').allInnerTexts();
  expect(scanButtons).not.toContain('围绕工作点');
  expect(scanButtons).not.toContain('全局范围');
  await expect(page.locator('#rpReadoutNotice')).toBeVisible();

  const curve = await geometry(page, 'curve');
  expect(curve.xMin / curve.xFactor).toBeLessThan(7e-5);
  expect(curve.xMax / curve.xFactor).toBeGreaterThan(7e-5);
  expect(curve.xMax / curve.xFactor).toBeCloseTo(1.4e-4, 10);
  expect(curve.yMax / curve.yFactor * 1e6).toBeGreaterThan(13.9086);
  await expect(page.locator('#rpWorkpointCurve')).toBeVisible();
  const heat = await geometry(page, 'heat');
  expect(heat.xMin / heat.xFactor).toBeLessThan(7e-5);
  expect(heat.xMax / heat.xFactor).toBeGreaterThan(7e-5);
  expect(heat.yMin / heat.yFactor).toBeLessThan(200);
  expect(heat.yMax / heat.yFactor).toBeGreaterThan(200);

  await page.locator('#rpCalcP').fill('140');
  await expect(page.locator('#rabiResult strong')).toHaveText(/19\.669[78] Hz/);
  const updatedCurve = await geometry(page, 'curve');
  expect(updatedCurve.xMax / updatedCurve.xFactor).toBeCloseTo(2.8e-4, 10);
  await page.locator('#rpCalcW').fill('100');
  const updatedHeat = await geometry(page, 'heat');
  expect(updatedHeat.yMin / updatedHeat.yFactor).toBeLessThan(100);
  expect(updatedHeat.yMax / updatedHeat.yFactor).toBeGreaterThan(100);

  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rabiResult strong')).toHaveText('140 nW');
  const directionCurve = await geometry(page, 'curve');
  expect(directionCurve.xMax / directionCurve.xFactor).toBeCloseTo(2.8e-4, 8);

  await page.locator('#toolsChannel').selectOption('0.5|0.5|0.5|0.5|0');
  await showRabiChart(page, 'curve');
  await page.locator('#rpCurveCanvas').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('old global chart config and manual axis limits stay in the workpoint-based scan view', async ({ page }) => {
  await openT3(page);
  const saved = await exportConfig(page);
  expect(saved.chartView.rangeMode).toBe('workpoint');
  saved.chartView.rangeMode = 'global';
  saved.chartView.focus = null;
  saved.exportedAt = '2026-12-01T00:00:00.000Z';
  await page.locator('#configFile').setInputFiles({
    name: 'old-global-view.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
  });
  await expect(page.locator('#configStatus')).toContainText('已恢复计算配置');
  await expect(page.locator('#rpFocusWorkpoint, #rpRestoreView')).toHaveCount(0);
  await expect(page.locator('#rpWorkpointCurve')).toBeVisible();
  const restored = await geometry(page, 'curve');
  expect(restored.xMax / restored.xFactor).toBeCloseTo(1.4e-4, 10);
  expect(restored.xMax / restored.xFactor).toBeLessThan(100);

  await showRabiChart(page, 'curve');
  const maxInput = page.locator('#rpCurveXMax');
  const unit = await page.locator('#rpCurveXUnit').inputValue();
  const manualMw = 0.0002;
  const manualValue = unit === 'W' ? manualMw * 1e-3 : unit === 'mW' ? manualMw : unit === 'µW' ? manualMw * 1e3 : manualMw * 1e6;
  await maxInput.fill(String(manualValue));
  await maxInput.press('Enter');
  await expect(maxInput).toHaveAttribute('data-axis-mode', 'manual');
  const manual = await geometry(page, 'curve');
  expect(manual.xMax / manual.xFactor).toBeCloseTo(manualMw, 8);
  const afterManual = await exportConfig(page);
  expect(afterManual.chartView.rangeMode).toBe('workpoint');
  await maxInput.fill('');
  await maxInput.press('Enter');
  await expect(maxInput).toHaveAttribute('data-axis-mode', 'auto');
  const auto = await geometry(page, 'curve');
  expect(auto.xMax / auto.xFactor).toBeCloseTo(1.4e-4, 10);
});
