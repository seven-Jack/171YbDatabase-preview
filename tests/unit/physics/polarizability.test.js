import assert from 'node:assert/strict';
import test from 'node:test';
import { PROPERTIES, getDynamicPolarizabilityModel, getStaticPolarizability } from '../../../src/catalog/properties.js';
import { createScalarPolarizabilityModel, wavelengthFrequency } from '../../../src/physics/polarizability.js';

const source = getDynamicPolarizabilityModel('T3');
const model = createScalarPolarizabilityModel(source);
const close = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected}`);

test('T3 reproduces independent Table I calculations for both levels and the unit-normalized light shift', () => {
  const expected = [
    [500, 324.73398836, 176.49016825, 83.38047750],
    [700, 200.71073806, 335.63722435, -75.89007653],
  ];
  for (const [wavelength, lower, upper, shiftHz] of expected) {
    const point = model.at(wavelength, 12);
    assert.equal(point.status, 'ok');
    close(point.lower, lower, 1e-5);
    close(point.upper, upper, 1e-5);
    close(point.delta, upper - lower, 1e-5);
    close(point.shiftHz, shiftHz, 1e-5);
  }
  assert.equal(wavelengthFrequency(500), 599.584916);
  assert.equal(wavelengthFrequency(0), null);
  assert.equal(wavelengthFrequency(Infinity), null);
});

test('calculated reduced dipoles reproduce the input partial linewidths', () => {
  const ea0 = 1.602176634e-19 * 5.29177210903e-11;
  const h = 6.62607015e-34;
  for (const { lines } of source.levels) {
    for (const line of lines) {
      const omega = 2 * Math.PI * line.frequencyTHz * 1e12;
      const width = omega ** 3 * (line.dipoleEa0 * ea0) ** 2 / (9 * Math.PI * 8.8541878188e-12 * h * 299792458 ** 3) / 1e6;
      close(width, line.partialWidthMHz, 1e-10);
    }
  }
});

test('T3 static and optical ratios reproduce the literature cross-checks', () => {
  close(model.staticAlpha[0], 141.32596438, 1e-5);
  close(model.staticAlpha[1], 278.91797389, 1e-5);
  const [lower, upper] = source.levels.map(level => getStaticPolarizability(level.stateId).alpha0);
  assert.ok(Math.abs(model.staticAlpha[0] - lower.value) < lower.uncertainty);
  assert.ok(Math.abs(model.staticAlpha[1] - upper.value) > upper.uncertainty);
  for (const [wavelength, measurement, uncertainty] of [[670, 3.3, 0.2], [671.5, 3.06, 0.04], [690.1, 1.97, 0.05]]) {
    const point = model.at(wavelength);
    close(point.upper / point.lower, measurement, uncertainty);
  }
});

test('resonance gaps split the scan and never report a polarizability or a pole as a root', () => {
  const scan = model.scan(420, 820);
  assert.equal(scan.blocked.length, 3);
  assert.equal(scan.curves.length, 4);
  for (const band of scan.blocked) assert.deepEqual(model.at(band.pole, 1), {status:'resonance'});
  assert.deepEqual(model.at(400, 1), {status:'out-of-range'});
  assert.deepEqual(model.scan(555.75, 555.85).curves, []);
  assert.equal(scan.roots.length, 3);
  const expected = [459.610226, 552.617432, 759.578293];
  scan.roots.forEach((point, index) => {
    close(point.wavelength, expected[index], 1e-6);
    close(model.at(point.wavelength, 1).delta, 0, 1e-7);
  });
  for (const [id, index, difference] of [['magic-clock-459', 0, 0.014226], ['triple-magic-759', 2, 0.222230]]) {
    const { wavelength } = PROPERTIES.magicWavelengths.find(record => record.id === id);
    const actualDifference = scan.roots[index].wavelength - wavelength.value;
    close(actualDifference, difference, 1e-6);
    assert.ok(actualDifference > wavelength.uncertainty);
  }
});
