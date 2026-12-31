import assert from 'node:assert/strict';
import { appendFileSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { getRydbergC6, getRydbergPairPotential } from '../../../src/catalog/rydberg-c6.js';
import * as currentData from '../../../src/catalog/generated/rydberg-c6.js';
import * as legacyData from '../../../src/data/generated-rydberg-c6.js';
import legacyGenerator from '../../../scripts/rydberg-c6-data.cjs';

const repo = new URL('../../../', import.meta.url);
const tableBytes = readFileSync(new URL('references/calculations/rydcalc-c6/rydberg-c6.json', repo));
const table = JSON.parse(tableBytes.toString('utf8'));

test('legacy C6 JSON and ESM paths remain readable without Git symlink support', () => {
  const { archive, generated, exportRydbergC6 } = legacyGenerator;
  assert.equal(archive, 'data/literature/rydcalc-c6/rydberg-c6.json');
  assert.equal(generated, 'src/data/generated-rydberg-c6.js');
  assert.ok(lstatSync(new URL(archive, repo)).isFile());
  assert.ok(lstatSync(new URL(generated, repo)).isFile());
  const legacyBytes = readFileSync(new URL(archive, repo));
  assert.deepEqual(JSON.parse(legacyBytes.toString('utf8')), table);
  assert.deepEqual(legacyBytes, tableBytes);
  assert.deepEqual(Object.keys(legacyData), Object.keys(currentData));
  for (const key of Object.keys(currentData)) assert.strictEqual(legacyData[key], currentData[key]);
  exportRydbergC6({ check: true });
});

test('C6 generator detects and repairs drift in both legacy projections', t => {
  const { archive, generated, c6InputPaths, exportRydbergC6 } = legacyGenerator;
  const root = mkdtempSync(join(tmpdir(), 'yb171-c6-compat-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const file of c6InputPaths(fileURLToPath(repo))) {
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(new URL(file, repo), target);
  }
  exportRydbergC6({ root });
  for (const file of [archive, generated]) {
    const target = join(root, file);
    const expected = readFileSync(target);
    appendFileSync(target, '\n');
    assert.throws(() => exportRydbergC6({ root, check: true }), { message: `${file} is stale; run node scripts/data/generate/rydberg-c6.cjs` });
    assert.equal(readFileSync(target).length, expected.length + 1);
    exportRydbergC6({ root });
    assert.deepEqual(readFileSync(target), expected);
  }
  exportRydbergC6({ root, check: true });
});

test('RydCalc lookup preserves all 62 archived states, including all three cutoffs and provenance', () => {
  assert.equal(table.states.length, 62);
  for (const row of table.states) assert.deepEqual(getRydbergC6(row.id), row);
  for (const id of ['NS-49-F12', 'NS-81-F32', 'R2', 'T3']) assert.equal(getRydbergC6(id), null);
});

test('nine RydCalc rows exceed the relative convergence threshold', () => {
  assert.deepEqual(table.states.map(({ id }) => getRydbergC6(id)).filter(row => row.convergenceFlag).map(row => row.id),
    ['NS-50-F12', 'NS-51-F12', 'NS-52-F12', 'NS-53-F12', 'NS-54-F12', 'NS-55-F12', 'NS-70-F12', 'NS-78-F32', 'NS-79-F12']);
});

test('reviewed 65S C6 and tier-specific 73S R10 remain reproducible', () => {
  assert.equal(getRydbergC6('NS-65-F32').c6_GHz_um6.toFixed(1), '-7237.6');
  const extended = getRydbergPairPotential('NS-73-F32', 'extended').tenPercentDeviationCrossing.linearEstimate_um;
  assert.ok(Math.abs(extended - 46.9282103) < 1e-7);
  assert.equal(extended.toFixed(2), '46.93');
  assert.equal(getRydbergPairPotential('NS-73-F32').tenPercentDeviationCrossing.linearEstimate_um.toFixed(2), '46.94');
});

test('all 31 fine pair potentials and the extended 73S grid preserve archived values and provenance', () => {
  const readArchive = file => JSON.parse(readFileSync(new URL(`../../../references/calculations/rydcalc-c6/${file}`, import.meta.url)));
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
