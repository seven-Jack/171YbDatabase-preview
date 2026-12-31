import test from 'node:test';
import assert from 'node:assert/strict';
import { getZeemanLevel, nuclearG } from '../../src/data/zeeman.js';
import { bohrHzPerGauss, zeemanGF, zeemanShiftHz, zeemanSublevels, zeemanTransitionHz } from '../../src/physics/zeeman.js';
import { YB171_NUCLEAR_G_BOHR, landeGJ } from '../../src/wiki/gyromagnetic.js';
import { readFileSync } from 'node:fs';
import { RYDBERG_SERIES_TRANSITIONS, getTransitionRecord } from '../../src/data/catalog.js';

const ground = getZeemanLevel('yb171-6s2-1s0');
const clock = getZeemanLevel('yb171-6s6p-3p0');
const tripletP1 = getZeemanLevel('yb171-6s6p-3p1');
const singletP1 = getZeemanLevel('yb171-6s6p-1p1');
const close = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} vs ${expected}`);

test('J = 0 coefficients multiply mF and the two clock π slopes have opposite signs', () => {
  close(nuclearG.measurement.value, YB171_NUCLEAR_G_BOHR, 1e-15);
  close(zeemanShiftHz(ground, 0.5, 0.5, 12), -4503);
  close(zeemanShiftHz(clock, 0.5, 0.5, 12), -6897.6);
  for (const m of [-0.5, 0.5]) {
    close(zeemanTransitionHz(ground, clock, {F:0.5, Fp:0.5, m, mp:m}, 1), -399.1 * m);
  }
});

test('positive and negative hyperfine A use the correct exact branches', () => {
  for (const level of [tripletP1, singletP1]) {
    const { gJ, gI, hyperfineHz: A } = level;
    const field = 1000;
    const B = bohrHzPerGauss * field;
    const m = 0.5;
    const a = A * 0 / 2 + gI * B / 2;
    const d = -A / 2 + (gJ - gI / 2) * B;
    const b = A / Math.sqrt(2);
    const gap = Math.sqrt((a - d) ** 2 + 4 * b ** 2);
    const branch = Math.sign(A);
    close(zeemanShiftHz(level, 1.5, m, field), (a + d + branch * gap) / 2 - A / 2, 1e-6);
    close(zeemanShiftHz(level, 0.5, m, field), (a + d - branch * gap) / 2 + A, 1e-6);
    close(zeemanShiftHz(level, 1.5, 1.5, field), (gJ + gI / 2) * B, 1e-6);
    close(zeemanGF(level, 1.5), (2 * gJ + gI) / 3);
    for (const {F, m, gF, shiftHz} of zeemanSublevels(level, 1e-6)) {
      close(shiftHz, gF * bohrHzPerGauss * m * 1e-6, 3e-8);
      close(zeemanShiftHz(level, F, m, -field), zeemanShiftHz(level, F, -m, field), 1e-6);
    }
    for (const F of [0.5, 1.5]) {
      const strong = 1e7;
      const mI = (F === 1.5 ? -0.5 : 0.5) * Math.sign(A);
      const slope = (gJ * (m - mI) + gI * mI) * bohrHzPerGauss;
      close(zeemanShiftHz(level, F, m, strong) - zeemanShiftHz(level, F, m, strong - 1), slope, 0.1);
    }
  }
});

test('low-lying LS inputs reproduce the Wiki formula', () => {
  close(getZeemanLevel('yb171-6s6p-3p2').gJ, landeGJ(1,1,2), 1e-14);
  close(getZeemanLevel('yb171-6s5d-3d1').gJ, landeGJ(2,1,1), 1e-14);
});

test('Rydberg F=1/2 anchors match Peper S26 and uncovered n do not acquire a slope', () => {
  const {tables: {S26}} = JSON.parse(readFileSync(new URL('../../data/literature/rydberg-audit/peper-s-f12-tables-s25-s27.json', import.meta.url)));
  let supported = 0;
  for (const transition of RYDBERG_SERIES_TRANSITIONS.filter(({Fp}) => Fp === 0.5)) {
    const level = getZeemanLevel(getTransitionRecord(transition.id).upperLevelId);
    assert.equal(zeemanGF(level, 1.5), null);
    const reference = S26.find(row => Math.abs(row.nu_Fcore1 - transition.nu) < 1e-4);
    if (reference) {
      supported++;
      assert.equal(level.branches[0.5].nu, reference.nu_Fcore1);
      assert.equal(zeemanGF(level, 0.5), reference.g_exp.value);
      assert.equal(level.branches[0.5].standardError, reference.g_exp.uncertainty);
      assert.equal(level.branches[0.5].gMqdt, reference.g_model.value);
    } else {
      assert.equal(zeemanGF(level, 0.5), null);
      assert.equal(zeemanShiftHz(level, 0.5, 0.5, 1), null);
    }
  }
  assert.equal(supported, 30);
  const f32 = getZeemanLevel(getTransitionRecord('NS-65-F32').upperLevelId);
  assert.equal(zeemanGF(f32, 0.5), null);
});

test('65S Zeeman model and fit preserve the field sign, branch and range', () => {
  const level = getZeemanLevel('yb171-6s65s-3s1-triplet-connected');
  const channel = {F:0.5, Fp:0.5, m:0.5, mp:-0.5};
  assert.equal(level.legacy, true);
  assert.equal(zeemanTransitionHz(clock, level, channel, 0), 0);
  close(zeemanTransitionHz(clock, level, channel, 1), -1692970.8349691);
  close(zeemanTransitionHz(clock, level, channel, -1), 1692970.8349691);
  assert.equal(zeemanTransitionHz(clock, level, channel, 5.01), null);
  close(zeemanGF(level, 1.5), (2 * 2.00231930436092 - 2 * 0.4923 / 1836.152673426) / 3, 1e-13);
  assert.ok(zeemanGF(level, 1.5) < 2 * 2.00231930436092 / 3);
  assert.equal(getZeemanLevel('yb171-6s65d-3d1'), null);
});
