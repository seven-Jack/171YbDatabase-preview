import { CATALOG, getLevelRecord, getTransitionRecord } from '../../catalog/catalog.js';
import { PROPERTIES_VERSION, getPropertySource } from '../../catalog/properties.js';
import { getZeemanLevel, getZeemanMissingInfo, nuclearG, nuclearMoment } from '../../catalog/zeeman.js';
import { channelKey } from '../../physics/angular.js';
import { bohrHzPerGauss, zeemanGF, zeemanShiftHz, zeemanSublevels, zeemanTransitionHz } from '../../physics/zeeman.js';
import { calculationInputKey, calculationInputValue, restoreCalculationInput, showCalculationFeedback, validCalculationInput } from './calculation-input.js';
import { renderCalculationScan, signedToolNumber as signed, toolNumber as num } from './calculation-scan.js';
import { initCalculationToolRecords } from './calculation-tool-records.js';
import { formatChannelLabel, renderToolSelectionStatus, toolTransitionUnavailable } from '../workspace/selection-context.js';
import { escapeHTML as esc } from '../references/source-panel.js';
import { formatMeasurementWithUncertainty } from '../../utils/format.js';
import { fraction, renderZeemanLevelDiagram, shiftLabel, signedMagnetic } from './zeeman-level-diagram.js';

const CALCULATOR_FORMULA_VERSION = '1.1.1';
const coreLevelByTerm = new Map(CATALOG.levels.coreLevelIds.map(id => [getLevelRecord(id).attributes.term, id]));
const sublevelLabel = ({F, m}) => `F = ${fraction(F)}，mF = ${signedMagnetic(m)}`;
const kHz = value => value === null ? null : value / 1000;
const shortNumber = value => Number.isFinite(value) ? (value === 0 ? '0' : String(Number(value.toPrecision(3)))) : '—';
const rangeNumber = value => Number.isFinite(value) ? String(Number(value.toPrecision(3))) : '—';
const workpoint = (label, value, unit) => ({label, value:Number.isFinite(value) ? `${num(value, 8)} ${unit}` : '未收录'});
const sourceText = record => record && `${record.sourceLocator} · ${getPropertySource(record.sourceIds[0])?.doi}`;
const evidenceLabels = {
  'compilation-of-measurements': '实验汇编', theory: '理论（LS）', derived: '文献推导',
};
const polarizationLabel = {pi: 'π', sigmap: 'σ⁺', sigmam: 'σ⁻'};

function levelTable(term, rows) {
  return `<div class="table-scroll" role="region" tabindex="0" aria-label="${esc(term)} 的磁子态频移">
    <table><thead><tr><th scope="col">F</th><th scope="col">m<sub>F</sub></th>
      <th scope="col">g<sub>F</sub><small>弱场</small></th><th scope="col">γ<sub>F</sub>/2π<small>弱场 · kHz/G</small></th>
      <th scope="col">ΔE/h<small>kHz</small></th></tr>
    <tbody>${rows.map(({F, m, gF, gamma, shiftHz}) => `<tr data-f="${F}" data-mf="${m}"><td>${fraction(F)}</td><td>${signedMagnetic(m)}</td>
      <td>${num(gF)}</td><td>${num(gamma?.khzPerGauss)}</td><td data-shift-hz="${shiftHz ?? ''}">${Number.isFinite(shiftHz) ? signed(shiftHz / 1000, 8) : '未收录'}</td></tr>`).join('')}</tbody></table>
  </div>`;
}

function modelRangeNote(branch) {
  if (!branch?.modelRange) return '';
  return `<p data-zeeman-model-range="${branch.modelRange.linearRangeGauss}"><strong>一阶模型估计</strong>：|B| ≤ ${rangeNumber(branch.modelRange.linearRangeGauss)} G（模型推导，1% 抗磁判据；C₂ = ${branch.modelRange.diamagneticHzPerG2} Hz/G²；未量化模型误差，非实验拟合范围）。</p>`;
}

function renderRydbergSource(level, F) {
  const branch = level.branches[F];
  if (!branch) return `<p>n = ${level.n}，F = ${fraction(F)} 的弱场 g<sub>F</sub> 未收录。</p>`;
  if (branch.kind === 'measurement') {
    return `<div class="zeeman-branch" data-zeeman-branch="measurement" data-branch-f="${F}">
      <p><strong>数据证据（实测）</strong>：${esc(branch.sourceLocator)}。n = ${level.n}，F = 1/2，ν(F<sub>c</sub> = 1) = ${branch.nu}。
      <strong>实测 g<sub>F</sub> = ${branch.gMeasured.toFixed(2)} ± ${branch.standardError.toFixed(2)}</strong>（式 B2，线性拟合标准误）。
      <strong>MQDT 预测约 ${branch.gMqdt.toFixed(2)}</strong>（式 A21，未报告模型不确定度）。本站采用实测拟合值。
      <a href="${esc(level.supplementUrl.replace(/#page=\d+$/, `#page=${branch.pdfPage}`))}" target="_blank" rel="noopener noreferrer">补充表 S26</a></p>
      ${branch.coverageNote ? `<p data-zeeman-coverage="s26-measured">覆盖与核对：${esc(branch.coverageNote)}</p>` : ''}
      ${modelRangeNote(branch)}
    </div>`;
  }
  if (branch.kind === 'model') {
    const ev = branch.modelEvidence ?? {};
    const val = ev.validation ?? {};
    return `<div class="zeeman-branch" data-zeeman-branch="model" data-branch-f="${F}">
      <p><strong>数据证据（模型计算，非实测）</strong>：n = ${level.n}，F = 1/2，ν(F<sub>c</sub> = 1) = ${branch.nu}。
      <strong>g<sub>F</sub> ≈ ${num(branch.gModel, 6)}</strong>（本次复算，不确定度未量化）。
      来源：${esc(branch.sourceLocator)}。${esc(ev.method ?? '')}</p>
      <p>复现核对：S26 全部 ${val.s26RowsChecked ?? '—'} 行 g<sub>th</sub> 最大差 ${shortNumber(val.s26MaxAbsDiff)}；
      ${val.r017MeasuredRowsChecked ?? '—'} 个 R017 对应实测 g<sub>exp</sub> 最大差 ${shortNumber(val.r017MeasuredMaxAbsDiff)}（n = 75）；
      R017 ν 与模型本征值最大差 ${shortNumber(val.r017NuMaxAbsDiff)}。${esc(ev.boundary ?? '')}</p>
      ${branch.coverageNote ? `<p data-zeeman-coverage="${branch.belowS26GValidationRange ? 'model-below-s26-range' : 'model-within-s26-range'}">逐态覆盖：${esc(branch.coverageNote)}</p>` : ''}
      ${modelRangeNote(branch)}
    </div>`;
  }
  return `<div class="zeeman-branch" data-zeeman-branch="single-channel" data-branch-f="${F}">
    <p><strong>数据证据（单通道模型）</strong>：n = ${level.n}，F = 3/2，<strong>g<sub>F</sub> ≈ ${num(zeemanGF(level, F))}</strong>（单通道模型，n = 29–100）。
    对照 Peper 第 III A 节的 6sns ³S₁、F = 3/2 分支，将式 (A21) 投影得 (2g<sub>s</sub> + g<sub>I</sub><sup>(B)</sup>)/3。
    正的核磁矩 ${esc(formatMeasurementWithUncertainty(nuclearMoment.measurement))} 在能量哈密顿量中取负，
    g<sub>I</sub><sup>(B)</sup> = −μ<sub>I</sub>/(I μ<sub>B</sub>)，μ<sub>N</sub>/μ<sub>B</sub> ≈ 1/1836.15。
    该近似未定量计入组态混合与高阶响应的不确定度。<a href="${esc(getPropertySource(nuclearMoment.sourceIds[1]).url)}" target="_blank" rel="noopener noreferrer">核磁矩原表</a></p>
    ${modelRangeNote(branch)}
  </div>`;
}

function renderRydbergField(field, siteLimitGauss) {
  if (!field) return '';
  const pointKind = {experiment: '实验条件', model: '模型条件'};
  const fixed = (field.fixedFieldPoints ?? []).map(point =>
    `${point.value}${point.uncertainty !== null ? ` ± ${point.uncertainty}` : ''} ${point.unit}（${pointKind[point.kind] ?? '条件'}：${point.context}）`).join('；');
  return `<div class="zeeman-field-evidence" data-field-evidence="rydberg">
    <p><strong>磁场范围证据</strong>：${esc(field.fitFieldRangeNote)}。${esc(field.measurementConditions)}</p>
    <p>${esc(field.firstOrderModelRangeNote)} 本站仅在 |B| ≤ ${siteLimitGauss} G 显示里德堡线性频移。</p>
    <p>文献场点（实验或模型条件）仅作条件，不作逐态拟合区间：${esc(fixed)}。</p>
    ${field.modelRangeEvidence?.note ? `<p>${esc(field.modelRangeEvidence.note)}</p>` : ''}
    <p>${esc(field.sourceLocator)}</p>
  </div>`;
}

function renderLowField(field) {
  if (!field) return '';
  return `<div class="zeeman-field-evidence" data-field-evidence="low">
    <p><strong>磁场范围证据</strong>：${esc(field.fitFieldRangeNote)}。${esc(field.measurementConditions)}</p>
    <p>${esc(field.modelBoundary)} ${esc(field.siteLimitNote)}</p>
  </div>`;
}

function renderRydbergLevel(id, level, field, open) {
  const {Fs, paperId, legacy, linearLimitGauss} = level;
  const rows = zeemanSublevels(level, field);
  const paper = getPropertySource(paperId);
  return `<details class="calculation-level" data-zeeman-level="${esc(id)}"${open ? ' open' : ''}>
    <summary>${esc(`${level.config} ${level.term}`)} · 里德堡旋磁比</summary>
    ${legacy ? '<p>历史 65S 跃迁采用相应 R017 分支的弱场响应作近似参考；旧零场能量与 Peper 的光谱能量分开保留。</p>' : ''}
    ${levelTable(level.term, rows)}
    <details class="calculation-source" open><summary>来源与适用条件</summary>
      ${Fs.map(F => renderRydbergSource(level, F)).join('')}
      ${renderRydbergField(level.field, linearLimitGauss)}
      <a href="${esc(paper.url)}" target="_blank" rel="noopener noreferrer">${esc(paper.title)} · ${esc(paper.doi)}</a>
    </details>
  </details>`;
}

function renderLevel(id, term, level, field, open) {
  if (!level) {
    const missing = getZeemanMissingInfo(id);
    return `<details class="calculation-level" open><summary>${esc(term)}</summary>
      <p>该态的 g<sub>F</sub> 和有限磁场下的塞曼参数未收录。</p>
      ${missing ? `<p data-zeeman-missing-reason>${esc(missing.reason)}</p>` : ''}
    </details>`;
  }
  if (level.branches) return renderRydbergLevel(id, level, field, open);
  const {J, gJ, source, hyperfineSource} = level;
  const measurement = source.measurement;
  const sourceLink = getPropertySource(source.sourceIds[0]);
  const rows = zeemanSublevels(level, field);
  return `<details class="calculation-level" data-zeeman-level="${esc(id)}"${open ? ' open' : ''}>
    <summary>${esc(`${level.config} ${level.term}`)}</summary>
    <p>${J === 0 ? `g<sub>J</sub> 不适用（J = 0）；弱场系数 ${num(measurement.value)} ± ${num(measurement.uncertainty)} kHz/G，乘以 m<sub>F</sub> 和 B。`
      : `g<sub>J</sub> = ${num(gJ, 8)}${measurement.uncertainty !== null ? ` ± ${num(measurement.uncertainty)}` : ''}（无量纲）；A/h = ${num(level.hyperfineHz / 1e6, 8)} MHz。`}
      <span class="calculation-evidence">${esc(evidenceLabels[source.evidenceKind])}</span></p>
    ${levelTable(term, rows)}
    <details class="calculation-source"><summary>来源与适用条件</summary>
      <p>${esc(source.sourceLocator)}。${esc(source.conditions.join('；'))}。${esc(source.boundary)}</p>
      <p>A/h 来源为 ${esc(hyperfineSource.sourceLocator)}。</p>
      ${renderLowField(level.field)}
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
  const notice = host.querySelector('[data-zeeman-scan-notice]');
  const feedback = host.querySelector('#zeemanInputFeedback');
  notice.querySelector('button').addEventListener('click', () => {
    const point = Math.abs(calculationInputValue(field));
    const width = point * 1.15;
    restoreCalculationInput(scanWidth, validCalculationInput(scanWidth, width) ? width : point);
    scanWidth.dispatchEvent(new Event('input', {bubbles:true}));
    scanWidth.focus();
  });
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
    const fieldError = fieldValid ? '' : '输入 −10⁶ 至 +10⁶ G 的有限磁场（±10⁵ mT）。';
    const scanError = scanValid ? '' : '扫描半宽须为 10⁻⁶ 至 10⁶ G（10⁻⁷ 至 10⁵ mT）。';
    showCalculationFeedback(feedback, [[field, fieldError], [scanWidth, scanError]]);
    const atlasLevel = getLevelRecord(state.toolLevelId);
    notice.hidden = toolTransitionUnavailable(state) || !fieldValid || !scanValid || Math.abs(B) <= extent;
    if (toolTransitionUnavailable(state) || !fieldValid) {
      result.innerHTML = toolTransitionUnavailable(state) ? renderToolSelectionStatus(state, 'rabiTransition') : '<p>请输入有效的有限磁场。</p>';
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
    const diagramState = (term, level, F, m) => ({
      term, F, m,
      rows: Array.from({length: 2 * F + 1}, (_, i) => ({
        m: i - F, shiftHz: level?.Fs.includes(F) ? zeemanShiftHz(level, F, i - F, B) : null,
      })),
      gF: level?.Fs.includes(F) ? zeemanGF(level, F) : null,
      approximate: level?.legacy || level?.branches?.[F]?.kind === 'single-channel',
    });
    const initial = channel && diagramState(state.transition.lower, lower, channel.F, channel.m);
    const final = channel && diagramState(state.transition.upper.replace(/ · F′=.*/, ''), upper, channel.Fp, channel.mp);
    const lowerShift = initial?.rows.find(row => row.m === channel.m)?.shiftHz;
    const upperShift = final?.rows.find(row => row.m === channel.mp)?.shiftHz;
    const approximate = initial?.approximate || final?.approximate;
    const slope = Number.isFinite(initial?.gF) && Number.isFinite(final?.gF)
      ? bohrHzPerGauss * (final.gF * channel.mp - initial.gF * channel.m) : null;
    const limit = Math.min(lower?.linearLimitGauss ?? Infinity, upper?.linearLimitGauss ?? Infinity);
    const modelLimit = channel ? Math.min(lower?.modelRanges?.[channel.F]?.linearRangeGauss ?? Infinity,
      upper?.modelRanges?.[channel.Fp]?.linearRangeGauss ?? Infinity) : Infinity;
    const inRange = Math.abs(B) <= limit;
    if (!inRange) notice.hidden = true;
    const status = !channel ? renderToolSelectionStatus(state)
      : slope === null ? '<p data-tool-selection-status="missing-data">所选通道至少有一个 F 态的弱场 g<sub>F</sub> 未收录。</p>'
      : !inRange ? `<p data-tool-selection-status="out-of-range">所选通道超出里德堡线性频移显示范围（|B| ≤ ${limit} G）。</p>` : '';
    const nuclearSource = getPropertySource(nuclearG.sourceIds[0]);
    const openStates = new Map([...result.querySelectorAll('[data-zeeman-level]')].map(node =>
      [node.dataset.zeemanLevel, [node.open, node.querySelector('.calculation-source').open]]));
    result.innerHTML = `<div class="zeeman-channel-result">
      <div class="zeeman-channel-reading">
        <div class="tool-key-result">
          <span>跃迁频移 Δν</span>
          <strong data-transition-shift-hz="${shift ?? ''}">${shift === null ? '—' : `${approximate ? '≈ ' : ''}${signed(shift / 1000, 8)} kHz`}</strong>
        </div>
        ${status}
        ${channel ? `<p class="tool-working-condition">${esc(formatChannelLabel(channel, state.pol))} · B = ${signed(B, 8)} G</p>
        <dl class="zeeman-channel-details">
          <div><dt>上态位移 ΔE′/h</dt><dd data-zeeman-upper-shift>${shiftLabel(upperShift)}</dd></div>
          <div><dt>下态位移 ΔE/h</dt><dd data-zeeman-lower-shift>${shiftLabel(lowerShift)}</dd></div>
        </dl>` : ''}
        ${slope === null ? '' : `<p>零场跃迁斜率 <strong data-zeeman-slope-hz-per-gauss="${slope}">${signed(slope, 8)} Hz/G</strong>。</p>`}
        ${Number.isFinite(modelLimit) ? `<p data-zeeman-model-limit="${modelLimit}">一阶模型估计（取两端较小值）：|B| ≤ ${rangeNumber(modelLimit)} G（模型推导，未量化模型误差；不是本站计算上限）。</p>` : ''}
        ${channel ? '<p>Δν 为上态位移减去下态位移。正值表示升频。</p>' : ''}
      </div>
      ${channel ? renderZeemanLevelDiagram({lower:initial, upper:final, field:`${signed(B, 8)} G`, polarization:polarizationLabel[state.pol], q:channel.q}) : ''}
    </div>
    ${atlasLevel ? `<p>下表与能级扫描仅显示 ${esc(atlasLevel.attributes.term)}。跃迁频移采用所选通道的两端能级。</p>` : ''}
    <p>表中 g<sub>F</sub> 和 γ<sub>F</sub> 为弱场系数。J = 0 保留一阶项，J 非零采用孤立 J 能级模型。</p>
    <details class="calculation-source" data-zeeman-nuclear ${result.querySelector('[data-zeeman-nuclear]')?.open ? 'open' : ''}>
      <summary>有效核 g<sub>I</sub><sup>(B)</sup> 与来源</summary>
      <p>g<sub>I</sub><sup>(B)</sup> = ${num(nuclearG.measurement.value, 8)} ± ${num(nuclearG.measurement.uncertainty, 3)}（无量纲，以 μ<sub>B</sub> 写入哈密顿量）。${esc(nuclearG.boundary)}</p>
      <p><a href="${esc(nuclearSource.url)}" target="_blank" rel="noopener noreferrer">${esc(nuclearG.sourceLocator)}</a></p>
      <p>独立核磁矩 <strong data-nuclear-moment="${nuclearMoment.measurement.value}">${esc(formatMeasurementWithUncertainty(nuclearMoment.measurement))}</strong>。<a href="https://arxiv.org/pdf/2509.04416v2#page=20" target="_blank" rel="noopener noreferrer">${esc(nuclearMoment.sourceLocator)}</a> · <a href="${esc(getPropertySource('stone-2019-iaea').url)}" target="_blank" rel="noopener noreferrer">Stone 原表</a></p>
    </details>
    ${levels.map(({id, term, level}) => renderLevel(id, term, level, B, Boolean(atlasLevel || level?.branches))).join('')}`;
    for (const node of result.querySelectorAll('[data-zeeman-level]')) {
      const previous = openStates.get(node.dataset.zeemanLevel);
      if (previous) [node.open, node.querySelector('.calculation-source').open] = previous;
    }
    const plots = [
      ...(slope === null ? [] : [{ id:'zeeman-transition', title:'所选通道的跃迁频移', yLabel:'Δν（kHz）', limit,
        series:[{label:formatChannelLabel(channel, state.pol), at:value => kHz(at(value))}] }]),
      ...levels.filter(({level}) => level).map(({id, term, level}) => ({id:`zeeman-${id}`, title:`${term} 磁子态位移`, yLabel:'ΔE/h（kHz）',
        limit:level.linearLimitGauss ?? Infinity,
        series:zeemanSublevels(level, B).filter(row => Number.isFinite(row.gF))
          .map(row => ({label:sublevelLabel(row), at:value => kHz(zeemanShiftHz(level,row.F,row.m,value))}))})),
    ];
    if (scanValid && plots.some(plot => plot.series.length)) scans.replaceChildren(...plots.filter(plot => plot.series.length).map(plot => {
      const halfWidth = Math.min(extent, plot.limit);
      return renderCalculationScan({...plot, transitionId:transition.id, xLabel:'磁场 B（G）', xUnit:'G',
        yUnit:'kHz', min:-halfWidth, max:halfWidth, x:B});
    }));
    else scans.innerHTML = `<p>${scanValid ? '有限磁场下的扫描参数未收录。' : scanError}</p>`;
    const citations = [lower, upper, ...levels.map(({level}) => level)].filter(Boolean).flatMap(level =>
      level.branches ? level.Fs.flatMap(F => {
        const branch = level.branches[F];
        if (!branch) return [];
        const source = getPropertySource(branch.sourceIds[0]);
        return [`${branch.sourceLocator} · ${source.doi}`, ...(branch.nu ? [`ν(Fc=1) = ${branch.nu}`] : [sourceText(nuclearMoment)])];
      }) : [sourceText(level.source), level.hyperfineSource.sourceLocator]);
    record = {
      snapshot:[workpoint('磁场 B', B, 'G'), workpoint('跃迁频移 Δν', shift, 'Hz'),
        workpoint('零场跃迁斜率', slope, 'Hz/G'),
        ...levels.flatMap(({term, level}) => level ? zeemanSublevels(level, B).map(row => workpoint(`${term} · ${sublevelLabel(row)}`, row.shiftHz, 'Hz')) : [])],
      citations:[...new Set([sourceText(nuclearG), ...citations])],
    };
  }
  return initCalculationToolRecords({host, calculator, tool:'zeeman', versions:{...versions, propertiesVersion:PROPERTIES_VERSION, formulaVersion:CALCULATOR_FORMULA_VERSION},
    inputs:[field, scanWidth], render, getResult:() => record});
}
