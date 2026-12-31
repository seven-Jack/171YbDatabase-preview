import { EA0 } from '../physics/constants.js';
import { DEFAULT_BEAM_DEFINITION, getBeamFactors } from '../physics/beam-conventions.js';
import { displayQuantity, naturalRabiQuantity } from './solved-quantity.js';

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

const DIRECTION_LABELS = Object.freeze({
  rabi: '正算 · Rabi 频率',
  power: '反算 · 驱动光功率',
  waist: '反算 · 束腰半径',
});

const POLARIZATION_LABELS = Object.freeze({ pi: 'π', sigmap: 'σ⁺', sigmam: 'σ⁻' });

function scientificHTML(value, digits = 6) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const [mantissa, exponent] = value.toExponential(digits - 1).split('e');
  const trimmed = mantissa.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const power = Number(exponent);
  if (power === 0) return trimmed;
  return `${trimmed}×10<sup>${power < 0 ? '−' : ''}${Math.abs(power)}</sup>`;
}

function naturalPower(mW) {
  return displayQuantity(naturalRabiQuantity('power', mW));
}

function naturalWaist(um) {
  return displayQuantity(naturalRabiQuantity('waist', um));
}

function naturalFrequency(hz) {
  return displayQuantity(naturalRabiQuantity('rabi', hz / 1e6));
}

function dipoleReading(ea0) {
  return displayQuantity({ value: ea0, unit: 'ea₀' });
}

function intensityReading(wm2) {
  return displayQuantity({ value: wm2, unit: 'W/m²' });
}

function timeReading(seconds) {
  if (seconds === Infinity) return '∞（零耦合）';
  if (!Number.isFinite(seconds)) return '—';
  const [factor, unit] = seconds >= 1 ? [1, 's'] : seconds >= 1e-3 ? [1e3, 'ms']
    : seconds >= 1e-6 ? [1e6, 'µs'] : [1e9, 'ns'];
  return displayQuantity({ value: seconds * factor, unit });
}

function factorNumber(value) {
  return Number.isFinite(value) ? String(Number(value.toPrecision(6))) : '—';
}

function percentNumber(value) {
  return Number.isFinite(value) ? `${Number((value * 100).toPrecision(6))}%` : '—';
}

function line(key, equationHTML, substitutionHTML, noteHTML = '') {
  return {
    key,
    equationHTML,
    substitutionHTML,
    noteHTML,
    html: `<div class="rabi-formula-line" data-formula-part="${escapeHTML(key)}">
      <div class="rabi-formula-equation">${equationHTML}</div>
      <div class="rabi-formula-substitution">${substitutionHTML}</div>
      ${noteHTML ? `<div class="rabi-formula-note">${noteHTML}</div>` : ''}
    </div>`,
  };
}

function beamContext(state) {
  const definition = state.beamDefinition ?? DEFAULT_BEAM_DEFINITION;
  let factors = null;
  try { factors = getBeamFactors(definition, state.pol ?? 'pi'); } catch { factors = null; }
  return {
    definition,
    factors,
    upstream: definition.powerPlane === 'upstream',
    total: definition.powerBasis === 'linear-total',
    diameter: definition.sizeKind === 'diameter',
  };
}

function normalizationLine(state, beam) {
  const entered = state.beamInput?.power_mW;
  const enteredText = naturalPower(Number.isFinite(entered) ? entered : state.P_mW);
  const normalizedText = naturalPower(state.P_mW);
  const { factors, upstream, total } = beam;
  if (!factors) {
    return line('power-normalization', '<var>P</var><sub>q</sub>', `= ${normalizedText}`,
      '当前输入定义不完整，未完成功率归一化。');
  }
  const eta = factors.transmission;
  const fq = factors.componentFraction;
  if (!upstream && !total) {
    return line('power-normalization',
      '<var>P</var><sub>q</sub> = <var>P</var><sub>输入</sub>',
      `= ${normalizedText}`,
      '当前功率定义为原子处分量功率，不再乘或除 η、f<sub>q</sub>。');
  }
  if (!upstream && total) {
    return line('power-normalization',
      '<var>P</var><sub>q</sub> = <var>P</var><sub>atoms</sub> · <var>f</var><sub>q</sub>',
      `= ${enteredText} × ${factorNumber(fq)} = ${normalizedText}`,
      `当前为原子处总功率：f<sub>q</sub> = ${percentNumber(fq)}，只乘所选分量占比 f<sub>q</sub>。`);
  }
  if (upstream && !total) {
    return line('power-normalization',
      '<var>P</var><sub>q</sub> = <var>P</var><sub>in</sub> · <var>η</var>',
      `= ${enteredText} × ${factorNumber(eta)} = ${normalizedText}`,
      `当前为入射分量功率：η = ${percentNumber(eta)}，只乘透过率 η。`);
  }
  return line('power-normalization',
    '<var>P</var><sub>q</sub> = <var>P</var><sub>in</sub> · <var>η</var> · <var>f</var><sub>q</sub>',
    `= ${enteredText} × ${factorNumber(eta)} × ${factorNumber(fq)} = ${normalizedText}`,
    `当前为入射总功率：η = ${percentNumber(eta)}，f<sub>q</sub> = ${percentNumber(fq)}。`);
}

function powerConversionLine(state, beam) {
  const entered = state.beamInput?.power_mW;
  const enteredText = naturalPower(Number.isFinite(entered) ? entered : state.P_mW);
  const componentText = naturalPower(state.P_mW);
  const { factors, upstream, total } = beam;
  if (!factors) {
    return line('power-conversion', '<var>P</var><sub>输入</sub>', `= ${enteredText}`,
      '当前输入定义不完整，无法完成功率换算。');
  }
  const eta = factors.transmission;
  const fq = factors.componentFraction;
  if (!upstream && !total) {
    return line('power-conversion',
      '<var>P</var><sub>输入</sub> = <var>P</var><sub>q</sub>',
      `= ${componentText}`,
      '当前为原子处分量功率，不再乘或除 η、f<sub>q</sub>。');
  }
  if (!upstream && total) {
    return line('power-conversion',
      '<var>P</var><sub>atoms</sub> = <var>P</var><sub>q</sub> / <var>f</var><sub>q</sub>',
      `= ${componentText} / ${factorNumber(fq)} = ${enteredText}`,
      `当前为原子处总功率：f<sub>q</sub> = ${percentNumber(fq)}，只除 f<sub>q</sub>。`);
  }
  if (upstream && !total) {
    return line('power-conversion',
      '<var>P</var><sub>in</sub> = <var>P</var><sub>q</sub> / <var>η</var>',
      `= ${componentText} / ${factorNumber(eta)} = ${enteredText}`,
      `当前为入射分量功率：η = ${percentNumber(eta)}，只除 η。`);
  }
  return line('power-conversion',
    '<var>P</var><sub>in</sub> = <var>P</var><sub>q</sub> / (<var>η</var> <var>f</var><sub>q</sub>)',
    `= ${componentText} / (${factorNumber(eta)} × ${factorNumber(fq)}) = ${enteredText}`,
    `当前为入射总功率：η = ${percentNumber(eta)}，f<sub>q</sub> = ${percentNumber(fq)}；只有求入射总功率时才同时除 η f<sub>q</sub>。`);
}

function intensityLine(state, workpoint) {
  const PqW = state.P_mW * 1e-3;
  const wM = state.w_um * 1e-6;
  const sizeNote = state.beamDefinition?.sizeKind === 'diameter'
    ? `（当前以直径 D 录入：D = 2w<sub>0</sub> = ${naturalWaist(state.beamInput?.size_um ?? state.w_um * 2)}）`
    : '';
  return line('intensity',
    '<var>I</var><sub>0,q</sub> = 2<var>P</var><sub>q</sub> / (π<var>w</var><sub>0</sub><sup>2</sup>)',
    `= 2 × ${scientificHTML(PqW)} W / [π × (${scientificHTML(wM)} m)<sup>2</sup>] = ${intensityReading(workpoint.I0)}`,
    `P<sub>q</sub> = ${naturalPower(state.P_mW)}，w<sub>0</sub> = ${naturalWaist(state.w_um)}（1/e² 强度半径）${sizeNote}。`);
}

function frequencyLine(state, workpoint) {
  const dipoleC = state.dEff * EA0;
  return line('frequency',
    '<var>Ω</var>/(2π) = |<var>d</var><sub>eff</sub>| / <var>h</var> · √(2<var>I</var><sub>0,q</sub> / (<var>c</var><var>ε</var><sub>0</sub>))',
    `= (${dipoleReading(state.dEff)} = ${scientificHTML(dipoleC)} C·m) / h · √(2 × ${intensityReading(workpoint.I0)} / (c ε<sub>0</sub>)) = ${naturalFrequency(workpoint.fR)}`,
    'ea₀ 为电偶极矩原子单位（e·a₀）；h、c、ε<sub>0</sub> 取站点公式常数。');
}

function inverseIntensityLine(state, workpoint) {
  return line('intensity',
    '<var>I</var><sub>0,q</sub> = (<var>c</var><var>ε</var><sub>0</sub> / 2) · (<var>h</var> <var>f</var><sub>Rabi</sub> / |<var>d</var><sub>eff</sub>|)<sup>2</sup>',
    `= (c ε<sub>0</sub> / 2) × [h × ${naturalFrequency(workpoint.fR)} / (${dipoleReading(state.dEff)})]<sup>2</sup> = ${intensityReading(workpoint.I0)}`,
    `目标/当前频率 f<sub>Rabi</sub> = ${naturalFrequency(workpoint.fR)}，|d<sub>eff</sub>| = ${dipoleReading(state.dEff)}。`);
}

function componentPowerLine(state, workpoint) {
  const wM = state.w_um * 1e-6;
  const sizeNote = state.beamDefinition?.sizeKind === 'diameter'
    ? `（当前以直径 D 录入：D = 2w<sub>0</sub> = ${naturalWaist(state.beamInput?.size_um ?? state.w_um * 2)}）`
    : '';
  return line('component-power',
    '<var>P</var><sub>q</sub> = (π<var>w</var><sub>0</sub><sup>2</sup> / 2) · <var>I</var><sub>0,q</sub>',
    `= [π × (${scientificHTML(wM)} m)<sup>2</sup> / 2] × ${intensityReading(workpoint.I0)} = ${naturalPower(state.P_mW)}`,
    `w<sub>0</sub> = ${naturalWaist(state.w_um)}${sizeNote}。`);
}

function waistLine(state, workpoint) {
  const PqW = state.P_mW * 1e-3;
  return line('waist',
    '<var>w</var><sub>0</sub> = |<var>d</var><sub>eff</sub>| / (<var>h</var> <var>f</var><sub>Rabi</sub>) · √(4<var>P</var><sub>q</sub> / (π<var>c</var><var>ε</var><sub>0</sub>))',
    `= ${dipoleReading(state.dEff)} / (h × ${naturalFrequency(workpoint.fR)}) × √(4 × ${scientificHTML(PqW)} W / (π c ε<sub>0</sub>)) = ${naturalWaist(state.w_um)}`,
    `P<sub>q</sub> = ${naturalPower(state.P_mW)}，f<sub>Rabi</sub> = ${naturalFrequency(workpoint.fR)}。`);
}

function diameterLine(state) {
  const diameter = Number.isFinite(state.beamInput?.size_um) ? state.beamInput.size_um : state.w_um * 2;
  return line('diameter',
    '<var>D</var> = 2<var>w</var><sub>0</sub>',
    `= 2 × ${naturalWaist(state.w_um)} = ${naturalWaist(diameter)}`,
    '当前尺寸定义为 1/e² 强度直径 D。');
}

function dipoleConventionSentence(dipole) {
  const convention = dipole?.convention;
  const value = dipole?.valueText ? `（当前记录 ${dipole.valueText}）` : '';
  if (convention === 'J-reduced') {
    return `当前采用 |<var>d</var><sub>J</sub>|（J 级约化矩阵元）${value}，再乘以 J→F 的 6j 重耦合权重与所选 mF→mF′ 通道的 Clebsch–Gordan 投影，得到该通道的 |<var>d</var><sub>eff</sub>|。`;
  }
  if (convention === 'F-reduced-effective') {
    return `当前采用有效 F 级约化矩阵元 |<var>D</var><sub>F</sub>|${value}，再乘以所选 mF→mF′ 通道的角系数（Clebsch–Gordan 系数除以 √(2F′+1)），得到该通道的 |<var>d</var><sub>eff</sub>|。`;
  }
  if (convention === 'F-reduced') {
    return `当前采用 |<var>D</var><sub>F</sub>|（F 级约化矩阵元）${value}，再乘以所选 mF→mF′ 通道的角系数（Clebsch–Gordan 系数除以 √(2F′+1)），得到该通道的 |<var>d</var><sub>eff</sub>|。`;
  }
  return '若当前记录给出 |<var>D</var><sub>F</sub>|（F 级约化矩阵元）或 |<var>d</var><sub>J</sub>|（J 级约化矩阵元），还需乘以对应通道角系数（含 Clebsch–Gordan 投影；J 级另含 J→F 的 6j 重耦合权重）才得到 |<var>d</var><sub>eff</sub>|。';
}

function explanationsHTML(state, workpoint, dipole) {
  const frequency = naturalFrequency(workpoint.fR);
  const piTime = workpoint.fR === 0 ? '∞（零耦合）' : timeReading(workpoint.tPi);
  const piSub = workpoint.fR === 0
    ? `1/(2 × 0 Hz) → ${piTime}`
    : `1/(2 × ${frequency}) = ${piTime}`;
  const pol = POLARIZATION_LABELS[state.pol] ?? '当前';
  return `<div class="rabi-current-explanations">
    <h4>结果卡读数说明</h4>
    <dl class="rabi-current-symbols">
      <div data-explanation="pi-time"><dt><var>t</var><sub>π</sub></dt><dd>理想共振 π 时间：<var>t</var><sub>π</sub> = π/<var>Ω</var> = 1/(2<var>f</var><sub>Rabi</sub>)，是理想二能级在恒定共振驱动下完成布居转移所需的时间。当前代入：${piSub}。</dd></div>
      <div data-explanation="intensity"><dt><var>I</var><sub>0,q</sub></dt><dd>分量峰值光强：所选驱动分量（${escapeHTML(pol)}）在高斯束心的周期平均光强。当前 ${intensityReading(workpoint.I0)}。</dd></div>
      <div data-explanation="dipole"><dt>|<var>d</var><sub>eff</sub>|</dt><dd>有效电偶极矩阵元幅值：所选 mF→mF′ 通道的矩阵元幅值。${dipoleConventionSentence(dipole)}ea₀ 为电偶极矩原子单位；约化矩阵元与通道矩阵元的符号和数值随所选通道变化，计算使用幅值 |<var>d</var><sub>eff</sub>|。当前 ${dipoleReading(state.dEff)}。</dd></div>
    </dl>
  </div>`;
}

function feedbackFor(state, valid) {
  if (!state?.transition) return '请先选择跃迁与 mF 通道，公式暂不代入。';
  const issue = state.selectionIssue;
  if (issue) {
    if (issue.status === 'forbidden') return `当前 mF→mF′ 通道无有效耦合：${issue.message} 公式暂不代入。`;
    return `当前选择与数据不匹配：${issue.message} 公式暂不代入。`;
  }
  if (state.inputStatus === 'needs-channel') return '尚未选择具体 mF 通道，缺少 |d_eff|，公式暂不代入。请先选择 mF→mF′ 通道。';
  if (state.inputStatus === 'missing-data') return '当前记录缺少适用通道矩阵元（|d_eff| 未定义），公式暂不代入。';
  if (state.inputStatus === 'forbidden') return '当前 E1 模型下禁戒或零耦合（|d_eff| = 0），公式暂不代入。';
  if (state.inputStatus === 'no-channel') return '所选 F→F′ 与偏振下没有允许的 mF 通道，公式暂不代入。';
  if (state.inputStatus === 'unsupported') return `当前跃迁不适用单光子 E1 Rabi 模型${state.inputError ? `：${state.inputError}` : ''}。公式暂不代入。`;
  if (state.inputStatus === 'invalid') return `当前输入无有效解：${state.inputError || '请检查功率、束腰、目标频率与输入定义。'}`;
  if (!valid || !state.rabiWorkpoint) return '当前没有有效的归一化工作点，公式暂不代入。';
  return null;
}

/** Build the result-card formula view from the solver's normalized workpoint only. */
export function buildRabiCurrentFormula(state, { valid = false, dipole = null } = {}) {
  const direction = ['rabi', 'power', 'waist'].includes(state?.solveFor) ? state.solveFor : 'rabi';
  const directionLabel = DIRECTION_LABELS[direction];
  const feedback = feedbackFor(state, valid);
  if (feedback) {
    return {
      direction, directionLabel, status: 'feedback', feedback, sections: [], explanationsHTML: '',
      html: `<p class="rabi-current-formula-feedback" role="status" data-formula-feedback>${escapeHTML(feedback)}</p>`,
    };
  }
  const workpoint = state.rabiWorkpoint;
  const beam = beamContext(state);
  const sections = [];
  if (direction === 'rabi') {
    sections.push(normalizationLine(state, beam), intensityLine(state, workpoint), frequencyLine(state, workpoint));
  } else if (direction === 'power') {
    sections.push(inverseIntensityLine(state, workpoint), componentPowerLine(state, workpoint), powerConversionLine(state, beam));
  } else {
    sections.push(normalizationLine(state, beam), inverseIntensityLine(state, workpoint), waistLine(state, workpoint));
    if (beam.diameter) sections.push(diameterLine(state));
  }
  const zeroCoupling = workpoint.fR === 0 || workpoint.I0 === 0 || state.P_mW === 0;
  let zeroFeedback = '';
  if (zeroCoupling) {
    zeroFeedback = direction === 'rabi'
      ? '当前分量功率 P<sub>q</sub> = 0（当前光束不驱动所选偏振或输入功率为零），I<sub>0,q</sub> = 0，Ω/2π = 0；理想 π 时间 t<sub>π</sub> → ∞，无法得到正 Rabi 频率。'
      : direction === 'power'
        ? '目标频率为 0 或当前分量功率为 0，解得 P<sub>q</sub> = 0；这是零耦合极限，t<sub>π</sub> → ∞。'
        : '当前为零耦合极限，无法反求有限的束腰。';
  }
  const explanations = explanationsHTML(state, workpoint, dipole);
  const feedbackHTML = zeroFeedback
    ? `<p class="rabi-current-formula-feedback" role="status" data-formula-feedback>${zeroFeedback}</p>` : '';
  return {
    direction, directionLabel,
    status: zeroCoupling ? 'zero-coupling' : 'valid',
    feedback: zeroFeedback ? zeroFeedback.replace(/<[^>]+>/g, '') : null,
    sections, explanationsHTML: explanations,
    html: `${feedbackHTML}<div class="rabi-current-formula-lines">${sections.map(section => section.html).join('')}</div>${explanations}`,
  };
}

export function renderRabiCurrentFormula(details, state, context) {
  const view = buildRabiCurrentFormula(state, context);
  const body = details.querySelector('[data-rabi-current-formula-body]');
  const tag = details.querySelector('[data-rabi-formula-direction]');
  details.dataset.direction = view.direction;
  details.dataset.status = view.status;
  if (tag) tag.textContent = view.directionLabel;
  if (body) body.innerHTML = view.html;
  return view;
}
