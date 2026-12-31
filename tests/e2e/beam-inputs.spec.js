import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import {chooseRabiChannel, goLevelsPage, goRabiPage, openRabiRecords, selectRabiUnit, rabiDirection } from './docs-sidebar.js';

// Physical comparisons use mW, Hz and µm regardless of the selected display unit.
const unitScales = {
  power: { W: 1000, mW: 1, 'µW': .001, nW: .000001 },
  rabi: { GHz: 1e9, MHz: 1e6, kHz: 1000, Hz: 1 },
  waist: { mm: 1000, 'µm': 1, nm: .001 },
};
const fieldIds = { power: 'rpCalcP', rabi: 'rpCalcR', waist: 'rpCalcW' };
const browserProblems = new WeakMap();

async function physicalField(page, key) {
  const value = Number(await page.locator(`#${fieldIds[key]}`).inputValue());
  const unit = await page.locator(`.rp-calc-unit[data-field="${key}"]`).inputValue();
  return value * unitScales[key][unit];
}

async function expectPhysical(page, key, expected, relativeTolerance = 3e-5) {
  await expect.poll(async () => {
    const value = await physicalField(page, key);
    return Math.abs(value - expected) / Math.max(Math.abs(expected), 1e-9);
  }, { message: `${key} must preserve the expected physical value ${expected}` }).toBeLessThanOrEqual(relativeTolerance);
}

async function openDefinitions(page) {
  const details = page.locator('#beamDefinitionSettings');
  if (await details.getAttribute('open') === null) await details.locator('summary').click();
  await expect(details).toHaveAttribute('open', '');
}

async function selectTransition(page, id) {
  if (await page.locator('.docs-page[data-page="levels"]').isHidden()) await goLevelsPage(page);
  const line = page.locator(`#levelDiagram .transition-line[data-id="${id}"]`);
  const label = line.locator('text').first();
  await label.scrollIntoViewIfNeeded();
  const groupBox = await line.boundingBox(), labelBox = await label.boundingBox();
  if (!groupBox || !labelBox) throw new Error(`Transition ${id} has no visible wavelength label`);
  await line.click({ position: {
    x: labelBox.x + labelBox.width / 2 - groupBox.x,
    y: labelBox.y + labelBox.height / 2 - groupBox.y,
  } });
  await expect(page.locator('#selectionContext')).toHaveAttribute('data-selection-transition', id);
  await goRabiPage(page);
  if (id === 'T3') await chooseRabiChannel(page);
}

async function exportConfig(page) {
  const pending = page.waitForEvent('download');
  await openRabiRecords(page);
  const save = page.locator('#calculationRecordExport');
  if (await save.getAttribute('open') === null) await save.locator(':scope > summary').click();
  await page.locator('#configExport').click();
  const download = await pending;
  return JSON.parse(await readFile(await download.path(), 'utf8'));
}

async function importConfig(page, value, filename = 'beam-config.json') {
  await page.locator('#configFile').setInputFiles({
    name: filename,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(value)),
  });
  await expect(page.getByTestId('config-status')).toContainText(/恢复|载入|导入/);
  await expect(page.getByTestId('config-status')).not.toContainText('导入失败');
  await expect(page.getByTestId('input-error')).toBeHidden();
}

async function setAdvancedBeam(page) {
  await openDefinitions(page);
  await page.locator('#rpCalcP').fill('1');
  await page.locator('#rpCalcW').fill('50');
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('manual');
  await page.locator('#beamManualFraction').fill('50');
  await page.locator('#beamSizeKind').selectOption('diameter');
  await page.locator('#rpCalcP').fill('1');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expectPhysical(page, 'power', 1);
  await expectPhysical(page, 'waist', 100);
}

test.beforeEach(async ({ page }) => {
  const errors = [];
  browserProblems.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && /\.(?:js|json|css|csv)(?:\?|$)/.test(response.url())) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await goRabiPage(page);
  await chooseRabiChannel(page);
  await expect(rabiDirection(page, 'rabi')).toBeChecked();
});

test.afterEach(async ({ page }) => {
  expect(browserProblems.get(page), 'No production script exceptions or missing resources').toEqual([]);
});

test('solve quantity tiles show beam definitions and update the workpoint by keyboard and pointer', async ({ page }, testInfo) => {
  const directions = page.getByRole('group', { name: '待求量' });
  const rabi = directions.getByRole('radio', { name: 'Rabi 频率' });
  const power = rabiDirection(page, 'power');
  const waist = rabiDirection(page, 'waist');
  const tile = radio => radio.locator('..').locator(':scope > span');
  await expect(directions.getByRole('radio')).toHaveCount(3);
  await expect(power).toHaveAccessibleName('原子处分量功率');
  await expect(waist).toHaveAccessibleName('束腰半径');
  await page.locator('#rpCalcP').fill('4');

  async function expectDirection(active, key) {
    await expect(active).toBeChecked();
    await expect(directions.getByRole('radio', { checked: true })).toHaveCount(1);
    await expect(page.locator(`#rpCalcMini .rp-calc-field[data-field="${key}"]`)).toBeHidden();
    await expect(page.locator('#rpCalcMini .rp-calc-field:visible')).toHaveCount(2);
    await expect(page.locator('#rpCalcMini .rp-calc-field:visible .rp-calc-unit')).toHaveCount(2);
    await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
    const inputs = page.locator('#rpCalcMini .rp-calc-field:visible input[type="number"]');
    await expect(inputs).toHaveCount(2);
    await expect(tile(active)).toHaveCSS('background-color', 'rgb(231, 242, 250)');
  }
  await expectDirection(rabi, 'rabi');
  const tiles = await directions.getByRole('radio').evaluateAll(radios => radios.map(radio => {
    const { x, y, width, height } = radio.getBoundingClientRect();
    const name = radio.nextElementSibling;
    const range = document.createRange();
    range.selectNodeContents(name);
    return { x, y, width, height, nameLines: range.getClientRects().length };
  }));
  expect(tiles.every(tile => tile.y === tiles[0].y && tile.width >= 44 && tile.height >= 44 && tile.nameLines === 1)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(testInfo.project.use.viewport.width);

  await rabi.press('ArrowRight');
  await expectDirection(power, 'power');
  await expect(power).toBeFocused();
  await expect(tile(power)).toHaveCSS('outline-style', 'solid');
  await expect(tile(power)).toHaveCSS('outline-width', '2px');
  await page.keyboard.press('Tab');
  await expect(page.locator('#rpCalcR')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(power).toBeFocused();

  const activate = radio => testInfo.project.use.hasTouch ? radio.tap() : radio.click();
  await activate(waist);
  await expectDirection(waist, 'waist');
  await expect(page.locator('#rabiResult strong')).toHaveText('50 µm');
  await activate(rabi);
  await expectDirection(rabi, 'rabi');
  await activate(power);
  await expectDirection(power, 'power');
  await expect(page.locator('#rabiResult strong')).toHaveText('4 mW');

  await openDefinitions(page);
  await expect(page.locator('.beam-power-guide')).not.toContainText('入射总功率 40 mW、透过率 80%、分量占比 50%');
  await expect(page.locator('.beam-power-guide')).not.toContainText('已输入原子平面总功率时');
  await expect(page.locator('.beam-power-guide .beam-input-equations > span')).toHaveCount(3);
  await expect(page.locator('.beam-power-guide').getByRole('heading', {name:'符号说明'})).toBeVisible();
  await expect(page.locator('#beamPowerPlane option')).toHaveText(['原子处', '入射处']);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await expect(power).toHaveAccessibleName('入射分量功率');
  await page.locator('#beamTransmission').fill('80');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await expect(power).toHaveAccessibleName('入射总功率');
  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(power).toHaveAccessibleName('原子处总功率');
  await page.locator('#beamSizeKind').selectOption('diameter');
  await expect(waist).toHaveAccessibleName('光束直径');
  await page.locator('#beamSizeKind').selectOption('radius');
  await expect(waist).toHaveAccessibleName('束腰半径');
  await page.locator('#beamPowerBasis').selectOption('component');
  await expect(power).toHaveAccessibleName('原子处分量功率');
  await expect(power).toBeChecked();
});

test('all fields convert in both directions while the three solve modes preserve the workpoint', async ({ page }) => {
  await chooseRabiChannel(page, '0.5|0.5|1.5|1.5|1');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {writeText: async text => { window.beamWorkpoint = text; }},
    });
  });
  const shareWorkpoint = () => page.locator('[data-copy-record="workpoint"]').evaluate(button => {
    window.beamWorkpoint = '';
    button.click();
    const fields = new URLSearchParams(new URL(window.beamWorkpoint).hash.slice(1));
    return JSON.parse(fields.get('workpoint'));
  });
  const choices = { power: ['mW', 'µW'], rabi: ['MHz', 'Hz'], waist: ['µm', 'mm'] };
  const enteredByDirection = { rabi: ['power', 'waist'], power: ['rabi', 'waist'], waist: ['power', 'rabi'] };
  for (const direction of ['rabi', 'power', 'waist']) {
    await rabiDirection(page, direction).check();
    const original = await shareWorkpoint();
    const physical = {};
    for (const key of enteredByDirection[direction]) physical[key] = await physicalField(page, key);
    for (const key of enteredByDirection[direction]) {
      const [base, alternate] = choices[key];
      const select = page.locator(`.rp-calc-unit[data-field="${key}"]`);
      for (const unit of [base, alternate, base]) {
        await selectRabiUnit(select, unit);
        await expectPhysical(page, key, physical[key]);
        const saved = await shareWorkpoint();
        expect(saved.parameters).toEqual(original.parameters);
        expect(saved.result).toEqual(original.result);
      }
    }
  }
});

test('switching input units preserves full input precision while result display stays natural in the card', async ({ page }) => {
  const power = page.locator('.rp-calc-unit[data-field="power"]');
  const frequency = page.locator('.rp-calc-unit[data-field="rabi"]');
  const waist = page.locator('.rp-calc-unit[data-field="waist"]');
  await page.locator('#rpCalcP').fill('1.2345678901234567');
  const naturalUnit = await page.locator('#rabiResult .result-unit').textContent();
  await expect(frequency).toBeHidden();
  await expect(page.locator('#rpCalcR')).toBeHidden();
  await selectRabiUnit(power, 'nW');
  await expectPhysical(page, 'power', 1.2345678901234567);
  await selectRabiUnit(power, 'mW');
  const saved = await exportConfig(page);
  expect(saved.parameters.power_W).toBeCloseTo(.0012345678901234567, 15);
  await selectRabiUnit(power, 'nW');
  await expect(page.locator('#rabiResult .result-unit')).toHaveText(naturalUnit);

  await page.locator('#rpCalcW').fill('');
  await selectRabiUnit(waist, 'mm');
  await expect(page.locator('#rpCalcW')).toBeEmpty();
  await expect(page.locator('#inputError')).toBeVisible();
  await importConfig(page, saved, 'saved-units.json');
  await expect(power).toHaveValue('mW');
  await expect(page.locator('#rabiResult .result-unit')).toHaveText(naturalUnit);
  await expect(page.locator('#inputError')).toBeHidden();

  await rabiDirection(page, 'power').check();
  await expect(frequency).toBeVisible();
  await selectRabiUnit(frequency, 'kHz');
  const savedFrequencyUnit = await exportConfig(page);
  expect(savedFrequencyUnit.display.units.rabi).toBe('kHz');
  await selectRabiUnit(frequency, 'MHz');
  await importConfig(page, savedFrequencyUnit, 'saved-frequency-unit.json');
  await expect(frequency).toHaveValue('kHz');
});

test('radius, diameter and length units preserve the physical beam', async ({ page }) => {
  await expect(page.locator('#beamPowerPlane')).toHaveValue('atoms');
  await expect(page.locator('#beamPowerBasis')).toHaveValue('component');
  await expect(page.locator('#beamSizeKind')).toHaveValue('radius');
  await expectPhysical(page, 'power', 1);
  await expectPhysical(page, 'waist', 50);
  const referenceHz = await physicalField(page, 'rabi');
  expect(referenceHz).toBeGreaterThan(0);
  const original = await exportConfig(page);
  expect(original.parameters.power_W).toBeCloseTo(.001, 12);
  expect(original.parameters.waist_m).toBeCloseTo(50e-6, 12);

  await openDefinitions(page);
  await page.locator('#beamSizeKind').selectOption('diameter');
  await expectPhysical(page, 'waist', 100);
  await expectPhysical(page, 'rabi', referenceHz);
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="waist"]'), 'mm');
  await expect(page.locator('#rpCalcW')).toHaveValue('0.1');
  await expectPhysical(page, 'rabi', referenceHz);
  await page.locator('#beamSizeKind').selectOption('radius');
  await expectPhysical(page, 'waist', 50);
  await expectPhysical(page, 'rabi', referenceHz);
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="waist"]'), 'µm');
  await expect(page.locator('#rpCalcW')).toHaveValue('50');
  await expectPhysical(page, 'rabi', referenceHz);
  const restored = await exportConfig(page);
  expect(restored.parameters.power_W).toBeCloseTo(original.parameters.power_W, 12);
  expect(restored.parameters.waist_m).toBeCloseTo(original.parameters.waist_m, 12);
});

test('upstream total power preserves atom-plane component power through both definition switches', async ({ page }) => {
  const referenceHz = await physicalField(page, 'rabi');
  await openDefinitions(page);
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await expect(page.getByTestId('input-error')).toBeVisible();
  await expect(page.locator('#rpCalcR')).toHaveValue('');
  await page.locator('#beamTransmission').fill('101');
  await expect(page.getByTestId('input-error')).toBeVisible();
  await page.locator('#beamTransmission').fill('80');
  await expectPhysical(page, 'rabi', referenceHz);

  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await expect(page.getByTestId('input-error')).toBeVisible();
  await expect(page.locator('#rpCalcR')).toHaveValue('');
  await page.locator('#beamLinearOrientation').selectOption('manual');
  await page.locator('#beamManualFraction').fill('50');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expectPhysical(page, 'power', 2.5);
  await expectPhysical(page, 'rabi', referenceHz);
  await expect(page.locator('#beamDefinitionNotice')).toBeVisible();
  await expect(page.locator('#beamNormalizedSummary')).toContainText(/Pq = 1\s*mW/);
  const config = await exportConfig(page);
  expect(config.parameters.power_W).toBeCloseTo(.001, 12);
  expect(config.enteredParameters.power_W).toBeCloseTo(.0025, 12);

  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'µW');
  await expect(page.locator('#rpCalcP')).toHaveValue('2500');
  await expectPhysical(page, 'rabi', referenceHz);
  const microwatt = await exportConfig(page);
  expect(microwatt.enteredParameters.power_W).toBeCloseTo(.0025, 12);
  expect(microwatt.parameters.power_W).toBeCloseTo(.001, 12);
});

test('beam definition notices expire when the physical inputs or solve direction change', async ({ page }) => {
  await openDefinitions(page);
  const notice = page.locator('#beamDefinitionNotice');
  await page.locator('#beamPowerPlane').selectOption('upstream');
  await expect(notice).toContainText('补齐功率定义');
  const transmission = page.locator('#beamTransmission');
  await transmission.fill('80');
  await expect(notice).toContainText('保持不变');
  await transmission.fill('60');
  await expect(notice).toBeHidden();
  await page.locator('#beamPowerPlane').selectOption('atoms');
  await expect(notice).toContainText('保持不变');
  await page.locator('#rpCalcP').fill('8');
  await expect(notice).toBeHidden();
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('parallel');
  await expect(notice).toContainText('保持不变');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await expect(notice).toBeHidden();
  await page.locator('#beamSizeKind').selectOption('diameter');
  await expect(notice).toContainText('半径保持不变');
  await page.locator('#rpCalcW').fill('80');
  await expect(notice).toBeHidden();
  await page.locator('#beamSizeKind').selectOption('radius');
  await expect(notice).toBeVisible();
  await rabiDirection(page, 'power').check();
  await expect(notice).toBeHidden();
});

test('all three solve directions close in raw upstream-power and intensity-diameter coordinates', async ({ page }) => {
  await setAdvancedBeam(page);
  const referenceHz = await physicalField(page, 'rabi');
  await rabiDirection(page, 'power').check();
  await expect(page.locator('#rpCalcP')).toBeHidden();
  const frequencyUnit = await page.locator('.rp-calc-unit[data-field="rabi"]').inputValue();
  await page.locator('#rpCalcR').fill(String(2 * referenceHz / unitScales.rabi[frequencyUnit]));
  await expectPhysical(page, 'power', 4);
  const powerConfig = await exportConfig(page);
  expect(powerConfig.parameters.power_W).toBeCloseTo(.0016, 7);
  expect(powerConfig.enteredParameters.power_W).toBeCloseTo(.004, 7);

  await rabiDirection(page, 'waist').check();
  await expect(page.locator('#rpCalcW')).toBeHidden();
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'mW');
  await page.locator('#rpCalcP').fill('1');
  await expectPhysical(page, 'waist', 50);
  const waistConfig = await exportConfig(page);
  expect(waistConfig.parameters.waist_m).toBeCloseTo(25e-6, 9);
  expect(waistConfig.enteredParameters.size_m).toBeCloseTo(50e-6, 9);

  await rabiDirection(page, 'rabi').check();
  await expectPhysical(page, 'rabi', 2 * referenceHz);
  await expect(page.getByTestId('input-error')).toBeHidden();
});

test('versioned configuration restores input definitions and recomputes instead of adopting saved results or dipoles', async ({ page }) => {
  await setAdvancedBeam(page);
  const referenceHz = await physicalField(page, 'rabi');
  const config = await exportConfig(page);
  expect(config.schemaVersion).toBe(3);
  expect(config.inputDefinition).toMatchObject({ powerPlane: 'upstream', powerBasis: 'linear-total', transmission: .8, linearOrientation: 'manual', manualFraction: .5, sizeKind: 'diameter' });
  expect(config.parameters.power_W).toBeCloseTo(.0004, 12);
  expect(config.parameters.waist_m).toBeCloseTo(50e-6, 12);
  expect(config.enteredParameters.power_W).toBeCloseTo(.001, 12);
  expect(config.enteredParameters.size_m).toBeCloseTo(100e-6, 12);

  await page.locator('#beamPowerPlane').selectOption('atoms');
  await page.locator('#beamPowerBasis').selectOption('component');
  await page.locator('#beamSizeKind').selectOption('radius');
  await page.locator('#rpCalcP').fill('2');
  await page.locator('#rpCalcW').fill('70');
  config.result.frequency_Hz = 1e30;
  config.matrixElement.reduced_ea0 = 9;
  await importConfig(page, config);
  await openDefinitions(page);
  await expect(page.locator('#beamPowerPlane')).toHaveValue('upstream');
  await expect(page.locator('#beamPowerBasis')).toHaveValue('linear-total');
  await expect(page.locator('#beamTransmission')).toHaveValue('80');
  await expect(page.locator('#beamManualFraction')).toHaveValue('50');
  await expect(page.locator('#beamSizeKind')).toHaveValue('diameter');
  await expect(rabiDirection(page, 'power')).toHaveAccessibleName('入射总功率');
  await expect(rabiDirection(page, 'waist')).toHaveAccessibleName('光束直径');
  await expectPhysical(page, 'power', 1);
  await expectPhysical(page, 'waist', 100);
  await expectPhysical(page, 'rabi', referenceHz);
  const roundTrip = await exportConfig(page);
  expect(roundTrip.inputDefinition).toEqual(config.inputDefinition);
  expect(roundTrip.enteredParameters.power_W).toBeCloseTo(config.enteredParameters.power_W, 12);
  expect(roundTrip.enteredParameters.size_m).toBeCloseTo(config.enteredParameters.size_m, 12);
  expect(roundTrip.matrixElement.reduced_ea0).not.toBe(9);
  expect(roundTrip.result.frequency_Hz).toBeCloseTo(referenceHz, -2);
});

test('version-1 files without beam metadata migrate to the original atom/component/radius meaning', async ({ page }) => {
  await setAdvancedBeam(page);
  const referenceHz = await physicalField(page, 'rabi');
  const legacy = await exportConfig(page);
  legacy.schemaVersion = 1;
  delete legacy.chartView;
  legacy.softwareVersion = '0.2.0';
  delete legacy.inputDefinition;
  delete legacy.enteredParameters;
  delete legacy.display.solveFor;
  delete legacy.display.units;
  legacy.display.calcMode = 'power';
  legacy.display.powerUnit = 'mW';
  legacy.display.rabiUnit = 'MHz';
  await importConfig(page, legacy, 'legacy-v1-config.json');
  await openDefinitions(page);
  await expect(page.locator('#beamPowerPlane')).toHaveValue('atoms');
  await expect(page.locator('#beamPowerBasis')).toHaveValue('component');
  await expect(page.locator('#beamSizeKind')).toHaveValue('radius');
  await expect(rabiDirection(page, 'rabi')).toBeChecked();
  await expectPhysical(page, 'power', .4);
  await expectPhysical(page, 'waist', 50);
  await expectPhysical(page, 'rabi', referenceHz);
  const migrated = await exportConfig(page);
  expect(migrated.schemaVersion).toBe(3);
  expect(migrated.parameters.power_W).toBeCloseTo(.0004, 12);
  expect(migrated.parameters.waist_m).toBeCloseTo(50e-6, 12);
});

test('a zero field component explains zero forward drive and distinguishes inverse power targets', async ({ page }) => {
  await openDefinitions(page);
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await expect(page.getByTestId('input-error')).toContainText('无法保持原子处分量功率');
  await page.locator('#rpCalcP').fill('2');
  // The initial selected polarization is pi, so perpendicular linear light
  // contains no selected q=0 field. This is not a forbidden atomic matrix element.
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expectPhysical(page, 'rabi', 0);
  await expect(page.locator('[data-result-pi-time]')).toContainText('当前光束不驱动所选偏振');
  const zero = await exportConfig(page);
  expect(zero.parameters.power_W).toBe(0);
  expect(zero.result.frequency_Hz).toBe(0);

  await rabiDirection(page, 'power').check();
  await expect(page.getByTestId('input-error')).toContainText('任意允许的录入功率均可');
  await page.locator('#rpCalcR').fill('1');
  await expect(page.getByTestId('input-error')).toContainText('正目标频率无解');
  await expect(page.locator('#rpCalcP')).toHaveValue('');
  await expect(page.locator('#rabiResult')).not.toContainText('Infinity');
  await page.locator('#beamLinearOrientation').selectOption('parallel');
  await page.locator('#rpCalcR').fill('0');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expect(page.locator('#rpCalcP')).toHaveValue('0');
});

test('changing the selected q invalidates a manual fraction until its new value is supplied', async ({ page }) => {
  await setAdvancedBeam(page);
  await chooseRabiChannel(page, '0.5|-0.5|0.5|0.5|1');
  await expect(page.locator('#atlasMfPolSeg [data-pol="sigmap"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#beamManualFraction')).toHaveValue('');
  await expect(page.getByTestId('input-error')).toBeVisible();
  await expect(page.locator('#rpCalcR')).toHaveValue('');

  await page.locator('#beamManualFraction').fill('50');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expectPhysical(page, 'power', 1);
  await expectPhysical(page, 'waist', 100);
  expect(await physicalField(page, 'rabi')).toBeGreaterThan(0);
  const restored = await exportConfig(page);
  expect(restored.selection.pol).toBe('sigmap');
  expect(restored.inputDefinition.manualFraction).toBe(.5);
  expect(restored.enteredParameters.power_W).toBeCloseTo(.001, 12);
  expect(restored.parameters.power_W).toBeCloseTo(.0004, 12);
});

test('manual linear-power input enforces each sigma 50% limit while pi allows 90%, without promoting M2 evidence', async ({ page }) => {
  await selectTransition(page, 'T3');
  await openDefinitions(page);
  await page.locator('#rpCalcP').fill('1');
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('manual');
  const fraction = page.locator('#beamManualFraction');
  await expect(fraction).toHaveAttribute('max', '100');
  await fraction.fill('90');
  await page.locator('#rpCalcP').fill('1');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expect(page.locator('#beamNormalizedSummary')).toHaveAttribute('data-power-mw', '0.9');
  const initialPi = await exportConfig(page);
  expect(initialPi.matrixElement.sourceId).toBe('internal-t3-20260908');
  expect(initialPi.parameters.power_W).toBeCloseTo(.0009, 12);

  for (const pol of ['sigmap', 'sigmam']) {
    await chooseRabiChannel(page, pol === 'sigmap' ? '0.5|-0.5|0.5|0.5|1' : '0.5|0.5|0.5|-0.5|-1');
    await expect(fraction).toHaveAttribute('max', '50');
    await expect(fraction).toHaveValue('');
    await expect(page.getByTestId('input-error')).toBeVisible();
    await fraction.fill('60');
    await expect(fraction).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('input-error')).toContainText('50%');
    await expect(page.locator('#beamNormalizedSummary')).toHaveAttribute('data-status', 'invalid');
    await expect(page.getByTestId('evidence-context')).toHaveAttribute('data-calculation-status', 'invalid');
    await expect(page.getByTestId('evidence-row-source')).toHaveAttribute('data-evidence-status', 'checked');
    await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');

    await fraction.fill('50');
    await expect(page.getByTestId('input-error')).toBeHidden();
    await expect(page.locator('#beamNormalizedSummary')).toHaveAttribute('data-power-mw', '0.5');
    const sigma = await exportConfig(page);
    expect(sigma.selection.pol).toBe(pol);
    expect(sigma.inputDefinition.manualFraction).toBe(.5);
    expect(sigma.enteredParameters.power_W).toBeCloseTo(.001, 12);
    expect(sigma.parameters.power_W).toBeCloseTo(.0005, 12);
    expect(sigma.matrixElement).toEqual(initialPi.matrixElement);
    await expect(page.getByTestId('evidence-row-formula')).toHaveAttribute('data-evidence-status', 'checked');
    await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');
  }
  await chooseRabiChannel(page);
  await expect(fraction).toHaveAttribute('max', '100');
  await expect(fraction).toHaveValue('');
  await fraction.fill('90');
  await expect(page.getByTestId('input-error')).toBeHidden();
  const restoredPi = await exportConfig(page);
  expect(restoredPi.matrixElement).toEqual(initialPi.matrixElement);
  expect(restoredPi.parameters).toEqual(initialPi.parameters);
  await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');
});

test('T3 linear polarization does not repeat the channel or power factor', async ({ page }) => {
  await selectTransition(page, 'T3');
  await page.locator('#rpCalcP').fill('1');
  await page.locator('#rpCalcW').fill('50');
  const piFrequencyHz = await physicalField(page, 'rabi');
  expect(piFrequencyHz).toBeGreaterThan(0);
  await openDefinitions(page);
  await page.locator('#beamPowerBasis').selectOption('linear-total');
  await page.locator('#beamLinearOrientation').selectOption('parallel');
  await expectPhysical(page, 'rabi', piFrequencyHz);

  await chooseRabiChannel(page, '0.5|-0.5|0.5|0.5|1');
  await expect(page.getByTestId('input-error')).toBeHidden();
  await expectPhysical(page, 'rabi', 0);
  await page.locator('#beamLinearOrientation').selectOption('perpendicular');
  await expectPhysical(page, 'rabi', piFrequencyHz);
  const componentView = await exportConfig(page);
  expect(componentView.selection.pol).toBe('sigmap');
  expect(componentView.enteredParameters.power_W).toBeCloseTo(.001, 12);
  expect(componentView.parameters.power_W).toBeCloseTo(.0005, 12);

  await expect(page.locator('.chart-presentation, #powerAxisConvention')).toHaveCount(0);
  await expectPhysical(page, 'rabi', piFrequencyHz);
  await expectPhysical(page, 'power', 1);
  const defaultAxisView = await exportConfig(page);
  expect(defaultAxisView.parameters).toEqual(componentView.parameters);
  expect(defaultAxisView.selection).toEqual(componentView.selection);
  expect(defaultAxisView.inputDefinition).toEqual(componentView.inputDefinition);
  expect(defaultAxisView.result.frequency_Hz).toBe(componentView.result.frequency_Hz);
  expect(defaultAxisView.chartView.powerAxis).toBe('component');
});
