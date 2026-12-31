import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { goRabiPage, openRabiSources } from '../../helpers/docs-sidebar.js';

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
  await page.locator('#rabiTransition').click();
  await page.locator('#rabiLowTransitions [data-transition-id="T3"]').click();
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
  await expect(opened.locator('#rabiTransition')).toHaveAttribute('data-transition-id', 'T5');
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

for (const [transition, channel, reading] of [
  ['T2', '0.5|0.5|1.5|1.5|1', '55.2367 MHz'],
  ['T3', '0.5|0.5|0.5|-0.5|-1', '9.40396 kHz'],
  ['NS-65-F32', '0.5|0.5|1.5|1.5|1', '309.302 kHz'],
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
    await expect(page.locator('#rabiResult strong')).toHaveText(reading);
    await expect(page.locator('#rabiSourceEntry')).not.toHaveAttribute('open', '');
    const source = await openRabiSources(page);
    await expect(source).toBeVisible();
    await expect(page.locator('#rabiRecords, #recordLinks, #rabiFormulaOpen, #rabiFormulaDialog')).toHaveCount(0);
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
  await tool.getByText('保存记录', {exact:true}).click();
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
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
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
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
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

const clockSelection = ['T3', .5, .5, 'pi', '0.5|0.5|0.5|0.5|0', null];
const selectedUrl = (hash, selection = clockSelection) => `./?${new URLSearchParams({selection:JSON.stringify(selection)})}#${hash}`;

test('unresolvable shared transitions cannot silently calculate for the fallback object', async ({page}) => {
  const requested = clockSelection.with(0, 'T-legacy');
  for (const [id, result] of [
    ['secZeeman', '[data-transition-shift-hz]'], ['secLifetimeTool', '[data-scattering-rate]'],
    ['secPolarizabilityTool', '[data-polarizability-level]'], ['secRydbergInteraction', '[data-rydberg-c6]'],
  ]) {
    await page.goto(selectedUrl(id, requested));
    const tool = page.locator(`#${id}`);
    await expect(page.locator('#currentContext [data-selection-transition]')).toHaveText('T-legacy');
    await expect(tool.locator('[data-tool-selection-status]')).toHaveAttribute('data-tool-selection-status', 'mismatch');
    await expect(tool.locator(result)).toHaveCount(0);
    await tool.getByRole('button', {name:'选择跃迁', exact:true}).click();
    await expect(page.locator(id === 'secZeeman' ? '#rabiTransition' : '#toolsTransition')).toBeFocused();
    expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(requested));
  }
});

test('Zeeman retains both reviewed clock slopes and separates the field from the scan range', async ({page, context}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => {window.toolLink = text;}}});
  });
  await page.goto(selectedUrl('secZeeman'));
  const tool = page.locator('#secZeeman');
  const result = tool.locator('[data-transition-shift-hz]');
  await expect(result).toHaveText('−0.19955 kHz');
  await page.locator('#toolsChannel').selectOption('0.5|-0.5|0.5|-0.5|0');
  await expect(result).toHaveText('+0.19955 kHz');
  const provenance = tool.locator('[data-zeeman-nuclear]');
  await provenance.locator('summary').click();
  await expect(provenance).toContainText('无量纲，以 μB');
  await expect(provenance.getByRole('link', {name: /表 5/})).toBeVisible();
  await expect(provenance.getByRole('link', {name: /表 2/})).toBeVisible();
  await expect(tool.locator('thead').first()).toContainText('弱场');
  if (page.viewportSize().width === 390) {
    const tables = await tool.locator('[data-zeeman-level] .table-scroll').evaluateAll(elements =>
      elements.map(element => element.scrollWidth - element.clientWidth));
    expect(tables).toEqual([0, 0]);
  }
  await tool.getByLabel('磁场单位').selectOption('mT');
  await expect(tool.locator('#zeemanField')).toHaveValue('0.1');
  await expect(result).toHaveText('+0.19955 kHz');
  await tool.getByLabel('扫描半宽单位').selectOption('mT');
  await tool.locator('#zeemanScanWidth').fill('0.05');
  await expect(tool.locator('[data-tool-scan-status]')).toContainText('超出扫描区间');
  await expect(tool.locator('[data-workpoint]')).toHaveCount(0);
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
  await expect(tool.locator('[data-tool-status]')).toContainText('已复制工作点');
  const restored = await context.newPage();
  await restored.goto(await page.evaluate(() => window.toolLink));
  await expect(restored.locator('#zeemanField')).toHaveValue('0.1');
  await expect(restored.getByLabel('磁场单位')).toHaveValue('mT');
  await expect(restored.locator('#zeemanScanWidth')).toHaveValue('0.05');
  await expect(restored.locator('[data-transition-shift-hz]')).toHaveText('+0.19955 kHz');
  await tool.getByRole('button', {name:'仅分享通道'}).click();
  await expect(tool.locator('[data-tool-status]')).toContainText('已复制通道');
  const link = new URL(await page.evaluate(() => window.toolLink));
  expect(link.searchParams.has('calculation')).toBe(false);
  expect(JSON.parse(link.searchParams.get('selection'))[4]).toBe('0.5|-0.5|0.5|-0.5|0');
  await page.evaluate(() => { location.hash = '#secLevel'; });
  await page.locator('#levelDiagram .core-level-group[data-term="¹P₁"]').press('Enter');
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  await page.getByRole('button', {name:'恢复跃迁默认能级'}).click();
  await expect(tool.locator('[data-zeeman-level]')).toHaveCount(2);
  await expect(page.locator('#toolsLevelChoice')).toBeHidden();
});

test('lifetime separates channel status, transition sources, and an unknown return branch', async ({page}) => {
  const t2 = ['T2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
  const tool = page.locator('#secLifetimeTool');
  await page.goto(selectedUrl('secLifetimeTool', t2.with(4, null)));
  await expect(tool.locator('[data-tool-selection-status]')).toHaveAttribute('data-tool-selection-status', 'needs-channel');
  await page.goto(selectedUrl('secLifetimeTool', t2.with(4, '0.5|0.5|1.5|0.5|1')));
  await expect(tool.locator('[data-tool-selection-status]')).toHaveAttribute('data-tool-selection-status', 'forbidden');
  await page.goto(selectedUrl('secLifetimeTool', t2.with(5, 'yb171-6s2-1s0')));
  await expect(tool.locator('[data-lifetime-ns]')).toHaveText('不适用（电子基态）');
  await expect(tool.locator('[data-scattering-assumption]')).toContainText('上能级只回到所选下能级');
  await expect(tool.locator('[data-tool-result]')).toContainText('返回支路 A 未收录');
  const rate = tool.locator('[data-scattering-rate]');
  await expect(rate).toHaveText('286500 s⁻¹');
  await expect(tool.locator('[data-saturation-intensity]')).toHaveText('1.38824 W/m²');
  await tool.locator('[data-source-scope="scattering"] summary').click();
  await expect(tool.locator('[data-source-scope="scattering"]')).toContainText('跃迁上能级 τ = 872.60 ns');
  const detuning = tool.locator('#lifetimeDetuning');
  await detuning.fill('19');
  const before = await rate.getAttribute('data-scattering-rate');
  await tool.getByLabel('失谐单位').selectOption('Hz');
  await expect(detuning).toHaveValue('19000');
  await expect(rate).toHaveAttribute('data-scattering-rate', before);
  await tool.locator('#lifetimeSaturation').fill('1e-400');
  await expect(rate).toHaveText('—');
  await expect(tool.locator('[data-workpoint]')).toHaveCount(0);
});

test('polarizability distinguishes static comparison, resonance and invalid scan or light shift', async ({page}) => {
  await page.goto(selectedUrl('secPolarizabilityTool'));
  const tool = page.locator('#secPolarizabilityTool');
  await expect(tool.locator('[data-tool-result]')).toContainText('偏差 Δλ = 模型交点 − 实验参考波长');
  await tool.getByText('静态极化率与来源', {exact:true}).click();
  await tool.locator('[data-polarizability-static] summary').click();
  await expect(tool.locator('[data-static-model-alpha]').first()).toHaveText('141.326 a.u.');
  await expect(tool.locator('[data-static-model-alpha]').last()).toHaveText('278.918 a.u.');
  const nm = tool.locator('#polarizabilityWavelength');
  await nm.fill('555.80236');
  await expect(tool.locator('[data-polarizability-status]')).toContainText('发散发生在模型极点');
  await expect(tool.locator('.polarizability-workpoint')).toHaveCount(0);
  await nm.fill('555.2');
  const intensity = tool.locator('#polarizabilityIntensity');
  const shift = tool.locator('[data-polarizability-value="shift"]');
  const before = await shift.getAttribute('data-value');
  await tool.getByLabel('光强单位').selectOption('W/m²');
  await expect(intensity).toHaveValue('10000');
  await expect(shift).toHaveAttribute('data-value', before);
  await tool.getByLabel('光强单位').selectOption('W/cm²');
  await intensity.fill('1e308');
  await expect(tool.locator('[data-intensity-error]')).toContainText('超出可表示');
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
  await expect(tool.locator('[data-tool-status]')).toContainText('超出可表示');
  await intensity.fill('1');
  const min = tool.locator('[data-parameter="scanMinNm"]');
  const max = tool.locator('[data-parameter="scanMaxNm"]');
  await min.fill('900');
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
  await expect(tool.locator('[data-tool-status]')).toHaveText('终止波长须大于起始波长。');
  await min.fill('759.35');
  await max.fill('759.37');
  await expect(tool.locator('[data-experimental-wavelength]')).toBeVisible();
  await page.locator('#toolsTransition').selectOption('T2');
  await expect(tool.locator('[data-tool-selection-status]')).toContainText('移动工作点不会生成动态曲线或光频移');
  await expect(tool.locator('[data-magic-reference="magic-intercombination-486"] .magic-related')).toBeVisible();
  await expect(tool.locator('[data-magic-reference="magic-clock-459"] .magic-related')).toBeHidden();
  await expect(tool.locator('[data-polarizability-scan]')).toBeHidden();
});

test('Zeeman selects a level locally and exports the signed channel at the included field', async ({page}) => {
  await page.goto(selectedUrl('secZeeman'));
  const tool = page.locator('#secZeeman');
  const level = page.getByLabel('查看能级');
  await level.selectOption({index:1});
  await expect(tool.locator('[data-zeeman-level]')).toHaveCount(1);
  await expect(tool.locator('[data-zeeman-slope-hz-per-gauss]')).toHaveText('−199.55 Hz/G');
  await tool.locator('#zeemanField').fill('12');
  await expect(tool.locator('[data-tool-scan-status]')).toBeVisible();
  await tool.getByRole('button', {name:'将当前磁场纳入扫描'}).click();
  await expect(tool.locator('#zeemanScanWidth')).toBeFocused();
  await expect(tool.locator('[data-tool-scan-status]')).toBeHidden();
  const [download] = await Promise.all([page.waitForEvent('download'), tool.getByRole('button', {name:/导出 CSV：所选通道/}).click()]);
  const csv = await readFile(await download.path(), 'utf8');
  const row = csv.split('\r\n').find(line => line.includes('"workpoint",12,"G",'));
  expect(Number(row?.split(',').at(-2))).toBeCloseTo(-2.3946, 8);
  expect(row).toMatch(/,"kHz"$/);
});

test('Zeeman draws the exact R2 channel and preserves signed, zero and missing shifts', async ({page}) => {
  await page.goto(selectedUrl('secZeeman', ['R2', .5, .5, 'sigmam', '0.5|0.5|0.5|-0.5|-1', null]));
  const tool = page.locator('#secZeeman');
  const picker = tool.locator('#rabiTransition');
  const field = tool.locator('#zeemanField');
  const shift = tool.locator('[data-transition-shift-hz]');
  const diagram = tool.locator('[data-zeeman-diagram]');
  const upper = diagram.locator('[data-zeeman-diagram-state="upper"][data-selected="true"]');
  const lower = diagram.locator('[data-zeeman-diagram-state="lower"][data-selected="true"]');
  await expect(picker).toHaveAttribute('data-transition-id', 'R2');
  await expect(tool.locator('#toolsChannel')).toHaveValue('0.5|0.5|0.5|-0.5|-1');
  await expect(diagram).toContainText('σ⁻ · ΔmF = −1');
  await expect(upper).toHaveAttribute('data-mf', '-0.5');
  await expect(lower).toHaveAttribute('data-mf', '0.5');
  const read = async node => Number(await node.getAttribute('data-shift-hz'));
  expect(Number(await shift.getAttribute('data-transition-shift-hz'))).toBeCloseTo(-1692970.8349691, 6);
  expect(Number(await shift.getAttribute('data-transition-shift-hz'))).toBeCloseTo(await read(upper) - await read(lower), 6);
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"]')).toContainText('2.42 ± 0.13');
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"] [data-field-evidence="rydberg"]')).toContainText('文献未给逐态适用范围');
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"] [data-field-evidence="rydberg"]')).toContainText('518 G');
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"] [data-field-evidence="rydberg"]')).toContainText('文献场点（实验或模型条件）');
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"] [data-field-evidence="rydberg"]')).toContainText('模型条件：Peper 等图 22');
  await expect(tool.locator('[data-zeeman-level="yb171-6s65s-3s1-triplet-connected"] [data-field-evidence="rydberg"]')).not.toContainText('固定实验场点仅作条件');
  await expect(tool.locator('[data-zeeman-model-limit]')).toContainText('4.8 G');
  await field.fill('0');
  await expect(shift).toHaveText('≈ 0 kHz');
  await expect(diagram.locator('[data-shift-hz="0"]')).toHaveCount(4);
  await field.fill('-1');
  expect(Number(await shift.getAttribute('data-transition-shift-hz'))).toBeCloseTo(1692970.8349691, 6);
  await tool.locator('#toolsChannel').selectOption('0.5|0.5|1.5|1.5|1');
  await expect(diagram.locator('[data-zeeman-diagram-state="upper"]')).toHaveCount(4);
  await expect(diagram).toContainText('σ⁺ · ΔmF = +1');
  await field.fill('5.1');
  await expect(shift).toHaveText('—');
  await expect(tool.locator('[data-tool-selection-status]')).toHaveAttribute('data-tool-selection-status', 'out-of-range');

  await picker.click();
  await tool.locator('#rabiRydbergN').fill('61');
  await expect(tool.locator('#rabiRydbergMatches button')).toHaveCount(2);
  await tool.locator('#rabiRydbergMatches button[data-transition-id="NS-61-F12"]').click();
  await field.fill('1');
  await tool.locator('#toolsChannel').selectOption('0.5|0.5|0.5|-0.5|-1');
  await expect(shift).not.toHaveText('—');
  expect(Number(await shift.getAttribute('data-transition-shift-hz'))).toBeCloseTo(-1637671.6713016378, 5);
  await expect(tool.locator('[data-tool-selection-status]')).toHaveCount(0);
  await expect(upper).not.toContainText('未收录');
  await expect(tool.locator('[data-zeeman-level="yb171-6s61s-f12"] [data-zeeman-branch="model"]')).toContainText('模型计算，非实测');
  await expect(tool.locator('[data-zeeman-level="yb171-6s61s-f12"] [data-zeeman-branch="model"]')).toContainText('2.34098');
  await expect(tool.locator('[data-zeeman-level="yb171-6s61s-f12"] [data-field-evidence="rydberg"]')).toContainText('文献未给逐态适用范围');
  await expect(tool.locator('[data-zeeman-level="yb171-6s61s-f12"] [data-zeeman-model-range]')).toContainText('6.44 G');
  await expect(tool.locator('[data-zeeman-model-limit]')).toContainText('6.44 G');
});

test('Zeeman keeps historical S/D missing and shows low-state field boundaries', async ({page}) => {
  await page.goto(selectedUrl('secZeeman', ['R4', .5, .5, 'sigmam', '0.5|0.5|0.5|-0.5|-1', null]));
  const tool = page.locator('#secZeeman');
  await expect(tool.locator('[data-tool-selection-status]')).toHaveAttribute('data-tool-selection-status', 'missing-data');
  await expect(tool.locator('[data-zeeman-missing-reason]')).toContainText('未核实');
  await expect(tool.locator('[data-zeeman-missing-reason]')).toContainText('保持缺值');

  await page.goto(selectedUrl('secZeeman'));
  await tool.locator('#rabiTransition').click();
  await tool.locator('#rabiLowTransitions [data-transition-id="T3"]').click();
  await tool.locator('#toolsChannel').selectOption('0.5|0.5|0.5|0.5|0');
  const clock = tool.locator('[data-zeeman-level="yb171-6s6p-3p0"]');
  await clock.locator(':scope > summary').click();
  await clock.locator('.calculation-source > summary').click();
  await expect(clock.locator('[data-field-evidence="low"]')).toContainText('文献未给逐态适用范围');
  await expect(clock.locator('[data-field-evidence="low"]')).toContainText('η');
});

test('Zeeman marks n=34/n=35 coverage boundary and distinguishes 30 G model condition', async ({page}) => {
  const tool = page.locator('#secZeeman');
  const readCoverage = async n => {
    await page.goto(selectedUrl('secZeeman', [`NS-${n}-F12`, .5, .5, 'sigmam', '0.5|0.5|0.5|-0.5|-1', null]));
    await page.waitForFunction(() => document.documentElement.dataset.appReady === 'true');
    await tool.locator('#zeemanField').fill('1');
    await tool.locator('#toolsChannel').selectOption('0.5|0.5|0.5|-0.5|-1');
    return {
      coverage: await tool.locator(`[data-zeeman-level="yb171-6s${n}s-f12"] [data-zeeman-coverage]`).innerText(),
      kind: await tool.locator(`[data-zeeman-level="yb171-6s${n}s-f12"] [data-zeeman-coverage]`).getAttribute('data-zeeman-coverage'),
      g: await tool.locator(`[data-zeeman-level="yb171-6s${n}s-f12"]`).innerText(),
    };
  };
  const n34 = await readCoverage(34);
  expect(n34.kind).toBe('model-below-s26-range');
  expect(n34.coverage).toContain('S25 能量覆盖');
  expect(n34.coverage).toContain('低于 S26 同支最低匹配 ν=30.519412');
  expect(n34.g).toContain('2.63822');
  const n35 = await readCoverage(35);
  expect(n35.kind).toBe('s26-measured');
  expect(n35.coverage).toContain('S26 同支实测');
  expect(n35.coverage).toContain('最低 ν');
  expect(n35.g).toContain('2.70 ± 0.16');
  const n100 = await readCoverage(100);
  expect(n100.kind).toBe('s26-measured');
  await expect(tool.locator('[data-zeeman-level="yb171-6s100s-f12"] [data-zeeman-model-range]')).toContainText('0.237 G');
  await expect(tool.locator('[data-zeeman-level="yb171-6s100s-f12"] [data-field-evidence="rydberg"]')).toContainText('本站仅在 |B| ≤ 5 G 显示里德堡线性频移');
  await expect(tool.locator('[data-zeeman-level="yb171-6s100s-f12"] [data-field-evidence="rydberg"]')).toContainText('n=100 F=1/2 的 1% 抗磁判据估计约 0.237 G，而本站显示上限为 5 G');
});

test('lifetime changes the decay evidence independently of the driven upper state and marks invalid parameters', async ({page}) => {
  await page.goto(selectedUrl('secLifetimeTool'));
  const tool = page.locator('#secLifetimeTool');
  await page.locator('#toolsTransition').selectOption('T5');
  await page.locator('#toolsChannel').selectOption('0.5|0.5|1.5|1.5|1');
  const scattering = tool.locator('[data-scattering-rate]');
  const rate = await scattering.getAttribute('data-scattering-rate');
  const evidence = tool.getByText('寿命与分支的来源和条件', {exact:true});
  await evidence.click();
  await expect(tool.locator('[data-decay-branch="3d1-3p0"]')).toBeVisible();
  await page.getByLabel('查看能级').selectOption({index:1});
  await expect(tool.locator('[data-lifetime-ns]')).not.toHaveAttribute('data-lifetime-ns', '332');
  await expect(tool.locator('[data-decay-branch="3d1-3p0"]')).toHaveCount(0);
  await expect(scattering).toHaveAttribute('data-scattering-rate', rate);
  const saturation = tool.locator('#lifetimeSaturation');
  await saturation.fill('-1');
  await expect(saturation).toHaveAttribute('aria-invalid','true');
  await expect(tool.locator('#lifetimeInputFeedback')).toBeVisible();
  await expect(scattering).toHaveAttribute('data-scattering-rate','');
});

test('polarizability keeps invalid frequency feedback local and can bring a valid workpoint into the CSV scan', async ({page, context}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text => { window.polarizabilityLink = text; }}});
  });
  await page.goto(selectedUrl('secPolarizabilityTool'));
  const tool = page.locator('#secPolarizabilityTool');
  const frequency = tool.locator('#polarizabilityFrequency');
  await frequency.fill('-1');
  await expect(frequency).toHaveAttribute('aria-invalid', 'true');
  await expect(tool.locator('#polarizabilityWavelength')).toHaveValue('');
  await tool.locator('#polarizabilityIntensity').fill('2');
  await expect(frequency).toHaveValue('-1');
  await tool.locator('#polarizabilityWavelength').fill('1000');
  await expect(frequency).not.toHaveAttribute('aria-invalid','true');
  await tool.getByRole('button', {name:'将当前波长纳入扫描'}).click();
  await expect(tool.locator('.polarizability-workpoint')).toHaveCount(2);
  const [download] = await Promise.all([page.waitForEvent('download'), tool.getByRole('button', {name:/导出 CSV：¹S₀/}).click()]);
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv).toContain('"T3","workpoint","unknown",1000,');
  await tool.locator('[data-parameter="scanMinNm"]').fill('1');
  await page.locator('#toolsTransition').selectOption('T2');
  await tool.getByRole('button', {name:'分享计算工作点'}).click();
  const shared = new URL(await page.evaluate(() => window.polarizabilityLink));
  expect(JSON.parse(shared.searchParams.get('calculation')).parameters).toMatchObject({scanMinNm:420, scanMaxNm:820});
});

test('Rydberg workpoints only save available tiers and export the corresponding potential grid', async ({page, context}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text => { window.interactionLink = text; }}});
  });
  await page.goto('./#secRydbergInteraction');
  const tool = page.locator('#secRydbergInteraction');
  const transition = page.locator('#toolsTransition');
  await transition.selectOption('NS-73-F32');
  await tool.getByLabel('对角化网格').selectOption('extended');
  const [download] = await Promise.all([page.waitForEvent('download'), tool.getByRole('button', {name:/导出 CSV：对态频移/}).click()]);
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv).toContain('"NS-73-F32","RydCalc 对角化 · 73S 扩展档 L ≤ 4","grid",');
  await transition.selectOption('NS-65-F32');
  await tool.getByRole('button',{name:'分享计算工作点'}).click();
  const url = new URL(await page.evaluate(() => window.interactionLink));
  const parameters = JSON.parse(url.searchParams.get('calculation')).parameters;
  expect(parameters).not.toHaveProperty('potentialTier');
});

test('four calculation tools keep their cards, formula navigation and record actions within the viewport', async ({page}) => {
  for (const [id, wiki] of [['secZeeman','wikiGyromagnetic'], ['secLifetimeTool','wikiScattering'], ['secPolarizabilityTool','wikiPolarizability'], ['secRydbergInteraction','wikiBlockade']]) {
    await page.goto(selectedUrl(id));
    const tool = page.locator(`#${id}`);
    const grid = id === 'secZeeman' ? '.zeeman-channel-result' : '.tool-parameter-grid';
    await expect(tool.locator(grid)).toBeVisible();
    const layout = await tool.locator(grid).evaluate(node => ({
      documentWidth: document.documentElement.scrollWidth, viewport: innerWidth,
      columns: getComputedStyle(node).gridTemplateColumns.split(' ').length,
    }));
    expect(layout.documentWidth).toBe(layout.viewport);
    expect(layout.columns).toBe(layout.viewport <= 1024 ? 1 : 2);
    await expect(tool.locator('[data-tool-records] .calculation-toolbar > :is(button, details)')).toHaveCount(4);
    await tool.getByRole('button', {name:'计算公式 ⓘ'}).click();
    await expect(tool.locator(`dialog a[href="#${wiki}"]`)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tool.getByRole('dialog')).toBeHidden();
  }
});
