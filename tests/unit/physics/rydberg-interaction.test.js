import assert from 'node:assert/strict';
import test from 'node:test';
import { getRydbergC6, getRydbergPairPotential } from '../../../src/catalog/rydberg-c6.js';
import { evaluateRydbergInteraction, evaluateRydbergPairPotential } from '../../../src/physics/rydberg-interaction.js';

test('C6 shift preserves its sign and the blockade condition uses ordinary MHz', () => {
  for (const id of ['NS-50-F12', 'NS-65-F32', 'NS-73-F32']) {
    const row = getRydbergC6(id);
    const { shiftMHz, blockadeUm } = evaluateRydbergInteraction(row, 10, 2.5);
    const expectedMHz = row.c6_GHz_um6 * 1000 / 10 ** 6;
    assert(Math.abs(shiftMHz / expectedMHz - 1) < 1e-14);
    assert(Math.abs(Math.abs(row.c6_GHz_um6) * 1000 / blockadeUm ** 6 - 2.5) < 1e-13);
    assert(Math.abs(Math.abs(row.c6_GHz_um6 / row.closestForsterChannel.delta_GHz) / row.rc_um ** 6 - 1) < 1e-12);
  }
});

test('validity is checked independently for the distance and the optional blockade radius', () => {
  const row = getRydbergC6('NS-73-F32');
  const potential = getRydbergPairPotential(row.id);
  const shortDistance = evaluateRydbergInteraction(row, 1, 1000, potential);
  assert.equal(shortDistance.distanceWarning, 'invalid');
  assert.equal(shortDistance.blockadeWarning, 'invalid');
  const tentativeBlockade = Math.abs(row.c6_GHz_um6) * 1000 / (1.3 * row.rc_um) ** 6;
  const betweenThresholds = evaluateRydbergInteraction(row, row.rc_um, tentativeBlockade, potential);
  assert.equal(betweenThresholds.distanceWarning, 'caution');
  assert.equal(betweenThresholds.blockadeWarning, 'caution');
  const atCutoff = evaluateRydbergInteraction(row, potential.tenPercentDeviationCrossing.linearEstimate_um, NaN, potential);
  assert.equal(atCutoff.distanceWarning, null);
  assert.equal(atCutoff.blockadeWarning, null);
  assert.equal(atCutoff.blockadeUm, null);

  const f12 = getRydbergC6('NS-73-F12');
  assert.equal(evaluateRydbergInteraction(f12, 1.2 * f12.rc_um, NaN).distanceWarning, null);
  assert.equal(evaluateRydbergInteraction(f12, 0.9 * f12.rc_um, NaN).distanceWarning, 'invalid');
});

test('pair interpolation retains the signed shift and the blockade uses the outermost continuous crossing', () => {
  const points = [
    { R_um: 2, V_over_h_MHz: 3, targetOverlap: 0.9, overlapWithPreviousR: 0.8 },
    { R_um: 3, V_over_h_MHz: -3, targetOverlap: 0.4, overlapWithPreviousR: 0.1 },
    { R_um: 4, V_over_h_MHz: 3, targetOverlap: 0.9, overlapWithPreviousR: 0.8 },
    { R_um: 5, V_over_h_MHz: 2, targetOverlap: 0.9, overlapWithPreviousR: null },
  ];
  const curve = { points };
  const continuous = evaluateRydbergPairPotential(curve, 2.25, 1.5);
  assert.equal(continuous.sample.shiftMHz, 1.5);
  assert.equal(continuous.sample.interpolated, true);
  assert.equal(continuous.sample.mixed, true);
  assert.equal(continuous.sample.branchChange, false);
  assert.equal(continuous.blockadeUm, 2.75);
  assert.equal(evaluateRydbergPairPotential(curve, 3.5, 2.5).sample.branchChange, true);
  assert.equal(evaluateRydbergPairPotential(curve, 5, 2.5).blockadeUm, 4.5);
  assert.equal(evaluateRydbergPairPotential(curve, 5, 2).blockadeUm, 5);
  assert.deepEqual(evaluateRydbergPairPotential(curve, 5.01, 4), { sample: null, blockadeUm: null, blockadeShiftMHz: null });
});

test('78S keeps the endpoint warning and discloses extrapolation and unrepresentable shifts', () => {
  const row = getRydbergC6('NS-78-F32');
  const potential = getRydbergPairPotential(row.id);
  const at = distance => evaluateRydbergInteraction(row, distance, 1e-12, potential);
  assert.equal(at(250).distanceWarning, 'caution');
  assert.equal(at(250.01).distanceWarning, 'outside-grid');
  assert.equal(at(250.01).blockadeWarning, 'outside-grid');
  for (const distance of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    assert.equal(at(distance).shiftOutOfRange, true);
    assert.equal(at(distance).shiftMHz, null);
    assert.ok(Number.isFinite(at(distance).blockadeUm));
  }
});
