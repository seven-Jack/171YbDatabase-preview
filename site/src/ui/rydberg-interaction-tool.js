import { evaluateRydbergInteraction } from '../physics/rydberg-interaction.js';
import { initCalculationToolRecords } from './calculation-tool-records.js';
import { toolNumber } from './calculation-scan.js';
import { renderRydbergInteractionScan } from './rydberg-interaction-scan.js';
import { escapeHTML as esc } from './source-panel.js';

const warnings = {
  invalid: '此距离下 C₆/R⁶ 近似不适用',
  caution: '此距离低于 1.5 R_c，请谨慎使用 C₆/R⁶ 近似',
};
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

function provenance(row, tiers) {
  return `<details class="calculation-level rydberg-provenance">
    <summary>来源与截断参数</summary>
    <p>计算日期 ${esc(row.calculationDate)} · RydCalc 提交 <code>${esc(row.rydcalcCommit)}</code></p>
    <p>MQDT 模型 ${esc(row.model)}。有效主量子数 ν 的参考阈值为离子芯 F<sub>c</sub> = 1。</p>
    <p>角向截断（三档共用）${esc(tiers[0].angular)}。</p>
    <div class="table-scroll" role="region" tabindex="0" aria-label="三档截断和系数">
      <table><thead><tr><th scope="col">Δν 半宽</th><th scope="col">对态能窗半宽（GHz）</th><th scope="col">C₆/h（GHz·µm⁶）</th></tr></thead>
        <tbody>${tiers.map(({ nu, window, c6 }) => `<tr><td>±${nu}</td><td>±${window}</td><td>${toolNumber(c6, 10)}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p>采用最宽档。相对变化为三档极差除以最宽档 |C₆|，阈值为 1×10⁻⁴。物理不确定度尚未评估。</p>
  </details>`;
}

function warningLine(kind, level) {
  return level ? `<dd class="rydberg-warning" data-rydberg-warning="${kind}" data-warning-level="${level}">${warnings[level]}</dd>` : '';
}

export function initRydbergInteractionTool({ calculator, versions, selectionId }) {
  const host = document.getElementById('secRydbergInteraction');
  const inputs = [...host.querySelectorAll('[data-parameter]')];
  const [distanceInput, rabiInput] = inputs;
  const result = host.querySelector('[data-tool-result]');
  const chart = host.querySelector('[data-rydberg-scan]');
  const missingPotential = host.querySelector('[data-pair-potential-missing]');
  let data, loading, loadFailed, record, renderKey;

  function render(state = calculator.getState()) {
    const id = selectionId(state);
    const key = JSON.stringify([id, ...inputs.map(input => [input.value, input.validity.badInput]), Boolean(data), Boolean(loadFailed)]);
    if (key === renderKey) return;
    renderKey = key;
    const distance = distanceInput.validity.valid ? distanceInput.valueAsNumber : NaN;
    const rabi = rabiInput.validity.valid ? rabiInput.valueAsNumber : NaN;
    const parameters = [
      { label: '原子间距 R', value: quantity(distance, 'µm') },
      { label: 'Rabi 频率 Ω/2π', value: quantity(rabi, 'MHz') },
    ];
    const row = data?.getRydbergC6(id);
    const potential = data?.getRydbergPairPotential(id);
    missingPotential.hidden = Boolean(potential);
    if (!row) {
      chart.innerHTML = '';
      if (!data && id?.startsWith('NS-')) {
        record = null;
        result.innerHTML = loadFailed
          ? '<p>RydCalc 数据暂时无法读取，请刷新页面后重试。</p>'
          : '<p>正在读取 RydCalc 数据…</p>';
        loading ??= import('../data/rydberg-c6.js').then(module => { data = module; }, () => { loadFailed = true; })
          .then(() => render());
        return;
      }
      result.innerHTML = '<p data-rydberg-unavailable><strong>未收录</strong>。现有数据覆盖 n = 50–80 的 nS 同态拉伸对。</p>';
      record = { snapshot: [...parameters, { label: 'C₆/h', value: '未收录' }], citations: [] };
      return;
    }

    const evaluated = evaluateRydbergInteraction(row, distance, rabi);
    const { shiftMHz, blockadeUm, distanceWarning, blockadeWarning } = evaluated;
    const f = fraction(row.Fp);
    const c6 = quantity(row.c6_GHz_um6, 'GHz·µm⁶', 12);
    const shift = shiftMHz === null ? '—' : Number.isFinite(shiftMHz) ? quantity(shiftMHz, 'MHz') : '超出数值范围';
    const blockade = quantity(blockadeUm, 'µm');
    const rc = quantity(row.rc_um, 'µm');
    const detuning = quantity(row.closestForsterChannel.delta_GHz * 1000, 'MHz');
    const pair = pairLabels(row);
    const convergence = `${row.convergenceFlag ? '收敛不佳' : '通过截断收敛检查'} · 相对变化 ${toolNumber(row.relativeChange)}`;
    const tiers = cutoffs(row);
    const detailsOpen = result.querySelector('details')?.open;
    result.innerHTML = `<p>${esc(row.evidenceStatus)} · ${row.n}S，F = ${f}，m<sub>F</sub> = +${f}（每个原子）</p>
      <div class="tool-key-result"><span>范德瓦耳斯系数 C₆/h</span><strong data-rydberg-c6="${row.c6_GHz_um6}">${c6}</strong></div>
      <dl class="tool-decay-metrics rydberg-metrics">
        <div><dt>C₆/R⁶ 近似频移 V(R)/h</dt><dd data-rydberg-shift="${shiftMHz ?? ''}">${shift}</dd>
          ${warningLine('distance', distanceWarning)}</div>
        <div><dt>阻塞半径 R<sub>b</sub></dt><dd data-rydberg-blockade="${blockadeUm ?? ''}">${blockade}</dd>
          ${warningLine('blockade', blockadeWarning)}</div>
        <div><dt>适用距离尺度 R<sub>c</sub></dt><dd data-rydberg-rc="${row.rc_um}">${rc}</dd></div>
      </dl>
      <p>V(R) = C₆/R⁶ · R<sub>b</sub> = (|C₆/h| / (Ω/2π))<sup>1/6</sup>。</p>
      <p data-rydberg-validity>${row.Fp === 1.5
        ? 'R<sub>c</sub> 只是下限估计。73S F=3/2 实算表明，偏差在约 1.4 R<sub>c</sub> 处已超过 10%。'
        : 'R<sub>c</sub> 由最近耦合通道估计。F = 1/2 的对态尚未做对角化验证。'}</p>
      ${distanceInput.validity.valid && rabiInput.validity.valid ? '' : '<p class="rydberg-warning">请输入大于零的有效距离或 Rabi 频率。</p>'}
      <div class="calculation-level">
        <strong>最近 Förster 通道</strong>
        <p data-rydberg-forster>${esc(pair.join(' ＋ '))}</p>
        <p>失谐 Δ = (E<sub>PP</sub> − E<sub>SS</sub>)/h = <strong data-rydberg-detuning>${detuning}</strong></p>
        <p data-rydberg-convergence class="${row.convergenceFlag ? 'rydberg-warning' : ''}">${convergence}</p>
      </div>${provenance(row, tiers)}`;
    if (detailsOpen) result.querySelector('details').open = true;
    chart.innerHTML = renderRydbergInteractionScan(row, distance, blockadeUm, potential);
    const source = `${data.RYDBERG_C6_DATASET} · ${row.id} · ${row.evidenceStatus}`;
    const model = `${row.model} · RydCalc ${row.rydcalcCommit} · ${row.calculationDate}`;
    const truncations = tiers.map(tier => `Δν ±${tier.nu} · 对态能窗 ±${tier.window} GHz · ${tier.angular} · C₆/h ${quantity(tier.c6, 'GHz·µm⁶', 12)}`);
    const pairSource = potential && `${potential.stateId} 对态势能 · ${potential.model} · RydCalc ${potential.rydcalcCommit} · ${potential.calculationDate}`;
    const pairSample = potential?.tierComparisons.find(point => point.R_um === 5);
    record = {
      snapshot: [...parameters,
        { label: '对态', value: `${row.n}S，F = ${f}，mF = +${f}（每个原子）` },
        { label: 'C₆/h', value: c6 },
        { label: 'V(R)/h（C₆/R⁶）', value: distanceWarning ? `${shift} · ${warnings[distanceWarning]}` : shift },
        { label: '阻塞半径 R_b', value: blockadeWarning ? `${blockade} · ${warnings[blockadeWarning]}` : blockade },
        { label: '适用距离 R_c', value: rc },
        { label: '最近 Förster 通道', value: `${pair.join(' ＋ ')} · Δ = ${detuning}` },
        { label: '截断收敛', value: convergence },
        { label: '来源', value: source }, { label: '模型与日期', value: model },
        ...truncations.map((value, index) => ({ label: `截断 ${index + 1}`, value })),
        ...(pairSample ? [
          { label: '对态势能来源', value: pairSource },
          { label: '对角化 V(5 µm)/h', value: quantity(pairSample.fineV_over_h_MHz, 'MHz') },
        ] : []),
      ],
      citations: [source, model, row.sourceStateId, ...truncations, ...(pairSource ? [pairSource] : [])],
    };
  }

  calculator.onChange(render);
  for (const input of inputs) input.addEventListener('input', () => render());
  return initCalculationToolRecords({
    host, calculator, tool: 'rydberg-interaction', versions: { ...versions, formulaVersion: '1.0.0' },
    inputs, render, getResult() {
      if (!record) throw Error('请在 RydCalc 数据加载后保存当前设置。');
      return record;
    },
  });
}
