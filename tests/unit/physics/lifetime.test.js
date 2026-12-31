import test from 'node:test';
import assert from 'node:assert/strict';
import { getLifetimeData } from '../../../src/catalog/lifetime.js';
import { C, EA0, EPS0, HBAR } from '../../../src/physics/constants.js';
import { saturationIntensity, scatteringRate } from '../../../src/physics/lifetime.js';

function close(actual, expected) {
  assert.ok(Math.abs(actual / expected - 1) < 1e-12, `${actual} vs ${expected}`);
}

test('adopted lifetime and electronic branching fractions give Γ, natural linewidth and partial rates', () => {
  const level = getLifetimeData('yb171-6s5d-3d1', 'T5');
  const tau = 332e-9;
  assert.deepEqual(level.branches.map(branch => branch.value), [0.638, 0.352, 0.0099]);
  close(level.rates.gamma, 1 / tau);
  close(level.rates.linewidthHz, 1 / (tau * 2 * Math.PI));
  for (const branch of level.branches) close(branch.rate, branch.value / tau);
  const intercombination = getLifetimeData('yb171-6s6p-3p1');
  assert.ok(intercombination.rates);
  assert.ok(intercombination.branches.every(branch => branch.rate === null));
  assert.equal(getLifetimeData('yb171-6s2-1s0').rates, null);
  assert.equal(getLifetimeData('yb171-6s65s-3s1-triplet-connected', 'R2'), null);
});

test('steady two-level scattering uses ordinary detuning converted to angular frequency and the exact selected dipole', () => {
  const gamma = 1 / (872.6e-9);
  const halfLinewidth = gamma / (4 * Math.PI);
  close(scatteringRate(gamma, 0, 1), gamma / 4);
  close(scatteringRate(gamma, halfLinewidth, 2), gamma / 4);
  close(scatteringRate(gamma, -halfLinewidth, 1), gamma / 6);
  assert.equal(scatteringRate(gamma, 0, 0), 0);
  assert.equal(scatteringRate(gamma, 0, -1), null);
  const dipole = -0.3;
  const intensity = saturationIntensity(gamma, dipole);
  const omega = Math.abs(dipole) * EA0 / HBAR * Math.sqrt(2 * intensity / (EPS0 * C));
  close(2 * omega * omega / (gamma * gamma), 1);
  assert.equal(saturationIntensity(gamma, 0), null);
});
