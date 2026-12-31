import { expect, test } from '@playwright/test';
import { CORE_TRANSITIONS } from '../../src/data/catalog.js';
import { exportCalculationConfig } from '../../src/state/config.js';
import { chooseRabiTransition, openRabiRecords } from './docs-sidebar.js';

async function openRabi(page, selection) {
  const query = selection ? `?${new URLSearchParams({ selection: JSON.stringify(selection) })}` : '';
  await page.goto(`./${query}#secRabi`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test('Rabi offers the T lines directly and uses exact nS results for keyboard selection', async ({ page }) => {
  await openRabi(page);
  const transition = page.locator('#rabiTransition');
  const panel = page.getByRole('group', {name:'选择跃迁线', exact:true});
  const channel = page.locator('#toolsChannel');
  const n = page.locator('#rabiRydbergN');
  const status = page.locator('#rabiRydbergStatus');
  const matches = page.locator('#rabiRydbergMatches button');
  await expect(n).toBeHidden();
  await expect(transition).toHaveAttribute('aria-expanded', 'false');
  await transition.press('Enter');
  await expect(panel.getByRole('textbox', {name:'里德堡主量子数 n'})).toBeFocused();
  await expect(status).toHaveText('输入整数 n 查找 nS 跃迁。');
  const direct = panel.getByRole('group', {name:'主跃迁'}).getByRole('button');
  await expect(direct).toHaveCount(7);
  await expect(panel.locator('button[data-transition-id="R2"]')).toHaveCount(0);
  await panel.getByRole('button', {name:'T3 · ¹S₀ → ³P₀'}).click();
  await expect(n).toBeHidden();
  await expect(channel.locator('optgroup')).toHaveAttribute('label', 'F′=1/2');
  await expect(channel.locator('optgroup option')).toHaveCount(4);
  await channel.selectOption('0.5|0.5|0.5|0.5|0');
  await chooseRabiTransition(page, 'T3');
  await expect(channel).toHaveValue('0.5|0.5|0.5|0.5|0');

  await transition.press('Space');
  await expect(n).toBeFocused();
  await n.fill('161');
  await expect(status).toHaveText('未收录 161S 跃迁。');
  await expect(matches).toHaveCount(0);
  await n.fill('61.5');
  await expect(status).toHaveText('请输入正整数 n。');
  await expect(n).toHaveAttribute('aria-invalid', 'true');
  await n.fill('');
  await expect(status).toHaveText('输入整数 n 查找 nS 跃迁。');
  await n.pressSequentially('61');
  await expect(status).toContainText('找到 1 条 61S 跃迁');
  await expect(matches).toHaveText(['R61 · ³P₀ → 61S']);
  await expect(transition).toHaveAttribute('data-transition-id', 'T3');
  await expect(channel).toHaveValue('0.5|0.5|0.5|0.5|0');

  await n.press('Escape');
  await expect(panel).toBeHidden();
  await expect(transition).toBeFocused();
  await transition.press('Enter');
  await expect(n).toHaveValue('61');
  await n.press('ArrowDown');
  await expect(matches.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel).toBeHidden();
  await expect(transition).toHaveAttribute('data-transition-id', 'NS-61-F12');
  await expect(transition).toBeFocused();
  await expect(channel).toHaveValue('');
  expect(await channel.locator('optgroup').evaluateAll(groups => groups.map(group => group.label)))
    .toEqual(['F′=1/2', 'F′=3/2']);
  await channel.selectOption('0.5|0.5|1.5|1.5|1');
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');

  await transition.click();
  await n.fill('62');
  await expect(matches).toHaveText(['R62 · ³P₀ → 62S']);
  await expect(transition).toHaveAttribute('data-transition-id', 'NS-61-F32');
  await matches.first().click();
  await expect(channel).toHaveValue('');
  expect(await channel.locator('optgroup').evaluateAll(groups => groups.map(group => group.label)))
    .toEqual(['F′=1/2', 'F′=3/2']);
  await transition.click();
  await page.evaluate(() => { location.hash = '#secZeeman'; });
  await expect(n).toBeHidden();
  await expect(transition).toBeVisible();
  await expect(transition).toHaveAttribute('data-transition-id', 'NS-62-F12');
  await transition.click();
  await expect(panel.getByRole('group', {name:'历史里德堡跃迁'})).toBeVisible();
  await expect(matches).toHaveText(['R62 · ³P₀ → 62S · F′=1/2', 'R62 · ³P₀ → 62S · F′=3/2']);
  await expect(channel.locator('optgroup[label$=" · π"]')).toHaveCount(2);
  await page.evaluate(() => { location.hash = '#secRabi'; });
  await expect(n).toBeHidden();
  await transition.click();
  await expect(n).toHaveValue('62');
  await expect(matches).toHaveCount(1);
});

test('Rabi source reference sits at the bottom source area and follows transition and F′ branch', async ({ page }) => {
  await openRabi(page, ['T2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  const ref = page.locator('#rabiSourceReference');
  await expect(page.locator('#currentContext a[href="#selectedSource"]')).toHaveCount(0);
  await expect(page.locator('#toolsContextSection .tools-context-actions a')).toHaveCount(2);
  await expect(page.locator('[data-rabi-sources-slot] #rabiSourceReference')).toHaveCount(1);
  await expect(ref).toBeVisible();
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('href', '#selectedSource');
  await expect(ref.locator('[data-rabi-source-link]')).toContainText('来源 · Kroeze 等 · 表 10 · F′=3/2');
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('data-source-id', 'ref-01');
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('data-source-branch', '1.5');

  await chooseRabiTransition(page, 'T3');
  await expect(ref.locator('[data-rabi-source-link]')).toContainText('T3 内部补充记录 · F′=1/2');
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('data-source-id', 'internal-t3-20260908');
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('data-source-branch', '0.5');

  await openRabi(page, ['R2', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  await expect(ref.locator('[data-rabi-source-link]')).toHaveAttribute('data-source-id', 'internal-r017-20261110');
  await expect(ref.locator('[data-rabi-source-link]')).toContainText('F′=3/2');
  await expect(ref.locator('[data-rabi-source-link]')).not.toHaveAttribute('href', /Calculation/);

  await openRabi(page, ['NS-legacy', .5, .5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null]);
  await expect(page.locator('#rabiSourceReference')).toBeHidden();
});

test('Rabi displays the restored legacy ID and exact channel after opening an old link or config', async ({ page }) => {
  const key = '0.5|0.5|1.5|1.5|1';
  await openRabi(page, ['R2', .5, 1.5, 'sigmap', key, null]);
  const transition = page.locator('#rabiTransition');
  const channel = page.locator('#toolsChannel');
  await expect(transition).toHaveAttribute('data-transition-id', 'R2');
  await expect(transition).toHaveText('R65 · ³P₀ → 65S · 历史 R2');
  await expect(transition).toHaveAttribute('aria-expanded', 'false');
  await expect(channel).toHaveValue(key);
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');
  await expect(page.locator('#selectedSource > summary')).toHaveText('R2 · 数值与来源');

  const config = exportCalculationConfig({
    transition: CORE_TRANSITIONS.find(row => row.id === 'R2'),
    F_lower: .5, F_upper: 1.5, pol: 'sigmap', P_mW: 12, w_um: 40, solveFor: 'rabi',
    selectedChannel: {F:.5, m:.5, Fp:1.5, mp:1.5, q:1},
  });
  await chooseRabiTransition(page, 'T3');
  await page.locator('#configFile').setInputFiles({
    name: 'legacy-r2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(config)),
  });
  await expect(transition).toHaveAttribute('data-transition-id', 'R2');
  await expect(channel).toHaveValue(key);
  await expect(page.locator('#selectedSource > summary')).toHaveText('R2 · 数值与来源');
  await expect(page.locator('#rpCalcP')).toHaveValue('12');
  await expect(page.locator('#rpCalcW')).toHaveValue('40');
});

test('Rabi groups existing channels by final F and selects both nS branches without changing their workpoints', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.rabiShared = text; }}});
  });
  const upper = ['NS-61-F32', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null];
  const lower = ['NS-61-F12', .5, .5, 'sigmap', '0.5|-0.5|0.5|0.5|1', null];
  const channel = page.locator('#toolsChannel');
  const transition = page.locator('#rabiTransition');
  const result = page.locator('#rabiResult strong');
  const groups = () => channel.locator('optgroup').evaluateAll(nodes => nodes.map(group => ({
    label: group.label, count: group.children.length,
    pol: [...new Set([...group.children].map(option => option.textContent.split(' · ').at(-1)))].sort(),
  })));
  const paired = [
    {label:'F′=1/2', count:4, pol:['π','σ⁺','σ⁻']},
    {label:'F′=3/2', count:6, pol:['π','σ⁺','σ⁻']},
  ];
  await openRabi(page, upper);
  await expect(result).toHaveText('342.757 kHz');
  expect(await groups()).toEqual(paired);
  if (hasTouch) {
    await channel.tap();
    await channel.locator(`option[value="${lower[4]}"]`).tap();
  } else {
    await channel.press('Space');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
  }
  await expect(transition).toHaveAttribute('data-transition-id', lower[0]);
  await expect(transition).toHaveText('R61 · ³P₀ → 61S');
  await expect(channel).toHaveValue(lower[4]);
  await expect(result).toHaveText('252.197 kHz');
  await expect(page.locator('#selectedSource > summary')).toHaveText('NS-61-F12 · 数值与来源');
  expect(JSON.parse(new URL(page.url()).searchParams.get('selection'))).toEqual(lower);
  expect(await groups()).toEqual(paired);

  await openRabiRecords(page);
  await page.locator('#calculationRecordExport > summary').click();
  await page.locator('[data-copy-record="selection"]').click();
  const shared = await page.evaluate(() => window.rabiShared);
  const record = new URLSearchParams(new URL(shared).hash.slice(1));
  expect(record.get('record')).toBe(lower[0]);
  expect(record.get('fp')).toBe('0.5');
  expect(JSON.parse(record.get('selection'))).toEqual(lower);
  await page.goto(shared);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.evaluate(() => { location.hash = '#secRabi'; });
  await expect(transition).toBeVisible();
  await expect(transition).toHaveAttribute('data-transition-id', lower[0]);
  await expect(channel).toHaveValue(lower[4]);
  await expect(result).toHaveText('252.197 kHz');

  if (hasTouch) {
    await channel.tap();
    await channel.locator(`option[value="${upper[4]}"]`).tap();
  } else {
    await channel.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }
  await expect(transition).toHaveAttribute('data-transition-id', upper[0]);
  await expect(channel).toHaveValue(upper[4]);
  await expect(result).toHaveText('342.757 kHz');
  await expect(page.locator('#selectedSource > summary')).toHaveText('NS-61-F32 · 数值与来源');
  expect(JSON.parse(new URL(page.url()).searchParams.get('selection'))).toEqual(upper);

  await chooseRabiTransition(page, 'T7');
  expect(await groups()).toEqual([
    {...paired[0], count:6},
    {...paired[1], count:22},
  ]);
  const otherInitialF = '2.5|2.5|1.5|1.5|-1';
  await channel.selectOption(otherInitialF);
  await expect(channel).toHaveValue(otherInitialF);
  await expect(transition).toHaveAttribute('data-transition-id', 'T7');
  await expect(page.locator('#rabiResult')).toHaveAttribute('data-status', 'valid');
  await chooseRabiTransition(page, 'T4');
  await expect(channel).toBeDisabled();
});

test('Rabi keeps both selector labels beside their fields and fits long options within the viewport', async ({ page, hasTouch }) => {
  await openRabi(page, ['NS-61-F32', .5, 1.5, 'sigmap', '0.5|0.5|1.5|1.5|1', null]);
  const transition = page.locator('#rabiTransition');
  const channel = page.locator('#toolsChannel');
  await expect(transition).toHaveAttribute('data-transition-id', 'NS-61-F32');
  await expect(transition).toHaveText('R61 · ³P₀ → 61S');
  await expect(channel.locator('option:checked')).toHaveText('F=1/2, mF=+1/2 → F′=3/2, mF′=+3/2 · σ⁺');
  const layout = await page.locator('#toolsSelection').evaluate(host => {
    const rect = element => element.getBoundingClientRect();
    const labels = ['#toolsTransitionLabel', ':scope > label span'].map(selector => rect(host.querySelector(selector)));
    const selects = ['#rabiTransition', '#toolsChannel'].map(selector => rect(host.querySelector(selector)));
    const transitionField = rect(host.querySelector('.tools-transition-field'));
    const channelField = rect(host.querySelector(':scope > label'));
    const channelLabelSpace = selects[1].left - channelField.left;
    const available = rect(host).width;
    return {
      labelsBeside: labels.every((label, index) => label.right < selects[index].left &&
        label.top >= selects[index].top && label.bottom <= selects[index].bottom),
      sameRow: selects[0].top === selects[1].top,
      roomBesideTransition: available - transitionField.width - parseFloat(getComputedStyle(host).columnGap) - channelLabelSpace,
      channelAvailable: available - channelLabelSpace,
      channelWidth: selects[1].width,
      transitionWidth: selects[0].width,
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  const baselineWidth = Math.min(535.25, layout.channelAvailable);
  const expectedWidth = baselineWidth * 2 / 3;
  expect(layout.labelsBeside).toBe(true);
  expect(layout.channelWidth).toBeCloseTo(expectedWidth, 1);
  if (page.viewportSize().width <= 640) expect(layout.channelWidth).toBeCloseTo(169, 1);
  else expect(layout.channelWidth).toBeCloseTo(535.25 * 2 / 3, 1);
  expect(layout.sameRow).toBe(layout.roomBesideTransition >= expectedWidth);
  expect(layout.transitionWidth).toBeLessThan(350);
  expect(layout.scrollWidth).toBe(layout.width);
  await expect(page.locator('#currentContext a')).toHaveCount(0);
  await expect(page.locator('#rabiSourceReference')).toBeVisible();
  await expect(page.locator('#rabiSourceReference [data-rabi-source-link]')).toHaveAttribute('href', '#selectedSource');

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
  await page.keyboard.press('Escape');

  const input = page.locator('#rabiRydbergN');
  const panel = page.locator('#rabiTransitionOptions');
  if (hasTouch) {
    await transition.tap();
    await input.tap();
    await expect(input).toBeFocused();
  } else {
    await transition.click();
  }
  await input.fill('61');
  const match = panel.getByRole('button', {name:'R61 · ³P₀ → 61S', exact:true});
  await expect(match).toBeInViewport({ratio:1});
  const openLayout = await panel.evaluate(node => {
    const bounds = node.getBoundingClientRect();
    const source = document.querySelector('#rabiSourceReference [data-rabi-source-link]').getBoundingClientRect();
    const left = Math.max(bounds.left, source.left);
    const right = Math.min(bounds.right, source.right);
    const top = Math.max(bounds.top, source.top);
    const bottom = Math.min(bounds.bottom, source.bottom);
    return {
      right: bounds.right,
      fits: node.scrollWidth === node.clientWidth,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      aboveSource: left >= right || top >= bottom || node.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2)),
    };
  });
  expect(openLayout.right).toBeLessThanOrEqual(layout.width);
  expect(openLayout.fits).toBe(true);
  expect(openLayout.overflow).toBe(false);
  expect(openLayout.aboveSource).toBe(true);
  if (hasTouch) {
    expect((await match.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await input.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await match.tap();
  } else {
    await match.click();
  }
  await expect(panel).toBeHidden();
  await expect(transition).toHaveAttribute('data-transition-id', 'NS-61-F32');
});

test('R65 is a single calculation object and both selected branches share their actual ID and result', async ({page, hasTouch}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.rabiShared = text; }}});
  });
  await openRabi(page);
  const transition = page.locator('#rabiTransition');
  const label = 'R65 · ³P₀ → 65S';
  const n = page.locator('#rabiRydbergN');
  const matches = page.locator('#rabiRydbergMatches button');
  const channel = page.locator('#toolsChannel');
  const result = page.locator('#rabiResult > strong');
  await (hasTouch ? transition.tap() : transition.press('Enter'));
  await n.fill('65');
  await expect(matches).toHaveText([label]);
  if (hasTouch) await matches.tap();
  else {
    await n.press('ArrowDown');
    await expect(matches).toBeFocused();
    await matches.press('Enter');
  }
  await expect(transition).toHaveText(label);
  await expect(channel.locator('optgroup')).toHaveCount(2);
  await expect(channel).toHaveValue('');

  for (const [id, key, frequency] of [
    ['NS-65-F12', '0.5|-0.5|0.5|0.5|1', '221.558 kHz'],
    ['NS-65-F32', '0.5|0.5|1.5|1.5|1', '309.302 kHz'],
  ]) {
    await channel.selectOption(key);
    await expect(transition).toHaveText(label);
    await expect(transition).toHaveAttribute('data-transition-id', id);
    await expect(result).toHaveText(frequency);
    await expect(page.locator('#selectedSource > summary')).toHaveText(`${id} · 数值与来源`);
    await openRabiRecords(page);
    await page.locator('#calculationRecordExport > summary').click();
    await page.locator('[data-copy-record="selection"]').click();
    const shared = await page.evaluate(() => window.rabiShared);
    const record = new URLSearchParams(new URL(shared).hash.slice(1));
    expect(record.get('record')).toBe(id);
    expect(JSON.parse(record.get('selection'))[4]).toBe(key);
    await page.goto(shared);
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
    await page.evaluate(() => { location.hash = '#secRabi'; });
    await expect(transition).toHaveText(label);
    await expect(transition).toHaveAttribute('data-transition-id', id);
    await expect(channel).toHaveValue(key);
    await expect(result).toHaveText(frequency);
  }
});
