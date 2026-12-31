import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { CORE_TRANSITIONS } from '../../../src/catalog/catalog.js';
import { exportCalculationConfig } from '../../../src/app/state/config.js';
import {
  chooseRabiChannel, exportRabiConfig, goLevelsPage, goRabiPage, gotoRabiRecord,
  gotoRabiSelectionRecord, rabiConfigHash, rabiSelectionHash,
} from '../../helpers/docs-sidebar.js';

const status = page => page.locator('#configStatus');

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await ready(page);
});

test('legacy selection and workpoint record links open in a new tab with the intended inputs', async ({ page, context }) => {
  await page.locator('#levelDiagram .transition-line[data-id="T3"]').press('Enter');
  await goRabiPage(page);
  const selectionText = new URL(page.url()).searchParams.get('selection');
  const selectionHash = rabiSelectionHash(selectionText);
  expect(new URLSearchParams(selectionHash).get('record')).toBe('T3');
  const opened = await context.newPage();
  await gotoRabiSelectionRecord(opened, selectionText);
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'T3');
  await expect(status(opened)).toContainText('已定位跃迁记录');

  await chooseRabiChannel(page, '0.5|0.5|0.5|0.5|0');
  await page.locator('#rpCalcP').fill('4');
  await page.locator('#rpCalcW').fill('75');
  const pointConfig = await exportRabiConfig(page);
  const pointHash = rabiConfigHash(pointConfig);
  expect(new URLSearchParams(pointHash).get('record')).toBe('T3');
  await gotoRabiRecord(opened, pointConfig);
  await expect(status(opened)).toContainText('已恢复工作点');
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-mode', 'explicit');
  await expect(opened.locator('#rpCalcP')).toHaveValue('4');
  await expect(opened.locator('#rpCalcW')).toHaveValue('75');
  await expect(opened.locator('#rabiTransition')).toHaveAttribute('data-transition-id', 'T3');
});

test('restoring the same Rydberg workpoint preserves the channel and clears invalid n and ν drafts', async ({ page, context }) => {
  const n = page.locator('#rydbergN');
  const nu = page.locator('#rydbergNu');
  await n.fill('66');
  await expect(page.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'NS-66-F32');
  const savedNu = await nu.inputValue();
  await goRabiPage(page);
  await chooseRabiChannel(page, '0.5|-0.5|1.5|-0.5|0');
  const link = `./#${rabiConfigHash(await exportRabiConfig(page))}`;
  const opened = await context.newPage();
  await opened.goto(link);
  await ready(opened);
  await opened.evaluate(() => { location.hash = '#secRabi'; });
  await expect(status(opened)).toContainText('已恢复工作点');
  await expect(opened.locator('#rabiResult')).toBeVisible();
  await expect(opened.locator('#rabiTransition')).toHaveAttribute('data-transition-id', 'NS-66-F32');
  await expect(opened.locator('#atlasMfFpSeg [data-fp="1.5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(opened.locator('#atlasMfCoefficientRows button[aria-pressed="true"]')).toHaveAttribute('data-channel-key', '0.5|-0.5|1.5|-0.5|0');

  await goLevelsPage(page);
  await n.fill('28');
  await n.press('Enter');
  await expect(n).toHaveAttribute('aria-invalid', 'true');
  await goLevelsPage(page);
  await expect(n).toHaveValue('66');
  await expect(n).not.toHaveAttribute('aria-invalid', 'true');
  await nu.fill('0');
  await nu.press('Enter');
  await expect(nu).toHaveAttribute('aria-invalid', 'true');
  await goRabiPage(page);
  await expect(nu).toHaveValue(savedNu);
  await expect(nu).not.toHaveAttribute('aria-invalid', 'true');
  await page.locator('#rpCalcP').fill('4');
  await expect(n).toHaveValue('66');
  await expect(page.locator('#rydbergInputMessage')).toBeEmpty();

  await page.evaluate(href => { location.hash = new URL(href, location.href).hash; }, link);
  await expect(status(page)).toContainText('已恢复工作点');
  await expect(n).toHaveValue('66');
  await expect(nu).toHaveValue(savedNu);
  await expect(n).not.toHaveAttribute('aria-invalid', 'true');
  await expect(nu).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#rydbergInputMessage')).toBeEmpty();
});

test('series and legacy R2 links distinguish both F′ choices and show older dataset versions', async ({ page, context }) => {
  const n = page.locator('#rydbergN');
  await n.fill('29');
  await n.press('Tab');
  await page.locator('#atlasMfFpSeg [data-fp="0.5"]').click();
  await expect(page.locator('#atlasMfFpSeg [data-fp="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  await goRabiPage(page);
  const selectionText = new URL(page.url()).searchParams.get('selection');
  const seriesHash = rabiSelectionHash(selectionText);
  const opened = await context.newPage();
  await opened.goto(`./#${seriesHash}`);
  await ready(opened);
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'NS-29-F12');
  await expect(opened.locator('#rydbergN')).toHaveValue('29');
  await expect(opened.locator('#rydbergNu')).toHaveValue('24.5448869845');
  await expect(opened.locator('#rydbergFp')).toHaveCount(0);
  await expect(opened.locator('#atlasMfFpSeg [data-fp="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(opened.locator('#atlasMfFpSeg [data-fp="1.5"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(opened.locator('#atlasMfCoefficientRows tr[data-key]')).toHaveCount(10);
  await expect(opened.locator('#rydbergLegacyContext')).toHaveAttribute('hidden', '');
  await opened.reload();
  await ready(opened);
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'NS-29-F12');
  await expect(opened.locator('#rydbergN')).toHaveValue('29');
  await expect(opened.locator('#rydbergNu')).toHaveValue('24.5448869845');
  await expect(opened.locator('#atlasMfFpSeg [data-fp="0.5"]')).toHaveAttribute('aria-pressed', 'true');

  const config = exportCalculationConfig({
    transition: CORE_TRANSITIONS.find(transition => transition.id === 'R2'),
    F_lower: 0.5, F_upper: 1.5, pol: 'sigmap', P_mW: 12, w_um: 40, solveFor: 'rabi',
  });
  await gotoRabiRecord(page, config);
  await expect(page.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'R2');
  const legacyConfig = exportCalculationConfig({
    transition: CORE_TRANSITIONS.find(transition => transition.id === 'R2'),
    F_lower: 0.5, F_upper: 1.5, pol: 'sigmap', P_mW: 12, w_um: 40, solveFor: 'rabi',
  }, { datasetVersion: '2026.11.10.2', datasetHash: '946cabc410ba50e842c5b746fa6a6c149dd514c37c8c94b6ff4350b4a8178271' });
  const fields = new URLSearchParams(rabiConfigHash(legacyConfig));
  expect(fields.get('record')).toBe('R2');
  expect(fields.get('fp')).toBe('1.5');
  const legacyLink = `./#${fields.toString()}`;
  await opened.goto(legacyLink);
  await ready(opened);
  await expect(status(opened)).toContainText(/2026\.11\.10\.2.*与当前.*不同/);
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'R2');
  await opened.evaluate(() => { location.hash = '#secLevel'; });
  await expect(opened.locator('#rydbergLegacyContext')).toBeVisible();
  await expect(opened.locator('#atlasMfFpGroup')).toBeVisible();
  await expect(opened.locator('#atlasMfFpSeg [data-fp="1.5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(opened.locator('#rydbergFp')).toHaveCount(0);
  await expect(opened.locator('#rabiResult')).toHaveAttribute('data-status', 'needs-channel');

  fields.set('record', '../../../index.html');
  await opened.evaluate(href => { location.hash = new URL(href, location.href).hash; }, `./#${fields.toString()}`);
  await expect(status(opened)).toContainText('记录链接无法恢复');
  await expect(opened.locator('#selectionContext')).toHaveAttribute('data-selection-transition', 'R2');
});

test('manifest and adopted data file are served with the cited hash and another tool keeps manual copy fallback', async ({ page }) => {
  const manifestResponse = await page.request.get('./data/dataset.json');
  const fileResponse = await page.request.get('./data/transitions.json');
  expect(manifestResponse.ok()).toBe(true);
  expect(fileResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  const match = manifest.files.find(file => file.path === 'data/transitions.json');
  expect(createHash('sha256').update(await fileResponse.body()).digest('hex')).toBe(match.sha256);

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { async writeText() { throw Error('clipboard unavailable'); } } });
  });
  await page.locator('#levelDiagram .transition-line[data-id="T3"]').press('Enter');
  await goRabiPage(page);
  await chooseRabiChannel(page, '0.5|0.5|0.5|0.5|0');
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  const zeeman = page.locator('#secZeeman');
  await expect(zeeman).toBeVisible();
  const toolbar = zeeman.locator('[data-tool-records]');
  await toolbar.locator('[data-record-action="selection"]').click();
  await expect(toolbar.locator('[data-tool-status]')).toContainText('请手动复制');
  await expect(toolbar.locator('textarea')).toBeVisible();
  await expect(toolbar.locator('textarea')).toHaveValue(/selection=/);
  await expect(page.locator('#rabiSourceEntry')).toBeHidden();
  await expect(page.locator('#rabiRecords, #recordLinks, #rabiFormulaOpen, #rabiFormulaDialog')).toHaveCount(0);
});
