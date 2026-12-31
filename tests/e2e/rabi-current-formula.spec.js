import { test, expect } from '@playwright/test';
import { chooseRabiChannel, goRabiPage, openRabiRecords, rabiDirection } from './docs-sidebar.js';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
const t2Selection = ['T2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const t3PiSelection = ['T3', 0.5, 0.5, 'pi', '0.5|0.5|0.5|0.5|0', null];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

async function openFormula(page) {
  const details = page.locator('#rabiCurrentFormula');
  if (await details.getAttribute('open') === null) await details.locator(':scope > summary').click();
  return details;
}

async function openDefinitions(page) {
  const definitions = page.locator('#beamDefinitionSettings');
  if (await definitions.getAttribute('open') === null) await definitions.locator(':scope > summary').click();
  return definitions;
}

test('three directions keep the formula, substitution and explanations synchronized at one workpoint', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSelection(page, nsSelection);
  const details = await openFormula(page);
  await expect(details.locator(':scope > summary')).toContainText('本次计算公式');
  await expect(details).toHaveAttribute('data-direction', 'rabi');
  await expect(details).toHaveAttribute('data-status', 'valid');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveText('正算 · Rabi 频率');
  const forward = details.locator('.rabi-current-formula-body');
  await expect(forward.locator('[data-formula-part="power-normalization"]')).toContainText('P');
  await expect(forward.locator('[data-formula-part="intensity"]')).toContainText('I');
  await expect(forward.locator('[data-formula-part="intensity"]')).toContainText('254648 W/m²');
  await expect(forward.locator('[data-formula-part="frequency"]')).toContainText('252.197 kHz');
  await expect(forward.locator('[data-explanation="pi-time"]')).toContainText('1.98258 µs');
  await expect(forward.locator('[data-explanation="pi-time"]')).toContainText('恒定共振驱动');
  await expect(forward.locator('[data-explanation="intensity"]')).toContainText('高斯束心');
  await expect(forward.locator('[data-explanation="dipole"]')).toContainText('F 级约化矩阵元');
  await expect(forward.locator('[data-explanation="dipole"]')).toContainText('ea₀ 为电偶极矩原子单位');
  await expect(forward.locator('[data-explanation="dipole"]')).toContainText('符号和数值随所选通道变化');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveText('反算 · 驱动光功率');
  await expect(forward.locator('[data-formula-part="intensity"]')).toContainText('I');
  await expect(forward.locator('[data-formula-part="component-power"]')).toContainText(/1 mW|1000 µW/);
  await expect(forward.locator('[data-formula-part="power-conversion"]')).toContainText('P');
  await expect(forward.locator('[data-formula-part="power-conversion"]')).toContainText(/1 mW|1000 µW/);
  await expect(page.locator('#rabiResult strong')).toHaveText(/1 mW|1000 µW/);

  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveText('反算 · 束腰半径');
  await expect(forward.locator('[data-formula-part="waist"]')).toContainText('50 µm');
  await expect(forward.locator('[data-formula-part="diameter"]')).toHaveCount(0);
  await expect(page.locator('#rabiResult strong')).toHaveText('50 µm');

  await rabiDirection(page, 'rabi').check();
  await expect(details).toHaveAttribute('data-direction', 'rabi');
  await expect(forward.locator('[data-formula-part="frequency"]')).toContainText('252.197 kHz');

  await page.locator('#rabiFormulaOpen').click();
  await expect(page.locator('#rabiFormulaDialog')).toBeVisible();
  await expect(page.locator('#rabiFormulaDialog [data-rabi-variable="rabi"]')).toHaveText('252.197 kHz');
  await page.locator('#rabiFormulaClose').click();
  const definitions = await openDefinitions(page);
  await expect(definitions.locator('.beam-input-equations > span')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('40 mW upstream total, 32 mW atoms total and 16 mW component stay visible in forward and inverse formulas', async ({ page }) => {
  await openSelection(page, nsSelection);
  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#beamSizeKind').selectOption('diameter');
  await page.locator('#rpCalcP').fill('40');
  await page.locator('#rpCalcW').fill('80');
  await expect(page.locator('#rabiResult strong')).toHaveText('1.26098 MHz');
  const details = await openFormula(page);
  const body = details.locator('.rabi-current-formula-body');
  await expect(body.locator('[data-formula-part="power-normalization"]')).toContainText('40 mW × 0.8 × 0.5 = 16 mW');
  await expect(body.locator('[data-formula-part="intensity"]')).toContainText('P');
  await expect(body.locator('[data-formula-part="intensity"]')).toContainText('Pq = 16 mW');
  await expect(body.locator('[data-formula-part="intensity"]')).toContainText('w0 = 40 µm');
  await expect(body.locator('[data-formula-part="intensity"]')).toContainText('D = 2w0 = 80 µm');
  await expect(body.locator('[data-formula-part="frequency"]')).toContainText('1.26098 MHz');

  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="power"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('40 mW');
  await expect(body.locator('[data-formula-part="component-power"]')).toContainText('16 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).toContainText('η f');
  await expect(body.locator('[data-formula-part="power-conversion"]')).toContainText('16 mW / (0.8 × 0.5) = 40 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).toContainText('只有求入射总功率时才同时除 η f');

  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(page.locator('#rabiResult strong')).toHaveText('32 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).toContainText('16 mW / 0.5 = 32 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).not.toContainText('η f');

  await page.locator('#beamPowerBasis').selectOption('component');
  await expect(page.locator('#rabiResult strong')).toHaveText('16 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).toContainText('16 mW');
  await expect(body.locator('[data-formula-part="power-conversion"]')).not.toContainText('η f');

  await rabiDirection(page, 'waist').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="waist"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('80 µm');
  await expect(body.locator('[data-formula-part="waist"]')).toContainText('40 µm');
  await expect(body.locator('[data-formula-part="diameter"]')).toContainText('2 × 40 µm = 80 µm');
});

test('zero coupling, inverse no-solution and missing channel states give explicit formula feedback', async ({ page }) => {
  await openSelection(page, nsSelection.with(4, null));
  const details = page.locator('#rabiCurrentFormula');
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('尚未选择具体 mF 通道');
  await expect(page.locator('#rabiResult .result-number')).toHaveText('—');

  await openSelection(page, nsSelection.with(4, '0.5|0.5|0.5|0.5|1'));
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('无有效耦合');
  await expect(details).toContainText('ΔmF');
  await expect(page.locator('#rabiResult')).not.toContainText('Infinity');

  await openSelection(page, t3PiSelection);
  await openDefinitions(page);
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#rpCalcP').fill('2');
  await expect(page.locator('#rabiResult strong')).toHaveText('0 Hz');
  await expect(details).toHaveAttribute('data-status', 'zero-coupling');
  await expect(details).toContainText('零耦合');
  await expect(details).toContainText('不驱动');
  await expect(page.locator('#rabiResult')).not.toContainText('Infinity');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('当前输入无有效解');
  await expect(details).toContainText('任意允许的录入功率均可');
  await page.locator('#rpCalcR').fill('1');
  await expect(details).toContainText('正目标频率无解');

  await page.locator('#beamLinearOrientation').selectOption('parallel');
  await page.locator('#rpCalcR').fill('0');
  await expect(details).toHaveAttribute('data-status', 'zero-coupling');
  await expect(details).toContainText('零耦合');
  await expect(page.locator('#rpCalcP')).toHaveValue('0');

  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('');
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('当前输入无有效解');
  await expect(details).toContainText('透过率');
});

test('the exact-reading disclosure is removed while calculations, inputs and simplified evidence remain accessible', async ({ page }) => {
  await openSelection(page, t2Selection);
  const result = page.locator('#rabiResult');
  await expect(result.locator('[data-rabi-output]')).toHaveCount(0);
  await expect(result.locator('.rabi-output-field')).toHaveCount(0);
  await expect(result).not.toContainText('结果单位与精确读数');
  await expect(page.locator('#rpCalcMini .rp-calc-field:visible')).toHaveCount(2);
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="rabi"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
  await expect(page.locator('#rpCalcMini .rp-calc-unit:visible')).toHaveCount(2);
  await expect(page.locator('.rabi-output-marker')).toHaveCount(0);
  await expect(result.locator('strong')).toHaveText('55.2367 MHz');
  await page.locator('#rpCalcP').fill('2');
  await expect(result.locator('strong')).toHaveText('78.1166 MHz');
  await expect(page.locator('#rpCalcR')).toBeHidden();
  await expect(page.locator('#rabiParameters .coupling-inputs')).not.toContainText('78.1166');

  const evidence = result.locator('.result-evidence details');
  await evidence.locator('summary').click();
  await expect(evidence.locator('.result-evidence-conclusion')).toContainText('文献理论基准相容 · 未独立实验验证');
  await expect(evidence.locator('.result-evidence-limit')).toContainText('采用 0.5398 ea₀（J 级约化量）');
  await expect(evidence).not.toContainText('Kroeze v2 第 24 页表 10');
  await expect(evidence).not.toContainText('矩阵元不确定度');
  await expect(evidence).not.toContainText('工作点取高斯光束中心');
  await expect(result.getByRole('link', { name: '本跃迁数值与来源' })).toHaveAttribute('href', '#selectedSource');
  await expect(result.getByRole('link', { name: '核查记录' })).toHaveAttribute('href', '#evidenceReview');
  await result.getByRole('link', { name: '核查记录' }).click();
  const review = page.getByTestId('evidence-review');
  await review.scrollIntoViewIfNeeded();
  await expect(page.getByTestId('evidence-row-source')).toHaveAttribute('data-evidence-status', 'checked');
  await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');
  await page.getByTestId('evidence-comparison').locator(':scope > summary').click();
  await expect(page.getByTestId('evidence-comparison')).toContainText('5.523675 MHz');

  await openSelection(page, nsSelection);
  await expect(page.locator('#rabiResult .result-evidence a[href*="/Calculation/"]')).toHaveCount(0);
  await expect(page.locator('#rabiResult')).not.toContainText('delivery_20261111T085031Z');
});

test('the formula disclosure starts open, collapses manually and keeps that state across direction switches', async ({ page, hasTouch }) => {
  await openSelection(page, nsSelection);
  const details = page.locator('#rabiCurrentFormula');
  const summary = details.locator(':scope > summary');
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('[data-formula-part="frequency"]')).toBeVisible();
  if (hasTouch) await summary.tap();
  else { await summary.focus(); await page.keyboard.press('Enter'); }
  await expect(details).not.toHaveAttribute('open', '');
  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(details.locator('[data-formula-part="power-conversion"]')).toBeHidden();
  if (hasTouch) await summary.tap();
  else { await summary.focus(); await page.keyboard.press('Enter'); }
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('[data-formula-part="power-conversion"]')).toBeVisible();
  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('[data-formula-part="waist"]')).toBeVisible();

  await rabiDirection(page, 'rabi').check();
  await page.locator('#rpCalcP').fill('1.23456789012345');
  const overflow = await page.evaluate(() => {
    const body = document.querySelector('#rabiCurrentFormula [data-rabi-current-formula-body]');
    const lines = [...document.querySelectorAll('#rabiCurrentFormula .rabi-formula-line')];
    const card = document.getElementById('rabiResult');
    return {
      document: document.documentElement.scrollWidth - window.innerWidth,
      body: body.scrollWidth - body.clientWidth,
      lines: lines.map(line => line.scrollWidth - line.clientWidth),
      card: card.scrollWidth - card.clientWidth,
    };
  });
  expect(overflow.document).toBeLessThanOrEqual(1);
  expect(overflow.body).toBeLessThanOrEqual(1);
  expect(overflow.card).toBeLessThanOrEqual(1);
  expect(overflow.lines.every(value => value <= 1)).toBe(true);
  const summaryBox = await summary.boundingBox();
  expect(summaryBox.height).toBeGreaterThanOrEqual(hasTouch ? 44 : 36);

  await page.reload();
  await page.locator('html[data-app-ready="true"]').waitFor();
  await expect(page.locator('#rabiCurrentFormula')).toHaveAttribute('open', '');
  await expect(page.locator('#rabiCurrentFormula [data-formula-part="frequency"]')).toBeVisible();
});

test('restoring a saved record updates the formula direction and substitution with the restored workpoint', async ({ page }) => {
  await openSelection(page, nsSelection);
  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#rpCalcP').fill('40');
  await page.locator('#rpCalcW').fill('80');
  await rabiDirection(page, 'power').check();
  await openRabiRecords(page);
  const save = page.locator('#calculationRecordExport');
  if (await save.getAttribute('open') === null) await save.locator(':scope > summary').click();
  const pending = page.waitForEvent('download');
  await page.locator('#configExport').click();
  const download = await pending;
  const path = await download.path();
  await page.goto('./#secRabi');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await goRabiPage(page);
  await chooseRabiChannel(page);
  await page.locator('#configFile').setInputFiles(path);
  await expect(page.locator('#configStatus')).toContainText('已恢复计算配置');
  const details = await openFormula(page);
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details.locator('[data-formula-part="power-conversion"]')).toContainText('40 mW');
  await expect(details.locator('[data-formula-part="component-power"]')).toContainText('16 mW');
});
