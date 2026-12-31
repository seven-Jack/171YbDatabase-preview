import test from 'node:test';
import assert from 'node:assert/strict';
import { currentSolvedQuantity, displayQuantity, frequencyUnit, naturalIntensityQuantity, naturalRabiQuantity, naturalTimeQuantity, rabiDerivedReadings, savedSolvedQuantity } from '../../../src/features/calculators/solved-quantity.js';
import { DEFAULT_BEAM_DEFINITION } from '../../../src/physics/beam-conventions.js';

test('natural result units cover reversible examples and avoid literal 1000 smaller units', () => {
  assert.equal(displayQuantity(naturalRabiQuantity('rabi', 1.26098)), '1.26098 MHz');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 40)), '40 mW');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 80)), '80 µm');
  assert.equal(displayQuantity(naturalRabiQuantity('rabi', 0.9999999)), '1 MHz');
  assert.equal(displayQuantity(naturalRabiQuantity('rabi', 0.999999)), '999.999 kHz');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 0.9999999)), '1 mW');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 0.999999)), '999.999 µW');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 0.9999995)), '1 mW');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 0.9999999)), '1 µm');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 999.9999)), '1 mm');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 0.999999)), '999.999 nm');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 999.999)), '999.999 µm');
  assert.equal(frequencyUnit(1.26098e6), 'MHz');
  assert.equal(frequencyUnit(999.9999e3), 'MHz');
  assert.equal(frequencyUnit(999.999e3), 'kHz');
});

test('natural result units handle zero, unsolved and extreme magnitudes without changing base dimensions', () => {
  assert.equal(displayQuantity(naturalRabiQuantity('rabi', 0)), '0 Hz');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 0)), '0 mW');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 0)), '0 µm');
  assert.equal(displayQuantity(naturalRabiQuantity('rabi', null)), '—');
  assert.equal(displayQuantity(naturalRabiQuantity('power', undefined)), '—');
  assert.equal(naturalRabiQuantity('rabi', NaN).unit, 'Hz');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 1e-12)), '0.000001 nW');
  assert.equal(displayQuantity(naturalRabiQuantity('power', 1e12)), '1000000000 W');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 1e6)), '1 m');
  assert.equal(displayQuantity(naturalRabiQuantity('waist', 5e-7)), '0.0005 nm');
});

test('auxiliary time and intensity readings use existing same-dimension units adaptively', () => {
  assert.equal(displayQuantity(naturalTimeQuantity(9.05195e-9)), '9.05195 ns');
  assert.equal(displayQuantity(naturalTimeQuantity(35.9489e-3)), '35.9489 ms');
  assert.equal(displayQuantity(naturalTimeQuantity(1.98258e-6)), '1.98258 µs');
  assert.equal(displayQuantity(naturalTimeQuantity(0.9999999)), '1 s');
  assert.equal(displayQuantity(naturalTimeQuantity(0.999999)), '999.999 ms');
  assert.equal(displayQuantity(naturalTimeQuantity(0)), '0 s');
  assert.equal(displayQuantity(naturalIntensityQuantity(254648)), '25.4648 W/cm²');
  assert.equal(displayQuantity(naturalIntensityQuantity(1.11408)), '1.11408 W/m²');
  assert.equal(displayQuantity(naturalIntensityQuantity(0.05)), '5 µW/cm²');
  assert.equal(displayQuantity(naturalIntensityQuantity(0)), '0 W/m²');
  const readings = rabiDerivedReadings({ piTime_s: 1.98258e-6, frequency_Hz: 252196.82, intensity_W_m2: 254648 });
  assert.equal(readings.piTime, '1.98258 µs');
  assert.equal(readings.intensity, '25.4648 W/cm²');
  assert.equal(rabiDerivedReadings({ piTime_s: Infinity, frequency_Hz: 0, intensity_W_m2: 0 }).piTime, '∞（零耦合）');
});

test('live result-card units ignore input/restored unit selectors while saved exports keep their recorded units', () => {
  const state = {
    solveFor: 'power',
    beamDefinition: { ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', powerBasis: 'linear-total', sizeKind: 'diameter' },
    beamInput: { power_mW: 40, size_um: 80 },
    fR_MHz: 1.26098,
    calculatorUnits: { power: 'nW', rabi: 'Hz', waist: 'nm' },
  };
  const live = currentSolvedQuantity(state);
  assert.equal(live.label, '所需入射总功率');
  assert.equal(live.unit, 'mW');
  assert.equal(live.value, 40);
  const restored = { ...state, solveFor: 'rabi', fR_MHz: 1.26098 };
  assert.equal(displayQuantity(currentSolvedQuantity(restored)), '1.26098 MHz');
  const config = {
    display: { solveFor: 'power', units: { power: 'nW', rabi: 'Hz', waist: 'nm' } },
    inputDefinition: state.beamDefinition,
    enteredParameters: { power_W: 40e-3, size_m: 80e-6 },
    parameters: { waist_m: 40e-6 },
    result: { status: 'ok', frequency_Hz: 1.26098e6 },
  };
  const saved = savedSolvedQuantity(config);
  assert.equal(saved.unit, 'nW');
  assert.equal(saved.value, 40000000);
});
