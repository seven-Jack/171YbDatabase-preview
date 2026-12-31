import { getTransitionRecord } from '../../catalog/catalog.js';
import { CLOCK_MAGIC_REFERENCES, PROPERTIES, PROPERTIES_VERSION, getDynamicPolarizabilityModel, getPropertySource, getStaticPolarizability } from '../../catalog/properties.js';
import { compareMagicWavelengths, createScalarPolarizabilityModel, wavelengthFrequency } from '../../physics/polarizability.js';
import { calculationInputKey, calculationInputValue, showCalculationFeedback, validCalculationInput } from './calculation-input.js';
import { announceCalculationResult, initCalculationToolRecords } from './calculation-tool-records.js';
import { signedToolNumber, toolNumber } from './calculation-scan.js';
import { renderPolarizabilityScan } from './polarizability-scan.js';
import { renderToolSelectionStatus, toolTransitionUnavailable } from '../workspace/selection-context.js';
import { escapeHTML as esc } from '../references/source-panel.js';
import { formatEstimatedRange } from '../../utils/format.js';

const referenceKind = {
  magic: '魔幻',
  'triple-magic': '三重魔幻',
  'operational-magic': '操作魔幻',
};
const axisMin = 400;
const axisMax = 1100;
const wavelengthPosition = wavelength => 100 * (wavelength - axisMin) / (axisMax - axisMin);
const inAxis = wavelength => wavelength >= axisMin && wavelength <= axisMax;
const modelRecord = getDynamicPolarizabilityModel('T3');
const clockModel = modelRecord && createScalarPolarizabilityModel(modelRecord);
const comparisonValues = clockModel && compareMagicWavelengths(clockModel, CLOCK_MAGIC_REFERENCES);

function measurement(quantity) {
  if (!Number.isFinite(quantity?.value)) return quantity?.missingReason ?? '未收录';
  if (quantity.range) return formatEstimatedRange(quantity);
  const uncertainty = Number.isFinite(quantity.uncertainty) ? ` ± ${toolNumber(quantity.uncertainty, 5)}` : '';
  return `${toolNumber(quantity.value, 12)}${uncertainty} ${quantity.unit}`;
}

function citation(record) {
  const source = getPropertySource(record.sourceIds[0]);
  return `${record.sourceLocator} · DOI ${source.doi}`;
}

function propertyLink(record, text) {
  return `<a href="#property-${esc(record.id)}">${esc(text)}</a>`;
}

function referencePoints() {
  const records = PROPERTIES.magicWavelengths;
  return `<h4>已收录的魔幻工作点</h4>
    <div class="magic-reference-axis" aria-hidden="true">
      <span>${axisMin} nm</span>
      <div class="magic-reference-line">
        ${records.filter(record => inAxis(record.wavelength.value)).map(record => `<i style="--position:${wavelengthPosition(record.wavelength.value)}%"></i>`).join('')}
        <i data-magic-current></i>
      </div>
      <span>${axisMax} nm</span>
    </div>
    <p data-magic-workpoint></p>
    <p>蓝点为文献参考波长，竖线为当前波长。α(¹S₀) 是汇编采用的半经验模型值。</p>
    <ul class="magic-reference-list" aria-label="魔幻工作点文献数据">
      ${records.map(record => `<li data-magic-reference="${esc(record.id)}">
        <strong>${propertyLink(record, record.transitionLabel)}</strong><span>${esc(referenceKind[record.specialType])}</span>
        <span class="magic-related" hidden>相关跃迁</span>
        <p>${esc(measurement(record.wavelength))} · ${esc(measurement(record.frequency))}</p>
        <p>α(¹S₀) ${esc(measurement(record.alpha1S0))}</p>
        <p>${esc(record.state)} · 线偏振角 ${esc(record.polarizationAngle.label)}</p>
        <details><summary>条件与来源</summary>
          <p>${esc(record.conditions.join('；'))}。${esc(record.boundary)}</p><p>${esc(citation(record))}</p>
        </details>
      </li>`).join('')}
    </ul>`;
}

function staticComparison(levels, showModel) {
  return `<p>静态参考 α(0) 按电子能级给出。α₀ 为标量，α₂ 按电子 J 定义。</p>
    <div class="table-scroll" role="region" tabindex="0" aria-label="静态极化率与 AMBiT 对照">
      <table class="polarizability-table">
        <thead><tr><th scope="col">能级</th><th scope="col">文献</th><th scope="col">本项目 AMBiT</th></tr></thead>
        <tbody>${levels.map(({ label, record, position }) => `<tr data-polarizability-level="${position}">
          <th scope="row">${esc(label)}</th>
          <td>${record ? `α₀ = ${esc(measurement(record.alpha0))}
            <small>α₂ ${Number.isFinite(record.alpha2.value) ? '= ' : ''}${esc(measurement(record.alpha2))}</small>
            <small>${propertyLink(record, 'Porsev 等 · 理论参考')}</small><small>${esc(citation(record))}</small>` : '静态极化率未收录'}</td>
          <td>AMBiT 结果尚未收录</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
    ${showModel ? `<details class="calculation-source" data-polarizability-static>
      <summary>Höhn 模型的静态极限与 Porsev 表 III</summary>
      <p>在 Höhn 的 ¹⁷⁴Yb 光学模型中令 ν = 0，可作数值对照。Porsev 理论值仍采用上表。</p>
      <dl class="tool-decay-metrics">${levels.map(({label, record}, index) => {
        const limit = clockModel.staticAlpha[index];
        const delta = limit - record.alpha0.value;
        return `<div><dt>${esc(label)}</dt><dd data-static-model-alpha="${limit}">${toolNumber(limit, 7)} a.u.</dd>
          <dd>与 Porsev 的差 ${delta >= 0 ? '+' : ''}${toolNumber(delta, 4)} a.u.</dd></div>`;
      }).join('')}</dl>
    </details>` : ''}`;
}

function rootComparisons() {
  return `<p>偏差 Δλ = 模型交点 − 实验参考波长。</p><ul class="polarizability-comparisons">${comparisonValues.filter(({ root }) => root).map(({ record, root, difference }) =>
    `<li data-magic-comparison="${esc(record.id)}">模型 ${toolNumber(root.wavelength, 9)} nm · 实验汇编
      ${propertyLink(record, measurement(record.wavelength))} · 偏差 ${difference >= 0 ? '+' : ''}${toolNumber(difference, 3)} nm</li>`).join('')}</ul>`;
}

function modelSources() {
  const kinds = {
    'literature-line': '文献采用值',
    'ls-branching': '由寿命与 LS 分支推导',
    'effective-fit': '经验拟合',
  };
  const source = getPropertySource(modelRecord.sourceIds[0]);
  return `<details class="calculation-source">
    <summary>模型来源、条件与求和项</summary>
    <p>${esc(modelRecord.conditions.join(' '))} ${esc(modelRecord.boundary)}</p>
    <p>远失谐二阶 E1 求和包含共振项和反旋项。差分 Δα = α<sub>上</sub> − α<sub>下</sub>，Δν = −IΔα/(2hcε₀)，代入 SI 单位。</p>
    <p>每个极点 ±${clockModel.resonanceHalfWidthNm} nm 为本工具的共振屏蔽区。模型矢量和张量项为零，¹⁷¹Yb 超精细介导的矢量项未建模。所选 F、m<sub>F</sub> 与线偏振角随工作点保存。</p>
    ${modelRecord.levels.map((level, index) => `<h4>${index ? '³P₀' : '¹S₀'} 求和项</h4><p>${esc(level.remainder)}</p>
      ${level.offsetHzPerWcm2 === null ? '' : `<p>光移系数偏置 ${toolNumber(level.offsetHzPerWcm2)} Hz/(W/cm²) · ${esc(level.offsetSourceLocator)}</p>`}
      <ul>${level.lines.map(line => `<li>${esc(line.state)} · ΔE/h ${line.frequencyTHz} THz · Γ/(2π) ${line.partialWidthMHz} MHz
        · |d| ${toolNumber(line.dipoleEa0, 8)} ea₀ · ${esc(kinds[line.kind])} · ${esc(line.sourceLocator)}</li>`).join('')}</ul>`).join('')}
    <a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a>
  </details>`;
}

function dynamicComparison(current, nm, source, comparisons, supportingSources) {
  const messages = {
    resonance: '当前波长落在共振屏蔽区；远失谐模型在此区间不报告数值。发散发生在模型极点上。',
    'out-of-range': `请输入有效波长。文献模型的光学适用下限为 ${modelRecord.wavelengthMinNm} nm。`,
  };
  const rows = [
    ['¹S₀ 动态标量 α₀', current.lower, 'a.u.', 'lower'],
    ['³P₀ 动态标量 α₀', current.upper, 'a.u.', 'upper'],
    ['差分极化率 Δα', current.delta, 'a.u.', 'delta'],
    ['差分光频移 Δν', current.shiftHz, 'Hz', 'shift'],
  ];
  return `<section aria-label="文献动态极化率模型">
    <div class="tool-key-result"><span>差分极化率 Δα = α<sub>上</sub> − α<sub>下</sub></span>
      <strong>${Number.isFinite(current.delta) ? `${signedToolNumber(current.delta, 8)} a.u.` : '—'}</strong></div>
    <p class="tool-working-condition">${Number.isFinite(nm) ? `λ = ${toolNumber(nm, 12)} nm` : '真空波长未设定'} · Höhn ¹⁷⁴Yb 钟跃迁标量模型</p>
    <p>差分光频移 Δν <strong>${Number.isFinite(current.shiftHz) ? `${signedToolNumber(current.shiftHz, 8)} Hz` : '—'}</strong></p>
    <p data-polarizability-model-source>${esc(source)}</p>
    <p>光学适用下限 ${modelRecord.wavelengthMinNm} nm。所选 ¹⁷¹Yb 通道和线偏振角随工作点保存，标量模型与两者无关。</p>
    ${messages[current.status] ? `<p data-polarizability-status>${messages[current.status]}</p>` : ''}
    <details class="calculation-source">
    <summary>动态极化率明细</summary>
    <div class="table-scroll" role="region" tabindex="0" aria-label="动态极化率与 AMBiT 对照">
      <table class="polarizability-table">
        <thead><tr><th scope="col">量</th><th scope="col">文献经验模型</th><th scope="col">本项目 AMBiT</th></tr></thead>
        <tbody>${rows.map(([label, value, unit, key]) => `<tr>
          <th scope="row">${label}</th><td data-polarizability-value="${key}" data-value="${value ?? ''}">${Number.isFinite(value) ? `${toolNumber(value, 8)} ${unit}` : '—'}</td>
          ${key === 'lower' ? '<td rowspan="4">AMBiT 结果尚未收录</td>' : ''}
        </tr>`).join('')}</tbody>
      </table>
    </div></details>
    <details class="calculation-source"><summary>魔幻波长模型交点与实验偏差</summary>${comparisons}
    <p>模型交点只用来看大致位置，精确值以实验记录为准。</p>
    </details>
    ${supportingSources}
  </section>`;
}

export function initPolarizabilityTool({ calculator, versions }) {
  const host = document.getElementById('secPolarizabilityTool');
  const inputs = [...host.querySelectorAll('input[data-parameter]')];
  const [wavelength, intensity, angle, scanMin, scanMax] = inputs;
  const frequency = document.getElementById('polarizabilityFrequency');
  const result = host.querySelector('[data-tool-result]');
  const references = host.querySelector('[data-magic-references]');
  references.innerHTML = referencePoints();
  const current = references.querySelector('[data-magic-current]');
  const workpoint = references.querySelector('[data-magic-workpoint]');
  const referenceItems = [...references.querySelectorAll('[data-magic-reference]')];
  const scanFields = host.querySelector('[data-polarizability-scan-inputs]');
  const chart = host.querySelector('[data-polarizability-scan]');
  const notice = host.querySelector('[data-polarizability-scan-notice]');
  const include = notice.querySelector('button');
  const feedback = host.querySelector('#polarizabilityInputFeedback');
  const scanFeedback = host.querySelector('#polarizabilityScanFeedback');
  const scanLimits = [Number(scanMin.min), Number(scanMax.max)];
  const magicCitations = PROPERTIES.magicWavelengths.map(record => `${record.transitionLabel} · ${citation(record)} · ${record.conditions.join('；')}`);
  const modelSource = modelRecord && `${citation(modelRecord)} · ¹⁷⁴Yb`;
  const comparisons = modelRecord && rootComparisons();
  const supportingSources = modelRecord && modelSources();
  let record = { snapshot: [], citations: [] };
  let renderKey, scanKey, scan, enteredAsFrequency, convertedWavelength, lastTransitionId;

  function render(state = calculator.getState()) {
    const nmInput = calculationInputValue(wavelength);
    const nm = validCalculationInput(wavelength, nmInput) ? nmInput : NaN;
    const thz = wavelengthFrequency(nm);
    if (wavelength.value !== convertedWavelength) enteredAsFrequency = false;
    if (!enteredAsFrequency) frequency.value = thz === null ? '' : String(Number(thz.toPrecision(15)));
    current.hidden = !inAxis(nm);
    if (!current.hidden) current.style.setProperty('--position', `${wavelengthPosition(nm)}%`);
    workpoint.textContent = Number.isFinite(nm) ? `当前波长 ${toolNumber(nm, 12)} nm` : '请输入有效的真空波长或频率。';
    const key = JSON.stringify([state.transition?.id, state.selectionIssue, enteredAsFrequency, calculationInputKey([...inputs, frequency])]);
    if (renderKey === key) return;
    renderKey = key;
    if (toolTransitionUnavailable(state)) {
      lastTransitionId = null;
      result.innerHTML = renderToolSelectionStatus(state);
      scanFields.hidden = chart.hidden = notice.hidden = true;
      scanMin.disabled = scanMax.disabled = true;
      showCalculationFeedback(feedback, [[wavelength, ''], [frequency, ''], [intensity, ''], [angle, '']]);
      for (const item of referenceItems) item.querySelector('.magic-related').hidden = true;
      record = {snapshot:[], citations:[]};
      return;
    }
    const { lowerLevelId, upperLevelId } = getTransitionRecord(state.transition.id);
    const levels = [
      { label: state.transition.lower, record: getStaticPolarizability(lowerLevelId), position: 'lower' },
      { label: state.transition.upper, record: getStaticPolarizability(upperLevelId), position: 'upper' },
    ];
    const showModel = clockModel && state.transition.id === modelRecord.transitionId;
    scanMin.disabled = scanMax.disabled = !showModel;
    for (const [index, item] of referenceItems.entries()) {
      const levels = PROPERTIES.magicWavelengths[index].transitionLabel.split(' ↔ ');
      item.querySelector('.magic-related').hidden = !levels.includes(state.transition.lower) || !levels.includes(state.transition.upper);
    }
    scanFields.hidden = chart.hidden = !showModel;
    notice.hidden = true;
    const localIntensity = calculationInputValue(intensity);
    const intensityValid = validCalculationInput(intensity, localIntensity);
    const evaluated = showModel ? clockModel.at(nm, intensityValid ? localIntensity : NaN) : null;
    const intensityError = !intensityValid ? '请输入非负的有限光强。'
      : evaluated?.status === 'ok' && evaluated.shiftHz === null ? '差分光频移超出可表示的数值范围。' : '';
    feedback.toggleAttribute('data-intensity-error', Boolean(intensityError));
    const angleValue = calculationInputValue(angle);
    const coordinateError = thz === null ? '请输入可换算的正波长或正频率。' : '';
    showCalculationFeedback(feedback, [
      [wavelength, enteredAsFrequency ? '' : coordinateError],
      [frequency, enteredAsFrequency ? coordinateError : ''],
      [intensity, intensityError],
      [angle, !validCalculationInput(angle, angleValue) ? '线偏振角须在 0° 至 90° 之间。' : ''],
    ]);
    const sameTransition = state.transition.id === lastTransitionId;
    const openDetails = sameTransition ? new Set([...result.querySelectorAll('details[open]')].map(details => details.querySelector('summary').textContent)) : null;
    lastTransitionId = state.transition.id;
    result.innerHTML = (showModel ? dynamicComparison(evaluated, nm, modelSource, comparisons, supportingSources)
      : `<p data-tool-selection-status="missing-data">${state.transition.id === 'T2'
        ? 'T2 仅有已收录的实验魔幻工作点和静态理论参考。移动工作点不会生成动态曲线或光频移。'
        : '所选跃迁暂无可计算的动态极化率文献模型。'}</p>`)
      + `<details class="calculation-source" ${showModel ? '' : 'open'}><summary>静态极化率与来源</summary>${staticComparison(levels, showModel)}</details>`;
    if (openDetails) for (const details of result.querySelectorAll('details')) details.open = openDetails.has(details.querySelector('summary').textContent);
    if (showModel) {
      const min = scanMin.valueAsNumber, max = scanMax.valueAsNumber;
      const minValid = validCalculationInput(scanMin, min), maxValid = validCalculationInput(scanMax, max);
      const orderValid = min < max;
      const scanRangeError = `扫描端点须在 ${scanLimits[0]} 至 ${scanLimits[1]} nm 之间。`;
      showCalculationFeedback(scanFeedback, [[scanMin, minValid ? '' : scanRangeError],
        [scanMax, !maxValid ? scanRangeError : minValid && !orderValid ? '终止波长须大于起始波长。' : '']]);
      if (minValid && maxValid && orderValid) {
        if (scanKey !== `${min}|${max}`) {
          scan = clockModel.scan(min, max);
          scanKey = `${min}|${max}`;
        }
        chart.replaceChildren(renderPolarizabilityScan({
          min, max, scan, references: CLOCK_MAGIC_REFERENCES, current: { wavelength: nm, ...evaluated },
          source: modelSource, comparisons, transitionId:state.transition.id,
        }));
        notice.hidden = !Number.isFinite(nm) || nm >= min && nm <= max;
        include.hidden = nm < scanLimits[0] || nm > scanLimits[1];
        notice.querySelector('p').textContent = include.hidden
          ? `当前波长超出 ${scanLimits[0]}–${scanLimits[1]} nm 的可扫描范围。`
          : '当前波长超出扫描区间。';
      } else chart.innerHTML = '<p>请输入有效的扫描区间，终止波长须大于起始波长。</p>';
    }

    record = {
      snapshot: [
        { label: '真空波长 λ', value: `${toolNumber(nm, 12)} nm` },
        { label: '普通频率 ν', value: `${toolNumber(thz, 12)} THz` },
        { label: '局域光强 I', value: `${toolNumber(localIntensity)} W/cm²` },
        { label: '线偏振角 θ', value: `${toolNumber(angleValue)}°` },
        ...(evaluated?.status === 'ok' ? [
          { label: '¹S₀ 动态标量 α₀', value: `${toolNumber(evaluated.lower, 8)} a.u.` },
          { label: '³P₀ 动态标量 α₀', value: `${toolNumber(evaluated.upper, 8)} a.u.` },
          { label: '差分极化率 Δα', value: `${toolNumber(evaluated.delta, 8)} a.u.` },
          { label: '差分光频移 Δν', value: `${toolNumber(evaluated.shiftHz, 8)} Hz` },
        ] : []),
        ...levels.filter(level => level.record).map(level => ({
          label: `${level.label} 静态标量 α₀`, value: measurement(level.record.alpha0),
        })),
      ],
      citations: [...(showModel ? [modelSource] : []),
        ...levels.filter(level => level.record).map(level => `${level.label} · ${citation(level.record)}`), ...magicCitations],
    };
  }

  wavelength.addEventListener('input', () => { enteredAsFrequency = false; });
  frequency.addEventListener('input', () => {
    const value = calculationInputValue(frequency);
    const nm = validCalculationInput(frequency, value) ? wavelengthFrequency(value) : null;
    wavelength.value = convertedWavelength = nm === null ? '' : String(Number(nm.toPrecision(15)));
    enteredAsFrequency = true;
    render();
    announceCalculationResult(host);
  });
  include.addEventListener('click', () => {
    const half = (scanMax.valueAsNumber - scanMin.valueAsNumber) / 2;
    const nm = calculationInputValue(wavelength);
    const start = Math.max(scanLimits[0], Math.min(scanLimits[1] - 2 * half, nm - half));
    scanMin.value = start;
    scanMax.value = Math.min(scanLimits[1], start + 2 * half);
    scanMax.dispatchEvent(new Event('input', {bubbles:true}));
    scanMin.focus();
  });
  return initCalculationToolRecords({
    host, calculator, tool: 'polarizability', versions: { ...versions, propertiesVersion: PROPERTIES_VERSION, formulaVersion: '1.0.0' },
    inputs, render, getResult: () => record,
    validateParameters(params, {transition}) {
      if (transition.id !== modelRecord.transitionId) return;
      if (!(params.scanMinNm < params.scanMaxNm)) throw Error('终止波长须大于起始波长。');
      const point = clockModel.at(params.wavelengthNm, params.intensityWcm2);
      if (point.status === 'ok' && point.shiftHz === null) throw Error('差分光频移超出可表示的数值范围。');
    },
  });
}
