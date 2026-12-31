import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const readJSON = path => JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url)));

async function openData(page, hash) {
  await page.goto(`./#${hash}`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

test('486 nm 魔幻点在查询与极化率工具使用原文估计范围', async ({ page }) => {
  const wavelength = '486.78 nm（估计范围 486.68–486.88 nm）';
  const frequency = '615.868 THz（估计范围 615.742–615.995 THz）';
  await openData(page, 'property-magic-intercombination-486');
  await expect(page.locator('#magicWavelengthRows [data-property-id="magic-intercombination-486"]')).toContainText(wavelength);
  const details = page.locator('#property-magic-intercombination-486');
  await expect(details).toContainText(frequency);
  await expect(details).toContainText('单波长测量后估计的魔幻范围');
  await expect(details).toContainText('±0.01 nm 为转录误差');
  await expect(details.getByRole('link', {name: /Ma 等/})).toHaveAttribute('href', 'https://doi.org/10.1103/PhysRevX.12.021028');
  await openData(page, 'secPolarizabilityTool');
  const point = page.locator('[data-magic-reference="magic-intercombination-486"]');
  await expect(point).toContainText(wavelength);
  await expect(point).toContainText(frequency);
});

test('物性页与计算工具共享逐态 C₆ 和势能档案', async ({ page }) => {
  const c6 = readJSON('references/calculations/rydcalc-c6/rydberg-c6.json');
  const fine = readJSON('references/calculations/rydcalc-c6/rydberg-pair-potentials-f32-fine.json');
  const extended = readJSON('references/calculations/rydcalc-c6/73s-f32-full-grid.json');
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

test('磁响应记录保留汇编、LS 模型及其来源定位', async ({ page }) => {
  const props = readJSON('data/polarizability/properties.json');
  await openData(page, 'pageMagnetic');
  const table = page.locator('#magneticTable');
  for (const id of ['electron-g-1p1', 'electron-g-3p1', 'electron-g-3p2']) {
    const row = table.locator(`[data-magnetic-id="${id}"]`);
    const record = props.magneticResponse.find(item => item.id === id);
    await expect(row.locator('[data-value]')).toHaveAttribute('data-value', String(record.measurement.value));
    await row.locator('summary').click();
    await expect(row.locator('details')).toContainText(record.sourceLocator);
    await expect(row.locator('a')).toHaveAttribute('href', props.sources.find(source => source.id === record.sourceIds[0]).url);
    await expect(row.locator('.docs-badge')).toHaveText(record.evidenceKind === 'theory' ? '理论（纯 LS）' : '实验汇编');
  }
});

test('同位素汇编原值和独立核磁矩在查询、工具及 Wiki 一致', async ({ page }) => {
  const archive = readJSON('data/literature/kroeze-2026/constants-isotopes.json');
  const refs = {
    'isotope-mass': 'mass_u', 'natural-abundance': 'natural_abundance', 'nuclear-moment': 'nuclear_magnetic_moment',
  };
  await openData(page, 'pageDatabaseBasics');
  for (const [id, field] of Object.entries(refs)) {
    const source = archive.find(row => row.id === `table-02:${field}`);
    const quantity = page.locator(`[data-isotope-reference="${id}"]`);
    await expect(quantity).toHaveAttribute('data-value', String(Number(source.valueDecimal)));
    await expect(quantity).toContainText(source.sourcePrintedValue);
    await expect(quantity).toHaveAttribute('title', /表 2，第 20 页/);
  }
  await expect(page.locator('.database-basics-history')).toContainText('170.936323 u');
  const moment = archive.find(row => row.id === 'table-02:nuclear_magnetic_moment');
  await openData(page, 'pageMagnetic');
  await expect(page.locator('[data-magnetic-id="nuclear-moment"] [data-value]')).toContainText(moment.sourcePrintedValue);
  const effective = page.locator('[data-magnetic-id="nuclear-g-effective"]');
  await effective.locator('summary').click();
  const shielding = '现有出处未单独分离抗磁屏蔽';
  await expect(effective).toContainText(shielding);
  await expect(page.locator('[data-magnetic-id="linear-zeeman-1s0"] .docs-badge')).toHaveText('文献推导');
  await openData(page, 'secZeeman');
  const tool = page.locator('[data-zeeman-nuclear]');
  await tool.locator('summary').click();
  await expect(tool.locator('[data-nuclear-moment]')).toContainText(moment.sourcePrintedValue);
  await expect(tool.getByRole('link', {name: /表 2/})).toHaveAttribute('href', 'https://arxiv.org/pdf/2509.04416v2#page=20');
  await expect(tool.getByRole('link', {name: 'Stone 原表'})).toHaveAttribute('href', 'https://doi.org/10.61092/iaea.yjpc-cns6');
  await expect(tool).toContainText(shielding);
  await openData(page, 'wikiGyromagnetic');
  await expect(page.locator('#wikiGyroNuclearMoment')).toContainText(moment.sourcePrintedValue);
  await expect(page.locator('#wikiGyroNuclearBoundary')).toContainText(shielding);
});

test('量子缺陷无原始依据时只在历史对照保留旧数值', async ({ page }) => {
  const {quantumDefects} = readJSON('data/estimates.json');
  await openData(page, 'secData');
  await page.getByRole('tab', {name: /量子缺陷/}).click();
  const table = page.locator('[data-table="defects"]');
  for (const [index, record] of quantumDefects.entries()) {
    const row = table.locator(`[data-row-id="defect-${index}"]`);
    const value = row.locator('[data-column="delta0"]');
    if (record.isotope === 174) {
      await expect(value).toHaveText(String(record.delta0));
      await expect(row).toContainText('¹⁷⁴Yb 文献对照');
    } else {
      await expect(value).toHaveText('未收录');
      await row.getByText('历史对照 · 缺原始依据').click();
      await expect(row.locator('details')).toContainText(`旧 δ₀ = ${record.delta0}`);
    }
  }
});

test('复现组合筛选、排序与标签深链接', async ({page, context}) => {
  await openData(page, 'secData');
  await page.locator('#dataSearch').fill('65S');
  await page.locator('.data-browser-filters summary').click();
  await page.locator('#dataRegion').selectOption('UV');
  await page.locator('#dataEvidence').selectOption('internal-calculation');
  await page.locator('.data-browser-filters summary').click();
  const sort = page.locator('#core-data-table th[data-sort="wavelength_vac_nm"]');
  await sort.locator('button').click();
  const link = page.url();
  const restored = await context.newPage();
  await restored.goto(link);
  await expect(restored.locator('#dataSearch')).toHaveValue('65S');
  await expect(restored.locator('#dataRegion')).toHaveValue('UV');
  await expect(restored.locator('#dataEvidence')).toHaveValue('internal-calculation');
  await expect(restored.locator('#core-data-table th[data-sort="wavelength_vac_nm"]')).toHaveAttribute('aria-sort', 'ascending');
  const rows=restored.locator('#core-data-table > tbody > tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute('data-row-id','R2');
  await expect(rows.nth(1)).toHaveAttribute('data-row-id','NS-65-F32');
  await page.getByRole('tab', {name:/里德堡态参数/}).click();
  await expect(page).toHaveURL(/#tab-states$/);
  await page.reload();
  await expect(page.getByRole('tab', {name:/里德堡态参数/})).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(page.locator('#dataSearch')).toHaveValue('65S');
  await page.locator('#dataSearchReset').click();
  await expect(page.locator('#dataResultCount')).toHaveText('8 / 8 条');
  expect(new URL(page.url()).searchParams.has('data-q')).toBe(false);
});

test('CSV、JSON 与引用保留原值、出处及构建版本', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text=>{window.dataCitation=text;}}}));
  await openData(page, 'secData');
  await page.locator('#dataSearch').fill('重泵');
  await page.locator('#core-data-table th[data-sort="wavelength_vac_nm"] button').click();
  async function download(id) {
    const pending = page.waitForEvent('download');
    await page.locator(id).click();
    return readFileSync(await (await pending).path(), 'utf8');
  }
  const json = JSON.parse(await download('#dataExportFiltered'));
  const csv = await download('#dataExportFilteredCSV');
  const tableOrder = await page.locator('#core-data-table > tbody > tr').evaluateAll(rows=>rows.map(row=>row.dataset.rowId));
  expect(json.records.map(record=>record.id)).toEqual(tableOrder);
  expect(json.versions.appCommit).toMatch(/^[a-f0-9]{40}$/);
  for (const key of ['app_commit', 'dataset_version', 'dataset_sha256', 'formula_version', 'uncertainty', 'source_locator']) {
    expect(csv.split('\r\n')[0]).toContain(`"${key}"`);
  }
  expect(csv).toContain(`"${json.versions.appCommit}"`);
  expect(csv).toContain(`"${json.versions.datasetHash}"`);
  expect(csv.indexOf(`"${tableOrder[0]}"`)).toBeLessThan(csv.indexOf(`"${tableOrder[1]}"`));
  await page.locator('#dataSearch').fill('T2');
  const row = page.locator('#core-data-table [data-row-id="T2"]');
  await row.locator('.table-source-details summary').first().click();
  await row.locator('[data-data-cite]').click();
  await expect.poll(()=>page.evaluate(()=>window.dataCitation)).toContain(json.versions.datasetHash);
  await expect.poll(()=>page.evaluate(()=>window.dataCitation)).toContain('Table 10');
});

test('跃迁表采用源值与不确定度，隔离历史寿命和线宽', async ({page}) => {
  const {records} = readJSON('data/transitions.json');
  await openData(page, 'secData');
  const table=page.locator('#core-data-table');
  await page.getByRole('button', {name:'显示全部字段'}).click();
  for (const [id,wavelength,lifetime] of [['T1','398.9108443(4)','5.464(11) ns'], ['T2','555.80068663(13)','872.6(19) ns'], ['T3','578.41957591616250(11)','21.0(18) s']]) {
    const row=table.locator(`[data-row-id="${id}"]`);
    const quantities=records.find(record=>record.id===id).quantities;
    const wave=row.locator('[data-column="wavelength_vac_nm"]');
    await expect(wave).toContainText(wavelength);
    await expect(wave.locator('[data-value]')).toHaveAttribute('data-value',String(quantities.wavelength_vac_nm.value));
    const tau=row.locator('[data-column="lifetime_ns"]');
    await expect(tau).toHaveText(lifetime);
    await expect(tau.locator('[data-value]')).toHaveAttribute('data-value',String(quantities.lifetime_ns.value));
  }
  const line=table.locator('th[data-sort="Gamma_per_s_num"]');
  await line.locator('button').click();
  const rows=table.locator(':scope > tbody > tr');
  await expect(rows.first()).toHaveAttribute('data-row-id','T3');
  await expect(rows.last()).toHaveAttribute('data-row-id','R2');
  await expect(rows.last().locator('[data-column="lifetime_ns"]')).toHaveText('未收录');
  await expect(rows.last().locator('[data-column="Gamma_per_s_num"]')).toHaveText('未收录');
});

test('零场跃迁和态参数使用同一源，分支筛选可重现', async ({page}) => {
  const source = readJSON('data/levels/rydberg/rydberg-series.json');
  await openData(page, 'tab-rydberg');
  const ryd = page.locator('#tab-rydberg');
  const publicLink = await ryd.getByRole('link',{name:'发布的 R017 分支数据'}).getAttribute('href');
  const published = await page.request.get(new URL(publicLink,page.url()).href);
  expect(published.status()).toBe(200);
  expect((await published.json()).sourceSha256).toBe(source.sourceSha256);
  const states = page.locator('#tab-states');
  const samples = [[29,0.5], [65,0.5], [100,1.5]];
  for (const [n,Fp] of samples) {
    const archived = source.states.find(row=>row.n===n&&row.Fp===Fp);
    const id = `NS-${n}-F${Fp*2}2`;
    const wave = ryd.locator(`[data-row-id="${id}"] [data-column="wavelength_vac_nm"]`);
    const freq = ryd.locator(`[data-row-id="${id}"] [data-column="frequency_THz"] [data-value]`);
    await expect(wave).toHaveText(`${archived.wavelength_nm.toFixed(6)} nm`);
    await expect(freq).toHaveAttribute('data-value', String(archived.frequency_Hz/1e12));
  }
  await ryd.getByLabel('搜索跃迁').fill('65S');
  await ryd.getByLabel('末态 F′').selectOption('1.5');
  await page.reload();
  await expect(ryd.locator('table[data-table="rydberg"] > tbody > tr')).toHaveCount(1);
  await expect(ryd.locator('output')).toContainText('1 / 144 条');
  await ryd.getByLabel('搜索跃迁').fill('量子缺陷不存在');
  await expect(ryd.locator('output')).toContainText('没有匹配记录');
  await ryd.getByRole('button', {name:'清除筛选'}).click();
  await expect(ryd.locator('table[data-table="rydberg"] > tbody > tr')).toHaveCount(144);

  await page.getByRole('tab',{name:/里德堡态参数/}).click();
  for (const [n,Fp] of samples) {
    const archived = source.states.find(row=>row.n===n&&row.Fp===Fp);
    const row = states.locator(`[data-row-id="yb171-6s${n}s-f${Fp*2}2"]`);
    await expect(row.locator('[data-column="nu"] [data-value]')).toHaveAttribute('data-value',String(archived.nu));
    await expect(row.locator('[data-column="energy_cm"] [data-value]')).toHaveAttribute('data-value',String(archived.level_Hz/(100*source.spectroscopy.c_m_s)));
    await row.locator('summary').click();
    await expect(row.locator('details')).toContainText(archived.sourceStateId);
  }
  await states.getByLabel('搜索里德堡态').fill('NS-65-F12');
  await expect(states.locator('[data-table="states"] > tbody > tr')).toHaveCount(1);
});

test('表格滚动区可键盘聚焦，宽表冻结表头并对齐数值', async ({page}) => {
  await openData(page, 'secData');
  const initial = page.getByRole('tab', {name:/核心跃迁/});
  await initial.focus();
  await initial.press('ArrowRight');
  const active = page.getByRole('tab', {name:/里德堡跃迁/});
  await expect(active).toBeFocused();
  await expect(active).toHaveAttribute('tabindex','0');
  await expect(initial).toHaveAttribute('tabindex','-1');
  const region = page.getByRole('region',{name:'R017 零场里德堡跃迁表'});
  await region.focus();
  await expect(region).toBeFocused();
  expect(await region.evaluate(node=>{
    const header=node.querySelector('th');
    const start=header.getBoundingClientRect().top;
    node.scrollTop=180;
    return Math.abs(header.getBoundingClientRect().top-start)<2 && node.scrollTop>0;
  })).toBe(true);
  await expect(region.locator('td[data-column="frequency_THz"]').first()).toHaveCSS('text-align','right');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});
