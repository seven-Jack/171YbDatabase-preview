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

function highlight(direction, key, html) {
  return key === direction
    ? `<span class="rabi-formula-highlight" data-highlight="${direction}">${html}</span>`
    : html;
}

function unifiedFormulaHTML(direction) {
  const omegaFraction = '<span class="rabi-math-frac"><span class="rabi-math-num"><span class="rabi-math-var">Ω</span></span><span class="rabi-math-den">2<span class="rabi-math-var">π</span></span></span>';
  const omegaGroup = highlight(direction, 'rabi', `(${omegaFraction})`);
  const waist = highlight(direction, 'waist', '<span class="rabi-math-var">w</span><sub>0</sub>');
  const power = highlight(direction, 'power', '<span class="rabi-math-var">P</span><sub>q</sub>');
  return `<div class="rabi-unified-formula" data-unified-formula="${direction}">
    <div class="rabi-unified-formula-equation" role="math" aria-label="高斯束心 Rabi 公式：Ω 除以 2π 乘以 w₀ 等于 2 倍 d_eff 绝对值除以 h 乘以根号 π c ε₀，再乘以根号 P_q">
      ${omegaGroup}
      <span class="rabi-math-op">·</span>
      ${waist}
      <span class="rabi-math-op">=</span>
      <span class="rabi-math-frac rabi-math-frac-large">
        <span class="rabi-math-num">2|<span class="rabi-math-var">d</span><sub>eff</sub>|</span>
        <span class="rabi-math-den"><span class="rabi-math-var">h</span><span class="rabi-math-sqrt"><span class="rabi-math-radical">√</span><span class="rabi-math-radicand"><span class="rabi-math-var">π</span><span class="rabi-math-var">c</span><span class="rabi-math-var">ε</span><sub>0</sub></span></span></span>
      </span>
      <span class="rabi-math-op">·</span>
      <span class="rabi-math-sqrt"><span class="rabi-math-radical">√</span><span class="rabi-math-radicand">${power}</span></span>
    </div>
  </div>`;
}

function normalizedValuesLine(state, workpoint) {
  return `<div class="rabi-unified-values" data-normalized-values>当前归一化值：<var>P</var><sub>q</sub> = ${naturalPower(state.P_mW)}，<var>w</var><sub>0</sub> = ${naturalWaist(state.w_um)}，Ω/(2π) = ${naturalFrequency(workpoint.fR)}，|<var>d</var><sub>eff</sub>| = ${dipoleReading(state.dEff)}。</div>`;
}

function substitutionHTML(state, workpoint, direction) {
  const frequency = naturalFrequency(workpoint.fR);
  const waist = naturalWaist(state.w_um);
  const power = naturalPower(state.P_mW);
  const dipole = dipoleReading(state.dEff);
  let equation, result;
  if (direction === 'rabi') {
    equation = '<var>Ω</var>/(2π) = [2|<var>d</var><sub>eff</sub>| / (<var>h</var>√(π<var>c</var><var>ε</var><sub>0</sub>))] · √<var>P</var><sub>q</sub> / <var>w</var><sub>0</sub>';
    result = `[2 × ${dipole} / (h√(πcε₀))] × √(${power}) / (${waist}) = <b class="rabi-formula-result">${frequency}</b>`;
  } else if (direction === 'power') {
    equation = '<var>P</var><sub>q</sub> = [ (Ω/(2π)) · <var>w</var><sub>0</sub> · <var>h</var>√(π<var>c</var><var>ε</var><sub>0</sub>) / (2|<var>d</var><sub>eff</sub>|) ]<sup>2</sup>';
    result = `[ (${frequency}) × (${waist}) × h√(πcε₀) / (2 × ${dipole}) ]<sup>2</sup> = <b class="rabi-formula-result">${power}</b>`;
  } else {
    equation = '<var>w</var><sub>0</sub> = [2|<var>d</var><sub>eff</sub>| / (<var>h</var>√(π<var>c</var><var>ε</var><sub>0</sub>))] · √<var>P</var><sub>q</sub> / (Ω/(2π))';
    result = `[2 × ${dipole} / (h√(πcε₀))] × √(${power}) / (${frequency}) = <b class="rabi-formula-result">${waist}</b>`;
  }
  return `<div class="rabi-unified-substitution" data-formula-substitution="${direction}">
    <div class="rabi-formula-equation">${equation}</div>
    <div class="rabi-formula-substitution">= ${result}</div>
  </div>`;
}

function conversionNotesHTML(state, beam, direction) {
  const notes = [];
  const entered = state.beamInput?.power_mW;
  const enteredText = naturalPower(Number.isFinite(entered) ? entered : state.P_mW);
  const componentText = naturalPower(state.P_mW);
  const { factors, upstream, total, diameter } = beam;
  if (upstream || total) {
    if (!factors) {
      notes.push(['power', '输入口径换算：当前输入定义不完整，未完成功率归一化。']);
    } else {
      const eta = factors.transmission;
      const fq = factors.componentFraction;
      if (direction === 'power') {
        if (!upstream && total) notes.push(['power', `输入口径换算：<var>P</var><sub>atoms</sub> = <var>P</var><sub>q</sub> / <var>f</var><sub>q</sub> = ${componentText} / ${factorNumber(fq)} = ${enteredText}（原子处总功率，<var>f</var><sub>q</sub> = ${percentNumber(fq)}）。`]);
        else if (upstream && !total) notes.push(['power', `输入口径换算：<var>P</var><sub>in</sub> = <var>P</var><sub>q</sub> / <var>η</var> = ${componentText} / ${factorNumber(eta)} = ${enteredText}（入射分量功率，<var>η</var> = ${percentNumber(eta)}）。`]);
        else notes.push(['power', `输入口径换算：<var>P</var><sub>in</sub> = <var>P</var><sub>q</sub> / (<var>η</var> <var>f</var><sub>q</sub>) = ${componentText} / (${factorNumber(eta)} × ${factorNumber(fq)}) = ${enteredText}（入射总功率，<var>η</var> = ${percentNumber(eta)}，<var>f</var><sub>q</sub> = ${percentNumber(fq)}；只有入射总功率同时除 η f<sub>q</sub>）。`]);
      } else if (!upstream && total) {
        notes.push(['power', `输入口径换算：<var>P</var><sub>q</sub> = <var>P</var><sub>atoms</sub> · <var>f</var><sub>q</sub> = ${enteredText} × ${factorNumber(fq)} = ${componentText}（原子处总功率，<var>f</var><sub>q</sub> = ${percentNumber(fq)}）。`]);
      } else if (upstream && !total) {
        notes.push(['power', `输入口径换算：<var>P</var><sub>q</sub> = <var>P</var><sub>in</sub> · <var>η</var> = ${enteredText} × ${factorNumber(eta)} = ${componentText}（入射分量功率，<var>η</var> = ${percentNumber(eta)}）。`]);
      } else {
        notes.push(['power', `输入口径换算：<var>P</var><sub>q</sub> = <var>P</var><sub>in</sub> · <var>η</var> · <var>f</var><sub>q</sub> = ${enteredText} × ${factorNumber(eta)} × ${factorNumber(fq)} = ${componentText}（入射总功率，<var>η</var> = ${percentNumber(eta)}，<var>f</var><sub>q</sub> = ${percentNumber(fq)}）。`]);
      }
    }
  }
  if (diameter) {
    const enteredSize = Number.isFinite(state.beamInput?.size_um) ? state.beamInput.size_um : state.w_um * 2;
    if (direction === 'waist') {
      notes.push(['size', `尺寸口径换算：<var>D</var> = 2<var>w</var><sub>0</sub> = 2 × ${naturalWaist(state.w_um)} = ${naturalWaist(enteredSize)}（当前为 1/e² 强度直径）。`]);
    } else {
      notes.push(['size', `尺寸口径换算：<var>w</var><sub>0</sub> = <var>D</var> / 2 = ${naturalWaist(enteredSize)} / 2 = ${naturalWaist(state.w_um)}（当前录入 1/e² 强度直径 D）。`]);
    }
  }
  if (!notes.length) return '';
  return `<div class="rabi-formula-conversions" data-formula-conversions>${notes.map(([key, text]) => `<p data-conversion="${key}">${text}</p>`).join('')}</div>`;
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

function symbolsHTML(state, workpoint, dipole) {
  const pol = POLARIZATION_LABELS[state.pol] ?? '当前';
  const frequency = naturalFrequency(workpoint.fR);
  const piTime = workpoint.fR === 0 ? '∞（零耦合）' : timeReading(workpoint.tPi);
  const piSub = workpoint.fR === 0
    ? `1/(2 × 0 Hz) → ${piTime}`
    : `1/(2 × ${frequency}) = ${piTime}`;
  return `<section class="rabi-current-formula-symbols" data-formula-symbols aria-labelledby="rabiFormulaSymbolsTitle">
    <h4 id="rabiFormulaSymbolsTitle">符号说明</h4>
    <dl class="rabi-current-symbols rabi-formula-symbols">
      <div data-symbol="Ω"><dt><var>Ω</var></dt><dd>Rabi 角频率（rad/s），<var>Ω</var> = 2π(<var>Ω</var>/(2π))。</dd></div>
      <div data-symbol="Ω/(2π)"><dt><var>Ω</var>/(2π)</dt><dd>Rabi 普通频率（Hz、kHz、MHz 等），结果卡主结果与频率输入使用该量。</dd></div>
      <div data-symbol="w₀"><dt><var>w</var><sub>0</sub></dt><dd>高斯光束的 1/e² 强度半径（µm 或 m）；直径口径下 <var>D</var> = 2<var>w</var><sub>0</sub>。</dd></div>
      <div data-symbol="|d_eff|"><dt>|<var>d</var><sub>eff</sub>|</dt><dd>所选 mF→mF′ 通道的有效电偶极矩阵元幅值（ea₀）；F 级/J 级约化矩阵元与通道角系数见下方结果卡读数。</dd></div>
      <div data-symbol="h"><dt><var>h</var></dt><dd>普朗克常数（J·s），<var>h</var> = 2πℏ。</dd></div>
      <div data-symbol="π"><dt>π</dt><dd>圆周率。</dd></div>
      <div data-symbol="c"><dt><var>c</var></dt><dd>真空光速（m/s）。</dd></div>
      <div data-symbol="ε₀"><dt><var>ε</var><sub>0</sub></dt><dd>真空介电常数（F/m）。</dd></div>
      <div data-symbol="P_q"><dt><var>P</var><sub>q</sub></dt><dd>原子处所选偏振分量的功率（W 或 mW），由当前功率输入定义换算得到。</dd></div>
      <div data-symbol="q"><dt><var>q</var></dt><dd>所选偏振分量标记：π（Δ<var>m</var><sub>F</sub> = 0）、σ⁺（Δ<var>m</var><sub>F</sub> = +1）、σ⁻（Δ<var>m</var><sub>F</sub> = −1）。</dd></div>
    </dl>
    <p class="rabi-formula-scope" data-formula-scope>物理口径：高斯光束中心（轴上峰值）与单光子 E1 耦合；|<var>d</var><sub>eff</sub>| 对应所选磁子态通道 mF→mF′（当前 ${escapeHTML(pol)}），不按 F 平均；失谐、离轴与退相干需另行处理。</p>
    <section class="rabi-result-readings" aria-labelledby="rabiFormulaReadingsTitle">
      <h4 id="rabiFormulaReadingsTitle">结果卡读数</h4>
      <dl class="rabi-current-symbols rabi-result-reading-list">
        <div data-explanation="pi-time"><dt><var>t</var><sub>π</sub></dt><dd>理想共振 π 时间：<var>t</var><sub>π</sub> = π/<var>Ω</var> = 1/(2<var>f</var><sub>Rabi</sub>)，是理想二能级在恒定共振驱动下完成布居转移所需的时间。当前代入：${piSub}。</dd></div>
        <div data-explanation="intensity"><dt><var>I</var><sub>0,q</sub></dt><dd>分量峰值光强：所选驱动分量（${escapeHTML(pol)}）在高斯束心的周期平均光强。当前 ${intensityReading(workpoint.I0)}。</dd></div>
        <div data-explanation="dipole"><dt>|<var>d</var><sub>eff</sub>|</dt><dd>有效电偶极矩阵元幅值：所选 mF→mF′ 通道的矩阵元幅值。${dipoleConventionSentence(dipole)}ea₀ 为电偶极矩原子单位；约化矩阵元与通道矩阵元的符号和数值随所选通道变化，计算使用幅值 |<var>d</var><sub>eff</sub>|。当前 ${dipoleReading(state.dEff)}。</dd></div>
      </dl>
    </section>
  </section>`;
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

/** Build the unified result-card formula view from the solver's normalized workpoint only. */
export function buildRabiCurrentFormula(state, { valid = false, dipole = null } = {}) {
  const direction = ['rabi', 'power', 'waist'].includes(state?.solveFor) ? state.solveFor : 'rabi';
  const directionLabel = DIRECTION_LABELS[direction];
  const feedback = feedbackFor(state, valid);
  if (feedback) {
    return {
      direction, directionLabel, status: 'feedback', feedback,
      formulaHTML: '', substitutionHTML: '', conversionHTML: '', symbolsHTML: '', html: `<p class="rabi-current-formula-feedback" role="status" data-formula-feedback>${escapeHTML(feedback)}</p>`,
    };
  }
  const workpoint = state.rabiWorkpoint;
  const beam = beamContext(state);
  const formulaHTML = unifiedFormulaHTML(direction);
  const substitution = substitutionHTML(state, workpoint, direction);
  const conversionHTML = conversionNotesHTML(state, beam, direction);
  const symbols = symbolsHTML(state, workpoint, dipole);
  const zeroCoupling = workpoint.fR === 0 || workpoint.I0 === 0 || state.P_mW === 0;
  let zeroFeedback = '';
  if (zeroCoupling) {
    zeroFeedback = direction === 'rabi'
      ? '当前分量功率 <var>P</var><sub>q</sub> = 0（当前光束不驱动所选偏振或输入功率为零），<var>I</var><sub>0,q</sub> = 0，Ω/2π = 0；理想 π 时间 <var>t</var><sub>π</sub> → ∞，无法得到正 Rabi 频率。'
      : direction === 'power'
        ? '目标频率为 0 或当前分量功率为 0，解得 <var>P</var><sub>q</sub> = 0；这是零耦合极限，<var>t</var><sub>π</sub> → ∞。'
        : '当前为零耦合极限，无法反求有限的束腰。';
  }
  const feedbackHTML = zeroFeedback
    ? `<p class="rabi-current-formula-feedback" role="status" data-formula-feedback>${zeroFeedback}</p>` : '';
  return {
    direction, directionLabel,
    status: zeroCoupling ? 'zero-coupling' : 'valid',
    feedback: zeroFeedback ? zeroFeedback.replace(/<[^>]+>/g, '') : null,
    highlight: direction,
    formulaHTML,
    substitutionHTML: substitution,
    conversionHTML,
    symbolsHTML: symbols,
    html: `${feedbackHTML}<div class="rabi-unified-formula-block" data-formula-block>${formulaHTML}${normalizedValuesLine(state, workpoint)}${substitution}${conversionHTML}</div>${symbols}`,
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
