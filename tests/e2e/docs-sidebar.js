// Sidebar links are always in the DOM. On narrow screens the drawer must be opened first,
// and an item in a collapsed group is revealed by opening its owning page group.
async function reveal(page, selector) {
  const toggle = page.locator('#docsMenuToggle');
  const openDrawer = async () => {
    if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  };
  await openDrawer();
  const link = page.locator(`#docsSidebar ${selector}`).first();
  if (!await link.isVisible()) {
    const pageId = await link.evaluate(element => element.closest('[data-menu-page]')?.dataset.menuPage);
    await page.locator(`#docsSidebar [data-page-link="${pageId}"]`).click();
    await openDrawer();
  }
  return link;
}

export function sidebarLink(page, selector) {
  return {
    async click() { await (await reveal(page, selector)).click(); },
    async press(key) { await (await reveal(page, selector)).press(key); },
  };
}
export const goRabiPage = page => sidebarLink(page, 'a[href="#secRabi"]').click();
export const goIndexPage = page => sidebarLink(page, 'a[data-section-link][href="#secData"]').click();
export const goLevelsPage = page => sidebarLink(page, '[data-page-link="levels"]').click();
export const rabiDirection = (page, value) => page.locator(`#calcSolveFor input[value="${value}"]`);

export async function chooseRabiTransition(page, id, n) {
  await page.locator('#rabiTransition').click();
  if (n === undefined) {
    await page.locator(`#rabiTransitionOptions button[data-transition-id="${id}"]`).click();
  } else {
    await page.locator('#rabiRydbergN').fill(String(n));
    await page.locator(`#rabiRydbergMatches button[data-series-n="${n}"]`).click();
  }
}

export async function chooseRabiChannel(page, key = '0.5|-0.5|0.5|-0.5|0') {
  await openPolarizationDiagram(page);
  await page.locator(`#atlasMfCoefficientRows button[data-channel-key="${key}"]`).click();
  await goRabiPage(page);
}

export async function openPolarizationDiagram(page) {
  await page.evaluate(() => {
    if (location.hash !== '#atlasMfPanel') location.hash = '#atlasMfPanel';
  });
  await page.locator('#atlasMfPanel').waitFor({state: 'visible'});
}

export async function openRabiRecords(page) {
  const drawer = page.locator('#rabiRecords');
  if (await drawer.getAttribute('open') === null) {
    await drawer.locator(':scope > summary').click();
  }
}

export async function showRabiChart(page, kind) {
  const button = page.locator(`[data-show-chart="${kind}"]`);
  if (await button.isVisible() && await button.getAttribute('aria-pressed') !== 'true') await button.click();
}

export async function openRabiChartSettings(page) {
  const drawer = page.locator('.chart-presentation');
  if (await drawer.getAttribute('open') === null) await drawer.locator(':scope > summary').click();
}

export async function openRabiOutput(page) {
  const drawer=page.locator('[data-rabi-output]');
  if(await drawer.getAttribute('open')===null)await drawer.locator(':scope > summary').click();
}

export async function selectRabiUnit(control, value) {
  const drawer=control.locator('xpath=ancestor::details[@data-rabi-output]');
  if(await drawer.count() && await drawer.getAttribute('open')===null)await drawer.locator(':scope > summary').click();
  return control.selectOption(value);
}
