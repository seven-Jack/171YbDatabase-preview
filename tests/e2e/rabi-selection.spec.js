import { expect, test } from '@playwright/test';
import { CORE_TRANSITIONS } from '../../src/data/catalog.js';
import { exportCalculationConfig } from '../../src/state/config.js';

async function openRabi(page, selection) {
  const query = selection ? `?${new URLSearchParams({ selection: JSON.stringify(selection) })}` : '';
  await page.goto(`./${query}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test('Rabi offers the T lines directly and uses exact nS results for keyboard selection', async ({ page }) => {
  await openRabi(page);
  const transition = page.locator('#toolsTransition');
  const channel = page.locator('#toolsChannel');
  const n = page.getByRole('textbox', {name:'里德堡主量子数 n'});
  const status = page.locator('#rabiRydbergStatus');
  const matches = transition.locator('optgroup[label="里德堡 nS 检索结果"] option');
  await expect(status).toHaveText('输入整数 n 查找 nS 跃迁。');
  await expect(transition.locator('optgroup')).toHaveCount(1);
  await expect(transition.locator('option[value="R2"]')).toHaveCount(0);
  await expect(transition.locator('option[value="T3"]')).toHaveText('T3 · ¹S₀ → ³P₀');
  await transition.selectOption('T3');
  await channel.selectOption('0.5|0.5|0.5|0.5|0');

  await n.fill('161');
  await expect(status).toHaveText('未收录 161S 跃迁。');
  await expect(matches).toHaveCount(0);
  await n.fill('61.5');
  await expect(status).toHaveText('请输入正整数 n。');
  await n.fill('');
  await expect(status).toHaveText('输入整数 n 查找 nS 跃迁。');
  await n.pressSequentially('61');
  await expect(status).toContainText('找到 2 条 61S 跃迁');
  await expect(matches).toHaveText(['R61 · ³P₀ → 61S · F′=1/2', 'R61 · ³P₀ → 61S · F′=3/2']);
  await expect(transition).toHaveValue('T3');
  await expect(channel).toHaveValue('0.5|0.5|0.5|0.5|0');

  await n.press('Enter');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(transition).toHaveValue('NS-61-F32');
  await expect(transition).toBeFocused();
  await expect(channel).toHaveValue('');
  await expect(channel.locator('optgroup[label^="F′=1/2"]')).toHaveCount(0);
  await expect(channel.locator('optgroup[label^="F′=3/2"]')).toHaveCount(3);
  await channel.selectOption('0.5|0.5|1.5|1.5|1');
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');

  await n.fill('62');
  await expect(matches).toHaveText(['R62 · ³P₀ → 62S · F′=1/2', 'R62 · ³P₀ → 62S · F′=3/2']);
  await expect(transition).toHaveValue('NS-61-F32');
  await transition.selectOption('NS-62-F12');
  await expect(channel).toHaveValue('');
  await expect(channel.locator('optgroup[label^="F′=3/2"]')).toHaveCount(0);
  await expect(channel.locator('optgroup[label^="F′=1/2"]')).toHaveCount(3);
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  await expect(n).toBeHidden();
  await expect(transition.locator('optgroup[label="里德堡 R 跃迁"]')).toHaveCount(1);
  await expect(transition).toHaveValue('NS-62-F12');
  await page.evaluate(() => { location.hash = '#secRabi'; });
  await expect(n).toHaveValue('62');
  await expect(matches).toHaveCount(2);
});

test('Rabi displays the restored legacy ID and exact channel after opening an old link or config', async ({ page }) => {
  const key = '0.5|0.5|1.5|1.5|1';
  await openRabi(page, ['R2', .5, 1.5, 'sigmap', key, null]);
  const transition = page.locator('#toolsTransition');
  const channel = page.locator('#toolsChannel');
  await expect(transition).toHaveValue('R2');
  await expect(transition.locator('option:checked')).toHaveText('R65 · ³P₀ → 65S · 历史 R2');
  await expect(transition.locator('optgroup')).toHaveCount(1);
  await expect(channel).toHaveValue(key);
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');

  const config = exportCalculationConfig({
    transition: CORE_TRANSITIONS.find(row => row.id === 'R2'),
    F_lower: .5, F_upper: 1.5, pol: 'sigmap', P_mW: 12, w_um: 40, solveFor: 'rabi',
  });
  await transition.selectOption('T3');
  await page.locator('#configFile').setInputFiles({
    name: 'legacy-r2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(config)),
  });
  await expect(transition).toHaveValue('R2');
  await expect(page.locator('#rpCalcP')).toHaveValue('12');
  await expect(page.locator('#rpCalcW')).toHaveValue('40');
});

test('Rabi keeps both selector labels beside their fields and fits long options within the viewport', async ({ page }) => {
  await openRabi(page, ['NS-61-F32', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  const transition = page.locator('#toolsTransition');
  const channel = page.locator('#toolsChannel');
  await expect(transition).toHaveValue('NS-61-F32');
  await expect(transition.locator('option:checked')).toHaveText('R61 · ³P₀ → 61S · F′=3/2');
  await expect(channel.locator('option:checked')).toHaveText('F=1/2, mF=+1/2 → F′=3/2, mF′=+3/2 · σ⁺');
  const layout = await page.locator('#toolsSelection').evaluate(host => {
    const rect = element => element.getBoundingClientRect();
    const fields = [...host.querySelectorAll(':scope > label')];
    const labels = fields.map(field => rect(field.querySelector('span')));
    const selects = fields.map(field => rect(field.querySelector('select')));
    return {
      labelsBeside: labels.every((label, index) => label.right < selects[index].left &&
        label.top >= selects[index].top && label.bottom <= selects[index].bottom),
      sameRow: selects[0].top === selects[1].top,
      compact: selects.every(select => select.width < 350),
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(layout.labelsBeside).toBe(true);
  expect(layout.sameRow).toBe(layout.width > 640);
  expect(layout.compact).toBe(true);
  expect(layout.scrollWidth).toBe(layout.width);

  await channel.click();
  const picker = await channel.evaluate(select => {
    const options = [...select.querySelectorAll('optgroup option')];
    return {
      open: select.matches(':open'),
      optionsFit: options.every(option => {
        const {left, right} = option.getBoundingClientRect();
        return left >= 0 && right <= document.documentElement.clientWidth && option.scrollWidth <= option.clientWidth;
      }),
    };
  });
  expect(picker).toEqual({open:true, optionsFit:true});
});
