import {convert, fromSI} from '../../physics/units.js';
import {DEFAULT_BEAM_DEFINITION} from '../../physics/beam-conventions.js';

const finiteSI = (value, scale) => Number.isFinite(value) ? value * scale : null;

// Largest unit first. `factor` is the SI size of one display unit.
const UNITS = Object.freeze({
  power: Object.freeze([
    {unit:'W', factor:1}, {unit:'mW', factor:1e-3}, {unit:'µW', factor:1e-6}, {unit:'nW', factor:1e-9},
  ]),
  length: Object.freeze([
    {unit:'m', factor:1}, {unit:'mm', factor:1e-3}, {unit:'µm', factor:1e-6}, {unit:'nm', factor:1e-9},
  ]),
  frequency: Object.freeze([
    {unit:'GHz', factor:1e9}, {unit:'MHz', factor:1e6}, {unit:'kHz', factor:1e3}, {unit:'Hz', factor:1},
  ]),
  time: Object.freeze([
    {unit:'s', factor:1}, {unit:'ms', factor:1e-3}, {unit:'µs', factor:1e-6}, {unit:'ns', factor:1e-9},
  ]),
  intensity: Object.freeze([
    {unit:'W/cm²', factor:1e4}, {unit:'mW/cm²', factor:10}, {unit:'W/m²', factor:1}, {unit:'µW/cm²', factor:0.01},
  ]),
});

const RABI_SPEC = Object.freeze({
  power: Object.freeze({kind:'power', base:'mW', baseScale:1e-3, fallback:'mW'}),
  waist: Object.freeze({kind:'length', base:'µm', baseScale:1e-6, fallback:'µm'}),
  rabi: Object.freeze({kind:'frequency', base:'MHz', baseScale:1e6, fallback:'Hz'}),
});

/**
 * Pick the natural display unit from the SI value. The comparison uses the
 * same six-significant-digit precision as displayQuantity so values that
 * would render as 1000 of a smaller unit promote instead of printing it.
 */
export function naturalUnitQuantity(kind, siValue, fallbackUnit, digits = 6) {
  const units = UNITS[kind];
  if (!units) throw new Error(`Unsupported quantity kind: ${kind}`);
  if (!Number.isFinite(siValue)) return {unit:fallbackUnit, value:null};
  if (siValue === 0) return {unit:fallbackUnit, value:0};
  let chosen = units.at(-1);
  for (let index = 0; index < units.length; index += 1) {
    const candidate = units[index];
    const display = siValue / candidate.factor;
    if (!Number.isFinite(display)) continue;
    const rounded = Number(display.toPrecision(digits));
    if (Math.abs(rounded) >= 1) {
      chosen = Math.abs(rounded) >= 1000 && index > 0 ? units[index - 1] : candidate;
      break;
    }
  }
  return {unit:chosen.unit, value:siValue / chosen.factor};
}

export function frequencyUnit(hz) {
  return naturalUnitQuantity('frequency', hz, 'Hz').unit;
}

/** Natural unit for the calculator's retained base units: mW, µm and MHz. */
export function naturalRabiQuantity(key, value) {
  const spec = RABI_SPEC[key];
  if (!spec) throw new Error(`Unsupported Rabi quantity: ${key}`);
  return naturalUnitQuantity(spec.kind, Number.isFinite(value) ? value * spec.baseScale : null, spec.fallback);
}

export function naturalTimeQuantity(seconds) {
  return naturalUnitQuantity('time', seconds, 's');
}

export function naturalIntensityQuantity(wPerM2) {
  return naturalUnitQuantity('intensity', wPerM2, 'W/m²');
}

// Inputs are the solver's outputs in the user's beam definition. No beam factor is applied here.
// `units` is supplied only for saved-file/export compatibility; live result-card
// display passes null so it is decoupled from input or restored unit selectors.
function describe(key, definition, units, power_W, size_m, frequency_Hz) {
  let label, valueSI, kind, siUnit, unit, value;
  if (key === 'power') {
    const plane = definition.powerPlane === 'upstream' ? '入射' : '原子处';
    const basis = definition.powerBasis === 'linear-total' ? '总功率' : '分量功率';
    label = '所需' + plane + basis;
    kind = 'power'; valueSI = power_W; siUnit = 'W';
  } else if (key === 'waist') {
    label = definition.sizeKind === 'diameter' ? '所需光束直径 D（1/e² 强度）' : '所需束腰半径 w₀（1/e² 强度）';
    kind = 'length'; valueSI = size_m; siUnit = 'm';
  } else {
    key = 'rabi'; label = 'Rabi 频率 Ω/2π';
    kind = 'frequency'; valueSI = frequency_Hz; siUnit = 'Hz';
  }
  if (units) {
    unit = units[key] ?? (key === 'rabi' ? frequencyUnit(frequency_Hz) : key === 'power' ? 'mW' : 'µm');
    value = Number.isFinite(valueSI) ? fromSI(valueSI, kind, unit) : null;
  } else {
    const fallback = key === 'rabi' ? 'Hz' : key === 'power' ? 'mW' : 'µm';
    ({unit, value} = naturalUnitQuantity(kind, valueSI, fallback));
  }
  return {key, label, valueSI, siUnit, value, unit};
}

export function currentSolvedQuantity(state) {
  const raw = state.beamInput;
  return describe(state.solveFor ?? 'rabi', state.beamDefinition ?? DEFAULT_BEAM_DEFINITION, null,
    finiteSI(raw?.power_mW, 1e-3), finiteSI(raw?.size_um, 1e-6), finiteSI(state.fR_MHz, 1e6));
}

export function savedSolvedQuantity(config) {
  const key = config.display.solveFor ?? (config.display.calcMode === 'rabi' ? 'power' : 'rabi');
  const raw = config.enteredParameters;
  const ok = config.result.status === 'ok';
  const units = config.display.units ?? {power:config.display.powerUnit,waist:'µm'};
  return describe(key, config.inputDefinition ?? DEFAULT_BEAM_DEFINITION, units,
    ok ? raw?.power_W ?? config.result.power_W : null,
    ok ? raw?.size_m ?? config.parameters.waist_m : null,
    ok ? config.result.frequency_Hz : null);
}

export function formatCalculationNumber(value, digits = 6) {
  return String(Number(value.toPrecision(digits)));
}

export function displayQuantityNumber(quantity, digits = 6) {
  return quantity.value === null ? '—' : formatCalculationNumber(quantity.value, digits);
}

export function displayQuantity(quantity, digits = 6) {
  return quantity.value === null ? '—' : `${displayQuantityNumber(quantity, digits)} ${quantity.unit}`;
}

export function rabiDerivedReadings({piTime_s, frequency_Hz, intensity_W_m2, power_W, waist_m}) {
  const seconds = piTime_s ?? (frequency_Hz === 0 ? Infinity : null);
  const intensity = intensity_W_m2 ?? 2 * power_W / (Math.PI * waist_m * waist_m);
  return {
    piTime: seconds === Infinity ? '∞（零耦合）' : displayQuantity(naturalTimeQuantity(Number.isFinite(seconds) ? seconds : null)),
    intensity: displayQuantity(naturalIntensityQuantity(Number.isFinite(intensity) ? intensity : null)),
  };
}
