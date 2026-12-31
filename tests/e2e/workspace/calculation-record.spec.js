import { test, expect } from '@playwright/test';
import { goRabiPage, openRabiEvidence, openRabiSources, selectRabiUnit } from '../../helpers/docs-sidebar.js';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
const t2Selection = ['T2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
const t3Selection = ['T3', 0.5, 0.5, 'pi', '0.5|0.5|0.5|0.5|0', null];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test('Rabi footer has one collapsed source reference with literature, values, conditions and evidence modules', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openSelection(page, t2Selection);
  for (const selector of ['#rabiFormulaOpen', '#rabiFormulaDialog', '#rabiRecords', '#recordLinks', '#configExport', '#configFile', '#recordSnapshot', '#calculationRecordExport', '[data-copy-record]']) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await expect(page.locator('.rabi-disclosures')).not.toContainText('公式与推导');
  await expect(page.locator('.rabi-disclosures')).not.toContainText('记录与复现');
  const entry = page.locator('#rabiSourceEntry');
  await expect(entry.locator(':scope > summary')).toContainText('来源参考');
  await expect(entry).not.toHaveAttribute('open', '');
  await expect(page.locator('#rabiSourceReference')).toContainText('Kroeze');
  await expect(page.locator('#rabiSourceReference')).toContainText('表 10');
  await expect(page.locator('#rabiSourceReference')).toHaveAttribute('data-source-id', 'ref-01');
  const content = entry.locator('.rabi-source-content');
  await expect(content).toBeHidden();

  await entry.locator(':scope > summary').click();
  await expect(entry).toHaveAttribute('open', '');
  await expect(content).toBeVisible();
  for (const [module, heading] of [['literature', '文献'], ['values', '数值出处'], ['conditions', '适用条件']]) {
    await expect(content.locator(`[data-source-module="${module}"] > h4`)).toHaveText(heading);
  }
  await expect(content.locator('[data-source-module="literature"] .source-literature-item')).toHaveCount(1);
  await expect(content.locator('[data-source-module="literature"]')).toContainText('Kroeze, Kristensen, Pucher');
  await expect(content.locator('[data-source-module="literature"] .source-literature-link')).toHaveCount(1);
  await expect(content.locator('[data-source-module="literature"]')).toContainText('Table 10');
  await expect(content.locator('[data-source-module="values"] [data-source-field="d_num"]')).toContainText('0.5398 ea₀');
  await expect(content.locator('[data-source-module="values"] [data-source-field="d_num"]')).toContainText('J 级约化量');
  await expect(content.locator('[data-source-module="conditions"]')).toContainText('当前版本采用');
  await expect(content.locator('[data-source-module="conditions"]')).toContainText('当前跃迁记录的计算输入');
  await expect(page.locator('[data-rabi-evidence-title]')).toHaveText('证据说明');
  await expect(page.getByTestId('evidence-review')).toBeVisible();
  await expect(page.getByTestId('evidence-review')).toContainText('文献理论基准相容');
  await expect(page.getByTestId('evidence-review')).toContainText('未独立实验验证');
  await expect(page.locator('#transitionKnowledge .knowledge-section[aria-label="字段来源索引"]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('source modules keep same-paper table, page, branch and evidence distinctions traceable', async ({ page }) => {
  await openSelection(page, t2Selection);
  const source = await openRabiSources(page);
  // The same arXiv paper appears in two distinct evidence sections; neither is dropped by URL alone.
  await expect(source.locator('[data-evidence-section="atomic-support-T2"] a[href*="2509.04416v2"]')).toHaveCount(1);
  await expect(source.locator('[data-evidence-section="comparison-kroeze-t2-theory"] a[href*="2509.04416v2"]')).toHaveCount(1);
  await expect(source.locator('[data-source-module="literature"] .source-literature-link')).toHaveCount(1);
  await expect(source.locator('[data-source-module="values"] [data-source-field="d_num"] .source-audit')).toContainText('Table 10');
  await expect(source.locator('[data-source-module="values"] [data-source-field="wavelength_vac_nm"] .source-audit')).toContainText('wavelength_vac');
  await expect(source.locator('[data-source-module="literature"]')).toContainText('dipole_reduced_J_Racah');
  await expect(source.locator('[data-source-module="literature"]')).toContainText('wavelength_vac');

  await openSelection(page, t3Selection);
  const t3Source = await openRabiSources(page);
  await expect(t3Source.locator('[data-source-module="literature"]')).toContainText('Table 9');
  await expect(t3Source.locator('[data-source-module="literature"]')).toContainText('NOT Table9');
  await expect(t3Source.locator('[data-literature-source="internal-t3-20260908"]')).toContainText('no original notebook/run artifact located');
  await expect(t3Source.locator('[data-source-module="values"] [data-source-field="d_num"]')).toContainText('本工作计算');
  await expect(t3Source.locator('[data-source-module="values"] [data-source-field="d_num"]')).toContainText('有效 F 级约化量');
  await expect(t3Source.locator('[data-evidence-section="xu"] a')).toHaveCount(1);
  await expect(t3Source.locator('[data-evidence-section="offer"] a')).toHaveCount(3);
  await expect(t3Source.locator('[data-evidence-section="comparison-pizzocaro-578-workpoint"] a')).toHaveCount(1);
  await expect(page.locator('#rabiSourceLinks')).toContainText('Pizzocaro 2017 条件对照');

  await openSelection(page, ['R2', 0.5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  const r2Source = await openRabiSources(page);
  await expect(r2Source.locator('[data-source-module="literature"]')).toContainText('yb_matrix_elements.csv line 158');
  await expect(r2Source.locator('[data-source-module="literature"]')).toContainText('yb_matrix_elements.csv line 33');
  await expect(r2Source.locator('[data-source-module="literature"]')).toContainText('D_F = 2 M_fi');
  await expect(r2Source.locator('[data-source-module="conditions"] [data-r017-access]')).toContainText('需要 Calculation 仓库的授权访问');
  await expect(r2Source.locator('a[href*="/Calculation/"]')).toHaveCount(0);
  await expect(page.locator('#rabiSourceReference')).toContainText('F′=3/2');
  await expect(page.locator('#rabiSourceReference')).toHaveAttribute('data-source-id', 'internal-r017-20261110');

  await openSelection(page, nsSelection);
  const nsSource = await openRabiSources(page);
  await expect(page.locator('#rabiSourceReference')).toHaveAttribute('data-source-id', 'internal-r017-ns-20261111');
  await expect(page.locator('#rabiSourceReference')).toContainText('F′=1/2');
  await expect(nsSource.locator('[data-source-module="literature"]')).toContainText('171Yb:n61:nu56.2504874551');
  await expect(nsSource.locator('[data-evidence-section="r017-NS-61-F12"]')).toContainText('取得 Calculation 仓库权限');
  await expect(nsSource.locator('[data-evidence-section="r017-NS-61-F12"]')).toContainText('delivery_20261111T085031Z');
  await page.locator('#toolsChannel').selectOption('0.5|0.5|1.5|1.5|1');
  await expect(page.locator('#rabiSourceReference')).toContainText('F′=3/2');
  await expect(page.locator('#rabiSourceReference')).toHaveAttribute('data-source-branch', '1.5');
});

test('opening the source reference keeps calculation state and exposes the evidence statuses and Pizzocaro comparison', async ({ page }) => {
  await openSelection(page, t3Selection);
  await goRabiPage(page);
  await selectRabiUnit(page.locator('.rp-calc-unit[data-field="power"]'), 'nW');
  await page.locator('#rpCalcP').fill('70');
  await page.locator('#rpCalcW').fill('200');
  const before = await page.locator('#rabiResult > strong').textContent();
  const entry = page.locator('#rabiSourceEntry');
  await entry.locator(':scope > summary').focus();
  await page.keyboard.press('Enter');
  await expect(entry).toHaveAttribute('open', '');
  const review = page.getByTestId('evidence-review');
  for (const key of ['source', 'formula', 'comparison', 'experiment']) {
    await expect(page.getByTestId(`evidence-row-${key}`)).toHaveCount(1);
  }
  await expect(page.getByTestId('evidence-row-source')).toHaveAttribute('data-evidence-status', 'checked');
  await expect(page.getByTestId('evidence-row-experiment')).toHaveAttribute('data-evidence-status', 'not-closed');
  await page.getByRole('link', { name: 'Pizzocaro 2017 条件对照' }).click();
  const comparison = page.locator('#pizzocaroT3Comparison');
  await expect(comparison).toHaveAttribute('open', '');
  await expect(comparison).toContainText('70 nW · 200 µm');
  await expect(page.locator('#rabiResult > strong')).toHaveText(before);
  await expect(review).toBeVisible();
  const opened = await openRabiEvidence(page);
  await expect(opened).toBeVisible();
});
