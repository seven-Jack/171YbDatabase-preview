import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const archived = JSON.parse(readFileSync(new URL('../../../references/calculations/rydcalc-c6/rydberg-c6.json', import.meta.url)));
const fine = JSON.parse(readFileSync(new URL(
  '../../../references/calculations/rydcalc-c6/rydberg-pair-potentials-f32-fine.json', import.meta.url)));
const extended = JSON.parse(readFileSync(new URL(
  '../../../references/calculations/rydcalc-c6/73s-f32-full-grid.json', import.meta.url)));
const toolHash = '#secRydbergInteraction';
const route = (page, hash) => page.evaluate(fragment => { location.hash = fragment; }, hash);

async function openTool(page) {
  await page.goto(`./${toolHash}`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  return page.locator(toolHash);
}

test('里德堡相互作用核对三个归档系数，并给出距离、阻塞半径和收敛标记', async ({ page }) => {
  const tool = await openTool(page);
  const selection = page.locator('#toolsTransition');
  const coefficient = tool.locator('[data-rydberg-c6]');
  await expect(tool.locator('[data-rydberg-unavailable]')).toContainText('不适用');
  await expect(coefficient).toHaveCount(0);
  for (const id of ['NS-50-F12', 'NS-65-F32', 'NS-73-F32']) {
    const row = archived.states.find(state => state.id === id);
    await selection.selectOption(id);
    await expect(coefficient).toHaveAttribute('data-rydberg-c6', String(row.c6_GHz_um6));
    await expect(coefficient).toContainText('GHz·µm⁶');
    await expect(tool.locator('[data-rydberg-rc]')).toHaveAttribute('data-rydberg-rc', String(row.rc_um));
    await expect(tool.locator('[data-rydberg-convergence]')).toContainText(row.convergenceFlag ? '收敛不佳' : '通过截断收敛检查');
  }
  await tool.locator('#rydbergPairDistance').fill('5');
  await tool.locator('#rydbergPairRabi').fill('1000');
  for (const item of ['distance', 'blockade']) {
    await expect(tool.locator(`[data-rydberg-warning="${item}"]`)).toHaveAttribute('data-warning-level', 'invalid');
    await expect(tool.locator(`[data-rydberg-warning="${item}"]`)).toContainText('低于 R_c');
    await expect(tool.locator(`[data-rydberg-marker="${item}"]`)).toBeVisible();
  }
  await expect(tool.locator('[data-rydberg-invalid-band]')).toBeVisible();
  await tool.locator('#rydbergPairDistance').fill('50');
  await expect(tool.locator('[data-rydberg-warning="distance"]')).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-warning="blockade"]')).toBeVisible();
  const missingPotential = tool.locator('[data-pair-potential-missing]');
  await expect(missingPotential).toBeHidden();
  await selection.selectOption('NS-81-F32');
  await expect(tool.locator('[data-rydberg-unavailable]')).toContainText('未收录');
  await expect(coefficient).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-invalid-band]')).toHaveCount(0);
  await expect(missingPotential).toBeVisible();
  await expect(missingPotential).toContainText('对态势能曲线尚未收录');
});

async function expectArchivedCurve(tool, curve) {
  const points = tool.locator('[data-rydberg-pair-point]');
  await expect(points).toHaveCount(curve.points.length);
  expect(await points.evaluateAll(elements => elements.map(node => ({
    distance: Number(node.dataset.rydbergPairPoint), shift: Number(node.dataset.shiftMhz),
    overlap: Number(node.dataset.targetOverlap), low: node.hasAttribute('data-low-overlap'), shape: node.localName,
  })))).toEqual(curve.points.map(point => ({
    distance: point.R_um, shift: point.V_over_h_MHz, overlap: point.targetOverlap, low: point.belowHalf,
    shape: point.belowHalf ? 'path' : 'circle',
  })));
}

test('三个 F=3/2 态的细档曲线和 73S 扩展档逐点匹配归档', async ({ page }) => {
  const tool = await openTool(page);
  const selection = page.locator('#toolsTransition');
  const tier = tool.getByLabel('对角化网格');
  for (const id of ['NS-50-F32', 'NS-65-F32', 'NS-73-F32']) {
    await selection.selectOption(id);
    await expectArchivedCurve(tool, fine.states.find(state => state.stateId === id));
    if (id === 'NS-73-F32') await expect(tier).toBeVisible();
    else await expect(tier).toBeHidden();
  }
  await expect(tool.getByText('RydCalc 对角化 · 细档 L ≤ 2', { exact: true })).toBeVisible();
  await tier.selectOption('extended');
  await expectArchivedCurve(tool, extended);
  await expect(tool.getByText('RydCalc 对角化 · 73S 扩展档 L ≤ 4', { exact: true })).toBeVisible();
  await expect(tool.locator('[data-rydberg-r10]')).toHaveAttribute('data-rydberg-r10', String(extended.tenPercentDeviationCrossing.linearEstimate_um));
  await expect(tool.locator('[data-rydberg-r10]')).toHaveText('46.93 µm');
  await expect(tool.locator('[data-rydberg-r10] + dd')).toHaveText('扩展档对角化网格');
  await tier.selectOption('fine');
  await expectArchivedCurve(tool, fine.states.find(state => state.stateId === 'NS-73-F32'));
});

test('R_10% 使用所选档的计算结果，78S 显示未跨过阈值，F=1/2 维持原警告', async ({ page }) => {
  const tool = await openTool(page);
  const selection = page.locator('#toolsTransition');
  const distance = tool.locator('#rydbergPairDistance');
  const rabi = tool.locator('#rydbergPairRabi');
  const distanceWarning = tool.locator('[data-rydberg-warning="distance"]');
  const blockadeWarning = tool.locator('[data-rydberg-warning="blockade"]');
  const row = archived.states.find(state => state.id === 'NS-73-F32');
  const threshold = fine.states.find(state => state.stateId === row.id).tenPercentDeviationCrossing.linearEstimate_um;
  await selection.selectOption(row.id);
  await distance.fill(String(threshold - 0.1));
  await rabi.fill(String(Math.abs(row.c6_GHz_um6) * 1000 / (1.3 * row.rc_um) ** 6));
  await expect(distanceWarning).toHaveAttribute('data-warning-level', 'caution');
  await expect(distanceWarning).toHaveText('C₆/R⁶ 偏差超过 10%，请以对态势能曲线为准');
  await expect(blockadeWarning).toHaveAttribute('data-warning-level', 'caution');
  await expect(tool.locator('[data-rydberg-caution-band]')).toBeVisible();
  await expect(tool.locator('[data-rydberg-r10]')).toHaveAttribute('data-rydberg-r10', String(threshold));
  await distance.fill(String(threshold));
  await expect(distanceWarning).toHaveCount(0);
  const extendedThreshold = extended.tenPercentDeviationCrossing.linearEstimate_um;
  await distance.fill(String((threshold + extendedThreshold) / 2));
  await expect(distanceWarning).toHaveCount(1);
  await tool.getByLabel('对角化网格').selectOption('extended');
  await expect(distanceWarning).toHaveCount(0);
  await distance.fill('5');
  await expect(distanceWarning).toHaveAttribute('data-warning-level', 'invalid');

  await selection.selectOption('NS-78-F32');
  await distance.fill('250');
  await expect(tool.locator('[data-rydberg-r10]')).toHaveAttribute('data-rydberg-r10', '');
  await expect(tool.locator('[data-rydberg-validity]')).toHaveText('到 250 µm 仍偏差 14.8%，C₆ 近似在整个范围内不可靠');
  await expect(distanceWarning).toHaveAttribute('data-warning-level', 'caution');
  await distance.fill('250.01');
  await expect(distanceWarning).toHaveText('超出对态势能网格，未与对角化结果比较');
  const f12 = archived.states.find(state => state.id === 'NS-73-F12');
  await selection.selectOption(f12.id);
  await distance.fill(String(1.2 * f12.rc_um));
  await expect(distanceWarning).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-caution-band]')).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-pair-point]')).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-validity]')).toContainText('尚未做对角化验证');
  await distance.fill(String(0.9 * f12.rc_um));
  await expect(distanceWarning).toHaveText('此距离下 C₆/R⁶ 近似不适用');
});

test('对角化结果插值并给出阻塞半径，低重叠网格点有读数和态混合提示', async ({ page }) => {
  const tool = await openTool(page);
  const curve = fine.states.find(state => state.stateId === 'NS-73-F32');
  const point = distance => curve.points.find(item => item.R_um === distance);
  await page.locator('#toolsTransition').selectOption(curve.stateId);
  const distance = tool.locator('#rydbergPairDistance');
  const shift = tool.locator('[data-rydberg-pair-shift]');
  await distance.fill('5.5');
  await expect(tool.locator('[data-rydberg-pair-sample]')).toHaveText('线性插值');
  const expected = (point(5).V_over_h_MHz + point(6).V_over_h_MHz) / 2;
  expect(Number(await shift.getAttribute('data-rydberg-pair-shift'))).toBeCloseTo(expected, 12);
  await tool.locator('#rydbergPairRabi').fill(String((point(44).V_over_h_MHz + point(45).V_over_h_MHz) / 2));
  const radius = tool.locator('[data-rydberg-pair-blockade]');
  await expect(radius).toContainText('44.5 µm');
  await expect(tool.locator('[data-rydberg-blockade]')).toContainText('µm');
  await expect(tool.locator('[data-rydberg-marker="pair-blockade"]')).toBeVisible();

  await distance.fill('16.25');
  await expect(tool.locator('[data-rydberg-mixing]')).toHaveText('此处有态混合或避免交叉');
  const diamond = tool.locator('path[data-rydberg-pair-point="16"][data-low-overlap]');
  await expect(diamond).toBeVisible();
  await expect(diamond).toHaveAttribute('data-target-overlap', String(point(16).targetOverlap));
  await expect(diamond.locator('title')).toContainText('平方重叠');
  await distance.fill('16');
  await expect(tool.locator('[data-rydberg-pair-sample]')).toHaveText('计算网格点');
  await expect(shift).toHaveAttribute('data-rydberg-pair-shift', String(point(16).V_over_h_MHz));
  await distance.fill('251');
  await expect(shift).toHaveText('—');
  await expect(tool.locator('[data-rydberg-pair-sample]')).toHaveText('计算网格为 2–250 µm');
});

test('图谱与里德堡相互作用工具双向同步 nS 与超精细分支', async ({ page }) => {
  await page.goto('./#rydbergSelection');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  const n = page.locator('#rydbergN');
  await n.fill('73');
  await n.press('Tab');
  await route(page, toolHash);
  const selection = page.locator('#toolsTransition');
  await expect(selection).toHaveValue('NS-73-F32');
  await expect(page.locator(`${toolHash} [data-rydberg-c6]`)).toBeVisible();
  await expect(page.locator(`${toolHash} [data-rydberg-pair-point]`)).toHaveCount(71);
  await selection.selectOption('NS-54-F12');
  await route(page, '#rydbergSelection');
  await expect(n).toHaveValue('54');
  await expect(page.locator('#levelDiagram [data-id="NS-54-F12"]')).toHaveAttribute('aria-pressed', 'true');
});

test('里德堡工作点支持链接、引用、配置和可选 Rabi 频率的快照复现', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copiedText = text; } } });
  });
  const tool = await openTool(page);
  await page.locator('#toolsTransition').selectOption('NS-65-F32');
  const distance = tool.locator('#rydbergPairDistance');
  const rabi = tool.locator('#rydbergPairRabi');
  await distance.fill('30');
  await expect(tool.locator('[data-rydberg-c6]')).toBeVisible();
  await tool.getByText('保存记录', {exact:true}).click();
  await tool.getByRole('button', { name: '复制数据引用' }).click();
  await expect(tool.locator('[data-tool-status]')).toHaveText('已复制数据引用。');
  const citation = await page.evaluate(() => window.copiedText);
  expect(citation).toContain(archived.rydcalcCommit);
  expect(citation).toContain('本项目计算（RydCalc）');
  expect(citation).toContain('通道 D+D、P+P、S+D、S+S');
  expect(citation).toContain('截断参数 Δν 半宽 ±8 · 对态能窗半宽 ±8 GHz · L ≤ 2');
  await tool.getByText('保存记录', {exact:true}).click();
  const [download] = await Promise.all([page.waitForEvent('download'), tool.getByRole('button', { name: '导出计算配置' }).click()]);
  const saved = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(saved.parameters).toEqual({ distanceUm: 30, rabiMHz: null });
  expect(saved.snapshot.some(item => item.label === 'C₆/h')).toBe(true);
  await expect(tool.getByText('保存时的只读快照')).toBeVisible();
  await distance.fill('40');
  await rabi.fill('2');
  await tool.locator('input[type=file]').setInputFiles({
    name: 'saved.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
  });
  await expect(tool.locator('[data-tool-status]')).toHaveText('已打开保存时的快照。');
  await expect(distance).toHaveValue('40');
  await tool.getByRole('button', { name: '用当前版本重算' }).click();
  await expect(distance).toHaveValue('30');
  await expect(rabi).toHaveValue('');
  await expect(tool.locator('[data-tool-status]')).toHaveText('已使用当前版本重算。');
  await tool.getByRole('button', { name: '分享计算工作点' }).click();
  const copiedLink = await page.evaluate(() => window.copiedText);
  const other = await context.newPage();
  await other.goto(copiedLink);
  await expect(other.locator('#toolsTransition')).toHaveValue('NS-65-F32');
  await expect(other.locator('#rydbergPairDistance')).toHaveValue('30');
  await expect(other.locator('#rydbergPairRabi')).toHaveValue('');
  await expect(other.locator(`${toolHash} [data-rydberg-c6]`)).toBeVisible();

  await page.locator('#toolsTransition').selectOption('NS-73-F32');
  await tool.getByLabel('对角化网格').selectOption('extended');
  await tool.getByRole('button', { name: '分享计算工作点' }).click();
  await other.goto(await page.evaluate(() => window.copiedText));
  await expect(other.locator('#toolsTransition')).toHaveValue('NS-73-F32');
  await expect(other.locator(toolHash).getByLabel('对角化网格')).toHaveValue('extended');
  await expectArchivedCurve(other.locator(toolHash), extended);
});

test('Rabi frequency transfers only from an applicable stretched end state', async ({ page }) => {
  const selection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}${toolHash}`);
  const useRabi = page.getByRole('button', { name: '使用当前 Rabi 频率' });
  const input = page.locator('#rydbergPairRabi');
  const status = page.locator('#rydbergRabiTransferStatus');
  await useRabi.click();
  await expect(status).toContainText('已带入');
  const accepted = await input.inputValue();
  expect(Number(accepted)).toBeCloseTo(0.252196821665, 8);

  await page.locator('#toolsChannel').selectOption('0.5|0.5|0.5|-0.5|-1');
  await useRabi.click();
  await expect(status).toContainText('末态磁子态不适用');
  await expect(input).toHaveValue(accepted);

  await page.locator('#toolsTransition').selectOption('T2');
  await useRabi.click();
  await expect(status).toContainText('末态与归档的 nS 对态不一致');
  await expect(input).toHaveValue(accepted);
});

test('paired workpoint and Rabi transfer preserve actual readings across display units', async ({page}) => {
  const tool = await openTool(page);
  await page.locator('#toolsTransition').selectOption('NS-65-F32');
  await page.locator('#toolsChannel').selectOption('0.5|0.5|1.5|1.5|1');
  const distance = tool.locator('#rydbergPairDistance');
  const frequency = tool.locator('#rydbergPairRabi');
  await distance.fill('20.5');
  const paired = tool.locator('[data-rydberg-pair-shift]');
  await expect(paired).toHaveText('−0.0947312 MHz');
  const shift = await paired.getAttribute('data-rydberg-pair-shift');
  await expect(tool.locator('[data-rydberg-pair-workpoint]')).toHaveAttribute('data-rydberg-pair-workpoint', shift);
  await tool.getByLabel('原子间距单位').selectOption('nm');
  await expect(distance).toHaveValue('20500');
  await expect(paired).toHaveAttribute('data-rydberg-pair-shift', shift);
  await tool.getByLabel('Rabi 频率单位').selectOption('kHz');
  await tool.getByRole('button', {name:'使用当前 Rabi 频率'}).click();
  await expect(tool.locator('#rydbergRabiTransferStatus')).toContainText('已带入');
  expect(Number(await frequency.inputValue())).toBeCloseTo(309.302, 3);
  await frequency.fill('10');
  await expect(tool.locator('#rydbergRabiTransferStatus')).toBeHidden();
  await expect(tool.locator('[data-rydberg-blockade]')).toHaveText('29.964 µm');
  await expect(tool.locator('[data-rydberg-pair-blockade]')).toHaveText('29.9462 µm');
  await distance.fill('1e300');
  await expect(tool.locator('[data-rydberg-shift]')).toHaveText('超出数值范围');
  await expect(tool.locator('[data-rydberg-blockade]')).toHaveText('29.964 µm');
  await expect(tool.locator('[data-rydberg-scan-status]')).toContainText('超出对态势能网格');
});
