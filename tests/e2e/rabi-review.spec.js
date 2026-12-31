import {chooseRabiTransition, goRabiPage, openRabiRecords, openRabiChartSettings, showRabiChart, selectRabiUnit, rabiDirection } from './docs-sidebar.js';
import { expect, test } from '@playwright/test';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(selection));
}

test('a unit switch preserves the workpoint until the entered number is reinterpreted', async ({ page }) => {
  await openSelection(page, ['T3', .5, .5, 'pi', '0.5|0.5|0.5|0.5|0', null]);
  await page.locator('#rpCalcW').fill('200');
  await page.locator('#rpCalcP').fill('70');
  const power = page.locator('.rp-calc-unit[data-field="power"]');
  await selectRabiUnit(power, 'nW');
  const notice = page.locator('.rp-calc-field[data-field="power"] .rabi-unit-notice');
  await expect(notice).toContainText('70 mW = 70000000 nW');
  await expect(page.locator('#rabiResult strong')).toHaveText('13.9086 kHz');
  await notice.getByRole('button', { name:'改为 70 nW' }).click();
  await expect(notice).toBeHidden();
  await expect(page.locator('#rpCalcP')).toHaveValue('70');
  await expect(page.locator('#rabiResult strong')).toHaveText('13.9086 Hz');
  await selectRabiUnit(power, 'mW');
  await expect(notice).toBeVisible();
  await page.locator('#rpCalcP').fill('1');
  await expect(notice).toBeHidden();
});

test('only the two entered quantities stay in the light-field parameters for all three solve directions', async ({ page }) => {
  await openSelection(page, nsSelection);
  const expected = {
    rabi: { visible: ['power', 'waist'], hidden: 'rabi' },
    power: { visible: ['rabi', 'waist'], hidden: 'power' },
    waist: { visible: ['power', 'rabi'], hidden: 'waist' },
  };
  for (const direction of ['rabi', 'power', 'waist']) {
    await rabiDirection(page, direction).check();
    const fields = page.locator('#rpCalcMini .rp-calc-field:visible');
    await expect(fields).toHaveCount(2);
    expect(await fields.evaluateAll(nodes => nodes.map(node => node.dataset.field))).toEqual(expected[direction].visible);
    await expect(page.locator(`#rpCalcMini .rp-calc-field[data-field="${expected[direction].hidden}"]`)).toBeHidden();
    await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
    await expect(page.locator('#rpCalcMini .rp-calc-unit:visible')).toHaveCount(2);
    await expect(page.locator('.rabi-output-marker')).toHaveCount(0);
    await expect(page.locator('#rabiResult strong')).not.toHaveText('—');
    for (const key of expected[direction].visible) {
      const field = page.locator(`#rpCalcMini .rp-calc-field[data-field="${key}"]`);
      await expect(field.locator('input')).toBeEditable();
      await expect(field.locator('.rp-calc-unit')).toBeVisible();
    }
  }
});

test('large results and conditions use natural units independently of the input units', async ({ page }) => {
  await openSelection(page, ['T3', .5, .5, 'pi', '0.5|0.5|0.5|0.5|0', null]);
  await page.locator('#rpCalcP').fill('70');
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcP')).toHaveValue('70000000');
  await expect(page.locator('#rabiResult strong')).toHaveText('70 mW');
  await expect(page.locator('[data-result-power]')).toHaveText('70 mW');
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="rabi"]'), 'Hz');
  await expect(page.locator('[data-result-target]')).toHaveText(/\d kHz/);
});

test('the T2 card identifies the fixed literature case only for its matched channel', async ({ page }) => {
  await openSelection(page, ['T2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  const result = page.locator('#rabiResult');
  await expect(result.locator('.result-validation')).toContainText('该通道的固定文献算例已复现');
  await expect(result.locator('strong')).toHaveText('55.2367 MHz');
  const evidence = result.locator('.result-evidence details');
  await evidence.locator('summary').click();
  await expect(evidence.locator('.result-evidence-conclusion')).toContainText('文献理论基准相容 · 未独立实验验证');
  await expect(evidence.locator('.result-evidence-limit')).toContainText('采用 0.5398 ea₀（J 级约化量）');
  await expect(evidence.locator('.result-evidence-limit')).toContainText('来源：Kroeze 等 · 表 10');
  await expect(evidence).not.toContainText('Kroeze v2 第 24 页表 10');
  await expect(evidence).not.toContainText('固定算例计算');
  await result.getByRole('link', {name:'核查记录'}).click();
  const review = page.getByTestId('evidence-review');
  await review.scrollIntoViewIfNeeded();
  const sourceRow = page.getByTestId('evidence-row-source');
  await sourceRow.locator(':scope > dd > details > summary').click();
  const comparison = page.getByTestId('evidence-comparison');
  await comparison.locator(':scope > summary').click();
  for (const value of ['表 10', '1 mW', '500 μm', '5.523675 MHz', '5.523 ± 0.006 MHz']) {
    await expect(review).toContainText(value);
  }
  await goRabiPage(page);
  await page.locator('#rpCalcW').fill('500');
  await expect(result.locator('strong')).toHaveText('5.52367 MHz');
  await page.locator('#toolsChannel').selectOption('0.5|-0.5|1.5|0.5|1');
  await expect(result.locator('.result-validation')).not.toContainText('已复现');
  await expect(evidence).not.toContainText('Kroeze v2 第 24 页表 10');
  await expect(evidence).not.toContainText('固定算例计算');
});

test('the scan follows one temporary waist curve and shares only comparison curves', async ({ page, context }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.rabiShared = text; }}});
  });
  await openSelection(page, ['T3', .5, .5, 'pi', '0.5|0.5|0.5|0.5|0', null]);
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
  await page.locator('#rpCalcP').fill('70');
  await expect(page.locator('#rpFocusWorkpoint, #rpRestoreView')).toHaveCount(0);
  const maxPower = () => page.locator('#rpCurveCanvas').evaluate(({dataset}) => Number(dataset.xMax)/Number(dataset.xFactor));
  expect(await maxPower()).toBeCloseTo(.00014,10);
  const waist = page.locator('#rpCalcW');
  await waist.fill('');
  await waist.pressSequentially('1234');
  await expect(page.locator('#rpWorkpointCurve')).toHaveText('工作点曲线 · w₀=1.234 mm');
  await expect(page.locator('#rpLegend .lg-winput')).toHaveCount(6);
  await page.locator('#rpCalcP').fill('140');
  expect(await maxPower()).toBeCloseTo(.00028,10);
  await page.locator('#rpCalcP').fill('70');
  await waist.fill('83');
  await openRabiRecords(page);
  await page.locator('[data-record-with-chart]').check();
  await page.locator('[data-copy-record="workpoint"]').click();
  const share = await page.evaluate(() => window.rabiShared);
  const config=JSON.parse(new URLSearchParams(new URL(share).hash.slice(1)).get('workpoint'));
  expect(config.chartView.rangeMode).toBe('workpoint');
  expect(config.parameters.waist_m).toBeCloseTo(83e-6,12);
  expect(config.chartView.series.map(row=>row.waist_um)).toEqual([25,50,75,100,150,200]);
  const restored = await context.newPage();
  await restored.goto(share);
  await expect(restored.locator('#rpFocusWorkpoint, #rpRestoreView')).toHaveCount(0);
  await expect(restored.locator('#rpWorkpointCurve')).toHaveText('工作点曲线 · w₀=83 µm');
  await expect(restored.locator('#rpLegend .lg-winput')).toHaveCount(6);
  expect(await restored.locator('#rpCurveCanvas').evaluate(({dataset}) => Number(dataset.xMax)/Number(dataset.xFactor))).toBeCloseTo(.00014,10);

  // Old saved configurations may carry rangeMode=global; scan view still returns to the workpoint.
  config.chartView.rangeMode='global';
  config.chartView.focus=null;
  config.chartView.series.push({waist_um:84,visible:true,preset:false});
  config.exportedAt='2026-12-01T00:00:00.000Z';
  config.chartView.theme='dark';
  config.chartView.pins.curve={curveIndex:6,waist_um:84,power_mW:.00005,rabi_Hz:27};
  const oldLink=new URL(share);
  const fields=new URLSearchParams(oldLink.hash.slice(1));
  fields.set('v','1');
  fields.set('workpoint',JSON.stringify(config));
  oldLink.hash=fields.toString();
  await restored.goto(oldLink.href);
  await expect(restored.locator('#chartTheme')).toHaveValue('screen');
  await expect(restored.locator('#rpLegend .lg-winput').nth(6)).toHaveValue('84');
  await expect(restored.locator('#rpCurveReadout')).toHaveAttribute('data-curve-index','6');
  await expect(restored.locator('#rpCurveReadout')).toHaveAttribute('data-waist-um','84');
  await expect(restored.locator('#rpWorkpointCurve')).toHaveText('工作点曲线 · w₀=83 µm');
  expect(await restored.locator('#rpCurveCanvas').evaluate(({dataset}) => Number(dataset.xMax)/Number(dataset.xFactor))).toBeCloseTo(.00014,10);
  expect(await restored.locator('#rpCurveCanvas').evaluate(({dataset}) => Number(dataset.xMax)/Number(dataset.xFactor))).toBeLessThan(100);
});

test('rabi distinguishes pending, forbidden and mismatched selection links', async ({ page }) => {
  const result = page.locator('#rabiResult');
  const channel = page.locator('#toolsChannel');
  const pending = nsSelection.with(4, null);
  await openSelection(page, pending);
  await expect(result).toHaveAttribute('data-status', 'needs-channel');
  await expect(result).toContainText('还差一步：请选择具体的 mF 通道');
  await expect(channel.locator('optgroup').first()).toHaveAttribute('label','F′=1/2');
  await expect(page.locator('#rabiTransition')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#inputError')).toBeHidden();
  await expect(page.locator('#rabiScanStatus')).toContainText('扫描需要所选 mF 通道');
  await result.getByRole('button', { name: '选择 mF 通道' }).click();
  await expect(channel).toBeFocused();
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(pending));

  const forbidden = nsSelection.with(4, '0.5|0.5|0.5|0.5|1');
  await openSelection(page, forbidden);
  const forbiddenUrl = page.url();
  await expect(result).toHaveAttribute('data-status', 'forbidden');
  await expect(page.locator('#rabiTransition')).toHaveAttribute('data-transition-id', 'NS-61-F12');
  await expect(result).toContainText('σ⁺ 需要 ΔmF=+1，当前 ΔmF=0');
  await page.locator('#rpCalcP').fill('2');
  expect(page.url()).toBe(forbiddenUrl);
  await result.getByRole('button', { name: '改选允许的 mF 通道' }).click();
  await channel.selectOption(nsSelection[4]);
  await expect(result).toHaveAttribute('data-status', 'valid');
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(nsSelection));

  for (const mismatch of [nsSelection.with(0, 'NS-legacy'), nsSelection.with(4, 'old-channel')]) {
    await openSelection(page, mismatch);
    const mismatchUrl = page.url();
    await expect(result).toHaveAttribute('data-status', 'mismatch');
    await expect(result).toContainText('数据或旧链接对不上');
    await expect(result).toContainText(mismatch[0]);
    await expect(result.locator('.result-number')).toHaveText('—');
    await page.locator('#rpCalcP').fill('3');
    expect(page.url()).toBe(mismatchUrl);
    if (mismatch[0] === 'NS-legacy') {
      await result.getByRole('button', {name:'选择库中跃迁'}).click();
      await expect(page.locator('#rabiTransition')).toBeFocused();
      await expect(page.locator('#rabiTransition')).toHaveText('选择跃迁线');
      expect(page.url()).toBe(mismatchUrl);
      await chooseRabiTransition(page, 'NS-61-F12', 61);
      await expect(result).toHaveAttribute('data-status', 'needs-channel');
    } else {
      await result.getByRole('button', {name:'重新选择 mF 通道'}).click();
      await expect(channel).toBeFocused();
      expect(page.url()).toBe(mismatchUrl);
    }
    await channel.selectOption(nsSelection[4]);
    await expect(result).toHaveAttribute('data-status', 'valid');
    expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(nsSelection));
  }
});

test('rabi reports extreme conversions and distinguishes zero inverse waist cases', async ({ page }) => {
  const browserErrors=[];
  page.on('pageerror', error=>browserErrors.push(error.message));
  await openSelection(page, nsSelection);
  const error = page.locator('#inputError');
  const power = page.locator('#rpCalcP');
  const waist = page.locator('#rpCalcW');
  for (const value of ['1e-322', '1e300', '1e-400']) {
    await power.fill(value);
    await expect(error).toContainText('下溢或溢出');
    await expect(power).toHaveAttribute('aria-invalid', 'true');
    await expect(power).toHaveAccessibleDescription(/下溢或溢出/);
    await expect(page.locator('.rp-calc-field[data-field="power"] #inputError')).toBeVisible();
  }
  await power.fill('1');
  await expect(power).not.toHaveAttribute('aria-invalid');
  await expect(power).not.toHaveAttribute('aria-describedby');
  for (const value of ['1e200', '1e-150']) {
    await waist.fill(value);
    await expect(error).toContainText('下溢或溢出');
    await expect(waist).toHaveAttribute('aria-invalid', 'true');
    await expect(waist).toHaveAccessibleDescription(/下溢或溢出/);
  }
  await power.fill('0');
  await expect(page.locator('#rabiResult > strong')).toHaveText('0 Hz');
  await expect(page.locator('#rpWorkpointCurve')).toBeVisible();
  expect(browserErrors).toEqual([]);
  await power.fill('1');
  await waist.fill('50');
  await rabiDirection(page, 'waist').check();
  await power.fill('0');
  await expect(error).toContainText('任何有限束腰都无法达到正目标频率');
  const target = page.locator('#rpCalcR');
  await target.fill('0');
  await expect(error).toContainText('束腰无法唯一确定');
  await power.fill('1');
  await expect(error).toContainText('无法达到零目标频率');
});

test('only the settled Rabi reading is announced while typing', async ({ page }) => {
  await openSelection(page, nsSelection);
  const status = page.locator('#rabiAnnouncement');
  await expect(status).toContainText('252.197 kHz');
  await expect(page.locator('#rabiResult')).not.toHaveAttribute('aria-live');
  await expect(page.locator('#beamNormalizedSummary')).not.toHaveAttribute('aria-live');
  await page.evaluate(() => {
    window.rabiAnnouncements = [];
    window.rabiContextUpdates = 0;
    const status = document.getElementById('rabiAnnouncement');
    new MutationObserver(() => window.rabiAnnouncements.push(status.textContent))
      .observe(status, {childList:true});
    new MutationObserver(() => window.rabiContextUpdates++)
      .observe(document.getElementById('currentContext'), {childList:true});
    const input = document.getElementById('rpCalcP');
    for (const value of ['', '2', '25', '250']) {
      input.value = value;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
  });
  const reading=await page.locator('#rabiResult strong').textContent();
  await expect(status).toContainText(reading);
  const observed=await page.evaluate(() => ({announcements:window.rabiAnnouncements, context:window.rabiContextUpdates}));
  expect(observed.announcements).toEqual([expect.stringContaining(reading)]);
  expect(observed.announcements[0]).toContain('π 时间');
  expect(observed.context).toBe(0);
});

const frequencyScale = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 };
async function rabiHz(page) {
  const unit = await page.locator('.rp-calc-unit[data-field="rabi"]').inputValue();
  return Number(await page.locator('#rpCalcR').inputValue()) * frequencyScale[unit];
}

test('reviewed T2, T3 and NS-61-F12 hand calculations retain their results and derived metrics', async ({ page }) => {
  const examples = [
    { selection: ['T2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null], hz: 55.236746299e6, pi: '9.05195 ns', intensity: '254648 W/m²' },
    { selection: ['T3', .5, .5, 'pi', '0.5|0.5|0.5|0.5|0', null], hz: 13.908642702, pi: '35.9489 ms', intensity: '1.11408 W/m²' },
    { selection: nsSelection, hz: 252196.821665, pi: '1.98258 µs', intensity: '254648 W/m²' },
  ];
  for (const { selection, hz, pi, intensity } of examples) {
    await openSelection(page, selection);
    if (selection[0] === 'T3') {
      await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
      await page.locator('#rpCalcP').fill('70');
      await page.locator('#rpCalcW').fill('200');
    }
    expect((await rabiHz(page)) / hz).toBeCloseTo(1, 5);
    await expect(page.locator('[data-result-pi-time]')).toHaveText(pi);
    await expect(page.locator('[data-result-intensity]')).toHaveText(intensity);
    await expect(page.locator('[data-result-dipole-source]')).not.toBeEmpty();
  }
});

test('40 mW upstream case inverts to the entered power and intensity diameter', async ({ page }) => {
  await openSelection(page, nsSelection);
  await page.locator('#beamDefinitionSettings summary').click();
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#beamSizeKind').selectOption('diameter');
  await page.locator('#rpCalcP').fill('40');
  await page.locator('#rpCalcW').fill('80');
  expect(await rabiHz(page)).toBe(1260980);
  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcP')).toHaveValue('40');
  await rabiDirection(page, 'waist').check();
  await expect(page.locator('#rpCalcW')).toHaveValue('80');
  await openRabiChartSettings(page);
  await page.locator('#powerAxisConvention').selectOption('sigma-double');
  await expect(page.locator('#powerConvention')).toContainText('录入 40 mW → Pq = 16 mW → 2Pq = 32 mW');
});

test('input definitions document the formulas below the fields and preserve edited power meanings', async ({page, hasTouch}) => {
  await openSelection(page, nsSelection);
  const settings = page.locator('#beamDefinitionSettings');
  await settings.locator('summary').click();
  await expect(settings.locator('.beam-definition-field small')).toHaveCount(0);
  await expect(settings.locator('.beam-input-equations > span')).toHaveCount(3);
  await expect(settings.getByRole('heading', {name:'符号说明'})).toBeVisible();
  const eta = page.locator('#beamTransmission');
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('manual');
  await eta.fill('80');
  const fraction = page.locator('#beamManualFraction');
  await fraction.fill('50');
  await expect(fraction).toHaveAccessibleDescription(/单个 σ 分量为 0–50%/);
  await page.locator('#beamSizeKind').selectOption('diameter');
  const power = page.locator('#rpCalcP');
  await power.fill('40');
  await page.locator('#rpCalcW').fill('80');
  expect(await rabiHz(page)).toBe(1260980);

  await (hasTouch ? eta.tap() : eta.click());
  await expect(eta).toHaveAttribute('data-numeric-replace', '');
  await expect(eta).toHaveValue('80');
  await page.keyboard.press('Tab');
  await expect(eta).not.toHaveAttribute('data-numeric-replace', '');
  await expect(eta).toHaveValue('80');
  expect(await rabiHz(page)).toBe(1260980);
  await eta.fill('120');
  await expect(eta).toHaveAttribute('aria-invalid', 'true');
  await expect(eta).toHaveAttribute('aria-describedby', 'beamTransmissionHint inputError');
  await eta.fill('80');
  await expect(eta).toHaveAttribute('aria-describedby', 'beamTransmissionHint');
  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(power).toHaveValue('32');
  expect(await rabiHz(page)).toBe(1260980);
  await page.locator('#beamPowerBasis').selectOption('component');
  await expect(power).toHaveValue('16');
  expect(await rabiHz(page)).toBe(1260980);
  expect(await page.locator('.beam-power-guide').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('both chart markers pin the same exact working point and explain zero on the log axis', async ({ page }) => {
  await openSelection(page, nsSelection);
  const data = { power: 1, waist: 50, frequency: 252196.821665 };
  const exactFrequencies = [];
  for (const [kind, id] of [['curve', 'rpCurveCanvas'], ['heat', 'rpHeatCanvas']]) {
    await showRabiChart(page,kind);
    const canvas = page.locator(`#${id}`);
    await canvas.scrollIntoViewIfNeeded();
    const point = await canvas.evaluate((element, {kind, data}) => {
      const axis = Object.fromEntries(Object.entries(element.dataset).map(([key, value]) => [key, Number(value)]));
      const x = axis.plotLeft + axis.plotWidth * (data.power * axis.xFactor - axis.xMin) / (axis.xMax - axis.xMin);
      const yValue = (kind === 'curve' ? data.frequency / 1e6 : data.waist) * axis.yFactor;
      const y = axis.plotTop + axis.plotHeight * (axis.yMax - yValue) / (axis.yMax - axis.yMin);
      return { x: x + 5, y: y + 4 };
    }, {kind, data});
    await canvas.click({position: point});
    const readout = page.getByTestId(`${kind}-readout`);
    await expect(readout).toHaveAttribute('data-mode', 'pinned');
    await expect(readout).toHaveAttribute('data-workpoint', 'true');
    await expect(readout).toHaveAttribute('data-power-mw', '1');
    await expect(readout).toHaveAttribute('data-waist-um', '50');
    exactFrequencies.push(await readout.getAttribute('data-rabi-hz'));
    expect(Number(exactFrequencies.at(-1)) / data.frequency).toBeCloseTo(1, 8);
  }
  expect(exactFrequencies[0]).toBe(exactFrequencies[1]);
  await page.locator('#rpCalcP').fill('0');
  await showRabiChart(page,'curve');
  await page.locator('#rpScaleLog').click();
  await expect(page.locator('#rpReadoutNotice')).toContainText('零功率无法在曲线的对数功率轴上标记');
});

test('sharing and opening a saved record restore the full chart view and old files still open', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.sharedRabiLink = text; } } });
  });
  await openSelection(page, nsSelection);
  await page.locator('#rpScaleLog').click();
  await openRabiChartSettings(page);
  await page.locator('#powerAxisConvention').selectOption('sigma-double');
  await page.locator('#rpCurveXUnit').selectOption('µW');
  await page.locator('#rpCurveYUnit').selectOption('kHz');
  await showRabiChart(page,'heat');
  await page.locator('#rpHeatYUnit').selectOption('nm');
  await showRabiChart(page,'curve');
  await page.locator('#rpCurveXMax').fill('20000');
  await page.locator('#rpCurveXMax').press('Enter');
  await showRabiChart(page,'heat');
  await page.locator('#rpHeatYMax').fill('90000');
  await page.locator('#rpHeatYMax').press('Enter');
  await showRabiChart(page,'curve');
  await page.locator('#rpLegend .lg-visibility').first().uncheck();
  await openRabiChartSettings(page);
  await page.locator('#heatColorMode').selectOption('fixed');
  await page.locator('#heatColorLow').fill('10');
  await page.locator('#heatColorHigh').fill('1000');
  await page.locator('#heatColorApply').click();
  await page.locator('#chartRangeMode').selectOption('fixed');
  for (const kind of ['Curve', 'Heat']) {
    await showRabiChart(page,kind.toLowerCase());
    await page.locator(`#rp${kind}Canvas`).press('ArrowRight');
    await page.locator(`#rp${kind}Canvas`).press('Enter');
    await expect(page.getByTestId(`${kind.toLowerCase()}-readout`)).toHaveAttribute('data-mode', 'pinned');
  }
  const fields = ['rpCurveXUnit','rpCurveYUnit','rpHeatYUnit','powerAxisConvention','rpCurveXMax','rpHeatYMax','chartRangeMode','heatColorMode','heatColorLow','heatColorHigh'];
  async function chartState(target) {
    return target.evaluate(ids => {
      const panes = [...document.querySelectorAll('.chart-readout')].filter(element => element.id.startsWith('rp'));
      return {
        values: ids.map(id => document.getElementById(id).value),
        log: document.getElementById('rpScaleLog').classList.contains('active'),
        visible: [...document.querySelectorAll('.lg-visibility')].map(element => element.checked),
        pins: panes.map(({dataset}) => [dataset.mode,dataset.powerMw,dataset.waistUm,dataset.rabiHz]),
      };
    }, fields);
  }
  const original = await chartState(page);
  await openRabiRecords(page);
  await page.locator('[data-record-with-chart]').check();
  await page.getByRole('button', { name: '复制工作点链接' }).click();
  const linkStatus = page.locator('[data-record-link-status]');
  await expect(linkStatus).toContainText('已复制');
  const shared = await context.newPage();
  await shared.goto(await page.evaluate(() => window.sharedRabiLink));
  await expect(shared.locator('[data-record-link-status]')).toContainText('已恢复工作点');
  expect(await chartState(shared)).toEqual(original);

  await openRabiRecords(page);
  const save = page.locator('#calculationRecordExport');
  await save.locator(':scope > summary').click();
  const downloading = page.waitForEvent('download');
  await page.locator('#configExport').click();
  const download = await downloading;
  const buffer = await (await import('node:fs/promises')).readFile(await download.path());
  const config = JSON.parse(buffer);
  expect(config.schemaVersion).toBe(3);
  expect(config.chartView.color).toEqual({ low: 0.01, high: 1 });
  const reopened = await context.newPage();
  await openSelection(reopened, nsSelection);
  await reopened.locator('#configFile').setInputFiles({ name: 'view.json', mimeType: 'application/json', buffer });
  await expect(reopened.locator('#configStatus')).toContainText('已恢复计算配置');
  expect(await chartState(reopened)).toEqual(original);
  await expect(reopened.locator('#recordSnapshot [data-saved-content]')).toContainText('1.98258 µs');

  const old = {...config, schemaVersion: 2};
  delete old.chartView;
  await reopened.locator('#configFile').setInputFiles({ name: 'old-v2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await expect(reopened.locator('#configStatus')).toContainText('已恢复计算配置');
  await expect(reopened.locator('#rabiResult')).toHaveAttribute('data-status','valid');
});

test('the Rabi anchor opens the workspace and the narrow scan exposes one plot at a time',async ({page})=>{
  await openSelection(page,['T2',.5,1.5,'sigmap','0.5|0.5|1.5|1.5|1',null]);
  const anchor=page.locator('#secRabi');
  await expect.poll(() => anchor.evaluate(element => ({top:Math.round(element.getBoundingClientRect().top), scrolled:scrollY>0})))
    .toEqual({top:await anchor.evaluate(element=>Math.round(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)+parseFloat(getComputedStyle(element).scrollMarginTop))),scrolled:true});
  await expect(page.locator('#rabiRecords > summary')).toBeVisible();
  await expect(page.locator('#recordLinks')).toBeHidden();
  await expect(page.locator('#rabiResult .result-number')).toHaveText('55.2367');
  if(page.viewportSize().width<=640){
    await expect(page.locator('[data-rabi-sticky]')).toHaveCount(0);
    await expect(page.locator('#rabiParameters .coupling-inputs')).not.toContainText('55.2367 MHz');
    await expect(page.locator('#rpCurveCanvas')).toBeVisible();
    await expect(page.locator('#rpHeatCanvas')).toBeHidden();
    await showRabiChart(page,'heat');
    await expect(page.locator('#rpHeatCanvas')).toBeVisible();
    await expect(page.locator('#rpCurveCanvas')).toBeHidden();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
});

test('T3 links directly to the conditional Pizzocaro case and the formula and Wiki share working units',async ({page})=>{
  await openSelection(page,['T3',.5,.5,'pi','0.5|0.5|0.5|0.5|0',null]);
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
  await page.locator('#rpCalcP').fill('70');
  await page.locator('#rpCalcW').fill('200');
  const comparison=page.locator('#pizzocaroT3Comparison');
  await page.getByRole('link',{name:'Pizzocaro 2017 条件对照'}).click();
  await expect(page).toHaveURL(/#pizzocaroT3Comparison$/);
  await expect(comparison).toHaveAttribute('open','');
  await expect(comparison).toContainText('70 nW · 200 µm');
  await expect(comparison).toContainText('13.9086 Hz · 35.9489 ms');
  await expect(comparison).toContainText('60 ms · ≈ 8.33 Hz');
  await expect(comparison.getByRole('link')).toHaveAttribute('href','https://arxiv.org/abs/1609.01610v2');
  await expect(page.getByTestId('evidence-offer')).toHaveCount(1);
  await expect(page.getByTestId('evidence-xu')).toHaveCount(1);
  await page.locator('#rabiFormulaOpen').click();
  const formula=page.locator('#rabiFormulaDialog');
  await expect(formula.locator('[data-rabi-variable="power"]')).toHaveText('70 nW');
  await expect(formula.locator('[data-rabi-variable="rabi"]')).toHaveText('13.9086 Hz');
  await expect(formula.locator('.rabi-formula-constants')).not.toHaveAttribute('open','');
  await formula.getByRole('link',{name:'Wiki：Rabi 振荡推导'}).click();
  await expect(page.locator('#wikiRabiWorkpoint')).toContainText('13.9086 Hz · 理想共振 π 时间 35.9489 ms');
});
