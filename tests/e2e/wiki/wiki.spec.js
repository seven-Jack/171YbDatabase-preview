import { test, expect } from '@playwright/test';
import { chooseRabiTransition, sidebarLink } from '../../helpers/docs-sidebar.js';

const newTopics = [
  {id:'wikiPolarizability', card:'wikiTopicPolarizability', title:'动态极化率、光频移与魔幻波长', group:'wikiLightAndAtoms',
    tool:'secPolarizabilityTool', dialog:'polarizabilityFormula', transition:'T3', channel:'0.5|0.5|0.5|0.5|0'},
  {id:'wikiScattering', card:'wikiTopicScattering', title:'散射率与饱和', group:'wikiLightAndAtoms',
    tool:'secLifetimeTool', dialog:'lifetimeFormula', transition:'T2', channel:'0.5|0.5|1.5|1.5|1'},
  {id:'wikiBlockade', card:'wikiTopicBlockade', title:'里德堡相互作用与阻塞', group:'wikiRydbergPhysics',
    tool:'secRydbergInteraction', dialog:'rydbergInteractionFormula', n:73, transition:'NS-73-F32', channel:'0.5|0.5|1.5|1.5|1'},
  {id:'wikiQuantumDefect', card:'wikiTopicQuantumDefect', title:'里德堡态与量子亏损', group:'wikiRydbergPhysics',
    tool:'atlasRydbergConvergence', dialog:'rydbergSeriesFormula', n:73, transition:'NS-73-F32', channel:'0.5|0.5|1.5|1.5|1'},
];
const chapterTitles = ['物理图像', '理论推导', '量子力学基础', '¹⁷¹Yb 计算与实验', '适用范围'];
const chapterSuffixes = ['Picture', 'Theory', 'Quantum', 'Yb', 'Limits'];

test('Wiki sidebar lists the five directory groups in site order', async ({page}) => {
  await page.goto('./#pageWiki');
  const categories = ['原子结构', '光与原子', '里德堡物理', '量子计算应用', '计算方法与数据'];
  await expect(page.locator('#docsGroupWiki > li > a')).toHaveText(categories);
  await expect(page.locator('[data-menu-page="properties"] + [data-menu-page="wiki"] + [data-menu-page="reference"]')).toHaveCount(1);
  await expect(page.locator('#wikiTopics .wiki-category > h2')).toHaveText(categories);
  await expect(page.locator('#wikiReadingSteps a')).toHaveText([
    '核自旋量子比特', '超精细与 mF', 'Rabi 振荡', '里德堡相互作用', 'CZ 门', '擦除错误转换',
  ]);
  await expect(page.locator('#wikiTopics .wiki-topic-status')).toHaveCount(11);
  await expect(page.locator('#wikiTopics .wiki-topic-card:has(.wiki-topic-status) a')).toHaveCount(0);
  await expect(page.locator('#wikiTopics .wiki-topic-nav, #wikiTopics .wiki-contents')).toHaveCount(0);
  await expect(page.locator('#wikiAtomicStructure #wikiTopicGyromagnetic')).toBeVisible();
  await expect(page.locator('#wikiLightAndAtoms #wikiTopicLifetime')).toBeVisible();
  await expect(page.locator('#wikiAtomicStructure #wikiHyperfineCard a')).toHaveText('超精细结构与 mF 通道');
  await expect(page.locator('#wikiLightAndAtoms :is(#wikiRabiCard, #wikiClockCard) a')).toHaveText([
    'Rabi 振荡与光场耦合', '钟跃迁与超精细混合',
  ]);
  for (const {id, card, title, group} of newTopics) {
    const entry = page.locator(`#${group} #${card}`);
    await expect(entry.getByRole('link', {name: title, exact: true})).toHaveAttribute('href', `#${id}`);
    await expect(entry.locator('.wiki-topic-status')).toHaveCount(0);
  }
  await expect(page.locator('#wikiReadingSteps').getByRole('link', {name:'里德堡相互作用', exact:true})).toHaveAttribute('href', '#wikiBlockade');
  const link = await sidebarLink(page, '#docsGroupWiki a[href="#wikiRydbergPhysics"]');
  await link.click();
  await expect(page).toHaveURL(/#wikiRydbergPhysics$/);
  await expect(page.locator('#wikiRydbergPhysics h2')).toBeInViewport();
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('里德堡物理');
});

test('Wiki articles support direct links, illustrate branching, and link back to the data', async ({page}) => {
  await page.goto('./#wikiRate');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('寿命与分支比');
  await expect(page.locator('#wikiRate math').first()).toBeVisible();
  await expect(page.locator('#wikiEq4')).toHaveCount(1);
  await expect(page.locator('#wikiRatePartial')).toHaveText('1.92 × 10⁶ s⁻¹');
  await expect(page.locator('#wikiRateBranch')).toHaveText('63.8%');
  await expect(page.locator('.wiki-contents > ol > li')).toHaveCount(4);
  await expect(page.locator('.wiki-contents ol ol a')).toHaveCount(8);
  await expect(page.locator('.wiki-extra ol a')).toHaveCount(4);
  const derivation = page.locator('#wikiDerive');
  await expect(derivation.locator('#wikiD1Lifetime')).toHaveText('332 ± 11 ns');
  await expect(derivation.locator('#wikiD1Branches th')).toHaveText(['³P₀', '³P₁', '³P₂']);
  for (const link of await page.locator('.wiki-contents a').all()) {
    const target = await link.getAttribute('href');
    await expect(page.locator(target)).toHaveCount(1);
  }
  await sidebarLink(page, 'a[href="#wikiLightAndAtoms"]').click();
  await page.locator('#wikiTopicLifetime a').click();
  await expect(page.locator('#wikiLifetimeTitle')).toBeVisible();
  await expect(page.locator('#wikiTopics')).toBeHidden();
  await expect(page.locator('#wikiGyromagnetic')).toBeHidden();
  await expect(page.locator('#docsMenuToggle')).toHaveAttribute('aria-expanded', 'false');

  const article = page.locator('#wikiLifetime');
  const lifetime = article.locator('#wikiLife');
  const branch = article.locator('#wikiB1');
  await expect(lifetime).toHaveText('τ = 0.333 μs');
  await expect(branch).toHaveText('66.7%');
  await article.getByRole('button', {name: '两路都加倍'}).click();
  await expect(lifetime).toHaveText('τ = 0.167 μs');
  await expect(branch).toHaveText('66.7%');
  await article.getByRole('button', {name: '总率不变，平分'}).click();
  await expect(lifetime).toHaveText('τ = 0.333 μs');
  await expect(branch).toHaveText('50%');

  await article.getByRole('link', {name: '查看寿命与衰变数据'}).click();
  await expect(page.locator('#pageLifetime')).toBeVisible();
  await page.getByRole('link', {name: '在 Wiki 查看寿命与分支比推导'}).click();
  await expect(article).toBeVisible();
});

const topics = [
  {id:'wikiRabi', title:'Rabi 振荡与光场耦合', tool:'secRabi', dialog:null, query:'光场耦合'},
  {id:'wikiHyperfine', title:'超精细结构与 mF 通道', tool:'atlasMfPanel', dialog:'hyperfineFormula', query:'mF 通道'},
  {id:'wikiClock', title:'钟跃迁与超精细混合', tool:'secRabi', dialog:null, query:'超精细混合'},
];

for (const topic of topics) {
  test(`${topic.title}的文章目录、双向链接与检索`, async ({page}) => {
    await page.goto(`./#${topic.id}`);
    const article = page.locator(`#${topic.id}`);
    await expect(article.getByRole('heading', {level:1})).toHaveText(topic.title);
    await expect(page.locator('#wikiTopics')).toBeHidden();
    const toc = article.getByRole('navigation', {name:`${topic.title}的文章内目录`});
    await expect(toc.getByRole('link')).toHaveText(chapterTitles);
    await toc.getByRole('link', {name:'理论推导'}).click();
    await expect(article.locator(`#${topic.id}Theory h2`)).toBeInViewport();
    expect(await article.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);

    await article.getByRole('link', {name:'用这个工具计算'}).click();
    await expect(page).toHaveURL(new RegExp(`#${topic.tool}$`));
    await page.goto('./#secRabi');
    await chooseRabiTransition(page, 'T3');
    if (topic.tool === 'atlasMfPanel') await page.evaluate(() => { location.hash = 'atlasMfPanel'; });
    const selection = () => new URL(page.url()).searchParams.get('selection');
    await expect.poll(() => JSON.parse(selection() || '[]')[0]).toBe('T3');
    const selected = selection();
    if (topic.dialog) {
      await page.locator(`button[aria-controls="${topic.dialog}"]`).click();
      const modal = page.locator(`#${topic.dialog}`);
      await modal.locator(`a[href="#${topic.id}"]`).click();
      await expect(modal).not.toBeVisible();
      await expect(article).toBeVisible();
      expect(selection()).toBe(selected);
    } else {
      await expect(page.locator('#rabiFormulaOpen, #rabiFormulaDialog')).toHaveCount(0);
      await expect(page.locator('#rabiSourceEntry')).not.toHaveAttribute('open', '');
      await page.evaluate(id => { location.hash = `#${id}`; }, topic.id);
      await expect(article).toBeVisible();
      expect(selection()).toBe(selected);
    }
    await article.getByRole('link', {name:'用这个工具计算'}).click();
    await expect(page).toHaveURL(new RegExp(`#${topic.tool}$`));
    expect(selection()).toBe(selected);

    const toggle = page.locator('#docsMenuToggle');
    if (await toggle.isVisible()) await toggle.click();
    const search = page.locator('#docsSearch');
    await search.fill(topic.title);
    const wiki = page.getByRole('group', {name:'Wiki 专题'});
    await expect(wiki.getByRole('option').filter({hasText:topic.title}).first()).toBeVisible();
    await search.fill(`${topic.query} 理论推导`);
    await wiki.getByRole('option').filter({hasText:'理论推导'}).click();
    await expect(page).toHaveURL(new RegExp(`#${topic.id}Theory$`));
    await expect(article.locator(`#${topic.id}Theory h2`)).toBeInViewport();
  });
}

for (const topic of newTopics) {
  test(`${topic.title}的目录、双向链接、当前选择与检索`, async ({page}) => {
    await page.goto('./#secRabi');
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
    await chooseRabiTransition(page, topic.transition, topic.n);
    await page.locator('#toolsChannel').selectOption(topic.channel);
    const selection = () => new URL(page.url()).searchParams.get('selection');
    await expect.poll(() => JSON.parse(selection() || '[]')[0]).toBe(topic.transition);
    const selected = selection();
    await page.evaluate(tool => { location.hash = tool; }, topic.tool);

    const tool = page.locator(`#${topic.tool}`);
    const dialog = tool.locator(`#${topic.dialog}`);
    await tool.locator(`button[aria-controls="${topic.dialog}"]`).click();
    await expect(dialog).toBeVisible();
    const reverseLink = dialog.getByRole('link', {name:/Wiki/}).and(dialog.locator(`a[href="#${topic.id}"]`));
    await reverseLink.click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`#${topic.id}$`));
    const article = page.locator(`#${topic.id}`);
    await expect(article.getByRole('heading', {level:1})).toHaveText(topic.title);
    expect(selection()).toBe(selected);
    const toc = article.getByRole('navigation', {name:`${topic.title}的文章内目录`});
    await expect(toc.getByRole('link')).toHaveText(chapterTitles);
    for (const [index, title] of chapterTitles.entries()) {
      const chapter = `${topic.id}${chapterSuffixes[index]}`;
      const link = toc.getByRole('link', {name:title, exact:true});
      await expect(link).toHaveAttribute('href', `#${chapter}`);
      await link.click();
      await expect(article.locator(`#${chapter} h2`)).toBeInViewport();
    }
    expect(await article.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await article.getByRole('link', {name:'用这个工具计算', exact:true}).click();
    await expect(page).toHaveURL(new RegExp(`#${topic.tool}$`));
    await expect(tool).toBeVisible();
    expect(selection()).toBe(selected);

    const toggle = page.locator('#docsMenuToggle');
    const search = page.locator('#docsSearch');
    const wiki = page.getByRole('group', {name:'Wiki 专题'});
    if (await toggle.isVisible()) await toggle.click();
    await search.fill(topic.title);
    await wiki.getByRole('option').and(wiki.locator(`a[href="#${topic.id}"]`)).click();
    await expect(page).toHaveURL(new RegExp(`#${topic.id}$`));
    for (const [index, title] of chapterTitles.entries()) {
      if (await toggle.isVisible()) await toggle.click();
      await search.fill(title);
      await wiki.getByRole('option', {name:`${title} ${topic.title}`, exact:true}).click();
      await expect(page).toHaveURL(new RegExp(`#${topic.id}${chapterSuffixes[index]}$`));
    }
  });
}

test('新专题的模型交点和对态势能数值可在计算与实验一节核对', async ({page}) => {
  await page.goto('./#wikiPolarizabilityYb');
  await expect(page.locator('[data-wiki-magic="triple-magic-759"] strong')).toHaveText('+0.222 nm');
  await expect(page.locator('[data-wiki-magic="magic-clock-459"] strong')).toHaveText('+0.0142 nm');
  await page.goto('./#wikiBlockadeYb');
  await expect(page.locator('[data-wiki-pair-example] strong')).toHaveText(['33.03 µm', '46.94 µm', '46.93 µm']);
  await expect(page.locator('[data-wiki-pair-coverage]')).toContainText('30 项的交点被网格夹住');
  await expect(page.locator('#wikiBlockadeData')).toContainText(/78S 曲线到网格最远端.*未取得/);
});

test('D1 waiting time, predicted rates and cascade remain distinct', async ({page}) => {
  await page.goto('./#wikiD1Example');
  await expect(page.locator('#wikiTime')).toHaveText('1.00 τ ≈ 332 ns');
  await expect(page.locator('#wikiCounts')).toContainText('368 个仍在');
  await expect(page.locator('#wikiCounts')).toContainText('403 个首次');
  const slider = page.locator('#wikiWait');
  await slider.press('Home');
  await expect(page.locator('#wikiSurvivalLabel')).toHaveText('剩余 100.0%');
  await slider.press('End');
  await expect(page.locator('#wikiSurvivalLabel')).toHaveText('剩余 1.8%');
  await expect(page.locator('#wikiBeta0')).toHaveText('63.8%');
  await page.locator('#wikiLifetime .wiki-contents a[href="#wikiApplication"]').click();
  await expect(page.locator('#wikiApplication h2')).toBeInViewport();
  await expect(page.locator('#wikiPredictedLife')).toHaveText('372 ns');
  await expect(page.locator('#wikiPrediction tr td:last-child')).toHaveText(['63.8%', '35.2%', '0.986%']);
  await expect(page.locator('#wikiInferred tr td:last-child')).toHaveText(['1.92 × 10⁶', '1.06 × 10⁶', '2.98 × 10⁴']);
  await expect(page.locator('#wikiExperiment figcaption').first()).toContainText('518 ns');
  await expect(page.locator('.wiki-cascade .fluorescence')).toHaveAttribute('d', /^M62\.00,198\.00L/);
  expect(await page.locator('#wikiLifetime').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('gyromagnetic-ratio module derives g factors and reproduces 171Yb Zeeman coefficients', async ({page}) => {
  await page.goto('./#wikiGyromagnetic');
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('旋磁比');
  await expect(page.locator('#wikiGyromagneticTitle')).toBeVisible();
  await expect(page.locator('#wikiGyromagnetic math')).toHaveCount(5);
  await expect(page.locator('#wikiGyroLSExample')).toHaveText('g_J = 1.501160');
  await expect(page.locator('#wikiGyroWorkedGF')).toContainText('0.995034');
  await expect(page.locator('#wikiGyroWorkedGamma')).toHaveText('1392.675');
  await expect(page.locator('#wikiGyroWorkedSplit')).toHaveText('6.963');
  await expect(page.locator('#wikiGyroRows tr')).toHaveCount(10);
  await expect(page.locator('#wikiGyroRows tr').nth(2).locator('td').nth(3)).toHaveText('2786.1');
  await expect(page.locator('#wikiGyroRows tr').nth(3).locator('td').nth(4)).toHaveText('1392.674 ± 0.029');
  for (const link of await page.locator('#wikiGyromagnetic .wiki-topic-nav a').all()) {
    const target = await link.getAttribute('href');
    await expect(page.locator(target)).toHaveCount(1);
  }
  expect(await page.locator('#wikiGyromagnetic').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('75S lifetime and first-jump diagrams count the same atoms', async ({page}) => {
  await page.goto('./#wikiRydberg');
  const section = page.locator('#wikiRydberg');
  await expect(section.locator('.plots > figure')).toHaveCount(2);
  await expect(section.locator('#wikiRydbergTime')).toHaveText('1.00 τ ≈ 176 μs');
  const counts = section.locator('#wikiRydbergStill, #wikiRydbergLeft, #wikiRydbergNearby, #wikiRydbergLow');
  await expect(counts).toHaveText(['剩余 368 个', '632 个', '387 个', '245 个']);
  const slider = section.getByRole('slider');
  await slider.press('Home');
  await expect(counts).toHaveText(['剩余 1000 个', '0 个', '0 个', '0 个']);
  await slider.press('End');
  await expect(counts).toHaveText(['剩余 18 个', '982 个', '602 个', '380 个']);
  await expect(section.locator('#wikiRydbergBranches')).toContainText('61%');
  await expect(section.locator('#wikiRydbergBranches')).toContainText('39%');
  await section.getByText('首跳分支比与级联后的末态比例有什么区别？').click();
  await expect(section.locator('#wikiRydbergCascade')).toBeVisible();
  expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
