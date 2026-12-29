import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const archived = JSON.parse(readFileSync(new URL('../../data/literature/rydcalc-c6/rydberg-c6.json', import.meta.url)));
const pairPotential = JSON.parse(readFileSync(new URL(
  '../../data/literature/rydcalc-c6/73s-f32-pair-potential.json', import.meta.url)));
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
  await expect(tool.locator('[data-rydberg-unavailable]')).toContainText('未收录');
  await expect(coefficient).toHaveCount(0);
  for (const id of ['NS-50-F12', 'NS-65-F32', 'NS-73-F32']) {
    const row = archived.states.find(state => state.id === id);
    await selection.selectOption(id);
    await expect(coefficient).toHaveAttribute('data-rydberg-c6', String(row.c6_GHz_um6));
    await expect(coefficient).toContainText('GHz·µm⁶');
    await expect(tool.locator('[data-rydberg-rc]')).toHaveAttribute('data-rydberg-rc', String(row.rc_um));
    await expect(tool.locator('[data-rydberg-convergence]')).toContainText(row.convergenceFlag ? '收敛不佳' : '通过截断收敛检查');
  }
  await tool.locator('#rydbergPairDistance').fill('1');
  await tool.locator('#rydbergPairRabi').fill('1000');
  for (const item of ['distance', 'blockade']) {
    await expect(tool.locator(`[data-rydberg-warning="${item}"]`)).toHaveText('此距离下 C₆/R⁶ 近似不适用');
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

test('F=3/2 从 1.5 Rc 起警告，73S 细档对态曲线逐点匹配归档', async ({ page }) => {
  const tool = await openTool(page);
  const selection = page.locator('#toolsTransition');
  const distance = tool.locator('#rydbergPairDistance');
  const rabi = tool.locator('#rydbergPairRabi');
  const distanceWarning = tool.locator('[data-rydberg-warning="distance"]');
  const blockadeWarning = tool.locator('[data-rydberg-warning="blockade"]');
  const row = archived.states.find(state => state.id === 'NS-73-F32');
  await selection.selectOption(row.id);
  await distance.fill(String(1.49 * row.rc_um));
  await rabi.fill(String(Math.abs(row.c6_GHz_um6) * 1000 / (1.3 * row.rc_um) ** 6));
  await expect(distanceWarning).toHaveAttribute('data-warning-level', 'caution');
  await expect(blockadeWarning).toHaveAttribute('data-warning-level', 'caution');
  await expect(tool.locator('[data-rydberg-caution-band]')).toBeVisible();
  await expect(tool.locator('[data-rydberg-validity]')).toContainText('处已超过 10%');
  await distance.fill(String(1.5 * row.rc_um));
  await expect(distanceWarning).toHaveCount(0);
  await distance.fill('5');
  await expect(distanceWarning).toHaveAttribute('data-warning-level', 'invalid');

  await expect(tool.getByText('对态势能曲线（RydCalc 对角化，S/P/D 通道）', { exact: true })).toBeVisible();
  const points = tool.locator('[data-rydberg-pair-point]');
  await expect(points).toHaveCount(71);
  expect(await points.evaluateAll(elements => elements.map(node => ({
    distance: Number(node.dataset.rydbergPairPoint), shift: Number(node.dataset.shiftMhz),
    overlap: Number(node.dataset.targetOverlap), low: node.hasAttribute('data-low-overlap'), shape: node.localName,
  })))).toEqual(pairPotential.tiers.at(-1).points.map(point => ({
    distance: point.R_um, shift: point.V_over_h_MHz, overlap: point.targetOverlap, low: point.belowHalf,
    shape: point.belowHalf ? 'path' : 'circle',
  })));
  await expect(tool.locator('[data-rydberg-pair-comparison]')).toContainText('−64.6 MHz，C₆/(hR⁶) = +11053 MHz');
  await expect(tool.getByText('高角动量通道尚未做收敛检查。', { exact: false })).toContainText('5.45%');

  const f12 = archived.states.find(state => state.id === 'NS-73-F12');
  await selection.selectOption(f12.id);
  await distance.fill(String(1.2 * f12.rc_um));
  await expect(distanceWarning).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-caution-band]')).toHaveCount(0);
  await expect(points).toHaveCount(0);
  await expect(tool.locator('[data-rydberg-validity]')).toContainText('尚未做对角化验证');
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
  await tool.getByRole('button', { name: '复制数据引用' }).click();
  await expect(tool.locator('[data-tool-status]')).toHaveText('已复制数据引用。');
  const citation = await page.evaluate(() => window.copiedText);
  expect(citation).toContain(archived.rydcalcCommit);
  expect(citation).toContain('本项目计算（RydCalc）');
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
  await tool.getByRole('button', { name: '复制工作点链接' }).click();
  const copiedLink = await page.evaluate(() => window.copiedText);
  const other = await context.newPage();
  await other.goto(copiedLink);
  await expect(other.locator('#toolsTransition')).toHaveValue('NS-65-F32');
  await expect(other.locator('#rydbergPairDistance')).toHaveValue('30');
  await expect(other.locator('#rydbergPairRabi')).toHaveValue('');
  await expect(other.locator(`${toolHash} [data-rydberg-c6]`)).toBeVisible();
});
