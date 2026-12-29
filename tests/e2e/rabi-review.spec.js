import { expect, test } from '@playwright/test';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(selection));
}

test('rabi distinguishes pending, forbidden and mismatched selection links', async ({ page }) => {
  const result = page.locator('#rabiResult');
  const channel = page.locator('#toolsChannel');
  const pending = nsSelection.with(4, null);
  await openSelection(page, pending);
  await expect(result).toHaveAttribute('data-status', 'needs-channel');
  await expect(page.locator('#inputError')).toBeHidden();
  await expect(page.locator('#rabiScanStatus')).toContainText('扫描需要所选 mF 通道');
  await result.getByRole('button', { name: '选择 mF 通道' }).click();
  await expect(channel).toBeFocused();
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(pending));

  const forbidden = nsSelection.with(4, '0.5|0.5|0.5|0.5|1');
  await openSelection(page, forbidden);
  const forbiddenUrl = page.url();
  await expect(result).toHaveAttribute('data-status', 'forbidden');
  await expect(page.locator('#toolsTransition')).toHaveValue('NS-61-F12');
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
  }
});

test('rabi reports extreme conversions and distinguishes zero inverse waist cases', async ({ page }) => {
  await openSelection(page, nsSelection);
  const error = page.locator('#inputError');
  const power = page.locator('#rpCalcP');
  const waist = page.locator('#rpCalcW');
  for (const value of ['1e-322', '1e300', '1e-400']) {
    await power.fill(value);
    await expect(error).toContainText('下溢或溢出');
  }
  await power.fill('1');
  for (const value of ['1e200', '1e-150']) {
    await waist.fill(value);
    await expect(error).toContainText('下溢或溢出');
  }
  await waist.fill('50');
  await page.locator('#calcSolveFor').selectOption('waist');
  await power.fill('0');
  await expect(error).toContainText('任何有限束腰都无法达到正目标频率');
  const target = page.locator('#rpCalcR');
  await target.fill('0');
  await expect(error).toContainText('束腰无法唯一确定');
  await power.fill('1');
  await expect(error).toContainText('无法达到零目标频率');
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
      await page.locator('.rp-calc-unit[data-field="power"]').selectOption('nW');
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
  await page.locator('#calcSolveFor').selectOption('power');
  await expect(page.locator('#rpCalcP')).toHaveValue('40');
  await page.locator('#calcSolveFor').selectOption('waist');
  await expect(page.locator('#rpCalcW')).toHaveValue('80');
  await page.locator('#powerAxisConvention').selectOption('sigma-double');
  await expect(page.locator('#powerConvention')).toContainText('录入 40 mW → Pq = 16 mW → 2Pq = 32 mW');
});

test('both chart markers pin the same exact working point and explain zero on the log axis', async ({ page }) => {
  await openSelection(page, nsSelection);
  const data = { power: 1, waist: 50, frequency: 252196.821665 };
  for (const [kind, id] of [['curve', 'rpCurveCanvas'], ['heat', 'rpHeatCanvas']]) {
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
    expect(Number(await readout.getAttribute('data-rabi-hz')) / data.frequency).toBeCloseTo(1, 10);
  }
  await page.locator('#rpCalcP').fill('0');
  await page.locator('#rpScaleLog').click();
  await expect(page.locator('#rpReadoutNotice')).toContainText('零功率无法在曲线的对数功率轴上标记');
});
