import { CATALOG, getLevelRecord, getTransitionRecord } from '../data/catalog.js';
import { PROPERTIES_VERSION, getPropertySource } from '../data/properties.js';
import { getZeemanLevel, nuclearG, nuclearMoment } from '../data/zeeman.js';
import { channelKey } from '../physics/angular.js';
import { zeemanShiftHz, zeemanSublevels, zeemanTransitionHz } from '../physics/zeeman.js';
import { calculationInputKey, calculationInputValue, validCalculationInput } from './calculation-input.js';
import { renderCalculationScan, toolNumber as num } from './calculation-scan.js';
import { initCalculationToolRecords } from './calculation-tool-records.js';
import { renderToolSelectionStatus, toolTransitionUnavailable } from './selection-context.js';
import { escapeHTML as esc } from './source-panel.js';
import { formatMeasurementWithUncertainty } from './format.js';

const CALCULATOR_FORMULA_VERSION = '1.0.0';
const coreLevelByTerm = new Map(CATALOG.levels.coreLevelIds.map(id => [getLevelRecord(id).attributes.term, id]));
const fraction = value => value % 1 ? `${Math.round(value * 2)}/2`.replace('-', '−') : String(value);
const signedMagnetic = value => `${value > 0 ? '+' : ''}${fraction(value)}`;
const sublevelLabel = ({F, m}) => `F = ${fraction(F)}，mF = ${signedMagnetic(m)}`;
const workpoint = (label, value, unit) => ({label, value:Number.isFinite(value) ? `${num(value, 8)} ${unit}` : '未收录'});
const sourceText = record => record && `${record.sourceLocator} · ${getPropertySource(record.sourceIds[0])?.doi}`;
const evidenceLabels = {
  'compilation-of-measurements': '实验汇编', theory: '理论（LS）', derived: '文献推导',
};

function renderLevel(id, term, level, field) {
  if (!level) return `<details class="calculation-level" open><summary>${esc(term)}</summary><p>有限磁场下的塞曼参数未收录。</p></details>`;
  const {J, gJ, source, hyperfineSource} = level;
  const measurement = source.measurement;
  const sourceLink = getPropertySource(source.sourceIds[0]);
  const rows = zeemanSublevels(level, field);
  return `<details class="calculation-level" data-zeeman-level="${esc(id)}" open>
    <summary>${esc(`${level.config} ${level.term}`)}</summary>
    <p>${J === 0 ? `g<sub>J</sub> 不适用（J = 0）；弱场系数 ${num(measurement.value)} ± ${num(measurement.uncertainty)} kHz/G，乘以 m<sub>F</sub> 和 B。`
      : `g<sub>J</sub> = ${num(gJ, 8)}${measurement.uncertainty !== null ? ` ± ${num(measurement.uncertainty)}` : ''}（无量纲）；A/h = ${num(level.hyperfineHz / 1e6, 8)} MHz。`}
      <span class="calculation-evidence">${esc(evidenceLabels[source.evidenceKind])}</span></p>
    <div class="table-scroll" role="region" tabindex="0" aria-label="${esc(term)} 的磁子态频移">
      <table><thead><tr><th scope="col">F</th><th scope="col">m<sub>F</sub></th>
        <th scope="col">g<sub>F</sub><small>弱场</small></th><th scope="col">γ<sub>F</sub>/2π<small>弱场 · kHz/G</small></th>
        <th scope="col">ΔE/h<small>kHz</small></th></tr></thead>
      <tbody>${rows.map(({F, m, gF, gamma, shiftHz}) => `<tr data-f="${F}" data-mf="${m}"><td>${fraction(F)}</td><td>${signedMagnetic(m)}</td><td>${num(gF)}</td><td>${num(gamma.khzPerGauss)}</td><td data-shift-hz="${shiftHz}">${num(shiftHz / 1000, 8)}</td></tr>`).join('')}</tbody></table>
    </div>
    <details class="calculation-source"><summary>来源与适用条件</summary>
      <p>${esc(source.sourceLocator)}。${esc(source.conditions.join('；'))}。${esc(source.boundary)}</p>
      <p>A/h 来源为 ${esc(hyperfineSource.sourceLocator)}。</p>
      <a href="${esc(sourceLink.url)}" target="_blank" rel="noopener noreferrer">${esc(sourceLink.title)} · ${esc(sourceLink.doi)}</a>
    </details>
  </details>`;
}

function initAtlasLevelChoice(calculator) {
  const diagram = document.getElementById('levelDiagram');
  function select(target) {
    const id = coreLevelByTerm.get(target.closest?.('.core-level-group')?.dataset.term);
    if (id) calculator.patchInputs({toolLevelId:id});
  }
  let start;
  diagram.addEventListener('pointerdown', event => {
    start = event.target.closest?.('.core-level-group') ? {id:event.pointerId, x:event.clientX, y:event.clientY} : null;
  }, true);
  diagram.addEventListener('pointerup', event => {
    if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) select(event.target);
    start = null;
  }, true);
  diagram.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.repeat) select(event.target);
  }, true);
}

export function initZeemanTool({calculator, versions}) {
  const host = document.getElementById('secZeeman');
  const inputs = [...host.querySelectorAll('input[data-parameter]')];
  const [field, scanWidth] = inputs;
  const result = host.querySelector('[data-tool-result]');
  const scans = host.querySelector('[data-tool-scans]');
  let record = {snapshot:[], citations:[]};
  initAtlasLevelChoice(calculator);
  let lastRenderKey;

  function render(state = calculator.getState()) {
    const renderKey = JSON.stringify([state.transition?.id, state.toolLevelId, state.selectedChannel && channelKey(state.selectedChannel), state.selectionIssue, calculationInputKey(inputs)]);
    if (lastRenderKey === renderKey) return;
    lastRenderKey = renderKey;
    const transition = getTransitionRecord(state.transition?.id);
    const B = calculationInputValue(field);
    const extent = calculationInputValue(scanWidth);
    const fieldValid = validCalculationInput(field, B);
    const scanValid = validCalculationInput(scanWidth, extent);
    const atlasLevel = getLevelRecord(state.toolLevelId);
    if (toolTransitionUnavailable(state) || !fieldValid) {
      result.innerHTML = toolTransitionUnavailable(state) ? renderToolSelectionStatus(state) : '<p>请输入有效的有限磁场。</p>';
      scans.innerHTML = '<p>得到有效磁场工作点后显示扫描。</p>';
      record = {snapshot:[], citations:[]};
      return;
    }
    const {lowerLevelId, upperLevelId} = transition;
    const lower = getZeemanLevel(lowerLevelId), upper = getZeemanLevel(upperLevelId);
    const levels = atlasLevel ? [{id:atlasLevel.id, term:atlasLevel.attributes.term, level:getZeemanLevel(atlasLevel.id)}]
      : [{id:lowerLevelId, term:state.transition.lower, level:lower}, {id:upperLevelId, term:state.transition.upper, level:upper}];
    const channel = state.selectedChannel;
    const at = value => zeemanTransitionHz(lower, upper, channel, value);
    const shift = at(B);
    const shiftText = Number.isFinite(shift) ? `${num(shift / 1000, 8)} kHz` : '—';
    const status = lower && upper ? (!channel && renderToolSelectionStatus(state))
      : '<p data-tool-selection-status="missing-data">所选跃迁缺少至少一个能级的塞曼参数。</p>';
    const nuclearSource = getPropertySource(nuclearG.sourceIds[0]);
    const openStates = new Map([...result.querySelectorAll('[data-zeeman-level]')].map(node =>
      [node.dataset.zeemanLevel, [node.open, node.querySelector('.calculation-source').open]]));
    result.innerHTML = `<div class="tool-key-result">
      <span>所选通道的跃迁频移 Δν</span>
      <strong data-transition-shift-hz="${shift ?? ''}">${shiftText}</strong>
    </div>
    ${status || ''}
    <p>g<sub>F</sub> 和 γ<sub>F</sub> 为零场附近的斜率系数；ΔE/h 在所输磁场计算。J = 0 保留一阶项；J 非零采用孤立 J 能级模型。</p>
    <details class="calculation-source" data-zeeman-nuclear ${result.querySelector('[data-zeeman-nuclear]')?.open ? 'open' : ''}>
      <summary>有效核 g<sub>I</sub><sup>(B)</sup> 与来源</summary>
      <p>g<sub>I</sub><sup>(B)</sup> = ${num(nuclearG.measurement.value, 8)} ± ${num(nuclearG.measurement.uncertainty, 3)}（无量纲，以 μ<sub>B</sub> 写入哈密顿量）。${esc(nuclearG.boundary)}</p>
      <p><a href="${esc(nuclearSource.url)}" target="_blank" rel="noopener noreferrer">${esc(nuclearG.sourceLocator)}</a></p>
      <p>独立核磁矩 <strong data-nuclear-moment="${nuclearMoment.measurement.value}">${esc(formatMeasurementWithUncertainty(nuclearMoment.measurement))}</strong>。<a href="https://arxiv.org/pdf/2509.04416v2#page=20" target="_blank" rel="noopener noreferrer">${esc(nuclearMoment.sourceLocator)}</a> · <a href="${esc(getPropertySource('stone-2019-iaea').url)}" target="_blank" rel="noopener noreferrer">Stone 原表</a></p>
    </details>
    ${levels.map(({id, term, level}) => renderLevel(id, term, level, B)).join('')}`;
    for (const node of result.querySelectorAll('[data-zeeman-level]')) {
      const previous = openStates.get(node.dataset.zeemanLevel);
      if (previous) [node.open, node.querySelector('.calculation-source').open] = previous;
    }
    const plots = [
      ...(shift === null ? [] : [{ title:'所选通道的跃迁频移', yLabel:'Δν（kHz）', series:[{label:'上能级 − 下能级', at:value => at(value) / 1000}] }]),
      ...levels.filter(({level}) => level).map(({term, level}) => ({title:`${term} 磁子态位移`, yLabel:'ΔE/h（kHz）',
        series:zeemanSublevels(level, B).map(row => ({label:sublevelLabel(row), at:value => zeemanShiftHz(level,row.F,row.m,value) / 1000}))})),
    ];
    scans.innerHTML = !scanValid ? '<p>请输入有效且大于零的扫描半宽。</p>'
      : `${Math.abs(B) > extent ? '<p data-tool-scan-status>当前磁场超出扫描区间；工作点数值仍见上方。</p>' : ''}
        ${plots.map(plot => renderCalculationScan({...plot, xLabel:'磁场 B（G）', yUnit:'kHz', min:-extent, max:extent, x:B})).join('') || '<p>有限磁场下的扫描参数未收录。</p>'}`;
    const sources = [...new Map([lower, upper, ...levels.map(({level}) => level)].filter(Boolean).map(level => [level.source.id, level])).values()];
    record = {
      snapshot:[workpoint('磁场 B', B, 'G'), workpoint('跃迁频移 Δν', shift, 'Hz'),
        ...levels.flatMap(({term, level}) => level ? zeemanSublevels(level, B).map(row => workpoint(`${term} · ${sublevelLabel(row)}`, row.shiftHz, 'Hz')) : [])],
      citations:[sourceText(nuclearG), ...sources.flatMap(level => [sourceText(level.source), level.hyperfineSource.sourceLocator])],
    };
  }
  calculator.onChange(render);
  for (const input of [field, scanWidth]) input.addEventListener('input', () => render());
  return initCalculationToolRecords({host, calculator, tool:'zeeman', versions:{...versions, propertiesVersion:PROPERTIES_VERSION, formulaVersion:CALCULATOR_FORMULA_VERSION},
    inputs:[field, scanWidth], render, getResult:() => record});
}
