import { rydbergC6Metadata, rydbergC6Rows } from '../data/generated-rydberg-c6.js';
import { getRydbergPairPotential } from '../data/rydberg-c6.js';
import { rydbergFLabel } from '../data/rydberg-series.js';
import { toolNumber as number } from './calculation-scan.js';
import { escapeHTML as esc } from './source-panel.js';

const rowsById = new Map(rydbergC6Rows.map(row => [row.id, row]));
const title = ({n, Fp}) => `${n}S · F = ${rydbergFLabel(Fp)}`;
const table = (label, headers, rows) => `<div class="docs-table-wrap query-table-scroll" tabindex="0" role="region" aria-label="${label}">
  <table class="docs-table"><thead><tr>${headers.map(text => `<th scope="col">${text}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
const numberCell = (value, digits) => `<td class="query-number" data-value="${value ?? ''}">${number(value, digits)}</td>`;

function pairPotential(id, tier) {
  const curve = getRydbergPairPotential(id, tier);
  if (!curve) return '<p>当前分支的对态势能未收录。</p>';
  const {cutoff, tenPercentDeviationCrossing: crossing} = curve;
  const source = tier === 'extended' ? '73s-f32-full-grid.json' : 'rydberg-pair-potentials-f32-fine.json';
  return `<h4>对态势能</h4>
    <p>${esc(curve.model)}；偶宇称、交换对称，M = ${cutoff.totalM}。截断半宽 Δν = ${cutoff.deltaNuFc1}，对态能窗 ${cutoff.pairWindowGHz} GHz，L ≤ ${cutoff.maximumL}。</p>
    <p>${crossing ? `R₁₀% = <strong data-query-r10="${crossing.linearEstimate_um}">${number(crossing.linearEstimate_um, 9)} µm</strong>（${crossing.bracket_um.map(value => number(value)).join('–')} µm 内线性插值）。` :
      `网格内未括住 10% 偏差交点，外端相对偏差 ${number(curve.outerRelativeDeviation * 100, 4)}%。`} 物理不确定度未评估。</p>
    <p class="docs-source-note">${esc(curve.evidenceStatus)} · ${esc(curve.calculationDate)} · <code>${esc(source)}</code> · <code>${esc(curve.sourceStateId)}</code> · RydCalc <code>${esc(curve.rydcalcCommit)}</code></p>
    <details class="docs-detail"><summary>查看采样网格（${curve.points.length} 点）</summary>${table('对态势能采样网格',
      ['R（µm）', 'V/h（MHz）', '裸态权重', '与外侧相邻点的重叠'],
      curve.points.map(point => `<tr>${numberCell(point.R_um)}${numberCell(point.V_over_h_MHz, 9)}${numberCell(point.targetOverlap)}${Number.isFinite(point.overlapWithPreviousR)?numberCell(point.overlapWithPreviousR):'<td>不适用</td>'}</tr>`).join(''))}</details>`;
}

export function renderInteractionCatalog(host) {
  const status = host.querySelector('#interactionCatalogStatus');
  const results = host.querySelector('#interactionCatalogResults');
  const form = document.createElement('div');
  form.className = 'query-controls';
  form.innerHTML = `<label>原子对<select id="queryInteractionState">${rydbergC6Rows.map(row =>
    `<option value="${esc(row.id)}">${esc(title(row))}</option>`).join('')}</select></label>
    <label hidden>势能网格<select id="queryInteractionTier"><option value="fine">细档</option><option value="extended">扩展档</option></select></label>`;
  results.before(form);
  const select = form.querySelector('#queryInteractionState');
  const tier = form.querySelector('#queryInteractionTier');
  const detail = document.createElement('section');
  detail.className = 'docs-detail';
  results.before(detail);
  function render() {
    const row = rowsById.get(select.value);
    tier.parentElement.hidden = row.id !== 'NS-73-F32';
    detail.innerHTML = `<h4>${esc(title(row))}</h4>
      <p><strong data-query-c6="${row.c6_GHz_um6}">C₆/h = ${number(row.c6_GHz_um6, 6)} GHz·µm⁶</strong> · R<sub>c</sub> = ${number(row.rc_um)} µm · 最邻近耦合通道失谐 ${number(row.closestForsterChannel.delta_GHz)} GHz</p>
      <p>${esc(row.distanceValidity)} 物理不确定度未评估。</p>
      <p class="docs-source-note">${esc(row.evidenceStatus)} · ${esc(row.calculationDate)} · <code>${esc(rydbergC6Metadata.sourceId)}</code> · <code>${esc(row.sourceStateId)}</code> · RydCalc <code>${esc(row.rydcalcCommit)}</code></p>
      <details class="docs-detail"><summary>查看 C₆ 截断与收敛</summary>
        <p>${esc(row.model)}。ν 采用离子芯 F<sub>c</sub> = 1 参考阈值，原子均取 m<sub>F</sub> = +${rydbergFLabel(row.Fp)}。表中采用最宽档。</p>
        ${table('C₆ 截断与收敛', ['Δν 半宽', '对态能窗半宽（GHz）', '基底维数', 'C₆/h（GHz·µm⁶）'],
          row.cutoffs.map(({parameters, basisSize, c6_GHz_um6}) => `<tr>${numberCell(parameters.delta_nu_fc1)}${numberCell(parameters.pair_window_ghz)}${numberCell(basisSize)}${numberCell(c6_GHz_um6, 10)}</tr>`).join(''))}
        <p>三档极差除以最宽档 |C₆| 为 ${number(row.relativeChange, 4)}，阈值为 ${number(row.convergenceThreshold)}。${row.convergenceFlag ? '超过收敛阈值。' : '通过数值收敛阈值。'}</p>
      </details>
      ${pairPotential(row.id, tier.parentElement.hidden ? 'fine' : tier.value)}
      <div class="query-controls">
        <button type="button" data-query-transition="${esc(row.id)}" data-query-tool="secRydbergInteraction">在计算工具中打开</button>
        <button type="button" data-query-transition="${esc(row.id)}">在原子图谱中定位</button>
      </div>`;
  }
  select.value = 'NS-65-F32';
  select.addEventListener('change', render);
  tier.addEventListener('change', render);
  const catalog = document.createElement('details');
  catalog.className = 'docs-detail';
  catalog.innerHTML = `<summary>查看全部 ${rydbergC6Rows.length} 条 C₆ 记录</summary>`;
  catalog.addEventListener('toggle', () => {
    if (!catalog.open || catalog.querySelector('table')) return;
    catalog.insertAdjacentHTML('beforeend', table('RydCalc 逐态 C₆ 记录',
      ['原子对', 'C₆/h（GHz·µm⁶）', 'R<sub>c</sub>（µm）', '截断相对变化', '数值收敛'],
      rydbergC6Rows.map(row => `<tr data-query-c6-id="${esc(row.id)}"><th scope="row">${esc(title(row))}</th>${numberCell(row.c6_GHz_um6, 6)}${numberCell(row.rc_um)}${numberCell(row.relativeChange, 4)}<td>${row.convergenceFlag ? '超过阈值' : '通过'}</td></tr>`).join('')));
  });
  results.append(catalog);
  status.textContent = `${rydbergC6Rows.length} 条 C₆ 记录。¹⁷¹Yb 同态拉伸对，B = 0、E = 0、θ = 0。ΔE/h = (C₆/h)/R⁶，负值对应吸引。`;
  render();
  host.setAttribute('aria-busy', 'false');
}
