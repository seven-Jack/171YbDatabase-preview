import { test, expect } from '@playwright/test';
import { goRabiPage } from './docs-sidebar.js';

async function selectChannel(page, transition, key) {
  await page.goto('./#secLevel');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.locator(`#levelDiagram .transition-line[data-id="${transition}"]`).press('Enter');
  await page.locator(`#atlasMfCoefficientRows button[data-channel-key="${key}"]`).click();
}

test('工具和图谱共用跃迁与 mF 通道，并在切换、刷新与分享后恢复', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.copiedSelectionLink = text; }}});
  });
  const route = (target, hash) => target.evaluate(fragment => { location.hash = fragment; }, hash);
  await page.goto('./#secZeeman');
  const transition = page.locator('#toolsTransition');
  const channel = page.locator('#toolsChannel');
  const selectedLine = page.locator('#levelDiagram .transition-line[aria-pressed="true"]');
  const selectedRow = page.locator('#atlasMfCoefficientRows button[aria-pressed="true"]');
  const first = '0.5|0.5|0.5|-0.5|-1';
  await transition.selectOption('T3');
  await expect(channel).toHaveValue('');
  await channel.selectOption(first);
  await expect(page.locator('#secZeeman [data-transition-shift-hz]')).not.toHaveAttribute('data-transition-shift-hz', '');
  await route(page, '#secLevel');
  await expect(selectedLine).toHaveAttribute('data-id', 'T3');
  await expect(selectedRow).toHaveAttribute('data-channel-key', first);
  await page.reload();
  await expect(selectedLine).toHaveAttribute('data-id', 'T3');
  await expect(selectedRow).toHaveAttribute('data-channel-key', first);

  const second = '0.5|0.5|1.5|1.5|1';
  await page.locator('#levelDiagram .transition-line[data-id="T5"]').press('Enter');
  await page.locator(`#atlasMfCoefficientRows button[data-channel-key="${second}"]`).click();
  for (const [hash, result] of [
    ['#secLifetimeTool', '[data-scattering-rate]'],
    ['#secRabi', '#rabiResult'],
    ['#secZeeman', '[data-transition-shift-hz]'],
  ]) {
    await route(page, hash);
    await expect(page.locator(`${hash} ${result}`)).toBeVisible();
    await expect(transition).toHaveValue('T5');
    await expect(channel).toHaveValue(second);
  }
  await page.reload();
  await expect(transition).toHaveValue('T5');
  await expect(channel).toHaveValue(second);
  await page.locator('#secZeeman [data-record-action="link"]').click();
  await expect(page.locator('#secZeeman [data-tool-status]')).toHaveText('已复制工作点链接。');
  const share = await page.evaluate(() => window.copiedSelectionLink);
  const opened = await context.newPage();
  await opened.goto(share);
  await expect(opened.locator('#toolsTransition')).toHaveValue('T5');
  await expect(opened.locator('#toolsChannel')).toHaveValue(second);
  await route(opened, '#secLevel');
  await expect(opened.locator('#levelDiagram .transition-line[aria-pressed="true"]')).toHaveAttribute('data-id', 'T5');
  await expect(opened.locator('#atlasMfCoefficientRows button[aria-pressed="true"]')).toHaveAttribute('data-channel-key', second);
  await opened.reload();
  await expect(opened.locator('#atlasMfCoefficientRows button[aria-pressed="true"]')).toHaveAttribute('data-channel-key', second);
});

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
    await page.evaluate(() => { location.hash = '#secRydbergInteraction'; });
    await expect(page.locator('#secRydbergInteraction')).toBeVisible();
    await expect(page.locator('#toolsTransition')).toHaveValue(transition);
    await expect(page.locator('#currentContext [data-selection-transition]')).toContainText(transition);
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

test('Rabi 提示在当前工具选择 mF 通道', async ({ page }) => {
  await page.goto('./#secRabi');
  await expect(page.locator('#rabiResult').getByRole('button', { name: '选择 mF 通道' })).toBeVisible();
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

test('寿命工具用现有电子分支比计算 A，并按工作点计算散射率', async ({ page }) => {
  await selectChannel(page, 'T5', '0.5|0.5|1.5|1.5|1');
  await page.evaluate(() => { location.hash = '#secLifetimeTool'; });
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('寿命与分支比');
  const tool = page.locator('#secLifetimeTool');
  await expect(tool.locator('[data-lifetime-ns]')).toHaveAttribute('data-lifetime-ns', '332');
  const gamma = 1 / 332e-9;
  const branch = tool.locator('[data-decay-branch="3d1-3p0"]');
  expect(Number(await branch.locator('[data-branch-rate]').getAttribute('data-branch-rate'))).toBeCloseTo(0.638 * gamma, 5);
  await tool.locator('#lifetimeSaturation').fill('2');
  await tool.locator('#lifetimeDetuning').fill(String(gamma / (4000 * Math.PI)));
  expect(Number(await tool.locator('[data-scattering-rate]').getAttribute('data-scattering-rate'))).toBeCloseTo(gamma / 4, 5);
  expect(Number(await tool.locator('[data-saturation-intensity]').getAttribute('data-saturation-intensity'))).toBeGreaterThan(0);
  await expect(tool.locator('[data-workpoint]')).toHaveCount(2);
  await expect(tool).toContainText('二能级近似，未计入衰减到其他能级的泄漏');
});

test('寿命工具保留缺失分支并排除里德堡寿命', async ({ page }) => {
  await selectChannel(page, 'T2', '0.5|0.5|1.5|1.5|1');
  await page.evaluate(() => { location.hash = '#secLifetimeTool'; });
  const tool = page.locator('#secLifetimeTool');
  await expect(tool).toContainText('回到下能级的分支比未收录');
  await expect(tool.locator('[data-scattering-rate]')).not.toHaveAttribute('data-scattering-rate', '');
  await selectChannel(page, 'NS-65-F32', '0.5|0.5|1.5|1.5|1');
  await page.evaluate(() => { location.hash = '#secLifetimeTool'; });
  await expect(tool.locator('[data-tool-result]')).toContainText('里德堡态寿命尚未收录');
  await expect(tool.locator('[data-lifetime-ns]')).toHaveAttribute('data-lifetime-ns', '');
  await expect(tool.locator('[data-scattering-rate]')).toHaveAttribute('data-scattering-rate', '');
  await expect(tool.locator('[data-workpoint]')).toHaveCount(0);
});

test('从里德堡通道切换到数据查询始终可查到 65S 零场记录', async ({ page }) => {
  await page.goto('./#secLevel');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.locator('#rydbergN').fill('29');
  await expect(page.locator('#rydbergDiagramSelection .transition-line')).toHaveAttribute('data-id', 'NS-29-F32');
  await page.evaluate(() => { location.hash = '#ryd65CalcNote'; });
  const table = page.locator('#ryd65CalcNote');
  await expect(table).toBeVisible();
  await expect(table.getByRole('heading')).toHaveText('65S · R017 零场通道表');
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await expect(table.locator('tbody')).toContainText('60.5610730290');
});

test('寿命工作点链接可在新页面恢复两个输入和同一个通道', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.copiedToolRecord = text; }}});
  });
  await selectChannel(page, 'T5', '0.5|0.5|1.5|1.5|1');
  await page.evaluate(() => { location.hash = '#secLifetimeTool'; });
  const tool = page.locator('#secLifetimeTool');
  await tool.locator('#lifetimeDetuning').fill('19');
  await tool.locator('#lifetimeSaturation').fill('3');
  await tool.getByRole('button', {name:'复制工作点链接'}).click();
  await expect(tool.locator('[data-tool-status]')).toHaveText('已复制工作点链接。');
  const link = await page.evaluate(() => window.copiedToolRecord);
  const restored = await context.newPage();
  await restored.goto(link);
  await expect(restored.locator('#lifetimeDetuning')).toHaveValue('19');
  await expect(restored.locator('#lifetimeSaturation')).toHaveValue('3');
  await expect(restored.locator('#currentContext [data-selection-channel]')).toContainText('mF′=+3/2 · σ⁺');
  await expect(restored.locator('#secLifetimeTool [data-scattering-rate]')).toHaveText(await tool.locator('[data-scattering-rate]').textContent());
});

test('极化率工具给出 T3 原文模型及偏差，并可复现工作点；T2 展示实验参考', async ({page, context}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.copiedPolarizability = text; }}});
  });
  await page.goto('./#secPolarizabilityTool');
  const tool = page.locator('#secPolarizabilityTool');
  const refs = tool.locator('[data-magic-reference]');
  const references = tool.locator('[data-polarizability-scan]');
  const transition = page.locator('#toolsTransition');
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('动态极化率与魔幻波长');
  await expect(transition).toHaveValue('T2');
  await expect(refs).toHaveCount(4);
  await expect(tool.locator('[data-polarizability-level="upper"]')).toContainText('278 ± 15 a.u.');
  await expect(tool.locator('[data-polarizability-level="upper"]')).toContainText('24.3 ± 1.5 a.u.');
  await expect(tool.locator('[data-polarizability-level="upper"]')).toContainText('AMBiT 结果尚未收录');
  await expect(refs.filter({hasText:'486.78'})).toContainText('线偏振角 未报告');
  await expect(references).toBeHidden();

  await transition.selectOption('T3');
  await page.locator('#toolsChannel').selectOption('0.5|0.5|0.5|0.5|0');
  await expect(tool.locator('[data-polarizability-level="upper"]')).toContainText('252 ± 25 a.u.');
  await expect(tool.locator('[data-polarizability-model-source]')).toContainText('表 I');
  await expect(tool.locator('[data-polarizability-model-source]')).toContainText('¹⁷⁴Yb');
  await expect(tool.locator('[data-polarizability-model-source]')).toContainText('10.1103/PhysRevA.108.053325');
  await expect(tool.locator('[data-tool-result] [data-magic-comparison="triple-magic-759"]')).toContainText('759.578293 nm');
  await expect(tool.locator('[data-tool-result] [data-magic-comparison="magic-clock-459"]')).toContainText('459.610226 nm');
  await expect(references.locator('[data-magic-comparison="triple-magic-759"]')).toContainText('偏差 +0.222 nm');
  await expect(references.locator('[data-magic-comparison="triple-magic-759"]')).toContainText('759.3560633');
  await expect(references.locator('[data-model-root]')).toHaveCount(3);
  await expect(references.locator('[data-experimental-wavelength]')).toHaveCount(2);
  await expect(references.locator('[data-resonance-band]')).toHaveCount(3);
  await expect(tool).toContainText('模型交点只用来看大致位置，精确值以实验记录为准');

  const wavelength = tool.locator('#polarizabilityWavelength');
  const frequency = tool.locator('#polarizabilityFrequency');
  await wavelength.fill('555.80236');
  await expect(tool.locator('[data-polarizability-status]')).toContainText('共振屏蔽区');
  await expect(tool.locator('[data-polarizability-value="lower"]')).toHaveText('—');
  await frequency.fill('599.584916');
  await expect(wavelength).toHaveValue('500');
  await expect(tool.locator('[data-polarizability-value="lower"]')).toHaveText('324.73399 a.u.');
  await expect(tool.locator('[data-polarizability-value="upper"]')).toHaveText('176.49017 a.u.');
  await tool.locator('#polarizabilityIntensity').fill('12');
  await tool.locator('#polarizabilityAngle').fill('17');
  await tool.getByRole('button', {name:'复制工作点链接'}).click();
  await expect(tool.locator('[data-tool-status]')).toHaveText('已复制工作点链接。');
  const link = await page.evaluate(() => window.copiedPolarizability);
  const restored = await context.newPage();
  await restored.goto(link);
  await expect(restored.locator('#toolsTransition')).toHaveValue('T3');
  await expect(restored.locator('#toolsChannel')).toHaveValue('0.5|0.5|0.5|0.5|0');
  await expect(restored.locator('#polarizabilityWavelength')).toHaveValue('500');
  await expect(restored.locator('#polarizabilityIntensity')).toHaveValue('12');
  await expect(restored.locator('#polarizabilityAngle')).toHaveValue('17');
  await restored.evaluate(() => { location.hash = '#secLevel'; });
  await expect(restored.locator('#atlasMfCoefficientRows button[aria-pressed="true"]')).toHaveAttribute('data-channel-key', '0.5|0.5|0.5|0.5|0');
});
