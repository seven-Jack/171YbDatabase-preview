const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sourceManifest = 'data/interactions/rydberg-c6.json';
const generated = 'src/catalog/generated/rydberg-c6.js';
const generatorPath = 'scripts/data/generate/rydberg-c6.cjs';
const legacyPaths = Object.freeze({
  archive: 'data/literature/rydcalc-c6/rydberg-c6.json',
  generated: 'src/data/generated-rydberg-c6.js',
});

function c6Inputs(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, sourceManifest), 'utf8'));
  assert.equal(manifest.schemaVersion, 1);
  assert.match(manifest.catalog, /^data\/(?:levels\/rydberg\/)?[\w-]+\.json$/);
  for (const key of ['table', 'fine', 'extended', 'historicalComparison']) {
    assert.match(manifest[key], /^references\/calculations\/rydcalc-c6\/[\w-]+\.json$/);
  }
  return manifest;
}

function c6InputPaths(root) {
  const { catalog, table, fine, extended, historicalComparison } = c6Inputs(root);
  return [sourceManifest, catalog, table, fine, extended, historicalComparison];
}

function prepareRydbergC6(table, catalog, fine, extended, inputs) {
  const { run, states, ...metadata } = table;
  assert.equal(table.schemaVersion, 1);
  assert.equal(table.isotope, 171);
  assert.equal(table.sourceId, inputs.sourceId);
  assert.equal(table.catalogSourceId, inputs.catalogSourceId);
  assert.equal(catalog.sourceId, inputs.catalogSourceId);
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
  assert.equal(fine.schemaVersion, 1);
  assert.equal(fine.isotope, table.isotope);
  assert.equal(fine.run.status, 'complete');
  assert.deepEqual(fine.states.map(curve => curve.stateId), states.filter(row => row.Fp === 1.5).map(row => row.id));
  assert.equal(extended.schemaVersion, 1);
  assert.equal(extended.isotope, table.isotope);
  assert.equal(extended.stateId, 'NS-73-F32');
  const potential = (curve, maximumL) => preparePairPotential(curve, rowsById.get(curve.stateId), maximumL);
  const fineCurves = fine.states.map(curve => potential(curve, 2));
  const extendedCurve = potential(extended, 4);
  return `// GENERATED from ${inputs.table}, ${inputs.fine} and ${inputs.extended} by ${generatorPath}. Do not edit.\n`
    + `export const rydbergC6Metadata = ${JSON.stringify(metadata, null, 2)};\n`
    + `export const rydbergC6Rows = [\n${states.map(row => '  ' + JSON.stringify(row)).join(',\n')}\n];\n`
    + `export const rydbergPairPotentialFine = [\n${fineCurves.map(curve => '  ' + JSON.stringify(curve)).join(',\n')}\n];\n`
    + `export const rydbergPairPotentialExtended = ${JSON.stringify(extendedCurve)};\n`;
}

function preparePairPotential(pair, row, maximumL) {
  assert.equal(row.Fp, 1.5);
  for (const key of ['n', 'Fp', 'mF', 'nu', 'sourceStateId', 'B_T', 'E_V_m', 'theta_rad', 'rydcalcCommit', 'calculationDate', 'evidenceStatus']) {
    assert.equal(pair[key], row[key], `${row.id} ${key}`);
  }
  assert.equal(pair.referenceC6_over_h_GHz_um6, row.c6_GHz_um6);
  assert.equal(pair.referenceRc_um, row.rc_um);
  assert.equal(pair.cutoff.maximumL, maximumL);
  if (maximumL === 2) assert.deepEqual(pair.referenceClosestForsterChannel, row.closestForsterChannel);
  const { points, gridPointCount, tenPercentDeviationCrossing: crossing } = pair;
  assert.equal(points.length, gridPointCount);
  assert.equal(points[0].R_um, 2);
  assert.equal(points.at(-1).R_um, 250);
  if (crossing) {
    const [inner, outer] = crossing.bracket_um;
    assert(inner < crossing.linearEstimate_um && crossing.linearEstimate_um < outer);
    assert(points.find(point => point.R_um === inner)?.relativeDeviation > 0.1);
    assert(points.find(point => point.R_um === outer)?.relativeDeviation <= 0.1);
  } else {
    assert.equal(row.id, 'NS-78-F32');
    assert(points.at(-1).relativeDeviation > 0.1);
  }
  const curve = points.map(({ R_um, V_over_h_MHz, targetOverlap, belowHalf, overlapWithPreviousR }, index) => {
    assert(Number.isFinite(R_um) && R_um > (points[index - 1]?.R_um ?? 0));
    assert(Number.isFinite(V_over_h_MHz));
    assert(targetOverlap >= 0 && targetOverlap <= 1);
    assert.equal(belowHalf, targetOverlap < 0.5);
    if (index === points.length - 1) assert.equal(overlapWithPreviousR, null);
    else assert(overlapWithPreviousR >= 0 && overlapWithPreviousR <= 1 && Number.isFinite(overlapWithPreviousR));
    return { R_um, V_over_h_MHz, targetOverlap, overlapWithPreviousR };
  });
  return {
    stateId: pair.stateId, model: pair.model, sourceStateId: pair.sourceStateId, rydcalcCommit: pair.rydcalcCommit,
    calculationDate: pair.calculationDate, evidenceStatus: pair.evidenceStatus,
    cutoff: pair.cutoff, pairCounts: pair.pairCounts, tenPercentDeviationCrossing: crossing,
    outerRelativeDeviation: points.at(-1).relativeDeviation, points: curve,
  };
}

function exportRydbergC6({ root = path.resolve(__dirname, '../../..'), check = false } = {}) {
  const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
  const inputs = c6Inputs(root);
  const table = fs.readFileSync(path.join(root, inputs.table));
  const content = prepareRydbergC6(JSON.parse(table.toString('utf8')), read(inputs.catalog), read(inputs.fine), read(inputs.extended), inputs);
  const outputs = [
    [generated, Buffer.from(content)],
    [legacyPaths.archive, table],
    [legacyPaths.generated, Buffer.from(`// GENERATED by ${generatorPath}. Do not edit.\nexport * from '../catalog/generated/rydberg-c6.js';\n`)],
  ];
  for (const [file, expected] of outputs) {
    const target = path.join(root, file);
    const info = fs.lstatSync(target, { throwIfNoEntry: false });
    if (info && !info.isFile()) throw new Error(`${file} must be a regular file`);
    if (info && fs.readFileSync(target).equals(expected)) continue;
    if (check) throw new Error(`${file} is stale; run node ${generatorPath}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, expected);
  }
}

module.exports = { c6InputPaths, sourceManifest, generated, legacyPaths, exportRydbergC6 };
if (require.main === module) exportRydbergC6({ check: process.argv.includes('--check') });
