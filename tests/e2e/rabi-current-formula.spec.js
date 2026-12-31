import { test, expect } from '@playwright/test';
import { chooseRabiChannel, goRabiPage, openRabiEvidence, openRabiRecords, openRabiSources, rabiDirection } from './docs-sidebar.js';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
const t2Selection = ['T2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const t3PiSelection = ['T3', 0.5, 0.5, 'pi', '0.5|0.5|0.5|0.5|0', null];
const symbols = ['Ω', 'Ω/(2π)', 'w₀', '|d_eff|', 'h', 'π', 'c', 'ε₀', 'P_q', 'q'];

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

async function formulaText(page) {
  return page.locator('#rabiCurrentFormula [data-unified-formula] .rabi-unified-formula-equation').textContent();
}

test('three directions render the same unified formula with highlight, substitution and complete symbol legend', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSelection(page, nsSelection);
  const details = await openFormula(page);
  await expect(details.locator(':scope > summary .rabi-current-formula-title')).toHaveText('计算公式');
  await expect(details.locator(':scope > summary')).not.toContainText('本次计算公式');
  await expect(details.locator(':scope > summary .rabi-current-formula-toggle')).toBeVisible();
  const result = page.locator('#rabiResult');
  await expect(result.locator(':scope > strong')).toBeVisible();
  await expect(result.locator(':scope > .result-derived')).toBeVisible();
  await expect(result.locator(':scope > .result-context .result-dipole-line')).toBeVisible();
  await expect(details.locator('.result-derived, .result-dipole-line')).toHaveCount(0);
  await expect(details).toHaveAttribute('data-direction', 'rabi');
  await expect(details).toHaveAttribute('data-status', 'valid');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveCount(0);
  await expect(details).not.toContainText(/正算|反算/);
  const body = details.locator('.rabi-current-formula-body');
  const unifiedText = await formulaText(page);
  await expect(body.locator('[data-unified-formula="rabi"]')).toBeVisible();
  await expect(body.locator('[data-unified-formula="rabi"] .rabi-unified-formula-equation')).toBeVisible();
  await expect(body.locator('[data-unified-formula="rabi"] .rabi-math-frac')).toHaveCount(2);
  await expect(body.locator('[data-unified-formula="rabi"] .rabi-math-sqrt')).toHaveCount(2);
  await expect(body.locator('[data-unified-formula] [data-highlight]')).toHaveCount(1);
  await expect(body.locator('[data-unified-formula] [data-highlight="rabi"]')).toContainText('Ω');
  await expect(body.locator('[data-formula-part]')).toHaveCount(0);
  await expect(body.locator('[data-normalized-values]')).toContainText('Pq = 1 mW');
  await expect(body.locator('[data-normalized-values]')).toContainText('w0 = 50 µm');
  await expect(body.locator('[data-normalized-values]')).toContainText('252.197 kHz');
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('252.197 kHz');
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('1 mW');
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('50 µm');
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('本次待求量：Ω/(2π) = 252.197 kHz');
  await expect(body.locator('[data-formula-conversions]')).toHaveCount(0);

  const legend = body.locator('[data-formula-symbols]');
  await expect(legend.getByRole('heading', { name: '符号说明' })).toBeVisible();
  await expect(legend.locator('[data-symbol]')).toHaveCount(10);
  for (const symbol of symbols) await expect(legend.locator(`[data-symbol="${symbol}"]`)).toHaveCount(1);
  await expect(legend.locator('[data-formula-scope]')).toContainText('高斯光束中心');
  await expect(legend.locator('[data-formula-scope]')).toContainText('磁子态通道');
  await expect(legend.locator('[data-explanation="pi-time"]')).toContainText('1.98258 µs');
  await expect(legend.locator('[data-explanation="pi-time"]')).toContainText('恒定共振驱动');
  await expect(legend.locator('[data-explanation="intensity"]')).toContainText('25.4648 W/cm²');
  await expect(legend.locator('[data-explanation="intensity"]')).toContainText('高斯束心');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('F 级约化矩阵元');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('ea₀ 为电偶极矩原子单位');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('符号和数值随所选通道变化');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveCount(0);
  await expect(details).not.toContainText(/正算|反算/);
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-unified-formula] [data-highlight]')).toHaveCount(1);
  await expect(body.locator('[data-unified-formula] [data-highlight="power"]')).toContainText('P');
  await expect(body.locator('[data-formula-substitution="power"]')).toContainText('本次待求量：Pq = 1 mW');
  await expect(body.locator('[data-formula-substitution="power"]')).not.toContainText('1000 µW');
  await expect(page.locator('#rabiResult strong')).toHaveText('1 mW');
  await expect(body.locator('[data-formula-symbols]')).toBeVisible();

  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveCount(0);
  await expect(details).not.toContainText(/正算|反算/);
  await expect(body.locator('[data-unified-formula="waist"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-unified-formula] [data-highlight]')).toHaveCount(1);
  await expect(body.locator('[data-unified-formula] [data-highlight="waist"]')).toContainText('w');
  await expect(body.locator('[data-formula-substitution="waist"]')).toContainText('本次待求量：w0 = 50 µm');
  await expect(page.locator('#rabiResult strong')).toHaveText('50 µm');

  await rabiDirection(page, 'rabi').check();
  await expect(details).toHaveAttribute('data-direction', 'rabi');
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('252.197 kHz');

  await page.locator('#rabiFormulaOpen').click();
  await expect(page.locator('#rabiFormulaDialog')).toBeVisible();
  await expect(page.locator('#rabiFormulaDialog [data-rabi-variable="rabi"]')).toHaveText('252.197 kHz');
  await page.locator('#rabiFormulaClose').click();
  const definitions = await openDefinitions(page);
  await expect(definitions.locator('.beam-input-equations > span')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('40 mW upstream total, 32 mW atoms total and 16 mW component round-trip through one formula and conversion notes', async ({ page }) => {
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
  const unifiedText = await formulaText(page);
  await expect(body.locator('[data-unified-formula="rabi"] [data-highlight="rabi"]')).toBeVisible();
  await expect(body.locator('[data-normalized-values]')).toContainText('Pq = 16 mW');
  await expect(body.locator('[data-normalized-values]')).toContainText('w0 = 40 µm');
  await expect(body.locator('[data-normalized-values]')).toContainText('1.26098 MHz');
  await expect(body.locator('[data-normalized-values]')).toContainText('0.00142293 ea₀');
  await expect(body.locator('[data-formula-substitution="rabi"]')).toContainText('1.26098 MHz');
  await expect(body.locator('[data-conversion="power"]')).toContainText('Pq = Pin · η · fq = 40 mW × 0.8 × 0.5 = 16 mW');
  await expect(body.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="power"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('40 mW');
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-formula-substitution="power"]')).toContainText('本次待求量：Pq = 16 mW');
  await expect(body.locator('[data-conversion="power"]')).toContainText('Pin = Pq / (η fq) = 16 mW / (0.8 × 0.5) = 40 mW');
  await expect(body.locator('[data-conversion="power"]')).toContainText('只有入射总功率同时除 η fq');
  await expect(body.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(page.locator('#rabiResult strong')).toHaveText('32 mW');
  await expect(body.locator('[data-conversion="power"]')).toContainText('Patoms = Pq / fq = 16 mW / 0.5 = 32 mW');
  await expect(body.locator('[data-conversion="power"]')).not.toContainText('η f');

  await page.locator('#beamPowerBasis').selectOption('component');
  await expect(page.locator('#rabiResult strong')).toHaveText('16 mW');
  await expect(body.locator('[data-conversion="power"]')).toHaveCount(0);
  await expect(body.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await rabiDirection(page, 'waist').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="waist"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('80 µm');
  await expect(body.locator('[data-unified-formula="waist"] [data-highlight="waist"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-formula-substitution="waist"]')).toContainText('本次待求量：w0 = 40 µm');
  await expect(body.locator('[data-conversion="size"]')).toContainText('D = 2w0 = 2 × 40 µm = 80 µm');

  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await expect(page.locator('#rabiResult strong')).toHaveText('80 µm');
  await expect(body.locator('[data-conversion="power"]')).toContainText('Pq = Patoms · fq = 32 mW × 0.5 = 16 mW');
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
  await expect(details.locator('[data-unified-formula="rabi"]')).toBeVisible();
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
  await expect(details.locator('[data-unified-formula="power"]')).toBeVisible();
  await expect(page.locator('#rpCalcP')).toHaveValue('0');

  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('');
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('当前输入无有效解');
  await expect(details).toContainText('透过率');
});

test('result-card source links and summaries move to the bottom source area while evidence and applicability stay accessible', async ({ page }) => {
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
  await expect(result.locator('.result-evidence, .result-validation, a[href="#selectedSource"], a[href="#evidenceReview"]')).toHaveCount(0);
  await expect(page.locator('#currentContext a[href="#selectedSource"]')).toHaveCount(0);

  const source = await openRabiSources(page);
  await expect(source).toContainText('0.5398 ea₀');
  await expect(source).toContainText('J 级约化量');
  await expect(source).toContainText('Kroeze');
  await expect(source).toContainText('表 10');
  const review = await openRabiEvidence(page);
  await expect(page.getByTestId('evidence-row-source')).toHaveAttribute('data-evidence-status', 'checked');
  await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');
  await expect(review).toContainText('文献理论基准相容');
  await expect(review).toContainText('未独立实验验证');
  await page.getByTestId('evidence-comparison').locator(':scope > summary').click();
  await expect(page.getByTestId('evidence-comparison')).toContainText('5.523675 MHz');

  await openSelection(page, nsSelection);
  await expect(page.locator('#rabiResult .result-evidence, #rabiResult a[href="#selectedSource"]')).toHaveCount(0);
  const r017Source = await openRabiSources(page);
  await expect(r017Source.locator('a[href*="/Calculation/"]')).toHaveCount(0);
  await expect(page.locator('#rabiResult')).not.toContainText('delivery_20261111T085031Z');
  await expect(r017Source).toContainText('需要 Calculation 仓库的授权访问');
});

test('the formula starts open, shows a stateful toggle and keeps manual collapse across direction and parameter changes', async ({ page, hasTouch }) => {
  await openSelection(page, nsSelection);
  const details = page.locator('#rabiCurrentFormula');
  const summary = details.locator(':scope > summary');
  const toggle = summary.locator('.rabi-current-formula-toggle');
  const toggleOpen = toggle.locator('.rabi-current-formula-toggle-open');
  const toggleClosed = toggle.locator('.rabi-current-formula-toggle-closed');
  const result = page.locator('#rabiResult');
  const toggleByUser = async key => {
    if (hasTouch) await summary.tap();
    else { await summary.focus(); await page.keyboard.press(key); }
  };
  await expect(details).toHaveAttribute('open', '');
  await expect(summary.locator('.rabi-current-formula-title')).toHaveText('计算公式');
  await expect(toggle).toBeVisible();
  await expect(toggleOpen).toBeVisible();
  await expect(toggleClosed).toBeHidden();
  await expect(details.locator('[data-unified-formula="rabi"]')).toBeVisible();
  await expect(result.locator(':scope > strong')).toBeVisible();
  await expect(result.locator(':scope > .result-derived')).toBeVisible();
  await expect(result.locator(':scope > .result-context .result-dipole-line')).toBeVisible();

  await toggleByUser('Enter');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(toggleOpen).toBeHidden();
  await expect(toggleClosed).toBeVisible();
  await expect(details.locator('[data-unified-formula="rabi"]')).toBeHidden();
  await expect(result.locator(':scope > strong')).toBeVisible();
  await expect(result.locator(':scope > .result-derived')).toBeVisible();
  await expect(result.locator(':scope > .result-context .result-dipole-line')).toBeVisible();

  await page.locator('#rpCalcP').fill('2');
  await expect(result.locator('strong')).not.toHaveText('252.197 kHz');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(toggleClosed).toBeVisible();
  await expect(details.locator('[data-unified-formula="rabi"]')).toBeHidden();
  await expect(details.locator('[data-normalized-values]')).toContainText('Pq = 2 mW');
  await expect(details.locator('[data-formula-substitution="rabi"]')).toContainText('2 mW');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(details.locator('[data-unified-formula="power"]')).toBeHidden();
  await toggleByUser('Space');
  await expect(details).toHaveAttribute('open', '');
  await expect(toggleOpen).toBeVisible();
  await expect(toggleClosed).toBeHidden();
  await expect(details.locator('[data-unified-formula="power"]')).toBeVisible();
  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('[data-unified-formula="waist"]')).toBeVisible();
  await expect(details.locator('[data-formula-symbols]')).toBeVisible();

  await rabiDirection(page, 'rabi').check();
  await page.locator('#rpCalcP').fill('1.23456789012345');
  const overflow = await page.evaluate(() => {
    const body = document.querySelector('#rabiCurrentFormula [data-rabi-current-formula-body]');
    const card = document.getElementById('rabiResult');
    const math = document.querySelector('#rabiCurrentFormula [data-unified-formula]');
    const blocks = [...document.querySelectorAll('#rabiCurrentFormula [data-formula-block], #rabiCurrentFormula [data-formula-symbols]')];
    return {
      document: document.documentElement.scrollWidth - window.innerWidth,
      body: body.scrollWidth - body.clientWidth,
      card: card.scrollWidth - card.clientWidth,
      math: math.scrollWidth - math.clientWidth,
      blocks: blocks.map(node => node.scrollWidth - node.clientWidth),
    };
  });
  expect(overflow.document).toBeLessThanOrEqual(1);
  expect(overflow.body).toBeLessThanOrEqual(1);
  expect(overflow.card).toBeLessThanOrEqual(1);
  expect(overflow.math).toBeLessThanOrEqual(1);
  expect(overflow.blocks.every(value => value <= 1)).toBe(true);
  const summaryBox = await summary.boundingBox();
  expect(summaryBox.height).toBeGreaterThanOrEqual(hasTouch ? 44 : 36);

  await page.reload();
  await page.locator('html[data-app-ready="true"]').waitFor();
  await expect(page.locator('#rabiCurrentFormula')).toHaveAttribute('open', '');
  await expect(page.locator('#rabiCurrentFormula .rabi-current-formula-toggle-open')).toBeVisible();
  await expect(page.locator('#rabiCurrentFormula .rabi-current-formula-toggle-closed')).toBeHidden();
  await expect(page.locator('#rabiCurrentFormula [data-unified-formula="rabi"]')).toBeVisible();
  await expect(page.locator('#rabiCurrentFormula [data-formula-symbols]')).toBeVisible();
});

test('restoring a saved record updates the unified highlight, substitution and conversion notes with the restored workpoint', async ({ page }) => {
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
  await expect(details.locator('[data-unified-formula="power"] [data-highlight="power"]')).toBeVisible();
  await expect(details.locator('[data-formula-substitution="power"]')).toContainText('16 mW');
  await expect(details.locator('[data-conversion="power"]')).toContainText('40 mW');
  await expect(details.locator('[data-formula-symbols]')).toBeVisible();
});
