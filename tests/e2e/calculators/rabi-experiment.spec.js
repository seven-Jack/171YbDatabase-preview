import {test,expect} from '@playwright/test';
import {goRabiPage, openPolarizationDiagram, openRabiEvidence, selectRabiUnit } from '../../helpers/docs-sidebar.js';

test('the auxiliary clock operating point displays the current prediction without claiming experimental agreement',async({page},testInfo)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('index.html');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready','true');
  await page.locator('#levelDiagram .transition-line[data-id="T3"]').press('Enter');
  await openPolarizationDiagram(page);
  await page.locator('#atlasMfCoefficientRows [data-channel-key="0.5|0.5|0.5|0.5|0"]').click();
  await expect(page).toHaveURL(/#atlasMfPanel$/);
  await goRabiPage(page);
  await expect(page.locator('#selectionContext')).toHaveAttribute('data-selection-transition','T3');
  await expect(page.locator('#currentContext .selection-context-channel')).toContainText('mF′=+1/2 · π');
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
  await page.locator('#rpCalcP').fill('70');
  await page.locator('#rpCalcW').fill('200');
  await expect(page.locator('.rp-calc-unit[data-field="rabi"]')).toHaveValue('Hz');
  await expect(page.locator('#rpCalcR')).toHaveValue('13.9086');
  await expect(page.locator('#rabiResult strong')).toHaveText('13.9086 Hz');
  await expect(page.locator('#rabiResult .result-evidence, #rabiResult [data-evidence-open]')).toHaveCount(0);
  const review = await openRabiEvidence(page);
  await expect(review).toContainText(/未独立(?:实验)?验证/);
  await expect(page.locator('#inputError')).toBeHidden();
  expect(errors).toEqual([]);
  await goRabiPage(page);
  await page.screenshot({path:testInfo.outputPath('pizzocaro-auxiliary-operating-point.png')});
});
