import { test, expect } from '@playwright/test';
import { rabiDirection } from '../../helpers/docs-sidebar.js';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];

async function openSelection(page, selection = nsSelection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

async function openDefinitions(page) {
  const definitions = page.locator('#beamDefinitionSettings');
  if (await definitions.getAttribute('open') === null) await definitions.locator(':scope > summary').click();
  return definitions;
}

async function visibleInputKeys(page) {
  return page.locator('#rpCalcMini .rp-calc-field:visible').evaluateAll(nodes => nodes.map(node => node.dataset.field));
}

async function set40mWDiameterWorkpoint(page) {
  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await page.locator('#beamSizeKind').selectOption('diameter');
  await page.locator('#rpCalcP').fill('40');
  await page.locator('#rpCalcW').fill('80');
  await expect(page.locator('#rabiResult strong')).toHaveText('1.26098 MHz');
}

test('each solve direction shows only its two entered inputs and keeps the solved result in the result card', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSelection(page);
  await set40mWDiameterWorkpoint(page);
  const result = page.locator('#rabiResult');
  const mini = page.locator('#rpCalcMini');
  const normalized = page.locator('#beamNormalizedSummary');
  const expectedUnits = {
    power: ['W', 'mW', 'µW', 'nW'],
    rabi: ['GHz', 'MHz', 'kHz', 'Hz'],
    waist: ['mm', 'µm', 'nm'],
  };

  // Forward frequency: only power and waist/diameter are entered.
  await expect(page.locator('#rabiCurrentFormula .rabi-current-formula-heading')).toHaveText('计算公式');
  await expect(page.locator('#rabiCurrentFormula [data-unified-formula]')).toBeVisible();
  await expect(page.locator('#rabiFormulaSymbols')).not.toHaveAttribute('open', '');
  expect(await visibleInputKeys(page)).toEqual(['power', 'waist']);
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="rabi"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini .rp-calc-unit[data-field="rabi"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
  await expect(page.locator('#rpCalcMini .rp-calc-unit:visible')).toHaveCount(2);
  await expect(page.locator('#rpCalcMini input[type="number"]:visible')).toHaveCount(2);
  await expect(page.locator('[data-rabi-sticky]')).toHaveCount(0);
  await expect(result.locator('strong')).toHaveText('1.26098 MHz');
  await expect(mini).not.toContainText('1.26098');
  await expect(normalized).not.toContainText('1.26098');
  for (const key of ['power', 'waist']) {
    const field = page.locator(`#rpCalcMini .rp-calc-field[data-field="${key}"]`);
    await expect(field.locator('input')).toBeEditable();
    await expect(field.locator('select option')).toHaveText(expectedUnits[key]);
  }

  // Inverse power: only frequency and waist/diameter are entered; 40 mW appears only in the card.
  await rabiDirection(page, 'power').check();
  expect(await visibleInputKeys(page)).toEqual(['rabi', 'waist']);
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="power"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini .rp-calc-unit[data-field="power"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
  await expect(page.locator('#rpCalcMini .rp-calc-unit:visible')).toHaveCount(2);
  await expect(result.locator('strong')).toHaveText('40 mW');
  await expect(mini).not.toContainText('40 mW');
  await expect(normalized).not.toContainText('40 mW');
  await expect(normalized).not.toContainText('16 mW');
  for (const key of ['rabi', 'waist']) {
    const field = page.locator(`#rpCalcMini .rp-calc-field[data-field="${key}"]`);
    await expect(field.locator('input')).toBeEditable();
    await expect(field.locator('select option')).toHaveText(expectedUnits[key]);
  }

  // Inverse waist/diameter: only power and frequency are entered; 80 um appears only in the card.
  await rabiDirection(page, 'waist').check();
  expect(await visibleInputKeys(page)).toEqual(['power', 'rabi']);
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="waist"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini .rp-calc-unit[data-field="waist"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
  await expect(page.locator('#rpCalcMini .rp-calc-unit:visible')).toHaveCount(2);
  await expect(result.locator('strong')).toHaveText('80 µm');
  await expect(mini).not.toContainText('80 µm');
  await expect(normalized).not.toContainText('80 µm');
  await expect(normalized).not.toContainText('40 µm');
  for (const key of ['power', 'rabi']) {
    const field = page.locator(`#rpCalcMini .rp-calc-field[data-field="${key}"]`);
    await expect(field.locator('input')).toBeEditable();
    await expect(field.locator('select option')).toHaveText(expectedUnits[key]);
  }
  await expect(page.locator('#rabiFormulaSymbols [data-result-target]')).toHaveText('1.26098 MHz');
  expect(errors).toEqual([]);
});

test('input definitions, chart workpoint and evidence entry remain available with only two input boxes', async ({ page }) => {
  await openSelection(page);
  await rabiDirection(page, 'power').check();
  expect(await visibleInputKeys(page)).toEqual(['rabi', 'waist']);
  const definitions = await openDefinitions(page);
  await expect(definitions.locator('.beam-input-equations > span')).toHaveCount(3);
  await expect(definitions.getByRole('heading', { name: '符号说明' })).toBeVisible();
  await expect(page.locator('#rabiScan')).toBeVisible();
  await expect(page.locator('#rpFocusWorkpoint, #rpRestoreView')).toHaveCount(0);
  await expect(page.locator('#rpReadoutNotice')).toBeVisible();
  await expect(page.locator('#rabiSourceEntry > summary')).toBeVisible();
  await expect(page.locator('#rabiSourceEntry')).not.toHaveAttribute('open', '');
  await expect(page.locator('#rabiFormulaOpen, #rabiFormulaDialog, #rabiRecords')).toHaveCount(0);
  await expect(page.locator('#rabiResult .result-evidence, #rabiResult a[href="#selectedSource"], #rabiResult a[href="#evidenceReview"]')).toHaveCount(0);
  await expect(page.locator('[data-rabi-sources-slot] #selectedSource')).toHaveCount(1);
  await expect(page.locator('[data-rabi-sources-slot] #evidenceReview')).toHaveCount(1);
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});
