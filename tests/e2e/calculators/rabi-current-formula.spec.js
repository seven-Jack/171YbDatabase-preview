import { test, expect } from '@playwright/test';
import { exportRabiConfig, gotoRabiRecord, openRabiEvidence, openRabiSources, rabiDirection } from '../../helpers/docs-sidebar.js';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
const t2Selection = ['T2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const t3PiSelection = ['T3', 0.5, 0.5, 'pi', '0.5|0.5|0.5|0.5|0', null];
const symbols = ['Ω', 'Ω/(2π)', 'w₀', '|d_eff|', 'h', 'π', 'c', 'ε₀', 'P_q', 'q'];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

function formulaSection(page) {
  return page.locator('#rabiCurrentFormula');
}

async function openSymbols(page) {
  const details = page.locator('#rabiFormulaSymbols');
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

test('three directions render the same always-visible formula, derived lines and collapsed symbol legend', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSelection(page, nsSelection);
  const details = formulaSection(page);
  const result = page.locator('#rabiResult');
  const symbolsDetails = page.locator('#rabiFormulaSymbols');
  const symbolsBody = symbolsDetails.locator('[data-rabi-formula-symbols-body]');
  const legend = symbolsBody.locator('[data-formula-symbols]');
  await expect(details.locator('.rabi-current-formula-heading')).toHaveText('计算公式');
  await expect(details.locator('.rabi-current-formula-heading')).toBeVisible();
  await expect(details).not.toContainText('本次计算公式');
  await expect(details.locator(':scope > summary')).toHaveCount(0);
  await expect(details.locator('.rabi-current-formula-toggle, .rabi-current-formula-chevron')).toHaveCount(0);
  await expect(result.locator(':scope > strong')).toBeVisible();
  await expect(result.locator(':scope > .result-derived')).toBeVisible();
  await expect(result.locator(':scope > .result-context .result-dipole-line')).toHaveCount(0);
  await expect(details.locator('.result-derived')).toHaveCount(0);
  await expect(details.locator(':scope > .rabi-current-formula-body .result-dipole-line')).toHaveCount(0);
  await expect(symbolsBody.locator('.result-dipole-line')).toHaveCount(1);

  const piLine = result.locator('[data-derived-line="pi-time"]');
  const intensityLine = result.locator('[data-derived-line="intensity"]');
  await expect(piLine.locator('.result-derived-label')).toHaveText('理想共振 π 时间');
  await expect(piLine.locator('[role="math"]')).toContainText('π/');
  await expect(piLine.locator('[role="math"] .rabi-math-frac')).toHaveCount(0);
  await expect(piLine.locator('sub')).toHaveText('π');
  await expect(piLine.locator('[role="math"]')).toHaveAttribute('aria-label', 't 下标 π 等于 π 除以 Ω');
  await expect(piLine.locator('[data-result-pi-time]')).toHaveText('1.98258 µs');
  await expect(piLine).toContainText('=');
  await expect(intensityLine.locator('.result-derived-label')).toHaveText('分量峰值光强');
  await expect(intensityLine.locator('[role="math"]')).toContainText('2');
  await expect(intensityLine.locator('[role="math"]')).toContainText('/(π');
  await expect(intensityLine.locator('[role="math"] .rabi-math-frac')).toHaveCount(0);
  await expect(intensityLine.locator('[role="math"] sup')).toHaveText('2');
  await expect(intensityLine.locator('[role="math"] sub')).toHaveCount(3);
  await expect(intensityLine.locator('[role="math"]')).toHaveAttribute('aria-label', 'I 下标 0,q 等于 2 P 下标 q 除以括号 π w 下标 0 的平方');
  await expect(intensityLine.locator('[data-result-intensity]')).toHaveText('25.4648 W/cm²');
  await expect(intensityLine).toContainText('=');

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
  await expect(body.locator('[data-normalized-values], [data-formula-substitution], [data-formula-conversions]')).toHaveCount(0);

  await expect(symbolsDetails).not.toHaveAttribute('open', '');
  await expect(symbolsDetails.locator(':scope > summary')).toHaveText('符号说明');
  await expect(legend).toBeHidden();
  await openSymbols(page);
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(legend).toBeVisible();
  const inputs = legend.locator('[data-formula-inputs]');
  await expect(inputs.locator('[data-normalized-values]')).toContainText('Pq = 1 mW');
  await expect(inputs.locator('[data-normalized-values]')).toContainText('w0 = 50 µm');
  await expect(inputs.locator('[data-normalized-values]')).toContainText('252.197 kHz');
  await expect(inputs.locator('[data-formula-substitution="rabi"]')).toContainText('252.197 kHz');
  await expect(inputs.locator('[data-formula-substitution="rabi"]')).toContainText('1 mW');
  await expect(inputs.locator('[data-formula-substitution="rabi"]')).toContainText('50 µm');
  await expect(inputs.locator('[data-formula-substitution="rabi"]')).toContainText('本次待求量：Ω/(2π) = 252.197 kHz');
  await expect(inputs.locator('[data-formula-conversions]')).toHaveCount(0);
  await expect(legend.locator('[data-symbol]')).toHaveCount(10);
  for (const symbol of symbols) await expect(legend.locator(`[data-symbol="${symbol}"]`)).toHaveCount(1);
  await expect(legend.locator('[data-symbol="Ω"]')).toContainText('Rabi 角频率');
  await expect(legend.locator('[data-symbol="P_q"]')).toContainText('功率');
  await expect(legend.locator('[data-symbol="w₀"]')).toContainText('半径');
  await expect(legend.locator('[data-formula-scope]')).toContainText('高斯光束中心');
  await expect(legend.locator('[data-formula-scope]')).toContainText('磁子态通道');
  await expect(legend.locator('[data-explanation="pi-time"]')).toContainText('理想共振 π 时间');
  await expect(legend.locator('[data-explanation="pi-time"]')).toContainText('π/Ω');
  await expect(legend.locator('[data-explanation="pi-time"]')).toContainText('恒定共振驱动');
  await expect(legend.locator('[data-explanation="intensity"]')).toContainText('分量峰值光强');
  await expect(legend.locator('[data-explanation="intensity"]')).toContainText('2P');
  await expect(legend.locator('[data-explanation="intensity"]')).toContainText('高斯束心');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('F 级约化矩阵元');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('ea₀ 为电偶极矩原子单位');
  await expect(legend.locator('[data-explanation="dipole"]')).toContainText('符号和数值随所选通道变化');
  await expect(legend.locator('[data-explanation="dipole"] .result-dipole-line')).toBeVisible();
  await expect(legend.locator('[data-explanation="dipole"] [data-result-dipole]')).toHaveText('0.00142293 ea₀');
  await expect(legend.locator('[data-explanation="dipole"] [data-result-dipole-factor]')).toHaveText('0.57735');
  await expect(legend.locator('[data-explanation="dipole"] [data-result-dipole-symbol]')).toHaveText('DF');
  const readings = legend.locator('.rabi-result-reading-list');
  await expect(readings).not.toContainText('252.197 kHz');
  await expect(readings).not.toContainText('1.98258 µs');
  await expect(readings).not.toContainText('25.4648 W/cm²');
  await expect(readings).toContainText('0.00142293 ea₀');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveCount(0);
  await expect(details).not.toContainText(/正算|反算/);
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-unified-formula] [data-highlight]')).toHaveCount(1);
  await expect(body.locator('[data-unified-formula] [data-highlight="power"]')).toContainText('P');
  await expect(inputs.locator('[data-formula-substitution="power"]')).toContainText('本次待求量：Pq = 1 mW');
  await expect(inputs.locator('[data-formula-substitution="power"]')).not.toContainText('1000 µW');
  await expect(page.locator('#rabiResult strong')).toHaveText('1 mW');
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(legend).toBeVisible();

  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(details.locator('[data-rabi-formula-direction]')).toHaveCount(0);
  await expect(details).not.toContainText(/正算|反算/);
  await expect(body.locator('[data-unified-formula="waist"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(body.locator('[data-unified-formula] [data-highlight]')).toHaveCount(1);
  await expect(body.locator('[data-unified-formula] [data-highlight="waist"]')).toContainText('w');
  await expect(inputs.locator('[data-formula-substitution="waist"]')).toContainText('本次待求量：w0 = 50 µm');
  await expect(page.locator('#rabiResult strong')).toHaveText('50 µm');

  await rabiDirection(page, 'rabi').check();
  await expect(details).toHaveAttribute('data-direction', 'rabi');
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(inputs.locator('[data-formula-substitution="rabi"]')).toContainText('252.197 kHz');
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
  const details = formulaSection(page);
  const body = details.locator('.rabi-current-formula-body');
  const symbols = details.locator('[data-rabi-formula-symbols-body]');
  const unifiedText = await formulaText(page);
  await expect(body.locator('[data-unified-formula="rabi"] [data-highlight="rabi"]')).toBeVisible();
  await expect(symbols.locator('[data-normalized-values]')).toContainText('Pq = 16 mW');
  await expect(symbols.locator('[data-normalized-values]')).toContainText('w0 = 40 µm');
  await expect(symbols.locator('[data-normalized-values]')).toContainText('1.26098 MHz');
  await expect(symbols.locator('[data-normalized-values]')).toContainText('0.00142293 ea₀');
  await expect(symbols.locator('[data-formula-substitution="rabi"]')).toContainText('1.26098 MHz');
  await expect(symbols.locator('[data-conversion="power"]')).toContainText('Pq = Pin · η · fq = 40 mW × 0.8 × 0.5 = 16 mW');
  await expect(symbols.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="power"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('40 mW');
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(symbols.locator('[data-formula-substitution="power"]')).toContainText('本次待求量：Pq = 16 mW');
  await expect(symbols.locator('[data-conversion="power"]')).toContainText('Pin = Pq / (η · fq) = 16 mW / (0.8 × 0.5) = 40 mW');
  await expect(symbols.locator('[data-conversion="power"]')).toContainText('只有入射总功率同时除 η · fq');
  await expect(symbols.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(page.locator('#rabiResult strong')).toHaveText('32 mW');
  await expect(symbols.locator('[data-conversion="power"]')).toContainText('Patoms = Pq / fq = 16 mW / 0.5 = 32 mW');
  await expect(symbols.locator('[data-conversion="power"]')).not.toContainText('η f');

  await page.locator('#beamPowerBasis').selectOption('component');
  await expect(page.locator('#rabiResult strong')).toHaveText('16 mW');
  await expect(symbols.locator('[data-conversion="power"]')).toHaveCount(0);
  await expect(symbols.locator('[data-conversion="size"]')).toContainText('w0 = D / 2 = 80 µm / 2 = 40 µm');

  await rabiDirection(page, 'waist').check();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="waist"]')).toBeHidden();
  await expect(page.locator('#rabiResult strong')).toHaveText('80 µm');
  await expect(body.locator('[data-unified-formula="waist"] [data-highlight="waist"]')).toBeVisible();
  expect(await formulaText(page)).toBe(unifiedText);
  await expect(symbols.locator('[data-formula-substitution="waist"]')).toContainText('本次待求量：w0 = 40 µm');
  await expect(symbols.locator('[data-conversion="size"]')).toContainText('D = 2w0 = 2 × 40 µm = 80 µm');

  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await expect(page.locator('#rabiResult strong')).toHaveText('80 µm');
  await expect(symbols.locator('[data-conversion="power"]')).toContainText('Pq = Patoms · fq = 32 mW × 0.5 = 16 mW');
});

test('zero coupling, inverse no-solution and missing channel states give explicit formula feedback', async ({ page }) => {
  await openSelection(page, nsSelection.with(4, null));
  const details = page.locator('#rabiCurrentFormula');
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('尚未选择具体 mF 通道');
  await expect(page.locator('#rabiFormulaSymbols')).toBeHidden();
  await expect(page.locator('#rabiResult .result-number')).toHaveText('—');

  await openSelection(page, nsSelection.with(4, '0.5|0.5|0.5|0.5|1'));
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('无有效耦合');
  await expect(details).toContainText('ΔmF');
  await expect(page.locator('#rabiFormulaSymbols')).toBeHidden();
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
  await expect(page.locator('[data-result-pi-time]')).toContainText('当前光束不驱动所选偏振');
  await expect(page.locator('#rabiFormulaSymbols')).toBeVisible();
  await expect(page.locator('#rabiFormulaSymbols')).not.toHaveAttribute('open', '');
  await expect(page.locator('#rabiResult')).not.toContainText('Infinity');

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-status', 'feedback');
  await expect(details).toContainText('当前输入无有效解');
  await expect(details).toContainText('任意允许的录入功率均可');
  await expect(page.locator('#rabiFormulaSymbols')).toBeHidden();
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

test('symbol disclosure matches the input-definition disclosure triangle without a separate toggle control', async ({ page }) => {
  await openSelection(page, nsSelection);
  const left = page.locator('#beamDefinitionSettings');
  const leftSummary = left.locator(':scope > summary');
  const right = page.locator('#rabiFormulaSymbols');
  const rightSummary = right.locator(':scope > summary');
  const heading = page.locator('#rabiCurrentFormula .rabi-current-formula-heading');
  await expect(heading).toHaveText('计算公式');
  await expect(heading).toBeVisible();
  await expect(page.locator('#rabiCurrentFormula')).not.toContainText(/展开|收起/);
  await expect(page.locator('#rabiCurrentFormula .rabi-current-formula-toggle, #rabiCurrentFormula .rabi-current-formula-chevron')).toHaveCount(0);
  await expect(left).not.toHaveAttribute('open', '');
  await expect(right).not.toHaveAttribute('open', '');
  await expect(leftSummary).toContainText('输入定义');
  await expect(rightSummary).toHaveText('符号说明');
  await expect(rightSummary).not.toContainText(/展开|收起/);
  await expect(leftSummary.locator('span')).toContainText('功率位置');
  await expect(rightSummary.locator('span')).toHaveCount(0);

  const readStyles = () => page.evaluate(() => {
    const read = selector => {
      const el = document.querySelector(selector);
      const cs = getComputedStyle(el);
      return {
        display: cs.display,
        listStyleType: cs.listStyleType,
        color: cs.color,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        minHeight: cs.minHeight,
        cursor: cs.cursor,
        markerColor: getComputedStyle(el, '::marker').color,
      };
    };
    return { left: read('#beamDefinitionSettings > summary'), right: read('#rabiFormulaSymbols > summary') };
  });
  const expectSame = (styles, { sameMarker }) => {
    const { left: l, right: r } = styles;
    expect(r.display).toBe(l.display);
    expect(r.color).toBe(l.color);
    expect(r.fontSize).toBe(l.fontSize);
    expect(r.fontWeight).toBe(l.fontWeight);
    expect(r.lineHeight).toBe(l.lineHeight);
    expect(r.paddingTop).toBe(l.paddingTop);
    expect(r.paddingBottom).toBe(l.paddingBottom);
    expect(r.minHeight).toBe(l.minHeight);
    expect(r.cursor).toBe(l.cursor);
    expect(r.markerColor).toBe(l.markerColor);
    if (sameMarker) expect(r.listStyleType).toBe(l.listStyleType);
  };

  let styles = await readStyles();
  expect(styles.left.listStyleType).toBe('disclosure-closed');
  expect(styles.right.listStyleType).toBe('disclosure-closed');
  expectSame(styles, { sameMarker: true });

  await leftSummary.click();
  await expect(left).toHaveAttribute('open', '');
  await expect(right).not.toHaveAttribute('open', '');
  styles = await readStyles();
  expect(styles.left.listStyleType).toBe('disclosure-open');
  expect(styles.right.listStyleType).toBe('disclosure-closed');
  expectSame(styles, { sameMarker: false });

  await rightSummary.click();
  await expect(left).toHaveAttribute('open', '');
  await expect(right).toHaveAttribute('open', '');
  styles = await readStyles();
  expect(styles.left.listStyleType).toBe('disclosure-open');
  expect(styles.right.listStyleType).toBe('disclosure-open');
  expectSame(styles, { sameMarker: true });

  await rightSummary.click();
  await expect(left).toHaveAttribute('open', '');
  await expect(right).not.toHaveAttribute('open', '');
  styles = await readStyles();
  expect(styles.left.listStyleType).toBe('disclosure-open');
  expect(styles.right.listStyleType).toBe('disclosure-closed');
  expectSame(styles, { sameMarker: false });

  await leftSummary.click();
  await expect(left).not.toHaveAttribute('open', '');
  await expect(right).not.toHaveAttribute('open', '');
  styles = await readStyles();
  expect(styles.left.listStyleType).toBe('disclosure-closed');
  expect(styles.right.listStyleType).toBe('disclosure-closed');
  expectSame(styles, { sameMarker: true });
});

test('symbols start collapsed and keep the manual open or closed state across direction and parameter changes', async ({ page, hasTouch }) => {
  await openSelection(page, nsSelection);
  const details = formulaSection(page);
  const symbolsDetails = page.locator('#rabiFormulaSymbols');
  const summary = symbolsDetails.locator(':scope > summary');
  const legend = symbolsDetails.locator('[data-formula-symbols]');
  const result = page.locator('#rabiResult');
  const body = details.locator('.rabi-current-formula-body');
  const symbolsBody = symbolsDetails.locator('[data-rabi-formula-symbols-body]');
  const toggleByUser = async key => {
    if (hasTouch) await summary.tap();
    else { await summary.focus(); await page.keyboard.press(key); }
  };
  const expectMainReadingsVisible = async () => {
    await expect(result.locator(':scope > strong')).toBeVisible();
    await expect(result.locator(':scope > .result-derived')).toBeVisible();
    await expect(result.locator(':scope > .result-context .result-dipole-line')).toHaveCount(0);
    await expect(symbolsBody.locator('.result-dipole-line')).toHaveCount(1);
  };
  await expect(page.locator('#beamDefinitionSettings')).not.toHaveAttribute('open', '');
  await expect(symbolsDetails).not.toHaveAttribute('open', '');
  await expect(summary).toHaveText('符号说明');
  await expect(summary).not.toContainText(/展开|收起/);
  await expect(details.locator('.rabi-current-formula-heading')).toHaveText('计算公式');
  await expect(body.locator('[data-unified-formula="rabi"]')).toBeVisible();
  await expect(symbolsBody.locator('[data-normalized-values]')).toContainText('Pq = 1 mW');
  await expect(legend).toBeHidden();
  await expectMainReadingsVisible();

  await toggleByUser('Enter');
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(legend).toBeVisible();
  await expectMainReadingsVisible();

  await rabiDirection(page, 'power').check();
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  await expectMainReadingsVisible();

  await page.locator('#rpCalcW').fill('60');
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(symbolsBody.locator('[data-normalized-values]')).toContainText('w0 = 60 µm');
  await expect(symbolsBody.locator('[data-formula-substitution="power"]')).toContainText('60 µm');

  await toggleByUser('Space');
  await expect(symbolsDetails).not.toHaveAttribute('open', '');
  await expect(legend).toBeHidden();
  await expect(body.locator('[data-unified-formula="power"]')).toBeVisible();
  await expectMainReadingsVisible();

  await page.locator('#rpCalcW').fill('70');
  await expect(symbolsDetails).not.toHaveAttribute('open', '');
  await expect(symbolsBody.locator('[data-normalized-values]')).toContainText('w0 = 70 µm');
  await rabiDirection(page, 'waist').check();
  await expect(details).toHaveAttribute('data-direction', 'waist');
  await expect(symbolsDetails).not.toHaveAttribute('open', '');
  await expect(body.locator('[data-unified-formula="waist"]')).toBeVisible();
  await expect(legend).toBeHidden();
  await expectMainReadingsVisible();

  await toggleByUser('Enter');
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await expect(legend).toBeVisible();
  await rabiDirection(page, 'rabi').check();
  await expect(symbolsDetails).toHaveAttribute('open', '');
  await page.locator('#rpCalcP').fill('1.23456789012345');
  await expect(body.locator('[data-unified-formula="rabi"]')).toBeVisible();
  const overflow = await page.evaluate(() => {
    const body = document.querySelector('#rabiCurrentFormula [data-rabi-current-formula-body]');
    const card = document.getElementById('rabiResult');
    const math = document.querySelector('#rabiCurrentFormula [data-unified-formula]');
    const derived = [...document.querySelectorAll('#rabiResult .result-derived-line')];
    const blocks = [...document.querySelectorAll('#rabiCurrentFormula [data-formula-block], #rabiCurrentFormula [data-formula-symbols]')];
    return {
      document: document.documentElement.scrollWidth - window.innerWidth,
      body: body.scrollWidth - body.clientWidth,
      card: card.scrollWidth - card.clientWidth,
      math: math.scrollWidth - math.clientWidth,
      derived: derived.map(node => node.scrollWidth - node.clientWidth),
      blocks: blocks.map(node => node.scrollWidth - node.clientWidth),
    };
  });
  expect(overflow.document).toBeLessThanOrEqual(1);
  expect(overflow.body).toBeLessThanOrEqual(1);
  expect(overflow.card).toBeLessThanOrEqual(1);
  expect(overflow.math).toBeLessThanOrEqual(1);
  expect(overflow.derived.every(value => value <= 1)).toBe(true);
  expect(overflow.blocks.every(value => value <= 1)).toBe(true);
  const summaryBox = await summary.boundingBox();
  expect(summaryBox.height).toBeGreaterThanOrEqual(hasTouch ? 44 : 36);

  await page.reload();
  await page.locator('html[data-app-ready="true"]').waitFor();
  await expect(page.locator('#beamDefinitionSettings')).not.toHaveAttribute('open', '');
  await expect(page.locator('#rabiFormulaSymbols')).not.toHaveAttribute('open', '');
  await expect(page.locator('#rabiFormulaSymbols > summary')).toHaveText('符号说明');
  await expect(page.locator('#rabiCurrentFormula .rabi-current-formula-heading')).toHaveText('计算公式');
  await expect(page.locator('#rabiCurrentFormula [data-unified-formula="rabi"]')).toBeVisible();
  await expect(page.locator('#rabiFormulaSymbols [data-formula-symbols]')).toBeHidden();
  await expectMainReadingsVisible();
});

test('restoring a legacy record link updates the unified highlight, substitution and conversion notes with the restored workpoint', async ({ page }) => {
  await openSelection(page, nsSelection);
  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#rpCalcP').fill('40');
  await page.locator('#rpCalcW').fill('80');
  await rabiDirection(page, 'power').check();
  const config = await exportRabiConfig(page);
  await gotoRabiRecord(page, config);
  await expect(page.locator('#configStatus')).toContainText('已恢复工作点');
  const details = formulaSection(page);
  await expect(details).toHaveAttribute('data-direction', 'power');
  await expect(details.locator('[data-unified-formula="power"] [data-highlight="power"]')).toBeVisible();
  await expect(details.locator('[data-formula-substitution="power"]')).toContainText('16 mW');
  await expect(details.locator('[data-conversion="power"]')).toContainText('40 mW');
  const symbolsDetails = await openSymbols(page);
  await expect(symbolsDetails.locator('[data-formula-symbols]')).toBeVisible();
});
