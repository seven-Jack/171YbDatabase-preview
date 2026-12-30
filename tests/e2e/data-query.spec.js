import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const readData = path => JSON.parse(readFileSync(new URL(`../../data/${path}`, import.meta.url)));

async function openData(page, hash) {
  await page.goto(`./#${hash}`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test('物性页与计算工具共享逐态 C₆ 和势能档案', async ({ page }) => {
  const c6 = readData('literature/rydcalc-c6/rydberg-c6.json');
  const fine = readData('literature/rydcalc-c6/rydberg-pair-potentials-f32-fine.json');
  const extended = readData('literature/rydcalc-c6/73s-f32-full-grid.json');
  await openData(page, 'interactionCatalog');
  const result = page.locator('#interactionCatalog');
  await expect(result).toHaveAttribute('aria-busy', 'false');
  const select = result.locator('#queryInteractionState');
  for (const id of ['NS-50-F32', 'NS-65-F32', 'NS-73-F32']) {
    const archiveRow = c6.states.find(row => row.id === id);
    const curve = fine.states.find(row => row.stateId === id);
    await select.selectOption(id);
    await expect(result.locator('[data-query-c6]')).toHaveAttribute('data-query-c6', String(archiveRow.c6_GHz_um6));
    await expect(result.locator('[data-query-r10]')).toHaveAttribute('data-query-r10', String(curve.tenPercentDeviationCrossing.linearEstimate_um));
    await expect(result).toContainText(archiveRow.sourceStateId);
  }
  await result.locator('#queryInteractionTier').selectOption('extended');
  await expect(result.locator('[data-query-r10]')).toHaveAttribute('data-query-r10', String(extended.tenPercentDeviationCrossing.linearEstimate_um));
  await result.getByText(/^查看采样网格/).click();
  const grid = result.getByRole('region', { name: '对态势能采样网格' });
  await expect(grid.locator('tbody tr')).toHaveCount(extended.points.length);
  for (const index of [0, 30, 70]) {
    await expect(grid.locator('tbody tr').nth(index).locator('td').nth(1)).toHaveAttribute('data-value', String(extended.points[index].V_over_h_MHz));
  }
  await result.getByText(/^查看全部/).click();
  await expect(result.locator('[data-query-c6-id]')).toHaveCount(c6.states.length);
  await result.getByRole('button', { name: '在计算工具中打开' }).click();
  await expect(page.locator('#toolsTransition')).toHaveValue('NS-73-F32');
  await expect(page.locator('[data-rydberg-c6]')).toHaveAttribute('data-rydberg-c6', String(c6.states.find(row => row.id === 'NS-73-F32').c6_GHz_um6));
});
