import { getTransitionRecord } from '../data/catalog.js';
import { PROPERTIES, PROPERTIES_VERSION, getDynamicPolarizabilityModel, getPropertySource, getStaticPolarizability } from '../data/properties.js';
import { createScalarPolarizabilityModel, wavelengthFrequency } from '../physics/polarizability.js';
import { initCalculationToolRecords } from './calculation-tool-records.js';
import { toolNumber } from './calculation-scan.js';
import { renderPolarizabilityScan } from './polarizability-scan.js';
import { escapeHTML as esc } from './source-panel.js';

const referenceKind = {
  magic: '魔幻',
  'triple-magic': '三重魔幻',
  'operational-magic': '操作魔幻',
};
const axisMin = 400;
const axisMax = 1100;
const wavelengthPosition = wavelength => 100 * (wavelength - axisMin) / (axisMax - axisMin);
const inAxis = wavelength => wavelength >= axisMin && wavelength <= axisMax;
const clockReferences = PROPERTIES.magicWavelengths.filter(record =>
  ['magic-clock-459', 'triple-magic-759'].includes(record.id));
const modelRecord = getDynamicPolarizabilityModel('T3');
const clockModel = modelRecord && createScalarPolarizabilityModel(modelRecord);
const comparisonValues = clockModel && clockReferences.map(record => {
  const known = record.wavelength.value;
  const { roots } = clockModel.scan(known - 2, known + 2);
  const [root] = roots.toSorted((a, b) => Math.abs(a.wavelength - known) - Math.abs(b.wavelength - known));
  return { record, root, difference: root?.wavelength - known };
});

function measurement(quantity) {
  if (!Number.isFinite(quantity?.value)) return quantity?.missingReason ?? '未收录';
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
    <p>蓝点为实验汇编波长，竖线为当前波长。α(¹S₀) 是汇编采用的半经验模型值。</p>
    <ul class="magic-reference-list" aria-label="魔幻工作点文献数据">
      ${records.map(record => `<li data-magic-reference="${esc(record.id)}">
        <strong>${propertyLink(record, record.transitionLabel)}</strong><span>${esc(referenceKind[record.specialType])}</span>
        <p>${esc(measurement(record.wavelength))} · ${esc(measurement(record.frequency))}</p>
        <p>α(¹S₀) ${esc(measurement(record.alpha1S0))}</p>
        <p>${esc(record.state)} · 线偏振角 ${esc(record.polarizationAngle.label)}</p>
        <details><summary>条件与来源</summary>
          <p>${esc(record.conditions.join('；'))}。${esc(record.boundary)}</p><p>${esc(citation(record))}</p>
        </details>
      </li>`).join('')}
    </ul>`;
}

function staticComparison(levels) {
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
    </div>`;
}

function rootComparisons() {
  return `<ul class="polarizability-comparisons">${comparisonValues.filter(({ root }) => root).map(({ record, root, difference }) =>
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
    <summary>模型输入与使用条件</summary>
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

function dynamicComparison(current, source, comparisons, supportingSources, showIntensityError) {
  const messages = {
    resonance: '当前波长落在共振屏蔽区，极化率和光频移发散。',
    'out-of-range': `请输入有效波长。文献模型的光学适用下限为 ${modelRecord.wavelengthMinNm} nm。`,
  };
  const rows = [
    ['¹S₀ 动态标量 α₀', current.lower, 'a.u.', 'lower'],
    ['³P₀ 动态标量 α₀', current.upper, 'a.u.', 'upper'],
    ['差分极化率 Δα', current.delta, 'a.u.', 'delta'],
    ['差分光频移 Δν', current.shiftHz, 'Hz', 'shift'],
  ];
  return `<section aria-label="文献动态极化率模型">
    <p data-polarizability-model-source>${esc(source)}</p>
    <p>¹⁷⁴Yb 电子标量模型。所选 ¹⁷¹Yb 的 F、m<sub>F</sub> 和线偏振角随工作点保存。</p>
    ${messages[current.status] ? `<p data-polarizability-status>${messages[current.status]}</p>` : ''}
    ${showIntensityError ? '<p>请输入非负的有限光强以计算差分光频移。</p>' : ''}
    <div class="table-scroll" role="region" tabindex="0" aria-label="动态极化率与 AMBiT 对照">
      <table class="polarizability-table">
        <thead><tr><th scope="col">量</th><th scope="col">文献经验模型</th><th scope="col">本项目 AMBiT</th></tr></thead>
        <tbody>${rows.map(([label, value, unit, key]) => `<tr>
          <th scope="row">${label}</th><td data-polarizability-value="${key}" data-value="${value ?? ''}">${Number.isFinite(value) ? `${toolNumber(value, 8)} ${unit}` : '—'}</td>
          ${key === 'lower' ? '<td rowspan="4">AMBiT 结果尚未收录</td>' : ''}
        </tr>`).join('')}</tbody>
      </table>
    </div>
    ${comparisons}
    <p>模型交点只用来看大致位置，精确值以实验记录为准。</p>
    ${supportingSources}
  </section>`;
}

export function initPolarizabilityTool({ calculator, versions }) {
  const host = document.getElementById('secPolarizabilityTool');
  const inputs = [...host.querySelectorAll('[data-parameter]')];
  const [wavelength, intensity, angle, scanMin, scanMax] = inputs;
  const frequency = document.getElementById('polarizabilityFrequency');
  const result = host.querySelector('[data-tool-result]');
  const references = host.querySelector('[data-magic-references]');
  references.innerHTML = referencePoints();
  const current = references.querySelector('[data-magic-current]');
  const workpoint = references.querySelector('[data-magic-workpoint]');
  const scanFields = host.querySelector('[data-polarizability-scan-inputs]');
  const chart = host.querySelector('[data-polarizability-scan]');
  const magicCitations = PROPERTIES.magicWavelengths.map(record => `${record.transitionLabel} · ${citation(record)} · ${record.conditions.join('；')}`);
  const modelSource = modelRecord && `${citation(modelRecord)} · ¹⁷⁴Yb`;
  const comparisons = modelRecord && rootComparisons();
  const supportingSources = modelRecord && modelSources();
  let record = { snapshot: [], citations: [] };
  let renderKey, scanKey, scan;

  function render(state = calculator.getState(), editedFrequency = false) {
    const key = JSON.stringify([state.transition.id, ...inputs.map(input => input.value)]);
    if (renderKey === key) return;
    renderKey = key;
    const { lowerLevelId, upperLevelId } = getTransitionRecord(state.transition.id);
    const levels = [
      { label: state.transition.lower, record: getStaticPolarizability(lowerLevelId), position: 'lower' },
      { label: state.transition.upper, record: getStaticPolarizability(upperLevelId), position: 'upper' },
    ];
    const nm = wavelength.checkValidity() ? wavelength.valueAsNumber : NaN;
    const thz = wavelengthFrequency(nm);
    if (!editedFrequency) frequency.value = thz === null ? '' : String(Number(thz.toPrecision(12)));
    current.hidden = !inAxis(nm);
    if (!current.hidden) current.style.setProperty('--position', `${wavelengthPosition(nm)}%`);
    workpoint.textContent = Number.isFinite(nm) ? `当前波长 ${toolNumber(nm, 12)} nm` : '请输入有效的真空波长或频率。';

    const showModel = clockModel && state.transition.id === modelRecord.transitionId;
    scanFields.hidden = chart.hidden = !showModel;
    const evaluated = showModel ? clockModel.at(nm, intensity.valueAsNumber) : null;
    const details = result.querySelector('details');
    result.innerHTML = (showModel ? dynamicComparison(evaluated, modelSource, comparisons, supportingSources, !intensity.checkValidity())
      : '<p>所选跃迁暂无可计算的动态极化率文献模型。</p>') + staticComparison(levels);
    if (details?.open && showModel) result.querySelector('details').open = true;
    if (showModel) {
      const min = scanMin.valueAsNumber, max = scanMax.valueAsNumber;
      if (scanMin.checkValidity() && scanMax.checkValidity() && min < max) {
        if (scanKey !== `${min}|${max}`) {
          scan = clockModel.scan(min, max);
          scanKey = `${min}|${max}`;
        }
        chart.innerHTML = renderPolarizabilityScan({
          min, max, scan, references: clockReferences, current: { wavelength: nm, ...evaluated },
          source: modelSource, comparisons,
        });
      } else chart.innerHTML = '<p>请输入有效的扫描区间，终止波长须大于起始波长。</p>';
    }

    record = {
      snapshot: [
        { label: '真空波长 λ', value: `${toolNumber(nm, 12)} nm` },
        { label: '普通频率 ν', value: `${toolNumber(thz, 12)} THz` },
        { label: '局域光强 I', value: `${toolNumber(intensity.valueAsNumber)} W/cm²` },
        { label: '线偏振角 θ', value: `${toolNumber(angle.valueAsNumber)}°` },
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

  calculator.onChange(render);
  for (const input of inputs) input.addEventListener('input', () => render());
  frequency.addEventListener('input', () => {
    const nm = wavelengthFrequency(frequency.valueAsNumber);
    wavelength.value = Number.isFinite(nm) ? String(Number(nm.toPrecision(15))) : '';
    render(calculator.getState(), true);
  });
  return initCalculationToolRecords({
    host, calculator, tool: 'polarizability', versions: { ...versions, propertiesVersion: PROPERTIES_VERSION, formulaVersion: '1.0.0' },
    inputs, render, getResult: () => record,
  });
}
