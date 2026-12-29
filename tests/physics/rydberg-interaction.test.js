import assert from 'node:assert/strict';
import test from 'node:test';
import { getRydbergC6 } from '../../src/data/rydberg-c6.js';
import { evaluateRydbergInteraction } from '../../src/physics/rydberg-interaction.js';

test('C6 shift preserves its sign and the blockade condition uses ordinary MHz', () => {
  for (const id of ['NS-50-F12', 'NS-65-F32', 'NS-73-F32']) {
    const row = getRydbergC6(id);
    const { shiftMHz, blockadeUm } = evaluateRydbergInteraction(row, 10, 2.5);
    const expectedMHz = row.c6_GHz_um6 * 1000 / 10 ** 6;
    assert(Math.abs(shiftMHz / expectedMHz - 1) < 1e-14);
    assert(Math.abs(Math.abs(row.c6_GHz_um6) * 1000 / blockadeUm ** 6 - 2.5) < 1e-13);
  }
});

test('validity is checked independently for the distance and the optional blockade radius', () => {
  const row = getRydbergC6('NS-73-F32');
  const shortDistance = evaluateRydbergInteraction(row, 1, 1000);
  assert.equal(shortDistance.distanceWarning, 'invalid');
  assert.equal(shortDistance.blockadeWarning, 'invalid');
  const tentativeBlockade = Math.abs(row.c6_GHz_um6) * 1000 / (1.3 * row.rc_um) ** 6;
  const betweenThresholds = evaluateRydbergInteraction(row, row.rc_um, tentativeBlockade);
  assert.equal(betweenThresholds.distanceWarning, 'caution');
  assert.equal(betweenThresholds.blockadeWarning, 'caution');
  const atCutoff = evaluateRydbergInteraction(row, 1.5 * row.rc_um, NaN);
  assert.equal(atCutoff.distanceWarning, null);
  assert.equal(atCutoff.blockadeWarning, null);
  assert.equal(atCutoff.blockadeUm, null);

  const f12 = getRydbergC6('NS-73-F12');
  assert.equal(evaluateRydbergInteraction(f12, 1.2 * f12.rc_um, NaN).distanceWarning, null);
  assert.equal(evaluateRydbergInteraction(f12, 0.9 * f12.rc_um, NaN).distanceWarning, 'invalid');
});
