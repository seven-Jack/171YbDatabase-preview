import { test, expect } from '@playwright/test';
import { openRabiChartSettings, openRabiRecords, showRabiChart } from './docs-sidebar.js';

const t2 = ['T2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const r61 = ['NS-61-F12', .5, .5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
const locationFor = (section, selection = t2) => `./?${new URLSearchParams({selection: JSON.stringify(selection)})}#${section}`;
const pending = 'data-numeric-replace';
const transparent = 'rgba(0, 0, 0, 0)';
const activate = (control, hasTouch) => hasTouch ? control.tap() : control.click();

async function open(page, section, selection) {
  await page.goto(locationFor(section, selection));
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

async function expectVisualDraft(input, original) {
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(original);
  await expect(input).toHaveAttribute(pending, '');
  await expect(input).toHaveCSS('-webkit-text-fill-color', transparent);
}

test('a numeric draft retains the precise Rabi workpoint, share and units until genuine input', async ({ page, hasTouch }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async text => { window.sharedWorkpoint = text; }},
  }));
  await open(page, 'secRabi');
  const power = page.locator('#rpCalcP');
  const result = page.locator('#rabiResult strong');
  const unit = page.locator('.rp-calc-unit[data-field="power"]');
  const original = '1.23456789012345';
  await power.fill(original);
  await openRabiRecords(page);
  const share = page.locator('[data-copy-record="workpoint"]');
  await share.click();
  const originalLink = await page.evaluate(() => window.sharedWorkpoint);
  const originalResult = await result.innerText();

  await activate(power, hasTouch);
  await expectVisualDraft(power, original);
  await expect(result).toHaveText(originalResult);
  await expect(page.getByTestId('input-error')).toBeHidden();
  await share.evaluate(button => button.click());
  expect(await page.evaluate(() => window.sharedWorkpoint)).toBe(originalLink);
  await activate(share, hasTouch);
  await expect(power).toHaveValue(original);
  await expect(power).not.toHaveAttribute(pending, '');
  expect(await page.evaluate(() => window.sharedWorkpoint)).toBe(originalLink);

  await activate(power, hasTouch);
  await expectVisualDraft(power, original);
  await unit.focus();
  await unit.selectOption('µW');
  await expect(result).toHaveText(originalResult);
  await unit.selectOption('mW');
  await page.keyboard.press('Shift+Tab');
  await expectVisualDraft(power, await power.inputValue());
  await page.keyboard.type('4.25');
  await expect(power).toHaveValue('4.25');
  await expect(power).not.toHaveAttribute(pending, '');
  await activate(power, hasTouch);
  await expect(power).toHaveValue('4.25');
  await page.keyboard.press('End');
  await page.keyboard.type('6');
  await expect(power).toHaveValue('4.256');
  await expect(result).not.toHaveText(originalResult);

  const output = page.locator('#rpCalcR');
  await expect(output).toBeHidden();
  await expect(page.locator('#rpCalcMini .rp-calc-field[data-field="rabi"]')).toBeHidden();
  await expect(page.locator('#rpCalcMini .rp-calc-field:visible')).toHaveCount(2);
  await expect(page.locator('#rpCalcMini input[readonly]:visible')).toHaveCount(0);
  await expect(result).not.toHaveText(originalResult);
});

test('axis, dynamic figure controls and the numeric n finder retain their existing commit behavior', async ({ page, context, hasTouch }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'secRabi');
  await showRabiChart(page, 'curve');
  const maximum = page.locator('#rpCurveXMax');
  const original = await maximum.inputValue();
  await expect(maximum).toHaveAttribute('data-axis-mode', 'auto');
  await activate(maximum, hasTouch);
  await expectVisualDraft(maximum, original);
  await page.keyboard.press('Enter');
  await expect(maximum).toHaveAttribute('data-axis-mode', 'auto');
  await expect(maximum).toHaveValue(original);

  await activate(maximum, hasTouch);
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await expect(maximum).toHaveAttribute('data-axis-mode', 'manual');
  await expect(maximum).toHaveValue('12');
  await activate(maximum, hasTouch);
  await page.keyboard.press('Delete');
  await expect(maximum).toHaveValue('');
  await page.keyboard.press('Enter');
  await expect(maximum).toHaveAttribute('data-axis-mode', 'auto');

  await page.locator('.chart-legend-editor > summary').click();
  const waist = page.locator('#rpLegend .lg-winput').first();
  const preset = await waist.inputValue();
  await activate(waist, hasTouch);
  await expectVisualDraft(waist, preset);
  await page.keyboard.press('Tab');
  await expect(waist).toHaveValue(preset);

  await openRabiChartSettings(page);
  const width = page.locator('#chartExportWidth');
  await width.fill('760');
  await width.blur();
  await activate(width, hasTouch);
  await expectVisualDraft(width, '760');
  await width.evaluate(input => { input.value = '880'; });
  await expect(width).not.toHaveAttribute(pending, '');
  await expect(width).toHaveValue('880');
  await width.blur();
  await activate(width, hasTouch);
  await page.evaluate(() => navigator.clipboard.writeText('1280'));
  await page.keyboard.press('Control+V');
  await expect(width).toHaveValue('1280');
  await expect(width).not.toHaveAttribute(pending, '');

  await page.locator('#rabiTransition').click();
  const n = page.locator('#rabiRydbergN');
  const matches = page.locator('#rabiRydbergMatches button');
  await n.fill('61');
  await expect(matches).toHaveCount(1);
  await page.locator('#rabiTransition').click();
  await page.locator('#rabiTransition').click();
  await activate(n, hasTouch);
  await expectVisualDraft(n, '61');
  await expect(matches).toHaveCount(1);
  await page.keyboard.type('70');
  await expect(n).toHaveValue('70');
  await expect(matches).toHaveCount(1);
  await expect(matches.first()).toContainText('70');
});

test('numeric editing covers the other calculators and preserves optional blanks and text search', async ({ page, hasTouch }) => {
  for (const [section, field] of [
    ['secZeeman', '#zeemanField'], ['secLifetimeTool', '#lifetimeSaturation'],
    ['secPolarizabilityTool', '#polarizabilityWavelength'], ['secRydbergInteraction', '#rydbergPairDistance'],
  ]) {
    await open(page, section, section === 'secRydbergInteraction' ? r61 : t2);
    const input = page.locator(field);
    const actual = await input.inputValue();
    await activate(input, hasTouch);
    await expectVisualDraft(input, actual);
    await page.keyboard.press('Tab');
    await expect(input).toHaveValue(actual);
    await expect(input).not.toHaveAttribute(pending, '');
  }
  const optional = page.locator('#rydbergPairRabi');
  await activate(optional, hasTouch);
  await expect(optional).toHaveValue('');
  await optional.blur();
  await expect(optional).toHaveValue('');
  await optional.fill('2');
  await optional.blur();
  await activate(optional, hasTouch);
  await expectVisualDraft(optional, '2');
  await page.keyboard.press('Backspace');
  await expect(optional).toHaveValue('');
  await optional.blur();
  await expect(optional).toHaveValue('');

  await open(page, 'secData');
  const search = page.locator('#dataSearch');
  await search.fill('61S');
  const matches = page.locator('#dataResultCount');
  const count = await matches.innerText();
  await search.blur();
  await activate(search, hasTouch);
  await expect(search).toHaveValue('61S');
  await expect(search).not.toHaveAttribute(pending, '');
  await expect(matches).toHaveText(count);
});
