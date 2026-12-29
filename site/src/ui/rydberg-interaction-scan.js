import { rydbergCautionDistance } from '../physics/rydberg-interaction.js';
import { toolNumber } from './calculation-scan.js';
import { escapeHTML as esc } from './source-panel.js';

const pairLabel = '对态势能曲线（RydCalc 对角化，S/P/D 通道）';
const logLinearFloorMHz = -3;

export function renderRydbergInteractionScan(row, distance, blockade, potential) {
  const { c6_GHz_um6: c6, rc_um: rc } = row;
  const tier = potential?.tiers.at(-1);
  const points = tier?.points ?? [];
  const left = 61, right = 382, top = 15, bottom = 159;
  const markers = [
    { id: 'distance', label: '当前 R', value: distance },
    { id: 'blockade', label: '阻塞半径 R_b', value: blockade },
  ].filter(({ value }) => Number.isFinite(value) && value > 0);
  const caution = rydbergCautionDistance(row);
  const positions = [rc, caution, ...markers.map(({ value }) => value), ...points.map(point => point.R_um)].map(Math.log10);
  const padding = tier ? 0.06 : 0.22;
  const min = Math.min(...positions) - padding;
  const max = Math.max(...positions) + padding;
  const x = logDistance => left + (right - left) * (logDistance - min) / (max - min);
  const logShift = logDistance => Math.log10(Math.abs(c6) * 1000) - 6 * logDistance;
  const scale = tier
    ? pairScale({ c6, points, logShift, min, max, top, bottom })
    : singleScale({ c6, logShift, min, max, top, bottom });
  const y = logDistance => scale.atLogShift(logShift(logDistance));
  const cutoff = Math.log10(rc);
  const cautionCutoff = Math.log10(caution);
  const xTicks = Array.from({ length: 5 }, (_, index) => {
    const logDistance = min + (max - min) * index / 4;
    return `<text x="${x(logDistance)}" y="177" text-anchor="middle">${axisValue(logDistance)}</text>`;
  }).join('');
  const yTicks = scale.ticks.map(({ pos, label }) => `<path class="calculation-gridline" d="M${left} ${pos} H${right}"/>
    <text x="${left - 6}" y="${pos + 4}" text-anchor="end">${label}</text>`).join('');

  function c6Path(start, end, dash = '') {
    const sampleCount = tier ? 65 : 2;
    const d = Array.from({ length: sampleCount }, (_, index) => {
      const value = start + (end - start) * index / (sampleCount - 1);
      return `${index ? 'L' : 'M'}${x(value).toFixed(2)} ${y(value).toFixed(2)}`;
    }).join(' ');
    return `<path class="rydberg-interaction-curve" d="${d}" stroke-dasharray="${dash}"/>`;
  }

  return `<figure class="calculation-scan-card rydberg-interaction-scan">
    <figcaption>对态频移 V(R)/h</figcaption>
    <svg viewBox="0 0 404 209" role="img" aria-label="对态频移随原子间距的变化。阴影为 C₆/R⁶ 近似的警告区域。${tier ? pairLabel : ''}">
      <rect class="rydberg-invalid-band" data-rydberg-invalid-band x="${left}" y="${top}" width="${x(cutoff) - left}" height="${bottom - top}"/>
      ${caution > rc ? `<rect class="rydberg-caution-band" data-rydberg-caution-band x="${x(cutoff)}" y="${top}" width="${x(cautionCutoff) - x(cutoff)}" height="${bottom - top}"/>` : ''}
      ${xTicks}${yTicks}
      <path class="calculation-axis" d="M${left} ${top} V${bottom} H${right}"/>
      ${c6Path(min, cutoff, '3 4')}
      ${caution > rc ? c6Path(cutoff, cautionCutoff, '7 3') : ''}
      ${c6Path(cautionCutoff, max)}
      ${tier ? renderPairPoints(points, x, scale.atValue) : ''}
      ${markers.map(({ id, label, value }) => {
        const logDistance = Math.log10(value);
        return `<g data-rydberg-marker="${id}" class="rydberg-scan-${id}">
          <title>${label} = ${toolNumber(value)} µm</title>
          <path d="M${x(logDistance)} ${top} V${bottom}"/>
          <circle cx="${x(logDistance)}" cy="${y(logDistance)}" r="3.5"/>
        </g>`;
      }).join('')}
      <text x="${(left + right) / 2}" y="203" text-anchor="middle">R（µm，对数刻度）</text>
      <text x="11" y="87" text-anchor="middle" transform="rotate(-90 11 87)">V(R)/h（MHz）</text>
    </svg>
    <ul aria-label="图例">
      <li><i class="rydberg-c6-key"></i> C₆/(hR⁶) 近似</li>
      ${tier ? `<li><i class="rydberg-pair-key"></i> ${pairLabel}</li><li>◇ 目标态平方重叠 &lt; 0.5</li>` : ''}
      <li><i class="rydberg-invalid-band"></i> R &lt; R<sub>c</sub>（${toolNumber(rc)} µm），近似不适用</li>
      ${caution > rc ? `<li><i class="rydberg-caution-band"></i> R<sub>c</sub> ≤ R &lt; 1.5 R<sub>c</sub>（${toolNumber(caution)} µm），谨慎使用</li>` : ''}
      ${markers.map(({ id, label, value }) => `<li><i class="rydberg-scan-${id}"></i> ${label.replace('R_b', 'R<sub>b</sub>')} = ${toolNumber(value)} µm</li>`).join('')}
    </ul>
    <p>${scale.description}</p>
    ${tier ? pairNotes(potential, tier) : ''}
  </figure>`;
}

function singleScale({ c6, logShift, min, max, top, bottom }) {
  const start = logShift(min), end = logShift(max);
  const y = log => c6 < 0 ? top + (bottom - top) * (log - end) / (start - end)
    : bottom - (bottom - top) * (log - end) / (start - end);
  return {
    atLogShift: y,
    ticks: Array.from({ length: 5 }, (_, index) => {
      const log = start + (end - start) * index / 4;
      return { pos: y(log), label: `${c6 < 0 ? '−' : ''}${axisValue(log)}` };
    }),
    description: '纵轴按频移绝对值的对数排刻度，保留频移符号。',
  };
}

function pairScale({ c6, points, logShift, min, max, top, bottom }) {
  const transform = (sign, log) => {
    const scaled = log - logLinearFloorMHz;
    return sign * (scaled >= 0 ? 1 + scaled : 10 ** scaled);
  };
  const atOrdinate = value => transform(Math.sign(value), Math.log10(Math.abs(value)));
  const fromLog = log => transform(Math.sign(c6), log);
  const bounds = [0, fromLog(logShift(min)), fromLog(logShift(max)), ...points.map(point => atOrdinate(point.V_over_h_MHz))];
  const low = Math.min(...bounds), high = Math.max(...bounds);
  const y = value => bottom - (bottom - top) * (value - low) / (high - low);
  const step = Math.max(1, Math.ceil((high - low) / 8));
  const first = Math.ceil(low / step) * step;
  const ticks = Array.from({ length: Math.floor((high - first) / step) + 1 }, (_, index) => {
    const value = first + index * step;
    return { pos: y(value), label: value === 0 ? '0'
      : `${value < 0 ? '−' : ''}${axisValue(Math.abs(value) - 1 + logLinearFloorMHz)}` };
  });
  return {
    atLogShift: log => y(fromLog(log)), atValue: value => y(atOrdinate(value)), ticks,
    description: '纵轴在 ±0.001 MHz 内使用线性刻度，两侧使用对数刻度。',
  };
}

function renderPairPoints(points, x, y) {
  const coords = points.map(point => [x(Math.log10(point.R_um)), y(point.V_over_h_MHz)]);
  const path = coords.map(([px, py], index) => {
    const continuous = index > 0 && points[index - 1].overlapWithPreviousR >= 0.5;
    return `${continuous ? 'L' : 'M'}${px.toFixed(2)} ${py.toFixed(2)}`;
  }).join(' ');
  return `<g data-rydberg-pair-curve>
    <path class="rydberg-pair-curve" d="${path}"/>
    ${points.map((point, index) => {
      const [px, py] = coords[index];
      const attributes = `data-rydberg-pair-point="${point.R_um}" data-shift-mhz="${point.V_over_h_MHz}" data-target-overlap="${point.targetOverlap}"`;
      const title = `<title>R = ${point.R_um} µm，V/h = ${toolNumber(point.V_over_h_MHz)} MHz，平方重叠 ${toolNumber(point.targetOverlap)}</title>`;
      return point.belowHalf
        ? `<path class="rydberg-pair-point" ${attributes} data-low-overlap d="M${px} ${py - 4} L${px + 4} ${py} ${px} ${py + 4} ${px - 4} ${py}Z">${title}</path>`
        : `<circle class="rydberg-pair-point" ${attributes} cx="${px}" cy="${py}" r="1.55">${title}</circle>`;
    }).join('')}
  </g>`;
}

function pairNotes(potential, tier) {
  const sample = tier.points.find(point => point.R_um === 5);
  const comparison = potential.tierComparisons.find(point => point.R_um === 5);
  const crossing = tier.tenPercentDeviationCrossing.linearEstimate_um;
  return `<div class="rydberg-pair-notes">
    <p data-rydberg-pair-comparison>细档在约 ${Math.round(crossing)} µm 处与 C₆/R⁶ 的偏差跨过 10%。在 5 µm 处，对角化 V/h = ${toolNumber(sample.V_over_h_MHz, 3)} MHz，C₆/(hR⁶) = +${Math.round(sample.C6_over_h_R6_MHz)} MHz。</p>
    <p>高角动量通道尚未做收敛检查。5 µm 处两档截断的相对差为 ${(comparison.relativeChange * 100).toFixed(2)}%。每个距离选取与裸目标态平方重叠最大的本征态。相邻所选本征态的平方重叠低于 0.5 时，曲线断开。</p>
    <p>细档采用 Δν 半宽 ±${tier.cutoff.deltaNuFc1}、对态能窗半宽 ±${tier.cutoff.pairWindowGHz} GHz。${esc(potential.evidenceStatus)} · ${esc(potential.calculationDate)}。</p>
  </div>`;
}

function axisValue(logValue) {
  if (logValue >= -2 && logValue < 4) return toolNumber(10 ** logValue, 3);
  const exponent = Math.floor(logValue);
  return `${toolNumber(10 ** (logValue - exponent), 2)}e${String(exponent).replace('-', '−')}`;
}
