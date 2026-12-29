import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getRydbergC6, getRydbergPairPotential } from '../../src/data/rydberg-c6.js';

const table = JSON.parse(readFileSync(new URL('../../data/literature/rydcalc-c6/rydberg-c6.json', import.meta.url)));

test('RydCalc lookup preserves all 62 archived states, including all three cutoffs and provenance', () => {
  assert.equal(table.states.length, 62);
  for (const row of table.states) assert.deepEqual(getRydbergC6(row.id), row);
  for (const id of ['NS-49-F12', 'NS-81-F32', 'R2', 'T3']) assert.equal(getRydbergC6(id), null);
});

test('nine RydCalc rows exceed the relative convergence threshold', () => {
  assert.deepEqual(table.states.map(({ id }) => getRydbergC6(id)).filter(row => row.convergenceFlag).map(row => row.id),
    ['NS-50-F12', 'NS-51-F12', 'NS-52-F12', 'NS-53-F12', 'NS-54-F12', 'NS-55-F12', 'NS-70-F12', 'NS-78-F32', 'NS-79-F12']);
});

test('all 31 fine pair potentials and the extended 73S grid preserve archived values and provenance', () => {
  const readArchive = file => JSON.parse(readFileSync(new URL(`../../data/literature/rydcalc-c6/${file}`, import.meta.url)));
  const fine = readArchive('rydberg-pair-potentials-f32-fine.json');
  const extended = readArchive('73s-f32-full-grid.json');
  assert.equal(fine.states.length, 31);
  for (const [tier, archive] of [['fine', fine.states], ['extended', [extended]]]) {
    for (const row of archive) {
      const curve = getRydbergPairPotential(row.stateId, tier);
      for (const key of ['sourceStateId', 'rydcalcCommit', 'calculationDate', 'evidenceStatus', 'cutoff', 'pairCounts', 'tenPercentDeviationCrossing']) {
        assert.deepEqual(curve[key], row[key], `${row.stateId} ${key}`);
      }
      assert.deepEqual(curve.points, row.points.map(({ R_um, V_over_h_MHz, targetOverlap, overlapWithPreviousR }) =>
        ({ R_um, V_over_h_MHz, targetOverlap, overlapWithPreviousR })), row.stateId);
    }
  }
  assert.equal(getRydbergPairPotential('NS-78-F32').tenPercentDeviationCrossing, null);
  assert.equal(getRydbergPairPotential('NS-73-F12'), null);
  assert.equal(getRydbergPairPotential('NS-81-F32'), null);
});
