import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BEAM_DEFINITION, validateBeamDefinition, getBeamFactors, denormalizeSolvedInput } from '../../src/physics/beam-conventions.js';
import { evaluateRabiWorkpoint, solveRabiPower } from '../../src/physics/rabi-workpoint.js';
import { buildRabiCurrentFormula } from '../../src/ui/rabi-current-formula.js';

const D_EFF = 0.543;
const dipoleJ = { convention: 'J-reduced', valueText: '0.5398 ea₀' };
const dipoleF = { convention: 'F-reduced', valueText: '−0.00302355 ea₀' };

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

test('forward formula substitutes the solver normalized workpoint and explains the three readings', () => {
  const state = baseState({ P_mW: 16, w_um: 40, beamInput: { power_mW: 40, size_um: 80 } });
  const view = buildRabiCurrentFormula(state, { valid: true, dipole: dipoleJ });
  assert.equal(view.direction, 'rabi');
  assert.equal(view.status, 'valid');
  const html = view.html;
  assert.match(html, /I<\/var><sub>0,q<\/sub> = 2<var>P<\/var><sub>q<\/sub> \/ \(π<var>w<\/var><sub>0<\/sub><sup>2<\/sup>\)/);
  assert.match(html, /Ω<\/var>\/\(2π\) = \|<var>d<\/var><sub>eff<\/sub>\| \/ <var>h<\/var> · √\(2<var>I<\/var><sub>0,q<\/sub> \/ \(<var>c<\/var><var>ε<\/var><sub>0<\/sub>\)\)/);
  assert.match(html, /P<sub>q<\/sub> = 16 mW/);
  assert.match(html, /w<sub>0<\/sub> = 40 µm/);
  assert.match(html, new RegExp(String(Number((state.rabiWorkpoint.I0).toPrecision(6)))));
  assert.match(html, /481\.2 MHz/);
  assert.match(html, /理想共振 π 时间/);
  assert.match(html, /t<\/var><sub>π<\/sub> = π\/<var>Ω<\/var> = 1\/\(2<var>f<\/var><sub>Rabi<\/sub>\)/);
  assert.match(html, /恒定共振驱动/);
  assert.match(html, /分量峰值光强/);
  assert.match(html, /高斯束心/);
  assert.match(html, /J 级约化矩阵元/);
  assert.match(html, /6j 重耦合权重/);
  assert.match(html, /ea₀ 为电偶极矩原子单位/);
  assert.match(html, /符号和数值随所选通道变化/);
  assert.ok(!html.includes('<strong'), 'result card keeps a single strong reading');
  assert.ok(!html.includes('Infinity'));
});

test('forward explanation names F-level reduced elements when the adopted record is F-reduced', () => {
  const view = buildRabiCurrentFormula(baseState(), { valid: true, dipole: dipoleF });
  assert.match(view.html, /F 级约化矩阵元/);
  assert.match(view.html, /Clebsch–Gordan/);
});

test('inverse power solves P_q then converts only according to the active reference plane and power basis', () => {
  const w_um = 40;
  const PqTarget = 16;
  const forward = evaluateRabiWorkpoint(D_EFF, PqTarget, w_um);
  const targetHz = forward.fR;
  const cases = [
    { definition: { ...DEFAULT_BEAM_DEFINITION }, expected: '16 mW', equation: /P<\/var><sub>输入<\/sub> = <var>P<\/var><sub>q<\/sub>/, note: /不再乘或除/ },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerBasis: 'linear-total', linearOrientation: 'perpendicular' }, expected: '32 mW', equation: /P<\/var><sub>atoms<\/sub> = <var>P<\/var><sub>q<\/sub> \/ <var>f<\/var><sub>q<\/sub>/, note: /只除 f<sub>q<\/sub>/ },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', transmission: 0.8 }, expected: '20 mW', equation: /P<\/var><sub>in<\/sub> = <var>P<\/var><sub>q<\/sub> \/ <var>η<\/var>/, note: /只除 η/ },
    { definition: { ...DEFAULT_BEAM_DEFINITION, powerPlane: 'upstream', transmission: 0.8, powerBasis: 'linear-total', linearOrientation: 'manual', manualFraction: 0.5 }, expected: '40 mW', equation: /P<\/var><sub>in<\/sub> = <var>P<\/var><sub>q<\/sub> \/ \(<var>η<\/var> <var>f<\/var><sub>q<\/sub>\)/, note: /只有求入射总功率时才同时除 η f<sub>q<\/sub>/ },
  ];
  for (const item of cases) {
    const state = stateForPower({ targetHz, w_um, definition: item.definition });
    const view = buildRabiCurrentFormula(state, { valid: true, dipole: dipoleJ });
    assert.equal(view.direction, 'power');
    assert.equal(view.status, 'valid');
    const conversion = view.sections.find(section => section.key === 'power-conversion');
    assert.ok(conversion, 'conversion section exists');
    assert.match(conversion.equationHTML, item.equation);
    assert.match(conversion.substitutionHTML, new RegExp(item.expected.replace(' ', '\\s*')));
    assert.match(conversion.noteHTML, item.note);
    assert.match(view.html, /P<\/var><sub>q<\/sub> = \(π<var>w<\/var><sub>0<\/sub><sup>2<\/sup> \/ 2\) · <var>I<\/var><sub>0,q<\/sub>/);
    assert.match(view.html, /I<\/var><sub>0,q<\/sub> = \(<var>c<\/var><var>ε<\/var><sub>0<\/sub> \/ 2\)/);
    if (!(item.definition.powerPlane === 'upstream' && item.definition.powerBasis === 'linear-total')) {
      assert.ok(!conversion.equationHTML.includes('η</var> <var>f'), 'only incident total power divides by ηf_q together');
    }
  }
});

test('inverse waist shows the w0 inverse and adds D = 2w0 only for the diameter convention', () => {
  const w_um = 40;
  const Pq = 16;
  const forward = evaluateRabiWorkpoint(D_EFF, Pq, w_um);
  const radius = baseState({
    solveFor: 'waist', P_mW: Pq, w_um, beamInput: { power_mW: Pq, size_um: w_um },
    rabiWorkpoint: forward,
  });
  const radiusView = buildRabiCurrentFormula(radius, { valid: true, dipole: dipoleF });
  assert.equal(radiusView.direction, 'waist');
  assert.ok(radiusView.sections.some(section => section.key === 'waist'));
  assert.ok(!radiusView.sections.some(section => section.key === 'diameter'));
  assert.match(radiusView.sections.find(section => section.key === 'waist').equationHTML, /<var>w<\/var><sub>0<\/sub> = \|<var>d<\/var><sub>eff<\/sub>\|/);
  assert.match(radiusView.html, /40 µm/);

  const diameterDefinition = validateBeamDefinition({ ...DEFAULT_BEAM_DEFINITION, sizeKind: 'diameter' });
  const diameter = baseState({
    solveFor: 'waist', P_mW: Pq, w_um, beamDefinition: diameterDefinition,
    beamInput: { power_mW: Pq, size_um: 80 }, rabiWorkpoint: forward,
  });
  const diameterView = buildRabiCurrentFormula(diameter, { valid: true, dipole: dipoleF });
  const diameterSection = diameterView.sections.find(section => section.key === 'diameter');
  assert.ok(diameterSection);
  assert.match(diameterSection.equationHTML, /<var>D<\/var> = 2<var>w<\/var><sub>0<\/sub>/);
  assert.match(diameterSection.substitutionHTML, /2 × 40 µm = 80 µm/);
});

test('zero coupling, invalid inputs and missing channel selection give explicit feedback without Infinity', () => {
  const zero = baseState({ P_mW: 0, w_um: 50, beamInput: { power_mW: 2, size_um: 50 } });
  const zeroView = buildRabiCurrentFormula(zero, { valid: true, dipole: dipoleJ });
  assert.equal(zeroView.status, 'zero-coupling');
  assert.match(zeroView.feedback, /零耦合|不驱动/);
  assert.ok(!zeroView.html.includes('Infinity'));
  assert.match(zeroView.html, /0 Hz/);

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
