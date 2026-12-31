import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DATASET_MANIFEST, getLevelRecord, getTransitionRecord } from '../../src/catalog/catalog.js';
import { FORMULA_VERSION } from '../../src/physics/constants.js';
import { exportCalculationConfig } from '../../src/app/state/config.js';
import { decodeSelection } from '../../src/app/state/selection.js';
import { normalizeBeamInput } from '../../src/physics/beam-conventions.js';
import { convert } from '../../src/physics/units.js';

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
export const rabiInputUnit = (page, field) => page.locator(`.rp-calc-unit[data-field="${field}"]`);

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

export async function showRabiChart(page, kind) {
  const button = page.locator(`[data-show-chart="${kind}"]`);
  if (await button.isVisible() && await button.getAttribute('aria-pressed') !== 'true') await button.click();
}

export async function selectRabiUnit(control, value) {
  return control.selectOption(value);
}

export async function openRabiSources(page) {
  const entry = page.locator('#rabiSourceEntry');
  if (await entry.getAttribute('open') === null) {
    await entry.locator(':scope > summary').click();
  }
  return page.locator('[data-rabi-sources-slot] #selectedSource');
}

export async function openRabiEvidence(page) {
  await openRabiSources(page);
  const review = page.getByTestId('evidence-review');
  await review.scrollIntoViewIfNeeded();
  return review;
}

/** Build a legacy #record= link for the current catalog without any removed drawer UI. */
export function rabiRecordHash(state, { version = '2' } = {}) {
  const config = exportCalculationConfig(state);
  delete config.exportedAt;
  return new URLSearchParams({
    record: state.transition.id, fp: String(state.F_upper), v: version,
    data: DATASET_MANIFEST.datasetVersion, sha256: DATASET_MANIFEST.contentHash,
    formula: FORMULA_VERSION, local: '0', workpoint: JSON.stringify(config),
  }).toString();
}

export function rabiConfigHash(config, { version = '2' } = {}) {
  const copy = structuredClone(config);
  delete copy.exportedAt;
  return new URLSearchParams({
    record: copy.transitionId, fp: String(copy.selection.F_upper), v: version,
    data: copy.datasetVersion, sha256: copy.datasetHash, formula: copy.formulaVersion,
    local: '0', workpoint: JSON.stringify(copy),
  }).toString();
}

export async function gotoRabiRecord(page, state, options) {
  const hash = state?.schemaVersion && state?.selection ? rabiConfigHash(state, options) : rabiRecordHash(state, options);
  await page.goto(`./#${hash}`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  await page.evaluate(() => { if (location.hash !== '#secRabi') location.hash = '#secRabi'; });
  await page.locator('#secRabi').waitFor({ state: 'visible' });
}

export async function rabiUiState(page) {
  return page.evaluate(() => {
    const value = id => document.getElementById(id)?.value ?? null;
    const text = id => document.getElementById(id)?.textContent ?? null;
    const unit = field => document.querySelector(`.rp-calc-unit[data-field="${field}"]`)?.value ?? null;
    const chartView = {
      curveXUnit: text('rpCurveXUnit'), curveYUnit: text('rpCurveYUnit'), heatYUnit: text('rpHeatYUnit'),
      curveXMax: value('rpCurveXMax'), curveYMax: value('rpCurveYMax'), heatXMax: value('rpHeatXMax'), heatYMax: value('rpHeatYMax'),
      log: document.getElementById('rpScaleLog')?.classList.contains('active') ?? false,
      visible: [...document.querySelectorAll('#rpLegend .lg-visibility')].map(node => node.checked),
      pinned: [...document.querySelectorAll('.chart-readout')].filter(node => node.id.startsWith('rp'))
        .map(({ dataset }) => [dataset.mode, dataset.powerMw ?? null, dataset.waistUm ?? null, dataset.rabiHz ?? null]),
    };
    return {
      transitionId: document.getElementById('rabiTransition')?.dataset.transitionId ?? null,
      channel: value('toolsChannel'),
      solveFor: document.querySelector('#calcSolveFor input:checked')?.value ?? null,
      power: value('rpCalcP'), rabi: value('rpCalcR'), waist: value('rpCalcW'),
      powerUnit: unit('power'), rabiUnit: unit('rabi'), waistUnit: unit('waist'),
      result: document.querySelector('#rabiResult > strong')?.textContent?.trim() ?? '',
      resultStatus: document.getElementById('rabiResult')?.dataset.status ?? null,
      beam: {
        powerPlane: value('beamPowerPlane'), powerBasis: value('beamPowerBasis'),
        transmission: value('beamTransmission'), orientation: value('beamLinearOrientation'),
        fraction: value('beamManualFraction'), sizeKind: value('beamSizeKind'),
      },
      chartView,
    };
  });
}

export async function rabiCalculationState(page) {
  const state = await rabiUiState(page);
  const { chartView, ...calculation } = state;
  return { ...calculation, selection: new URL(page.url()).searchParams.get('selection') };
}

/** Rebuild the current Rabi calculation config from the visible UI state (no removed export drawer). */
export async function exportRabiConfig(page) {
  const raw = await page.evaluate(() => {
    const val = id => document.getElementById(id)?.value ?? '';
    const unit = field => document.querySelector(`.rp-calc-unit[data-field="${field}"]`)?.value;
    return {
      selection: new URL(location.href).searchParams.get('selection'),
      solveFor: document.querySelector('#calcSolveFor input:checked')?.value ?? 'rabi',
      power: val('rpCalcP'), rabi: val('rpCalcR'), waist: val('rpCalcW'),
      powerUnit: unit('power'), rabiUnit: unit('rabi'), waistUnit: unit('waist'),
      beam: {
        powerPlane: val('beamPowerPlane'), powerBasis: val('beamPowerBasis'),
        transmission: val('beamTransmission'), orientation: val('beamLinearOrientation'),
        fraction: val('beamManualFraction'), sizeKind: val('beamSizeKind'),
      },
    };
  });
  const selected = decodeSelection(raw.selection);
  const record = getTransitionRecord(selected.transition.id);
  const transition = selected.transition;
  const J_lower = getLevelRecord(record.lowerLevelId)?.attributes?.J;
  const J_upper = transition.upperJ ?? getLevelRecord(record.upperLevelId)?.attributes?.J;
  const beamDefinition = {
    powerPlane: raw.beam.powerPlane || 'atoms',
    powerBasis: raw.beam.powerBasis || 'component',
    transmission: raw.beam.transmission === '' ? null : Number(raw.beam.transmission) / 100,
    linearOrientation: raw.beam.orientation || null,
    manualFraction: raw.beam.fraction === '' ? null : Number(raw.beam.fraction) / 100,
    sizeKind: raw.beam.sizeKind || 'radius',
  };
  const beamInput = {
    power_mW: convert(Number(raw.power), 'power', raw.powerUnit, 'mW'),
    size_um: convert(Number(raw.waist), 'length', raw.waistUnit, 'µm'),
  };
  const normalized = normalizeBeamInput(beamInput, beamDefinition, selected.pol);
  const state = {
    transition, J_lower, J_upper, dReduced: record.quantities.d_num?.value ?? 0,
    F_lower: selected.F_lower, F_upper: selected.F_upper, pol: selected.pol,
    selectedChannel: selected.selectedChannel,
    solveFor: raw.solveFor,
    powerUnit: raw.powerUnit, rabiUnit: raw.rabiUnit,
    calculatorUnits: { power: raw.powerUnit, rabi: raw.rabiUnit, waist: raw.waistUnit },
    P_mW: normalized.P_mW, w_um: normalized.w_um,
    fR_MHz: convert(Number(raw.rabi), 'frequency', raw.rabiUnit, 'MHz'),
    beamDefinition, beamInput,
  };
  const config = exportCalculationConfig(state);
  delete config.exportedAt;
  return config;
}

export async function downloadRabiChart(page, kind, format) {
  await showRabiChart(page, kind);
  const control = page.locator(`#${kind}ChartExport`);
  if (await control.getAttribute('open') === null) await control.locator(':scope > summary').click();
  const pending = page.waitForEvent('download');
  await page.locator(`#${kind}Export${format.toUpperCase()}`).click();
  const download = await pending;
  return { filename: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

export async function exportRabiChartRecord(page, kind = 'curve') {
  const { bytes } = await downloadRabiChart(page, kind, 'svg');
  return page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw Error('Invalid SVG XML');
    return JSON.parse(doc.querySelector('metadata').textContent).record;
  }, bytes.toString('utf8'));
}

/** Build a legacy #record= selection link from the current page selection URL. */
export function rabiSelectionHash(pageSelection) {
  const selected = decodeSelection(pageSelection);
  return new URLSearchParams({
    record: selected.transition.id, fp: String(selected.F_upper), v: '1',
    data: DATASET_MANIFEST.datasetVersion, sha256: DATASET_MANIFEST.contentHash,
    formula: FORMULA_VERSION, local: '0', selection: pageSelection,
  }).toString();
}

export async function gotoRabiSelectionRecord(page, selectionText) {
  await page.goto(`./#${rabiSelectionHash(selectionText)}`);
  await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
}
