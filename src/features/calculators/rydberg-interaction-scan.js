import { interpolatePairShift, isContinuousPairSegment, rydbergCautionDistance } from '../../physics/rydberg-interaction.js';
import { createCalculationScan, toolNumber } from './calculation-scan.js';

const fineLabel = 'RydCalc 对角化 · 细档 L ≤ 2';
const extendedLabel = 'RydCalc 对角化 · 73S 扩展档 L ≤ 4';
const logLinearFloorMHz = -8;

export function renderRydbergInteractionScan(row, { distance, shiftMHz, pairShiftMHz, blockadeUm, pairBlockadeUm, pairBlockadeShiftMHz, potential, distanceWarning, blockadeWarning }) {
  const { c6_GHz_um6: c6, rc_um: rc } = row;
  const points = potential?.points ?? [];
  const pairLabel = potential?.cutoff.maximumL === 4 ? extendedLabel : fineLabel;
  const r10 = potential?.tenPercentDeviationCrossing?.linearEstimate_um;
  const gridStart = points[0]?.R_um;
  const gridEnd = points.at(-1)?.R_um;
  const left = 61, right = 382, top = 15, bottom = 159;
  const markers = [
    { id: 'distance', label: '当前 R', value: distance },
    { id: 'blockade', label: '阻塞半径（C₆/R⁶）', value: blockadeUm },
    { id: 'pair-blockade', label: '阻塞半径（对角化）', value: pairBlockadeUm },
  ].filter(({ value }) => Number.isFinite(value) && value > 0 && (!potential || (value >= gridStart && value <= gridEnd)));
  const showPairWorkpoint = Number.isFinite(pairShiftMHz) && markers.some(marker => marker.id === 'distance');
  const caution = rydbergCautionDistance(row, potential);
  const positions = (potential ? [gridStart, gridEnd] : [rc, caution, ...markers.map(({ value }) => value)]).map(Math.log10);
  const padding = potential ? 0.06 : 0.22;
  const min = Math.min(...positions) - padding;
  const max = Math.max(...positions) + padding;
  const x = logDistance => left + (right - left) * (logDistance - min) / (max - min);
  const logShift = logDistance => Math.log10(Math.abs(c6) * 1000) - 6 * logDistance;
  const scale = potential
    ? pairScale({ c6, points, logShift, min, max, top, bottom })
    : singleScale({ c6, logShift, min, max, top, bottom });
  const y = logDistance => scale.atLogShift(logShift(logDistance));
  const cutoff = Math.max(min, Math.min(max, Math.log10(rc)));
  const cautionCutoff = Math.max(cutoff, Math.min(max, Math.log10(caution)));
  const xPositions = potential ? [2, 5, 10, 25, 50, 100, 250].map(Math.log10)
    : Array.from({ length: 5 }, (_, index) => min + (max - min) * index / 4);
  const xTicks = xPositions.map(logDistance => {
    return `<text x="${x(logDistance)}" y="177" text-anchor="middle">${axisValue(logDistance)}</text>`;
  }).join('');
  const yTicks = scale.ticks.map(({ pos, label }) => `<path class="calculation-gridline" d="M${left} ${pos} H${right}"/>
    <text x="${left - 6}" y="${pos + 4}" text-anchor="end">${label}</text>`).join('');

  function c6Path(start, end, dash = '') {
    const sampleCount = potential ? 65 : 2;
    const d = Array.from({ length: sampleCount }, (_, index) => {
      const value = start + (end - start) * index / (sampleCount - 1);
      return `${index ? 'L' : 'M'}${x(value).toFixed(2)} ${y(value).toFixed(2)}`;
    }).join(' ');
    return `<path class="rydberg-interaction-curve" d="${d}" stroke-dasharray="${dash}"/>`;
  }

  return createCalculationScan(`<figure class="calculation-scan-card rydberg-interaction-scan">
    <figcaption>对态频移 V(R)/h</figcaption>
    <p class="tool-scan-workpoint">${Number.isFinite(distance) ? `当前 R = ${toolNumber(distance, 9)} µm` : '当前距离未设定'}</p>
    <svg viewBox="0 0 404 209" role="img" aria-label="对态频移随原子间距的变化。阴影为 C₆/R⁶ 近似的警告区域。${potential ? pairLabel : ''}">
      <rect class="rydberg-invalid-band" data-rydberg-invalid-band x="${left}" y="${top}" width="${x(cutoff) - left}" height="${bottom - top}"/>
      ${caution > rc ? `<rect class="rydberg-caution-band" data-rydberg-caution-band x="${x(cutoff)}" y="${top}" width="${x(cautionCutoff) - x(cutoff)}" height="${bottom - top}"/>` : ''}
      ${xTicks}${yTicks}
      <path class="calculation-axis" d="M${left} ${top} V${bottom} H${right}"/>
      ${c6Path(min, cutoff, '3 4')}
      ${caution > rc ? c6Path(cutoff, cautionCutoff, '7 3') : ''}
      ${c6Path(cautionCutoff, max, potential && r10 === undefined ? '7 3' : '')}
      ${potential ? renderPairPoints(points, x, scale.atValue, [showPairWorkpoint ? distance : null, pairBlockadeUm]) : ''}
      ${markers.map(({ id, label, value }) => {
        const logDistance = Math.log10(value);
        const shiftY = id === 'pair-blockade' ? scale.atValue(pairBlockadeShiftMHz) : y(logDistance);
        return `<g data-rydberg-marker="${id}" class="rydberg-scan-${id}">
          <title>${label} = ${toolNumber(value)} µm</title>
          <path d="M${x(logDistance)} ${top} V${bottom}"/>
          <circle cx="${x(logDistance)}" cy="${shiftY}" r="3.5"/>
          ${id === 'distance' && showPairWorkpoint ? `<circle class="rydberg-pair-workpoint" cx="${x(logDistance)}" cy="${scale.atValue(pairShiftMHz)}" r="3.5" data-rydberg-pair-workpoint="${pairShiftMHz}"><title>对角化 V/h = ${toolNumber(pairShiftMHz)} MHz</title></circle>` : ''}
        </g>`;
      }).join('')}
      <text x="${(left + right) / 2}" y="203" text-anchor="middle">R（µm，对数刻度）</text>
      <text x="11" y="87" text-anchor="middle" transform="rotate(-90 11 87)">V(R)/h（MHz）</text>
    </svg>
    <ul aria-label="图例">
      <li><i class="rydberg-c6-key"></i> C₆/(hR⁶) 近似</li>
      ${potential ? `<li><i class="rydberg-pair-key"></i> ${pairLabel}</li><li>◇ 目标态平方重叠 &lt; 0.5</li>` : ''}
      <li><i class="rydberg-invalid-band"></i> R &lt; R<sub>c</sub>（${toolNumber(rc)} µm），近似不适用</li>
      ${caution > rc ? `<li><i class="rydberg-caution-band"></i> ${r10 === undefined
        ? `R<sub>c</sub> 至 ${gridEnd} µm，偏差超过 10%`
        : `R<sub>c</sub> ≤ R &lt; R<sub>10%</sub>（${toolNumber(r10)} µm），偏差超过 10%`}</li>` : ''}
      ${markers.filter(({id}) => id !== 'distance').map(({ id, label, value }) => `<li><i class="rydberg-scan-${id}"></i> ${label} = ${toolNumber(value)} µm</li>`).join('')}
      ${markers.some(({id}) => id === 'distance') ? '<li><i class="rydberg-scan-distance"></i> 虚线 · 当前距离</li>' : ''}
    </ul>
    ${potential && Number.isFinite(distance) && (distance < gridStart || distance > gridEnd) ? `<p data-rydberg-scan-status>当前距离超出对态势能网格（${gridStart}–${gridEnd} µm）。</p>` : ''}
    <p>${scale.description}</p>
    ${potential ? `<p>每个网格点选取与裸目标态平方重叠最大的本征态。相邻本征态之间的平方重叠低于 0.5 时，曲线断开。${potential.cutoff.maximumL === 2
      ? '依据 73S 的档间比较，细档截断不确定度在 5 µm 约 1%、10 µm 约 0.2%；其余态沿用该估计。' : ''}</p>` : ''}
  </figure>`, {
    filename:`171yb-${row.id}-interaction`,
    columns:['state_id', 'model', 'point', 'distance_um', 'shift_mhz', 'target_overlap', 'continuous_to_next', 'validity', 'rydcalc_commit'],
    rows:() => [
      ...Array.from({length:101}, (_, index) => {
        const position = min + (max - min) * index / 100;
        const value = Math.sign(c6) * 10 ** logShift(position);
        return {model:'C6/R^6', point:'sample', distance_um:10 ** position, shift_mhz:Number.isFinite(value) && value !== 0 ? value : null,
          validity:position < Math.log10(rc) ? 'invalid' : position < Math.log10(caution) ? 'caution' : ''};
      }).filter(item => Number.isFinite(item.distance_um) && item.distance_um > 0),
      ...points.map((point, index) => ({model:pairLabel, point:'grid', distance_um:point.R_um, shift_mhz:point.V_over_h_MHz,
        target_overlap:point.targetOverlap, continuous_to_next:index < points.length - 1 ? isContinuousPairSegment(point) : null})),
      ...(Number.isFinite(distance) ? [{model:'C6/R^6', point:'workpoint', distance_um:distance, shift_mhz:shiftMHz, validity:distanceWarning}] : []),
      ...(showPairWorkpoint ? [{model:pairLabel, point:'workpoint', distance_um:distance, shift_mhz:pairShiftMHz}] : []),
      ...(Number.isFinite(blockadeUm) ? [{model:'C6/R^6', point:'blockade', distance_um:blockadeUm, validity:blockadeWarning}] : []),
      ...(Number.isFinite(pairBlockadeUm) ? [{model:pairLabel, point:'blockade', distance_um:pairBlockadeUm, shift_mhz:pairBlockadeShiftMHz}] : []),
    ].map(item => ({state_id:row.id, rydcalc_commit:item.model === 'C6/R^6' ? row.rydcalcCommit : potential.rydcalcCommit, ...item})),
  });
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
    description: '纵轴在 ±10⁻⁸ MHz 内使用线性刻度，两侧使用对数刻度。',
  };
}

function renderPairPoints(points, x, y, workpoints) {
  const coords = points.map(point => [x(Math.log10(point.R_um)), y(point.V_over_h_MHz)]);
  const path = coords.map(([px, py], index) => {
    const outer = points[index], inner = points[index - 1];
    if (!inner || !isContinuousPairSegment(inner)) return `M${px.toFixed(2)} ${py.toFixed(2)}`;
    const span = outer.R_um - inner.R_um;
    const interior = workpoints
      .filter(distance => distance > inner.R_um && distance < outer.R_um)
      .map(distance => (distance - inner.R_um) / span);
    const zero = -inner.V_over_h_MHz / (outer.V_over_h_MHz - inner.V_over_h_MHz);
    const weights = [...Array.from({length: 8}, (_, step) => (step + 1) / 8), ...interior];
    if (zero > 0 && zero < 1) weights.push(zero);
    return weights.sort((a, b) => a - b).map(weight => {
      const distance = inner.R_um + weight * span;
      const shift = interpolatePairShift(inner, outer, weight);
      return `L${x(Math.log10(distance)).toFixed(2)} ${y(shift).toFixed(2)}`;
    }).join(' ');
  }).join(' ');
  return `<g data-rydberg-pair-curve>
    <path class="rydberg-pair-curve" d="${path}"/>
    ${points.map((point, index) => {
      const [px, py] = coords[index];
      const attributes = `data-rydberg-pair-point="${point.R_um}" data-shift-mhz="${point.V_over_h_MHz}" data-target-overlap="${point.targetOverlap}"`;
      const title = `<title>R = ${point.R_um} µm，V/h = ${toolNumber(point.V_over_h_MHz)} MHz，平方重叠 ${toolNumber(point.targetOverlap)}</title>`;
      return point.targetOverlap < 0.5
        ? `<path class="rydberg-pair-point" ${attributes} data-low-overlap d="M${px} ${py - 4} L${px + 4} ${py} ${px} ${py + 4} ${px - 4} ${py}Z">${title}</path>`
        : `<circle class="rydberg-pair-point" ${attributes} cx="${px}" cy="${py}" r="1.55">${title}</circle>`;
    }).join('')}
  </g>`;
}

function axisValue(logValue) {
  if (logValue >= -2 && logValue < 4) return toolNumber(10 ** logValue, 3);
  const exponent = Math.floor(logValue);
  return `${toolNumber(10 ** (logValue - exponent), 2)}e${String(exponent).replace('-', '−')}`;
}
