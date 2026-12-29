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

test('73S pair potential preserves both archived tiers, provenance and overlap diagnostics', () => {
  const { resources, ...archived } = JSON.parse(readFileSync(new URL(
    '../../data/literature/rydcalc-c6/73s-f32-pair-potential.json', import.meta.url)));
  const pair = getRydbergPairPotential('NS-73-F32');
  assert.deepEqual(pair, archived);
  assert.deepEqual(pair.tiers.at(-1).points.filter(point => point.belowHalf).map(point => point.R_um), [2, 2.5, 16]);
  assert.equal(getRydbergPairPotential('NS-73-F12'), null);
  assert.equal(getRydbergPairPotential('NS-72-F32'), null);
});
