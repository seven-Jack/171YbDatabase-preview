import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BEAM_DEFINITION, validateBeamDefinition, getBeamFactors, denormalizeSolvedInput } from '../../../src/physics/beam-conventions.js';
import { evaluateRabiWorkpoint, solveRabiPower } from '../../../src/physics/rabi-workpoint.js';
import { buildRabiCurrentFormula } from '../../../src/features/calculators/rabi-current-formula.js';

const D_EFF = 0.543;
const dipoleJ = { convention: 'J-reduced', valueText: '0.5398 ea₀' };
const dipoleF = { convention: 'F-reduced', valueText: '−0.00302355 ea₀' };
const SYMBOLS = ['Ω', 'Ω/(2π)', 'w₀', '|d_eff|', 'h', 'π', 'c', 'ε₀', 'P_q', 'q'];

function baseState(patch = {}) {
  const P_mW = patch.P_mW ?? 1;
  const w_um = patch.w_um ?? 50;
  const workpoint = patch.rabiWorkpoint ?? evaluateRabiWorkpoint(D_EFF, P_mW, w_um);
  return {
    transition: { id: 'T2' },
    solveFor: 'rabi',
    pol: 'sigmap',
    dEff: D_EFF,
    P_mW,
    w_um,
    fR_MHz: workpoint.fR / 1e6,
    beamDefinition: { ...DEFAULT_BEAM_DEFINITION },
    beamInput: { power_mW: P_mW, size_um: w_um },
    rabiWorkpoint: workpoint,
    inputStatus: 'valid',
    ...patch,
  };
}

function stateForPower({ targetHz, w_um = 40, dEff = D_EFF, definition, pol = 'sigmap', beamInputSize = w_um }) {
  const beamDefinition = validateBeamDefinition(definition);
  const factors = getBeamFactors(beamDefinition, pol);
  const Pq = solveRabiPower(dEff, targetHz, w_um);
  const entered = denormalizeSolvedInput({ P_mW: Pq }, beamDefinition, pol).power_mW;
  const workpoint = evaluateRabiWorkpoint(dEff, Pq, w_um);
  return {
    ...baseState({ P_mW: Pq, w_um, dEff, rabiWorkpoint: workpoint }),
    solveFor: 'power',
    pol,
    beamDefinition,
    beamInput: { power_mW: entered, size_um: beamInputSize },
    _factors: factors,
  };
}

function formulaText(html) {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, '');
}

test('all three solve directions render the same unified Gaussian-beam formula with one highlighted quantity', () => {
  const rabi = buildRabiCurrentFormula(baseState(), { valid: true, dipole: dipoleJ });
  const power = buildRabiCurrentFormula(baseState({ solveFor: 'power', beamInput: { power_mW: 1, size_um: 50 } }), { valid: true, dipole: dipoleJ });
  const waist = buildRabiCurrentFormula(baseState({ solveFor: 'waist' }), { valid: true, dipole: dipoleJ });
  assert.equal(rabi.highlight, 'rabi');
  assert.equal(power.highlight, 'power');
  assert.equal(waist.highlight, 'waist');
  for (const view of [rabi, power, waist]) {
    assert.equal(view.status, 'valid');
    assert.match(view.formulaHTML, /role="math"/);
    assert.match(view.formulaHTML, /rabi-math-frac/);
    assert.match(view.formulaHTML, /rabi-math-sqrt/);
    assert.match(view.formulaHTML, new RegExp(`data-highlight="${view.highlight}"`));
    assert.match(view.html, /data-formula-block/);
  }
  assert.match(rabi.formulaHTML, /data-highlight="rabi"[\s\S]*?<span class="rabi-math-var">Ω<\/span>/);
  assert.match(power.formulaHTML, /data-highlight="power"[\s\S]*?<span class="rabi-math-var">P<\/span><sub>q<\/sub>/);
  assert.match(waist.formulaHTML, /data-highlight="waist"[\s\S]*?<span class="rabi-math-var">w<\/span><sub>0<\/sub>/);
  assert.equal(formulaText(rabi.formulaHTML), formulaText(power.formulaHTML));
  assert.equal(formulaText(rabi.formulaHTML), formulaText(waist.formulaHTML));
  assert.match(formulaText(rabi.formulaHTML), /\(Ω2π\)·w0=2\|deff\|h√πcε0·√Pq/);
  assert.equal((rabi.formulaHTML.match(/data-highlight=/g) ?? []).length, 1);
  assert.equal((power.formulaHTML.match(/data-highlight=/g) ?? []).length, 1);
  assert.equal((waist.formulaHTML.match(/data-highlight=/g) ?? []).length, 1);
});

test('forward substitution uses normalized values and the bottom block lists every symbol and result reading', () => {
  const state = baseState({ P_mW: 16, w_um: 40, beamInput: { power_mW: 16, size_um: 40 } });
  const view = buildRabiCurrentFormula(state, { valid: true, dipole: dipoleJ });
  assert.equal(view.direction, 'rabi');
  assert.match(view.substitutionHTML, /data-formula-substitution="rabi"/);
  assert.match(view.substitutionHTML, /\(481\.2 MHz\) · \(40 µm\) = \[2 × 0\.543 ea₀ \/ \(<var>h<\/var>√\(<var>π<\/var><var>c<\/var><var>ε<\/var><sub>0<\/sub>\)\)\] · √\(16 mW\)/);
  assert.match(view.substitutionHTML, /本次待求量：<b class="rabi-formula-result"><var>Ω<\/var>\/\(2π\) = 481\.2 MHz<\/b>/);
  assert.doesNotMatch(view.html + view.symbolsHTML, /正算|反算/);
  assert.equal(view.conversionHTML, '');
  assert.match(view.symbolsHTML, /当前归一化值/);
  assert.match(view.symbolsHTML, /data-formula-inputs/);
  assert.match(view.symbolsHTML, /data-normalized-values/);
  assert.match(view.symbolsHTML, /data-formula-substitution="rabi"/);
  assert.ok(!view.html.includes('data-normalized-values'), 'normalized values live in the collapsed disclosure');
  assert.ok(!view.html.includes('data-formula-substitution'), 'substitution lives in the collapsed disclosure');
  assert.ok(!view.html.includes('data-formula-symbols'), 'symbols live in the separate disclosure');
  assert.match(view.symbolsHTML, /data-formula-symbols/);
  assert.doesNotMatch(view.symbolsHTML, /<h4[^>]*>符号说明<\/h4>/);
  for (const symbol of SYMBOLS) assert.ok(view.symbolsHTML.includes(`data-symbol="${symbol}"`), symbol);
  assert.equal((view.symbolsHTML.match(/data-symbol=/g) ?? []).length, 10);
  assert.match(view.symbolsHTML, /高斯光束中心/);
  assert.match(view.symbolsHTML, /磁子态通道/);
  assert.match(view.symbolsHTML, /data-explanation="pi-time"[\s\S]*?π\/<var>Ω<\/var>[\s\S]*?恒定共振驱动/);
  assert.match(view.symbolsHTML, /理想共振 π 时间/);
  assert.match(view.symbolsHTML, /data-explanation="intensity"[\s\S]*?2<var>P<\/var><sub>q<\/sub>\/\(π<var>w<\/var><sub>0<\/sub><sup>2<\/sup>\)/);
  assert.match(view.symbolsHTML, /高斯束心/);
  assert.match(view.symbolsHTML, /data-explanation="dipole"[\s\S]*?J 级约化矩阵元/);
  assert.match(view.symbolsHTML, /6j 重耦合权重/);
  assert.match(view.symbolsHTML, /ea₀ 为电偶极矩原子单位/);
  assert.match(view.symbolsHTML, /符号和数值随所选通道变化/);
  assert.doesNotMatch(view.symbolsHTML, /当前代入：/);
  assert.doesNotMatch(view.symbolsHTML, /1\.03907 ns/);
  assert.doesNotMatch(view.symbolsHTML, /当前 [\d.]+/);
  assert.ok(!view.html.includes('<strong'), 'result card keeps a single strong reading');
  assert.ok(!view.html.includes('Infinity'));
});

test('the bottom block names F-level reduced elements when the adopted record is F-reduced', () => {
  const view = buildRabiCurrentFormula(baseState(), { valid: true, dipole: dipoleF });
  assert.match(view.symbolsHTML, /F 级约化矩阵元/);
  assert.match(view.symbolsHTML, /Clebsch–Gordan/);
  assert.match(view.formulaHTML, /data-highlight="rabi"/);
});

test('inverse power uses one substitution and adds conversion notes only for non-default power definitions', () => {
  const w_um = 40;
  const PqTarget = 16;
  const forward = evaluateRabiWorkpoint(D_EFF, PqTarget, w_um);
  const targetHz = forward.fR;
  const cases = [
    { definition: { ...DEFAULT_BEAM_DEFINITION }, note: null, expected: '16 mW' },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerBasis: 'linear-total', linearOrientation: 'perpendicular' }, note: /P<\/var><sub>atoms<\/sub> = <var>P<\/var><sub>q<\/sub> \/ <var>f<\/var><sub>q<\/sub> = 16 mW \/ 0\.5 = 32 mW/, expected: '32 mW' },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', transmission: 0.8 }, note: /P<\/var><sub>in<\/sub> = <var>P<\/var><sub>q<\/sub> \/ <var>η<\/var> = 16 mW \/ 0\.8 = 20 mW/, expected: '20 mW' },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', transmission: 0.8, powerBasis: 'linear-total', linearOrientation: 'manual', manualFraction: 0.5 }, note: /P<\/var><sub>in<\/sub> = <var>P<\/var><sub>q<\/sub> \/ \(<var>η<\/var> · <var>f<\/var><sub>q<\/sub>\) = 16 mW \/ \(0\.8 × 0\.5\) = 40 mW[\s\S]*?只有入射总功率同时除 <var>η<\/var> · <var>f<\/var><sub>q<\/sub>/, expected: '40 mW' },
  ];
  for (const item of cases) {
    const state = stateForPower({ targetHz, w_um, definition: item.definition });
    const view = buildRabiCurrentFormula(state, { valid: true, dipole: dipoleJ });
    assert.equal(view.direction, 'power');
    assert.equal(view.status, 'valid');
    assert.equal(view.highlight, 'power');
    assert.match(view.formulaHTML, /data-highlight="power"/);
    assert.match(view.substitutionHTML, /本次待求量：<b class="rabi-formula-result"><var>P<\/var><sub>q<\/sub> = 16 mW<\/b>/);
    assert.match(view.substitutionHTML, /\(481\.2 MHz\) · \(40 µm\) = \[2 × 0\.543 ea₀ \/ \(<var>h<\/var>√\(<var>π<\/var><var>c<\/var><var>ε<\/var><sub>0<\/sub>\)\)\] · √\(16 mW\)/);
    assert.doesNotMatch(view.html, /正算|反算/);
    if (item.note) {
      assert.match(view.conversionHTML, item.note);
      assert.match(view.conversionHTML, new RegExp(item.expected.replace(' ', '\\s*')));
    } else {
      assert.equal(view.conversionHTML, '');
    }
  }
});

test('inverse waist shows w0 and adds D = 2w0 only for the diameter convention', () => {
  const w_um = 40;
  const Pq = 16;
  const forward = evaluateRabiWorkpoint(D_EFF, Pq, w_um);
  const radius = baseState({
    solveFor: 'waist', P_mW: Pq, w_um, beamInput: { power_mW: Pq, size_um: w_um },
    rabiWorkpoint: forward,
  });
  const radiusView = buildRabiCurrentFormula(radius, { valid: true, dipole: dipoleF });
  assert.equal(radiusView.direction, 'waist');
  assert.equal(radiusView.highlight, 'waist');
  assert.match(radiusView.formulaHTML, /data-highlight="waist"/);
  assert.match(radiusView.substitutionHTML, /本次待求量：<b class="rabi-formula-result"><var>w<\/var><sub>0<\/sub> = 40 µm<\/b>/);
  assert.match(radiusView.substitutionHTML, /\(481\.2 MHz\) · \(40 µm\) = \[2 × 0\.543 ea₀ \/ \(<var>h<\/var>√\(<var>π<\/var><var>c<\/var><var>ε<\/var><sub>0<\/sub>\)\)\] · √\(16 mW\)/);
  assert.doesNotMatch(radiusView.html, /正算|反算/);
  assert.equal(radiusView.conversionHTML, '');

  const diameterDefinition = validateBeamDefinition({ ...DEFAULT_BEAM_DEFINITION, sizeKind: 'diameter' });
  const diameter = baseState({
    solveFor: 'waist', P_mW: Pq, w_um, beamDefinition: diameterDefinition,
    beamInput: { power_mW: Pq, size_um: 80 }, rabiWorkpoint: forward,
  });
  const diameterView = buildRabiCurrentFormula(diameter, { valid: true, dipole: dipoleF });
  assert.match(diameterView.conversionHTML, /D<\/var> = 2<var>w<\/var><sub>0<\/sub> = 2 × 40 µm = 80 µm/);
  assert.match(diameterView.conversionHTML, /1\/e² 强度直径/);
});

test('conversion notes beside the substitution explain normalized inputs for upstream total power and diameter', () => {
  const definition = validateBeamDefinition({
    ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', transmission: 0.8,
    powerBasis: 'linear-total', linearOrientation: 'perpendicular', sizeKind: 'diameter',
  });
  const state = baseState({
    solveFor: 'rabi', P_mW: 16, w_um: 40, beamDefinition: definition,
    beamInput: { power_mW: 40, size_um: 80 },
  });
  const view = buildRabiCurrentFormula(state, { valid: true, dipole: dipoleF });
  assert.match(view.conversionHTML, /P<\/var><sub>q<\/sub> = <var>P<\/var><sub>in<\/sub> · <var>η<\/var> · <var>f<\/var><sub>q<\/sub> = 40 mW × 0\.8 × 0\.5 = 16 mW/);
  assert.match(view.conversionHTML, /<var>w<\/var><sub>0<\/sub> = <var>D<\/var> \/ 2 = 80 µm \/ 2 = 40 µm/);
  assert.match(view.substitutionHTML, /16 mW/);
  assert.match(view.substitutionHTML, /40 µm/);
});

test('zero coupling, invalid inputs and missing channel selection give explicit feedback without Infinity', () => {
  const zero = baseState({ P_mW: 0, w_um: 50, beamInput: { power_mW: 2, size_um: 50 } });
  const zeroView = buildRabiCurrentFormula(zero, { valid: true, dipole: dipoleJ });
  assert.equal(zeroView.status, 'zero-coupling');
  assert.match(zeroView.feedback, /零耦合|不驱动/);
  assert.ok(!zeroView.html.includes('Infinity'));
  assert.match(zeroView.symbolsHTML, /0 Hz/);
  assert.match(zeroView.html, /data-unified-formula="rabi"/);

  const pending = buildRabiCurrentFormula({ transition: { id: 'NS-61-F12' }, inputStatus: 'needs-channel' }, { valid: false });
  assert.equal(pending.status, 'feedback');
  assert.match(pending.feedback, /尚未选择具体 mF 通道/);

  const forbidden = buildRabiCurrentFormula({
    transition: { id: 'NS-61-F12' }, inputStatus: 'forbidden',
    selectionIssue: { status: 'forbidden', message: 'σ⁺ 需要 ΔmF=+1，当前 ΔmF=0。' },
  }, { valid: false });
  assert.match(forbidden.feedback, /无有效耦合/);
  assert.match(forbidden.feedback, /ΔmF/);

  const invalid = buildRabiCurrentFormula({
    transition: { id: 'T3' }, inputStatus: 'invalid', inputError: '当前光束不驱动所选偏振。正目标频率无解，请调整偏振分配。',
  }, { valid: false });
  assert.match(invalid.feedback, /无有效解/);
  assert.match(invalid.feedback, /正目标频率无解/);

  const unsupported = buildRabiCurrentFormula({ transition: { id: 'T4' }, inputStatus: 'unsupported' }, { valid: false });
  assert.match(unsupported.feedback, /不适用单光子 E1/);
});
