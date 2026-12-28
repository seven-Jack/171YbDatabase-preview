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

test('塞曼工具保留跃迁通道并复现钟跃迁工作点', async ({ page }) => {
  await selectChannel(page, 'T3', '0.5|0.5|0.5|0.5|0');
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('塞曼位移与旋磁比');
  const tool = page.locator('#secZeeman');
  await expect(tool.locator('[data-transition-shift-hz]')).toHaveText('−0.19955 kHz');
  await expect(tool.locator('[data-zeeman-level]')).toHaveCount(2);
  await expect(tool.locator('[data-workpoint]')).toHaveCount(5);
  const input = tool.locator('#zeemanField');
  await input.fill('12');
  await expect(tool.locator('[data-transition-shift-hz]')).toHaveText('−2.3946 kHz');
  await tool.getByRole('button', {name:'计算公式 ⓘ'}).click();
  await expect(tool.getByRole('dialog')).toBeVisible();
  await tool.getByRole('button', {name:'关闭计算公式'}).click();
  const [download] = await Promise.all([page.waitForEvent('download'), tool.getByRole('button', {name:'导出计算配置'}).click()]);
  expect(download.suggestedFilename()).toBe('171yb-T3-zeeman.json');
  await expect(tool.locator('[data-tool-snapshot]')).toContainText('−2394.6 Hz');
  await input.fill('1');
  await tool.getByRole('button', {name:'用当前版本重算'}).click();
  await expect(input).toHaveValue('12');
  await goRabiPage(page);
  await expect(page.locator('#currentContext [data-selection-channel]')).toContainText('π');
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  await expect(input).toHaveValue('12');
});

test('原子图谱可单选用于塞曼计算的能级', async ({ page }) => {
  await page.goto('./#secLevel');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.locator('#levelDiagram .core-level-group[data-term="¹P₁"]').press('Enter');
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  const level = page.locator('#secZeeman [data-zeeman-level]');
  await expect(level).toHaveCount(1);
  await expect(level).toContainText('1.035');
  await expect(level).toContainText('−214.06 MHz');
  await expect(page.locator('#toolsZeemanLevel')).toContainText('¹P₁');
});
