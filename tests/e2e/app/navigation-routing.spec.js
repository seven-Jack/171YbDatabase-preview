import {test, expect} from '@playwright/test';
import {sidebarLink} from '../../helpers/docs-sidebar.js';
import {NAV_GROUPS, DOCS_PAGES} from '../../../src/app/nav-config.js';

const mfHash = '#atlasMfPanel';

async function ready(page) {
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}

async function targetClearance(page, selector) {
  return page.evaluate(sel => {
    const target = document.querySelector(sel);
    const rect = target.getBoundingClientRect();
    const bars = ['#docsTopbar', '.docs-breadcrumbs', '#selectionContext']
      .map(bar => document.querySelector(bar))
      .filter(bar => bar && !bar.hidden && bar.getClientRects().length && ['sticky', 'fixed'].includes(getComputedStyle(bar).position))
      .map(bar => bar.getBoundingClientRect())
      .filter(bar => bar.height > 0 && bar.top < rect.top);
    return {top: rect.top, barBottom: bars.length ? Math.max(...bars.map(bar => bar.bottom)) : 0};
  }, selector);
}

async function detailsOpen(target) {
  return target.evaluate(element => {
    const details = element.closest('details');
    return !details || details.open;
  });
}

async function mfPosition(page) {
  const controls = page.locator(`${mfHash} .atlas-mf-polarization`);
  await expect(controls).toBeInViewport({ratio: 1});
  await expect.poll(async () => {
    const {top, barBottom} = await targetClearance(page, `${mfHash} .atlas-mf-polarization`);
    return top >= barBottom && top <= barBottom + 60;
  }).toBe(true);
  expect(await controls.evaluate(row => {
    const rect = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint(rect.left + 2, rect.top + rect.height / 2));
  })).toBe(true);
  return targetClearance(page, `${mfHash} .atlas-mf-polarization`);
}

test('every atlas and tools sidebar item routes, opens details, and owns the unique highlight and breadcrumb', async ({page}) => {
  await page.goto('./');
  await ready(page);
  const groups = NAV_GROUPS.filter(group => group.id === 'levels' || group.id === 'tools');
  expect(groups.map(group => group.id)).toEqual(['levels', 'tools']);
  for (const group of groups) {
    const pageMeta = DOCS_PAGES.find(item => item.id === group.id);
    for (const item of group.items) {
      const link = page.locator(`#docsSidebar [data-menu-page="${group.id}"] a[href="${item.href}"]`);
      await sidebarLink(page, `[data-menu-page="${group.id}"] a[href="${item.href}"]`).click();
      await expect(page.locator(`.docs-page[data-page="${pageMeta.id}"]`)).toBeVisible();
      await expect(page.locator('.docs-page:visible')).toHaveCount(1);
      expect(new URL(page.url()).hash).toBe(item.href);

      const target = page.locator(item.href);
      if (item.href === mfHash) {
        await mfPosition(page);
      } else if (group.id === 'levels') {
        await expect(target.locator('h1, h2, summary').first()).toHaveText(item.label);
      }
      await expect(target).toBeVisible();
      await expect(target).toBeInViewport();
      expect(await detailsOpen(target)).toBe(true);
      const clearance = await targetClearance(page, item.href);
      expect(clearance.top).toBeGreaterThanOrEqual(clearance.barBottom - 1);

      await expect(page.locator('#docsSidebar [data-page-link][aria-current="page"]')).toHaveCount(1);
      await expect(page.locator(`#docsSidebar [data-page-link="${group.id}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#docsSidebar a[data-section-link][aria-current]')).toHaveCount(1);
      await expect(link).toHaveAttribute('aria-current', 'location');
      await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText(item.label);
      await expect(page.locator('#docsBreadcrumbCurrent')).toHaveAttribute('aria-current', 'location');
    }
  }
});

test('mF sidebar, breadcrumb, search, history and both fragment URLs reach the uncovered controls', async ({page}, testInfo) => {
  const current = page.locator('#docsSidebar a[data-section-link][aria-current="location"]');
  const crumb = page.locator('#docsBreadcrumbCurrentLink');
  const positions = {};
  const check = async name => {
    positions[name] = await mfPosition(page);
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute('href', mfHash);
    await expect(crumb).toHaveText('超精细与塞曼结构');
    await expect(crumb).toHaveAttribute('href', mfHash);
  };

  await page.goto('./#secLevel');
  await ready(page);
  await sidebarLink(page, `[data-menu-page="levels"] a[href="${mfHash}"]`).click();
  await check('sidebar');
  await page.evaluate(() => scrollBy(0, 120));
  await crumb.click();
  await check('breadcrumb');
  await page.goBack();
  await expect(page).toHaveURL(/#secLevel$/);
  await page.goForward();
  await expect(page).toHaveURL(/#atlasMfPanel$/);
  await check('history');

  await sidebarLink(page, '[data-page-link="about"]').click();
  const toggle = page.locator('#docsMenuToggle');
  if (await toggle.isVisible()) await toggle.click();
  await page.locator('#docsSearch').fill('超精细与塞曼结构');
  await page.locator('#docsSearchResults [role="option"]').first().click();
  await expect(page).toHaveURL(/#atlasMfPanel$/);
  await check('search');

  for (const hash of [mfHash, '#atlasHyperfineSection']) {
    await page.goto(`./${hash}`);
    await page.reload();
    await ready(page);
    expect(new URL(page.url()).hash).toBe(hash);
    await check(hash);
  }
  await testInfo.attach('mf-navigation-geometry', {body: JSON.stringify(positions), contentType: 'application/json'});
});

test('the Rydberg table defaults to open, allows manual toggling, and reopens on navigation', async ({page}) => {
  const hash = '#rydbergSeriesTable';
  await page.goto('./');
  await ready(page);
  const target = page.locator(hash);
  const summary = target.locator('summary');
  const rows = page.locator('#rydbergAllRows tr');
  const expectOpenAtAnchor = async () => {
    await expect(target).toHaveJSProperty('open', true);
    await expect(summary).toBeInViewport({ratio: 1});
    const clearance = await targetClearance(page, hash);
    expect(clearance.top).toBeGreaterThanOrEqual(clearance.barBottom - 1);
    expect(clearance.top).toBeLessThanOrEqual(clearance.barBottom + 24);
    const rowTop = await rows.first().evaluate(element => element.getBoundingClientRect().top);
    expect(rowTop).toBeGreaterThanOrEqual(clearance.barBottom - 1);
    await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('里德堡 nS 系列');
    await expect(page.locator('#docsSidebar a[data-section-link][aria-current="location"]')).toHaveAttribute('href', hash);
  };
  await expect(target).toHaveJSProperty('open', true);
  await expect(rows).toHaveCount(144);
  await summary.click();
  await expect(target).toHaveJSProperty('open', false);
  await expect(rows.first()).toBeHidden();
  await summary.click();
  await expect(target).toHaveJSProperty('open', true);
  await summary.click();
  await page.reload();
  await ready(page);
  await expect(target).toHaveJSProperty('open', true);

  await summary.click();
  await sidebarLink(page, `[data-menu-page="levels"] a[href="${hash}"]`).click();
  await expectOpenAtAnchor();
  await summary.click();
  await sidebarLink(page, `[data-menu-page="levels"] a[href="${mfHash}"]`).click();
  await mfPosition(page);
  await expect(page.locator('#docsSidebar a[data-section-link][aria-current="location"]')).toHaveAttribute('href', mfHash);
  await expect(page.locator('#levelDiagram')).toBeVisible();
  await page.goto(`./${hash}`);
  await ready(page);
  await expectOpenAtAnchor();
});

test('browser history restores the detail route and highlight, and the tools context keeps its deep link', async ({page}) => {
  await page.goto('./#secLevel');
  await ready(page);
  await sidebarLink(page, '[data-menu-page="levels"] a[href="#rydbergSeriesTable"]').click();
  await expect(page.locator('#rydbergSeriesTable')).toHaveAttribute('open', '');
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('里德堡 nS 系列');

  await sidebarLink(page, '[data-page-link="about"]').click();
  await expect(page.locator('.docs-page[data-page="about"]')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.docs-page[data-page="levels"]')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#rydbergSeriesTable');
  await expect(page.locator('#rydbergSeriesTable')).toHaveAttribute('open', '');
  await expect(page.locator('#docsSidebar [data-menu-page="levels"] a[href="#rydbergSeriesTable"]')).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('里德堡 nS 系列');
  await page.goForward();
  await expect(page.locator('.docs-page[data-page="about"]')).toBeVisible();

  await page.goto('./#toolsContext');
  await ready(page);
  await expect(page.locator('.docs-page[data-page="tools"]')).toBeVisible();
  await expect(page.locator('#toolsContextSection')).toBeInViewport();
  await expect(page.locator('#docsSidebar [data-page-link="tools"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#docsSidebar a[data-section-link][aria-current]')).toHaveCount(0);
  await expect(page.locator('#docsBreadcrumbCurrent')).toHaveText('计算工具');
});

test('scrolling updates the sidebar highlight and the two-part breadcrumb', async ({page}) => {
  await page.goto('./#secLevel');
  await ready(page);
  const breadcrumbs = page.getByRole('navigation', {name: '页面位置'}).locator('li:visible');
  await expect(breadcrumbs).toHaveText(['原子图谱', '能级与跃迁']);

  const distance = await page.locator(mfHash).evaluate(target => {
    const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    return target.getBoundingClientRect().top - padding - margin + 10;
  });
  await page.mouse.move(page.viewportSize().width - 4, 100);
  await page.mouse.wheel(0, distance);
  const current = page.locator('#docsSidebar a[data-section-link][aria-current="location"]');
  await expect(current).toHaveAttribute('href', mfHash);
  await expect(breadcrumbs).toHaveText(['原子图谱', '超精细与塞曼结构']);
  expect(new URL(page.url()).hash).toBe('#secLevel');
});
