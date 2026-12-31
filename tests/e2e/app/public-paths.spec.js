import { test, expect } from '@playwright/test';
import { downloadRabiChart, exportRabiConfig, goLevelsPage, rabiConfigHash, showRabiChart } from '../../helpers/docs-sidebar.js';

const t2 = ['T2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const selection = new URLSearchParams({ selection: JSON.stringify(t2) });

for (const prefix of ['/', '/171YbDatabase/', '/171YbDatabase-preview/']) {
  test(`${prefix} loads lazy resources, restores a legacy workpoint and exports its chart`, async ({ page, request }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(`${prefix}?${selection}#secRabi`);
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
    await page.locator('#beamDefinitionSettings > summary').click();
    await page.locator('#beamSizeKind').selectOption('diameter');
    await page.locator('.rp-calc-unit[data-field="waist"]').selectOption('mm');
    await page.locator('#rpCalcP').fill('1');
    await page.locator('#rpCalcW').fill('1');
    await expect(page.locator('#rabiResult strong')).toHaveText('5.52367 MHz');
    await expect(page.locator('[data-result-pi-time]')).toHaveText('90.5195 ns');
    const config = await exportRabiConfig(page);
    await showRabiChart(page, 'curve');
    expect((await downloadRabiChart(page, 'curve', 'csv')).bytes.length).toBeGreaterThan(0);
    await goLevelsPage(page);
    await expect(page.locator('#secLevel')).toBeVisible();
    const legacy = new URLSearchParams(rabiConfigHash(config, { version: '1' }));
    legacy.set('workpoint', JSON.stringify({ ...config, exportedAt: '2026-12-31T00:00:00.000Z' }));
    await page.goto(`${prefix}#${legacy}`);
    await expect(page.locator('#configStatus')).toContainText('已恢复工作点');
    await expect(page.locator('#rpCalcW')).toHaveValue('1');
    await page.goto(`${prefix}#${rabiConfigHash(config)}`);
    await expect(page.locator('#configStatus')).toContainText('已恢复工作点');
    expect(errors).toEqual([]);

    for (const relative of ['build-info.json', 'artifact-manifest.json', 'assets/05.21_yb171_65s_hyperfine.csv']) {
      expect((await request.head(`${prefix}${relative}`)).status()).toBe(200);
    }
    for (const relative of ['references/index.json', 'data/literature/index.json', 'tests/helpers/browser-server.cjs']) {
      expect((await request.get(`${prefix}${relative}`)).status()).toBe(404);
    }
  });
}
