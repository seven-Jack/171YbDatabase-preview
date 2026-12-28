import { test, expect } from '@playwright/test';
import { goRabiPage } from './docs-sidebar.js';

async function selectChannel(page, transition, key) {
  await page.goto('./#secLevel');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.locator(`#levelDiagram .transition-line[data-id="${transition}"]`).press('Enter');
  await page.locator(`#atlasMfCoefficientRows button[data-channel-key="${key}"]`).click();
}

test('旧通道锚点由原子图谱接管，65S 通道表在里德堡记录中显示两行', async ({ page }) => {
  for (const hash of ['#secCalc', '#polarizationDiagram', '#hfCGTable']) {
    await page.goto(`./${hash}`);
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
    await expect(page.locator('#atlasMfPanel')).toBeInViewport();
    await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('超精细与塞曼结构');
  }
  await page.goto('./#ryd65CalcNote');
  await expect(page.locator('#tab-rydberg')).toBeVisible();
  const rows = page.locator('#ryd65BranchRows tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('F′ = 1/2');
  await expect(rows.last()).toContainText('F′ = 3/2');
  await expect(page.locator('[data-page="properties"] #ryd65CalcNote h3')).toHaveText('65S · R017 零场通道表');
});

for (const [transition, channel, frequencyHz] of [
  ['T2', '0.5|0.5|1.5|1.5|1', 55236700],
  ['T3', '0.5|0.5|0.5|-0.5|-1', 9403.96],
  ['NS-65-F32', '0.5|0.5|1.5|1.5|1', 309302],
]) {
  test(`${transition} 在 1 mW、50 µm 下的 Rabi 参考值`, async ({ page }) => {
    await selectChannel(page, transition, channel);
    await goRabiPage(page);
    await expect(page.locator('#currentContext [data-selection-transition]')).toContainText(transition);
    await page.locator('#rpCalcP').fill('1');
    await page.locator('#rpCalcW').fill('50');
    await page.locator('.rp-calc-unit[data-field="rabi"]').selectOption('Hz');
    const readout = page.locator('#rpCalcR');
    await expect(readout).not.toHaveValue('');
    expect(Number(await readout.inputValue())).toBeCloseTo(frequencyHz, 2);
    await expect(page.locator('#rabiRecords #recordLinks')).toBeVisible();
  });
}

test('Rabi 等待原子图谱选择 mF 通道', async ({ page }) => {
  await page.goto('./#secRabi');
  await expect(page.locator('#rabiResult .result-error')).toContainText('选择一个通道');
  await expect(page.locator('#rabiResult .result-number')).toHaveText('—');
  await expect(page.locator('#toolsContextSection a[href="#atlasMfPanel"]')).toBeVisible();
});
