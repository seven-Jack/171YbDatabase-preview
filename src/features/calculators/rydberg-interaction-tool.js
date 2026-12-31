import { evaluateRydbergInteraction, evaluateRydbergPairPotential } from '../../physics/rydberg-interaction.js';
import { channelKey } from '../../physics/angular.js';
import { calculationInputKey, calculationInputValue, restoreCalculationInput, showCalculationFeedback, validCalculationInput } from './calculation-input.js';
import { announceCalculationResult, initCalculationToolRecords } from './calculation-tool-records.js';
import { signedToolNumber, toolNumber } from './calculation-scan.js';
import { renderRydbergInteractionScan } from './rydberg-interaction-scan.js';
import { escapeHTML as esc } from '../references/source-panel.js';
import { getDipoleQuantity } from '../../catalog/catalog.js';
import { isZeroField } from '../references/record-adoption.js';
import { renderToolSelectionStatus, toolTransitionUnavailable } from '../workspace/selection-context.js';

const deviationWarning = 'C₆/R⁶ 偏差超过 10%，请以对态势能曲线为准';
const fraction = value => `${value < 0 ? '−' : ''}${Math.abs(value * 2)}/2`;
const quantity = (value, unit, digits) => Number.isFinite(value) ? `${toolNumber(value, digits)} ${unit}` : '—';

function pairLabels(row) {
  return row.closestForsterChannel.pair.map(({ l, f, mf, nu_fc1: nu }) =>
    `${l === 1 ? 'P' : `ℓ = ${l}`} · ν = ${toolNumber(nu, 8)} · F = ${fraction(f)} · mF = ${mf > 0 ? '+' : ''}${fraction(mf)}`);
}

function cutoffs(row) {
  return row.cutoffs.map(({ parameters: p, c6_GHz_um6: c6 }) => ({
    nu: p.delta_nu_fc1, window: p.pair_window_ghz, c6,
    angular: `ℓ = ${p.l} · |ΔF| ≤ ${p.delta_f_max} · |ΔmF| ≤ ${p.delta_m_per_atom_max} · ΔM = ${p.delta_total_m}`,
  }));
}

function provenance(row, tiers, pairSources) {
  return `<details class="calculation-level rydberg-provenance">
    <summary>RydCalc 来源、网格与截断参数</summary>
    <p>计算日期 ${esc(row.calculationDate)} · RydCalc 提交 <code>${esc(row.rydcalcCommit)}</code></p>
    <p>MQDT 模型 ${esc(row.model)}。有效主量子数 ν 的参考阈值为离子芯 F<sub>c</sub> = 1。</p>
    <p>角向截断（三档共用）${esc(tiers[0].angular)}。</p>
    <div class="table-scroll" role="region" tabindex="0" aria-label="三档截断和系数">
      <table><thead><tr><th scope="col">Δν 半宽</th><th scope="col">对态能窗半宽（GHz）</th><th scope="col">C₆/h（GHz·µm⁶）</th></tr></thead>
        <tbody>${tiers.map(({ nu, window, c6 }) => `<tr><td>±${nu}</td><td>±${window}</td><td>${toolNumber(c6, 10)}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p>采用最宽档。相对变化为三档极差除以最宽档 |C₆|，阈值为 1×10⁻⁴。物理不确定度尚未评估。</p>
    <p><a href="#pageInteraction" data-selection-link>查看数据库相互作用记录</a></p>
    ${pairSources.length ? `<h4>对态势能来源</h4>
      <dl class="rydberg-source-fields">${pairSources.map(({ label, value }) =>
        `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}
  </details>`;
}

function potentialSources(potential, tierLabel) {
  if (!potential) return [];
  const { cutoff, pairCounts } = potential;
  return [
    { label: '对角化网格', value: tierLabel },
    { label: 'RydCalc 提交', value: potential.rydcalcCommit },
    { label: '通道', value: `${Object.keys(pairCounts).join('、')}（偶宇称、交换对称、M = ${cutoff.totalM}）` },
    { label: '截断参数', value: `Δν 半宽 ±${cutoff.deltaNuFc1} · 对态能窗半宽 ±${cutoff.pairWindowGHz} GHz · L ≤ ${cutoff.maximumL}` },
    { label: '计算日期', value: potential.calculationDate },
    { label: '证据状态', value: potential.evidenceStatus },
  ];
}

function warningText(level, potential) {
  if (level === 'outside-grid') return '超出对态势能网格，未与对角化结果比较';
  if (potential) return level === 'invalid' ? '此距离低于 R_c，近似失效。' : deviationWarning;
  return '此距离下 C₆/R⁶ 近似不适用';
}

function warningLine(kind, level, potential) {
  return level ? `<dd class="rydberg-warning" data-rydberg-warning="${kind}" data-warning-level="${level}">${warningText(level, potential)}</dd>` : '';
}

export function initRydbergInteractionTool({ calculator, versions, selectionId }) {
  const host = document.getElementById('secRydbergInteraction');
  const inputs = [...host.querySelectorAll('[data-parameter]:not([data-unit-for])')];
  const [distanceInput, rabiInput, tierInput] = inputs;
  const tierControl = host.querySelector('[data-rydberg-tier-control]');
  const result = host.querySelector('[data-tool-result]');
  const chart = host.querySelector('[data-rydberg-scan]');
  const missingPotential = host.querySelector('[data-pair-potential-missing]');
  const useRabi = host.querySelector('#rydbergUseRabi');
  const transferStatus = host.querySelector('#rydbergRabiTransferStatus');
  const feedback = host.querySelector('#rydbergInputFeedback');
  let data, loading, loadFailed, record, renderKey, transferKey;

  function render(state = calculator.getState()) {
    const id = selectionId(state);
    const nextTransferKey = JSON.stringify([state.transition?.id, id, state.selectedChannel && channelKey(state.selectedChannel),
      state.selectionIssue, state.inputStatus, state.rabiWorkpoint?.fR, calculationInputKey([rabiInput, tierInput])]);
    if (nextTransferKey !== transferKey) {
      transferStatus.hidden = true;
      transferKey = nextTransferKey;
    }
    const key = JSON.stringify([id, state.transition?.id, state.selectionIssue, calculationInputKey(inputs), Boolean(data), Boolean(loadFailed)]);
    if (key === renderKey) return;
    renderKey = key;
    const distanceValue = calculationInputValue(distanceInput);
    const rabiValue = calculationInputValue(rabiInput);
    const optionalRabi = rabiInput.value === '' && !rabiInput.validity.badInput;
    const distanceValid = validCalculationInput(distanceInput, distanceValue);
    const rabiValid = validCalculationInput(rabiInput, optionalRabi ? null : rabiValue);
    showCalculationFeedback(feedback, [
      [distanceInput, distanceValid ? '' : '原子间距须为可表示的正数。'],
      [rabiInput, rabiValid ? '' : 'Rabi 频率须为可表示的正数，也可留空。'],
    ]);
    const distance = distanceValid ? distanceValue : NaN;
    const rabi = rabiValid ? rabiValue : NaN;
    const parameters = [
      { label: '原子间距 R', value: quantity(distance, 'µm') },
      { label: 'Rabi 频率 Ω/2π', value: quantity(rabi, 'MHz') },
    ];
    if (toolTransitionUnavailable(state)) {
      tierControl.hidden = missingPotential.hidden = true;
      tierInput.disabled = true;
      result.innerHTML = renderToolSelectionStatus(state);
      chart.innerHTML = '<p>选择可用跃迁后显示扫描。</p>';
      record = null;
      return;
    }
    const row = data?.getRydbergC6(id);
    tierControl.hidden = tierInput.disabled = id !== 'NS-73-F32';
    const tier = tierControl.hidden ? 'fine' : tierInput.value;
    const tierLabel = tier === 'extended' ? '扩展档' : '细档';
    const potential = data?.getRydbergPairPotential(id, tier);
    missingPotential.hidden = Boolean(potential) || !id?.startsWith('NS-');
    if (!row) {
      chart.innerHTML = '<p>有可用的相互作用数据时显示扫描。</p>';
      if (!data && id?.startsWith('NS-')) {
        record = null;
        result.innerHTML = loadFailed
          ? '<p data-tool-selection-status="missing-data">RydCalc 数据暂时无法读取，请刷新页面后重试。</p>'
          : '<p data-tool-selection-status="loading">正在读取 RydCalc 数据…</p>';
        loading ??= import('../../catalog/rydberg-c6.js').then(module => { data = module; }, () => { loadFailed = true; })
          .then(() => { render(); announceCalculationResult(host); });
        return;
      }
      const isNS = id?.startsWith('NS-');
      const status = isNS ? '未收录' : '不适用';
      result.innerHTML = `<p data-rydberg-unavailable data-tool-selection-status="${isNS ? 'missing-data' : 'unsupported'}"><strong>${status}</strong>。现有数据覆盖 n = 50–80 的 nS 同态拉伸对。</p>`;
      record = { snapshot: [...parameters, { label: 'C₆/h', value: status }], citations: [] };
      return;
    }

    const evaluated = evaluateRydbergInteraction(row, distance, rabi, potential);
    const { shiftMHz, shiftOutOfRange, blockadeUm, distanceWarning, blockadeWarning } = evaluated;
    const pairResult = potential && evaluateRydbergPairPotential(potential, distance, rabi);
    const sample = pairResult?.sample;
    const pairShift = sample ? `${signedToolNumber(sample.shiftMHz)} MHz` : '—';
    const sampleLabel = sample ? (sample.interpolated ? '线性插值' : '计算网格点') : '';
    const rMin = potential?.points[0].R_um;
    const rMax = potential?.points.at(-1).R_um;
    const pairBlockadeUm = pairResult?.blockadeUm;
    const pairBlockade = quantity(pairBlockadeUm, 'µm');
    const r10 = potential?.tenPercentDeviationCrossing?.linearEstimate_um;
    const specialValidity = potential && r10 === undefined
      ? `到 ${rMax} µm 仍偏差 ${(potential.outerRelativeDeviation * 100).toFixed(1)}%，C₆ 近似在整个范围内不可靠`
      : '';
    const f = fraction(row.Fp);
    const c6 = quantity(row.c6_GHz_um6, 'GHz·µm⁶', 12);
    const shift = shiftOutOfRange ? '超出数值范围' : Number.isFinite(shiftMHz) ? `${signedToolNumber(shiftMHz)} MHz` : '—';
    const blockade = quantity(blockadeUm, 'µm');
    const rc = quantity(row.rc_um, 'µm');
    const detuning = quantity(row.closestForsterChannel.delta_GHz * 1000, 'MHz');
    const pair = pairLabels(row);
    const convergence = `${row.convergenceFlag ? '收敛不佳' : '通过截断收敛检查'} · 相对变化 ${toolNumber(row.relativeChange)}`;
    const tiers = cutoffs(row);
    const pairSources = potentialSources(potential, tierLabel);
    const exactOpen = result.querySelector('[data-rydberg-exact]')?.open;
    const detailsOpen = result.querySelector('.rydberg-provenance')?.open;
    result.innerHTML = `<div class="tool-key-result"><span>范德瓦耳斯系数 C₆/h</span><strong data-rydberg-c6="${row.c6_GHz_um6}">${c6}</strong></div>
      <p class="tool-working-condition">${row.n}S，F = ${f}，m<sub>F</sub> = +${f}（每个原子）${distanceValid ? ` · R = ${quantity(distance, 'µm', 9)}` : ''}</p>
      <p>${esc(row.evidenceStatus)} · ${esc(row.id)}</p>
      ${state.transition.id === 'R2' ? `<p>相互作用采用独立归档的 <strong>${esc(row.id)}</strong>。旧 R2 的 Rabi 频率不可直接带入。</p>` : ''}
      <dl class="tool-decay-metrics rydberg-metrics"${potential ? ' data-pair-metrics' : ''}>
        <div><dt>频移 V(R)/h · C₆/R⁶ 近似</dt><dd data-rydberg-shift="${shiftMHz ?? ''}">${shift}</dd>
          ${warningLine('distance', distanceWarning, potential)}</div>
        ${potential ? `<div><dt>频移 V(R)/h · 对角化</dt>
          <dd data-rydberg-pair-shift="${sample?.shiftMHz ?? ''}">${pairShift}</dd>
          <dd data-rydberg-pair-sample>${sampleLabel || (Number.isFinite(distance) ? `计算网格为 ${rMin}–${rMax} µm` : '')}</dd>
          ${sample?.mixed ? '<dd class="rydberg-warning" data-rydberg-mixing>此处有态混合或避免交叉</dd>' : ''}
          ${sample?.branchChange ? '<dd>两端本征态的平方重叠低于 0.5，插值仅供参考。</dd>' : ''}</div>` : ''}
        <div><dt>阻塞半径 R<sub>b</sub> · C₆/R⁶ 近似</dt><dd data-rydberg-blockade="${blockadeUm ?? ''}">${blockade}</dd>
          ${optionalRabi ? '<dd>填写 Rabi 频率后计算</dd>' : ''}
          ${warningLine('blockade', blockadeWarning, potential)}</div>
        ${potential ? `<div><dt>阻塞半径 R<sub>b</sub> · 对角化</dt>
          <dd data-rydberg-pair-blockade="${pairBlockadeUm ?? ''}">${pairBlockade}</dd>
          <dd>${pairBlockadeUm !== null && pairBlockadeUm !== undefined ? '网格内最外侧交点' : optionalRabi ? '填写 Rabi 频率后计算'
            : rabiValid ? '网格内无连续交点' : '请输入有效的 Rabi 频率'}</dd></div>` : ''}
        <div><dt>距离尺度 R<sub>c</sub></dt><dd data-rydberg-rc="${row.rc_um}">${rc}</dd></div>
        ${potential ? `<div><dt>偏差 10% 的距离 R<sub>10%</sub></dt><dd data-rydberg-r10="${r10 ?? ''}">${quantity(r10, 'µm', 4)}</dd>
          <dd>${r10 === undefined ? '网格内未跨过 10%' : `${tierLabel}对角化网格`}</dd></div>` : ''}
      </dl>
      ${specialValidity ? `<p class="rydberg-warning" data-rydberg-validity>${specialValidity}</p>`
        : !potential ? '<p data-rydberg-validity>R<sub>c</sub> 由最近耦合通道估计。F = 1/2 的对态尚未做对角化验证。</p>' : ''}
      <p>阻塞条件为 |V(R<sub>b</sub>)|/h = Ω/2π。${potential ? '对角化结果沿连续曲线段线性求交。' : ''}</p>
      <details class="calculation-source" data-rydberg-exact ${exactOpen ? 'open' : ''}>
        <summary>精确读数与最近 Förster 通道</summary>
        <p>C₆/h = ${row.c6_GHz_um6} GHz·µm⁶。${Number.isFinite(r10) ? `R<sub>10%</sub> = ${r10} µm。` : ''}</p>
        <p data-rydberg-forster>${esc(pair.join(' ＋ '))}</p>
        <p>Förster 失谐 Δ<sub>F</sub>/h = (E<sub>PP</sub> − E<sub>SS</sub>)/h = <strong data-rydberg-detuning>${detuning}</strong></p>
      </details>
      <p data-rydberg-convergence class="${row.convergenceFlag ? 'rydberg-warning' : ''}">${convergence}</p>
      ${provenance(row, tiers, pairSources)}`;
    if (detailsOpen) result.querySelector('.rydberg-provenance').open = true;
    chart.replaceChildren(renderRydbergInteractionScan(row, {
      distance, shiftMHz, pairShiftMHz: sample?.branchChange ? null : sample?.shiftMHz, blockadeUm,
      pairBlockadeUm, pairBlockadeShiftMHz: pairResult?.blockadeShiftMHz, potential, distanceWarning, blockadeWarning,
    }));
    const source = `${data.RYDBERG_C6_DATASET} · ${row.id} · ${row.evidenceStatus}`;
    const model = `${row.model} · RydCalc ${row.rydcalcCommit} · ${row.calculationDate}`;
    const truncations = tiers.map(tier => `Δν ±${tier.nu} · 对态能窗 ±${tier.window} GHz · ${tier.angular} · C₆/h ${quantity(tier.c6, 'GHz·µm⁶', 12)}`);
    record = {
      snapshot: [...parameters,
        { label: '对态', value: `${row.n}S，F = ${f}，mF = +${f}（每个原子）` },
        { label: 'C₆/h', value: c6 },
        { label: 'V(R)/h（C₆/R⁶）', value: distanceWarning ? `${shift} · ${warningText(distanceWarning, potential)}` : shift },
        { label: '阻塞半径 R_b（C₆/R⁶）', value: blockadeWarning ? `${blockade} · ${warningText(blockadeWarning, potential)}` : blockade },
        { label: '距离尺度 R_c', value: rc },
        { label: '最近 Förster 通道', value: `${pair.join(' ＋ ')} · Δ_F/h = ${detuning}` },
        { label: '截断收敛', value: convergence },
        { label: '来源', value: source }, { label: '模型与日期', value: model },
        ...truncations.map((value, index) => ({ label: `截断 ${index + 1}`, value })),
        ...(potential ? [
          { label: 'V(R)/h（对角化）', value: [pairShift, sampleLabel, sample?.mixed ? '此处有态混合或避免交叉' : ''].filter(Boolean).join(' · ') },
          { label: '阻塞半径 R_b（对角化）', value: pairBlockade },
          { label: '偏差 10% 的距离 R_10%', value: specialValidity || `${quantity(r10, 'µm', 4)} · ${tierLabel}` },
          ...pairSources,
        ] : []),
      ],
      citations: [source, model, row.sourceStateId, ...truncations, ...pairSources.map(({ label, value }) => `${label} ${value}`)],
    };
  }

  useRabi.addEventListener('click', async () => {
    const message = text => { transferStatus.textContent = text; transferStatus.hidden = false; };
    const requestedWorkpoint = transferKey;
    await loading;
    if (transferKey !== requestedWorkpoint || host.hidden) return;
    const state = calculator.getState();
    const id = selectionId(state);
    const row = data?.getRydbergC6(id);
    const potential = data?.getRydbergPairPotential(id, tierControl.hidden ? 'fine' : tierInput.value);
    if (toolTransitionUnavailable(state) || !row || state.transition.id !== row.id) {
      message('当前 Rabi 跃迁的末态与归档的 nS 对态不一致。请选择对应的 R017 跃迁。');
      return;
    }
    const channel = state.selectedChannel;
    if (!channel || state.selectionIssue) {
      message('请先在计算对象中选择允许的 mF 通道。');
      return;
    }
    if (channel.Fp !== row.Fp || channel.mp !== row.mF) {
      message(`当前通道的末态磁子态不适用。同态拉伸对要求每个原子取 F′=${fraction(row.Fp)}、mF′=+${fraction(row.mF)}。`);
      return;
    }
    const conditions = getDipoleQuantity(id, channel.Fp)?.conditions;
    if (!isZeroField(conditions) || conditions.n !== row.n || conditions.Fp !== row.Fp ||
        Math.abs(conditions.nu - row.nu) > 1e-9 || !Number.isFinite(conditions.nu) ||
        !isZeroField(row) || row.theta_rad !== 0 ||
        (potential && (potential.sourceStateId !== row.sourceStateId || potential.cutoff.totalM !== 2 * row.mF ||
          potential.cutoff.pairParity !== 'even' || potential.cutoff.exchangeSymmetry !== 'symmetric'))) {
      message('所选末态与对态模型的零场、量子化轴和同态拉伸条件不一致。');
      return;
    }
    const MHz = state.rabiWorkpoint?.fR / 1e6;
    if (state.inputStatus !== 'valid' || !Number.isFinite(MHz) || MHz <= 0) {
      message('请先得到有效且大于零的 Rabi 频率。');
      return;
    }
    if (!validCalculationInput(rabiInput, MHz)) {
      message('当前单位下无法表示该 Rabi 频率。');
      return;
    }
    restoreCalculationInput(rabiInput, MHz);
    rabiInput.dispatchEvent(new Event('input', {bubbles:true}));
    message(`已带入 ${quantity(MHz, 'MHz')}。`);
  });
  return initCalculationToolRecords({
    host, calculator, tool: 'rydberg-interaction', versions: { ...versions, formulaVersion: '1.1.0' },
    inputs, render, getResult() {
      if (!record) throw Error('请在 RydCalc 数据加载后保存当前设置。');
      return record;
    },
  });
}
