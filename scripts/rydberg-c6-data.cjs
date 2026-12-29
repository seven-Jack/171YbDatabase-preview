const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const archive = 'data/literature/rydcalc-c6/rydberg-c6.json';
const pairArchive = 'data/literature/rydcalc-c6/73s-f32-pair-potential.json';
const generated = 'src/data/generated-rydberg-c6.js';

function prepareRydbergC6(table, catalog, pair) {
  const { run, states, ...metadata } = table;
  assert.equal(table.schemaVersion, 1);
  assert.equal(table.isotope, 171);
  assert.equal(table.catalogSourceId, catalog.sourceId);
  assert.match(table.rydcalcCommit, /^[0-9a-f]{40}$/);
  assert.match(table.model, /MQDT/);
  assert.equal(run.status, 'complete');
  const catalogRows = catalog.states.filter(row => row.n >= 50 && row.n <= 80);
  const rowsById = new Map(states.map(row => [row.id, row]));
  assert.equal(states.length, catalogRows.length);
  assert.equal(rowsById.size, states.length);
  for (const record of catalogRows) {
    const { n, Fp, nu, sourceStateId } = record;
    const id = `NS-${n}-F${Fp * 2}2`;
    const row = rowsById.get(id);
    assert(row, `Missing RydCalc row ${id}`);
    assert.deepEqual([row.n, row.Fp, row.mF, row.nu, row.sourceStateId], [n, Fp, Fp, nu, sourceStateId], id);
    assert.deepEqual([row.B_T, row.E_V_m, row.theta_rad], [0, 0, 0], id);
    assert.equal(row.rydcalcCommit, table.rydcalcCommit, id);
    assert.equal(row.model, table.model, id);
    assert.match(row.calculationDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(row.evidenceStatus, '本项目计算（RydCalc）', id);
    assert.equal(row.physicalUncertainty, null, id);
    assert.deepEqual(row.cutoffs.map(({ parameters }) => [parameters.delta_nu_fc1, parameters.pair_window_ghz]),
      [[4, 150], [4, 300], [8, 300]], id);
    const widest = row.cutoffs.at(-1);
    assert.equal(row.c6_GHz_um6, widest.c6_GHz_um6, id);
    assert.deepEqual(row.closestForsterChannel, widest.closestForsterChannel, id);
    assert(Number.isFinite(row.rc_um) && row.rc_um > 0, id);
    const values = row.cutoffs.map(tier => tier.c6_GHz_um6);
    assert(values.every(Number.isFinite), id);
    const change = (Math.max(...values) - Math.min(...values)) / Math.abs(row.c6_GHz_um6);
    assert.equal(row.relativeChange, change, id);
    assert.equal(row.convergenceThreshold, 1e-4, id);
    assert.equal(row.convergenceFlag, change > row.convergenceThreshold, id);
  }
  const potential = preparePairPotential(pair, rowsById.get(pair.stateId));
  return `// GENERATED from ${archive} and ${pairArchive} by scripts/rydberg-c6-data.cjs. Do not edit.\n`
    + `export const rydbergC6Metadata = ${JSON.stringify(metadata, null, 2)};\n`
    + `export const rydbergC6Rows = [\n${states.map(row => '  ' + JSON.stringify(row)).join(',\n')}\n];\n`
    + `export const rydbergPairPotential = ${JSON.stringify(potential)};\n`;
}

function preparePairPotential({ resources, ...pair }, row) {
  assert.equal(pair.schemaVersion, 1);
  assert.equal(pair.isotope, 171);
  assert.equal(pair.stateId, 'NS-73-F32');
  for (const key of ['n', 'Fp', 'mF', 'nu', 'sourceStateId', 'B_T', 'E_V_m', 'theta_rad', 'rydcalcCommit', 'calculationDate', 'evidenceStatus']) {
    assert.equal(pair[key], row[key], key);
  }
  assert.equal(pair.referenceC6_over_h_GHz_um6, row.c6_GHz_um6);
  assert.equal(pair.referenceRc_um, row.rc_um);
  assert.deepEqual(pair.referenceClosestForsterChannel, row.closestForsterChannel);
  assert.equal(pair.tiers.length, 2);
  for (const { points, gridPointCount } of pair.tiers) {
    assert.equal(points.length, gridPointCount);
    for (const [index, point] of points.entries()) {
      assert(point.R_um > (points[index - 1]?.R_um ?? 0));
      assert(Number.isFinite(point.V_over_h_MHz));
      assert(point.targetOverlap >= 0 && point.targetOverlap <= 1);
      assert.equal(point.belowHalf, point.targetOverlap < 0.5);
    }
  }
  return pair;
}

function exportRydbergC6({ root = path.resolve(__dirname, '..'), check = false } = {}) {
  const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
  const content = prepareRydbergC6(read(archive), read('data/rydberg-series.json'), read(pairArchive));
  const target = path.join(root, generated);
  if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') === content) return;
  if (check) throw new Error(`${generated} is stale; run node scripts/rydberg-c6-data.cjs`);
  fs.writeFileSync(target, content);
}

module.exports = { archive, generated, exportRydbergC6 };
if (require.main === module) exportRydbergC6({ check: process.argv.includes('--check') });
