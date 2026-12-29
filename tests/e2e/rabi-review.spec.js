import { expect, test } from '@playwright/test';

const nsSelection = ['NS-61-F12', 0.5, 0.5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];

async function openSelection(page, selection) {
  await page.goto(`./?${new URLSearchParams({ selection: JSON.stringify(selection) })}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(selection));
}

test('rabi distinguishes pending, forbidden and mismatched selection links', async ({ page }) => {
  const result = page.locator('#rabiResult');
  const channel = page.locator('#toolsChannel');
  const pending = nsSelection.with(4, null);
  await openSelection(page, pending);
  await expect(result).toHaveAttribute('data-status', 'needs-channel');
  await expect(page.locator('#inputError')).toBeHidden();
  await expect(page.locator('#rabiScanStatus')).toContainText('扫描需要所选 mF 通道');
  await result.getByRole('button', { name: '选择 mF 通道' }).click();
  await expect(channel).toBeFocused();
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(pending));

  const forbidden = nsSelection.with(4, '0.5|0.5|0.5|0.5|1');
  await openSelection(page, forbidden);
  const forbiddenUrl = page.url();
  await expect(result).toHaveAttribute('data-status', 'forbidden');
  await expect(page.locator('#toolsTransition')).toHaveValue('NS-61-F12');
  await expect(result).toContainText('σ⁺ 需要 ΔmF=+1，当前 ΔmF=0');
  await page.locator('#rpCalcP').fill('2');
  expect(page.url()).toBe(forbiddenUrl);
  await result.getByRole('button', { name: '改选允许的 mF 通道' }).click();
  await channel.selectOption(nsSelection[4]);
  await expect(result).toHaveAttribute('data-status', 'valid');
  expect(new URL(page.url()).searchParams.get('selection')).toBe(JSON.stringify(nsSelection));

  for (const mismatch of [nsSelection.with(0, 'NS-legacy'), nsSelection.with(4, 'old-channel')]) {
    await openSelection(page, mismatch);
    const mismatchUrl = page.url();
    await expect(result).toHaveAttribute('data-status', 'mismatch');
    await expect(result).toContainText('数据或旧链接对不上');
    await expect(result).toContainText(mismatch[0]);
    await expect(result.locator('.result-number')).toHaveText('—');
    await page.locator('#rpCalcP').fill('3');
    expect(page.url()).toBe(mismatchUrl);
  }
});

test('rabi reports extreme conversions and distinguishes zero inverse waist cases', async ({ page }) => {
  await openSelection(page, nsSelection);
  const error = page.locator('#inputError');
  const power = page.locator('#rpCalcP');
  const waist = page.locator('#rpCalcW');
  for (const value of ['1e-322', '1e300', '1e-400']) {
    await power.fill(value);
    await expect(error).toContainText('下溢或溢出');
  }
  await power.fill('1');
  for (const value of ['1e200', '1e-150']) {
    await waist.fill(value);
    await expect(error).toContainText('下溢或溢出');
  }
  await waist.fill('50');
  await page.locator('#calcSolveFor').selectOption('waist');
  await power.fill('0');
  await expect(error).toContainText('任何有限束腰都无法达到正目标频率');
  const target = page.locator('#rpCalcR');
  await target.fill('0');
  await expect(error).toContainText('束腰无法唯一确定');
  await power.fill('1');
  await expect(error).toContainText('无法达到零目标频率');
});
