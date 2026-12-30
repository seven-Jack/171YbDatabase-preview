import { getLevelRecord, getTransitionRecord } from '../data/catalog.js';
import { DECAY_VERSION, getDecaySource } from '../data/decay.js';
import { getLifetimeData } from '../data/lifetime.js';
import { channelKey } from '../physics/angular.js';
import { saturationIntensity, scatteringRate } from '../physics/lifetime.js';
import { calculationInputKey, calculationInputValue, validCalculationInput } from './calculation-input.js';
import { decayEvidenceLabel } from './decay-details.js';
import { renderCalculationScan, toolNumber as num } from './calculation-scan.js';
import { initCalculationToolRecords } from './calculation-tool-records.js';
import { renderToolSelectionStatus, toolTransitionUnavailable } from './selection-context.js';
import { createDipoleFieldView, createFieldView, escapeHTML as esc, formatFrequency, rabiChannelSelection } from './source-panel.js';

const LIFETIME_FORMULA_VERSION = '1.0.0';
const withUnit = (value, unit, digits = 6) => Number.isFinite(value) ? `${num(value, digits)} ${unit}` : '未收录';

function branchTable(lifetimeData, lowerLevelId) {
  if (!lifetimeData?.branches.length) {
    return `<p>${lifetimeData?.decay?.status === 'not-applicable' ? '电子基态无向下自发辐射分支。' : '分支比未收录。'}</p>`;
  }
  return `<div class="table-scroll" role="region" tabindex="0" aria-label="自发衰变分支">
    <table><thead><tr><th>末态</th><th>β（无量纲）</th><th>A（s⁻¹）</th><th>证据</th></tr></thead>
    <tbody>${lifetimeData.branches.map(branch => `<tr data-decay-branch="${esc(branch.id)}"${branch.lowerLevelId === lowerLevelId ? ' class="tool-selected-branch"' : ''}>
      <th scope="row">${esc(branch.label)} · ${esc(branch.mechanism)}</th>
      <td data-beta="${branch.value ?? ''}">${Number.isFinite(branch.value) ? `${num(branch.value, 9)}${Number.isFinite(branch.uncertainty) ? ` ± ${num(branch.uncertainty)}` : ''}` : '未收录'}</td>
      <td data-branch-rate="${branch.rate ?? ''}">${num(branch.rate)}</td>
      <td>${decayEvidenceLabel(branch.evidenceKind, branch.status)}</td></tr>`).join('')}</tbody></table></div>`;
}

function lifetimeSources(data, field) {
  if (!field && !data?.decay) return '';
  const locate = field && `<p>${esc(field.sourceTitle)} · ${esc(field.locator)}。${esc(field.lifetimeBasis)} ${esc(field.review)}。</p>
    ${field.url ? `<a href="${esc(field.url)}" target="_blank" rel="noopener noreferrer">查看寿命来源</a>` : ''}`;
  return `<details class="calculation-source"><summary>来源与适用条件</summary>${locate || ''}
    ${data?.decay ? `<p>${esc(data.decay.summary)} ${esc(data.decay.boundary)}</p>` : ''}
    ${data?.branches.length ? `<ul>${data.branches.map(branch => `<li>${esc(branch.label)} · ${esc(branch.sourceLocator)}${branch.conditions?.length ? ` · ${esc(branch.conditions.join('；'))}` : ''}</li>`).join('')}</ul>` : ''}
  </details>`;
}

export function initLifetimeTool({ calculator, versions }) {
  const host = document.getElementById('secLifetimeTool');
  const inputs = [...host.querySelectorAll('input[data-parameter]')];
  const [detuning, saturation] = inputs;
  const result = host.querySelector('[data-tool-result]');
  const scans = host.querySelector('[data-tool-scans]');
  let record = {snapshot:[], citations:[]};
  let lastRenderKey;

  function render(state = calculator.getState()) {
    const renderKey = JSON.stringify([state.transition?.id, state.toolLevelId, state.F_lower, state.F_upper, state.pol,
      state.selectedChannel && channelKey(state.selectedChannel), state.selectionIssue, calculationInputKey(inputs)]);
    if (lastRenderKey === renderKey) return;
    lastRenderKey = renderKey;
    const transition = getTransitionRecord(state.transition?.id);
    if (toolTransitionUnavailable(state)) {
      result.innerHTML = renderToolSelectionStatus(state);
      scans.innerHTML = '<p>选择可用跃迁后显示扫描。</p>';
      record = {snapshot:[], citations:[]};
      return;
    }
    const {upperLevelId, lowerLevelId} = transition;
    const levelId = state.toolLevelId ?? upperLevelId;
    const level = getLevelRecord(levelId);
    const upper = getLifetimeData(upperLevelId, transition.id);
    const data = levelId === upperLevelId ? upper : getLifetimeData(levelId);
    const field = data?.transitionId && createFieldView(data.transitionId, 'lifetime_ns');
    const rates = data?.rates;
    const isRydberg = !upper;
    const selection = rabiChannelSelection(state);
    const {channel} = selection;
    const gamma = upper?.rates?.gamma;
    const beta = upper?.branches.find(branch => branch.lowerLevelId === lowerLevelId)?.value;
    const I_sat = saturationIntensity(gamma, channel?.matEl);
    const delta = calculationInputValue(detuning), s = calculationInputValue(saturation);
    const inputsValid = validCalculationInput(detuning, delta) && validCalculationInput(saturation, s);
    const scatter = inputsValid && I_sat !== null ? scatteringRate(gamma, delta * 1000, s) : null;
    const unavailable = isRydberg ? '里德堡态寿命尚未收录' : !gamma ? '上能级寿命未收录' : '';
    const status = unavailable ? `<p data-tool-selection-status="missing-data">${unavailable}。</p>`
      : !channel ? renderToolSelectionStatus(state) : !inputsValid ? '<p>请输入有效的失谐和饱和参数。</p>' : '';
    const rateValue = withUnit(scatter, 's⁻¹');
    const intensityValue = withUnit(I_sat, 'W/m²');
    const levelEmpty = data?.decay?.status === 'not-applicable' ? '不适用（电子基态）' : '未收录';
    const lifeValue = field ? `${field.valueText}${data.lifetime.uncertainty === null ? '' : `（不确定度 ${field.uncertainty}）`}` : levelEmpty;
    const width = rates ? formatFrequency(rates.linewidthHz) : levelEmpty;
    const upperField = upper?.transitionId && createFieldView(upper.transitionId, 'lifetime_ns');
    const dipole = channel && createDipoleFieldView(transition.id, channel.Fp);
    const reopened = new Set([...result.querySelectorAll('details[open]')].map(item => item.dataset.sourceScope));
    result.innerHTML = `<div class="tool-key-result"><span>${esc(state.transition.id)} · 稳态散射率 R</span>
      <strong data-scattering-rate="${scatter ?? ''}">${scatter === null ? '—' : rateValue}</strong></div>
      ${status}
      <p>饱和强度 I<sub>sat</sub> <strong data-saturation-intensity="${I_sat ?? ''}">${I_sat === null ? '—' : intensityValue}</strong></p>
      <p>${Number.isFinite(beta) ? `回到所选下能级的 β = ${num(beta, 9)}（电子能级分支）` : '回到下能级的分支比未收录，返回支路 A 未收录'}。</p>
      ${gamma ? '<p data-scattering-assumption>闭合二能级假设：上能级只回到所选下能级。二能级近似，未计入衰减到其他能级的泄漏。</p>' : ''}
      ${dipole && upperField ? `<details class="calculation-source" data-source-scope="scattering"><summary>散射率和饱和强度的输入来源</summary>
        <p>|d<sub>eff</sub>| = ${withUnit(Math.abs(channel.matEl), 'ea₀')} · ${esc(dipole.sourceTitle)} · ${esc(dipole.locator)}。
        ${dipole.url ? `<a href="${esc(dipole.url)}" target="_blank" rel="noopener noreferrer">查看偶极来源</a>` : ''}</p>
        <p>跃迁上能级 τ = ${esc(upperField.valueText)} · ${esc(upperField.sourceTitle)} · ${esc(upperField.locator)}。
        ${upperField.url ? `<a href="${esc(upperField.url)}" target="_blank" rel="noopener noreferrer">查看寿命来源</a>` : ''}</p></details>` : ''}
      <section class="calculation-level" aria-label="寿命与分支比结果">
        <h4>能级 ${esc(level?.attributes.term ?? state.transition.upper)}</h4>
        <dl class="tool-decay-metrics"><div><dt>总寿命 τ</dt><dd data-lifetime-ns="${data?.lifetime?.value ?? ''}">${esc(lifeValue)}</dd></div>
          <div><dt>总衰减率 Γ</dt><dd data-total-rate="${rates?.gamma ?? ''}">${rates ? withUnit(rates.gamma, 's⁻¹') : levelEmpty}</dd></div>
          <div><dt>自然线宽 Γ/2π</dt><dd data-linewidth-hz="${rates?.linewidthHz ?? ''}">${width}</dd></div></dl>
        ${field ? `<p>${esc(field.kind)}${data.lifetime.conditions?.sourceEvidenceType?.includes('statistical') ? ' · 按简并度统计平均的总衰减率，未按 F 分辨' : ''}</p>` : ''}
        ${branchTable(data, levelId === upperLevelId ? lowerLevelId : null)}${lifetimeSources(data, field)}
      </section>`;
    for (const details of result.querySelectorAll('details')) details.open = reopened.has(details.dataset.sourceScope);
    if (scatter === null) scans.innerHTML = '<p>得到有效散射率后显示扫描。</p>';
    else {
      const span = Math.max(3 * upper.rates.linewidthHz * Math.sqrt(1 + s) / 1000, 1.15 * Math.abs(delta));
      const plots = [
        {title:'散射率随失谐变化', xLabel:'失谐 Δ/2π（kHz）', min:-span, max:span, x:delta, series:[{label:`s = ${num(s)}`, at:x => scatteringRate(gamma, x * 1000, s)}]},
        {title:'散射率随饱和参数变化', xLabel:'饱和参数 s（无量纲）', min:0, max:Math.max(5, 1.15 * s), x:s,
          series:[{label:`Δ/2π = ${num(delta)} kHz`, at:x => scatteringRate(gamma, delta * 1000, x)}]},
      ];
      scans.innerHTML = plots.map(plot => renderCalculationScan({...plot, yLabel:'散射率 R（s⁻¹）', yUnit:'s⁻¹'})).join('');
    }
    const lifeCitations = [field, upperField].filter(Boolean).map(q => `${q.sourceTitle} · ${q.locator} · ${q.publication ?? ''}`);
    const branchCitations = [...(data?.branches ?? []), ...(levelId === upperLevelId ? [] : upper?.branches ?? [])]
      .flatMap(branch => branch.sourceIds.map(id => {
        const source = getDecaySource(id);
        return `${branch.label} · ${branch.sourceLocator} · ${source.title} · DOI ${source.doi}`;
      }));
    record = {
      snapshot:[{label:`${level?.attributes.term ?? state.transition.upper} 总寿命 τ`,value:lifeValue},
        {label:'总衰减率 Γ',value:rates ? withUnit(rates.gamma,'s⁻¹') : levelEmpty}, {label:'自然线宽',value:width},
        {label:'饱和强度',value:intensityValue}, {label:'稳态散射率',value:rateValue},
        {label:'回到所选下能级的 β',value:num(beta, 9)},
        ...(gamma ? [{label:'稳态散射率假设',value:'闭合二能级；上能级只回到所选下能级，未计入泄漏。'}] : []),
        ...data?.branches.map(branch => ({label:`${branch.label} · β / A`, value:`${num(branch.value, 9)} / ${withUnit(branch.rate,'s⁻¹')}`})) ?? []],
      citations:[...new Set([...lifeCitations, ...branchCitations, ...(dipole ? [`${dipole.sourceTitle} · ${dipole.locator} · ${dipole.publication ?? ''}`] : [])])],
    };
  }
  calculator.onChange(render);
  for (const input of [detuning, saturation]) input.addEventListener('input', () => render());
  return initCalculationToolRecords({host, calculator, tool:'lifetime', versions:{...versions, decayVersion:DECAY_VERSION, formulaVersion:LIFETIME_FORMULA_VERSION},
    inputs:[detuning, saturation], render, getResult:() => record});
}
