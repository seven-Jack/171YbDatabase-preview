import { escapeHTML } from './source-panel.js';
import { formatCalculationNumber } from './solved-quantity.js';

const colors = ['#006a9f', '#a13a18', '#00684d', '#7d3b8c', '#505a6f', '#936300', '#007f82', '#984459', '#3c58a3', '#557325'];
const dashes = ['', '5 3', '2 2', '8 3 2 3'];
export const toolNumber = (value, digits = 6) => Number.isFinite(value)
  ? formatCalculationNumber(value, digits).replace(/-/g, '−') : '未收录';

/** Draw a sampled curve and the exact evaluated operating point for each series. */
export function renderCalculationScan({ title, xLabel, yLabel, yUnit, min, max, x, series }) {
  if (!series.length) return '';
  const visible = x >= min && x <= max;
  const left = 64, right = 371, top = 12, bottom = 138;
  const curves = series.map(({label, at}, index) => ({
    label, color: colors[index % colors.length], dash: dashes[Math.floor(index / 2) % dashes.length],
    points: Array.from({length: 101}, (_, index) => at(min + (max - min) * index / 100)), workpoint: at(x),
  }));
  const plotted = curves.flatMap(({points, workpoint}) => visible ? [...points, workpoint] : points);
  const low = Math.min(0, ...plotted), high = Math.max(0, ...plotted);
  const span = high - low || 1;
  const y = value => bottom - (bottom - top) * (value - low) / span;
  const xPosition = left + (right - left) * (x - min) / (max - min);
  const ticks = Array.from({length: 5}, (_, i) => {
    const yValue = low + span * i / 4;
    const xValue = min + (max - min) * i / 4;
    const ty = y(yValue);
    const tx = left + (right - left) * i / 4;
    return `<path class="calculation-gridline" d="M${left} ${ty} H${right}"/>
      <text x="${left - 6}" y="${ty + 3}" text-anchor="end">${toolNumber(yValue, 3)}</text>
      <text x="${tx}" y="${bottom + 15}" text-anchor="middle">${toolNumber(xValue, 3)}</text>`;
  }).join('');
  return `<figure class="calculation-scan-card">
    <figcaption>${escapeHTML(title)}</figcaption>
    <svg viewBox="0 0 404 178" role="img" aria-label="${escapeHTML(`${title}，横轴 ${xLabel}，纵轴 ${yLabel}，圆点表示当前工作点`)}">
      ${ticks}
      <path class="calculation-axis" d="M${left} ${top} V${bottom} H${right}"/>
      ${visible ? `<path class="calculation-working-line" d="M${xPosition} ${top} V${bottom}"/>` : ''}
      ${curves.map(({points, workpoint, color, dash, label}) => {
        const path = points.map((point, index) => `${index ? 'L' : 'M'}${(left + (right - left) * index / 100).toFixed(2)} ${y(point).toFixed(2)}`).join(' ');
        return `<path d="${path}" fill="none" stroke="${color}" stroke-width="1.6" stroke-dasharray="${dash}"/>
          ${visible ? `<circle cx="${xPosition}" cy="${y(workpoint)}" r="3.5" fill="${color}" stroke="var(--apple-surface)" data-workpoint="${workpoint}"><title>${escapeHTML(label)} · ${toolNumber(workpoint)} ${escapeHTML(yUnit)}</title></circle>` : ''}`;
      }).join('')}
      <text x="${(right + left) / 2}" y="174" text-anchor="middle">${escapeHTML(xLabel)}</text>
      <text x="11" y="${(top + bottom) / 2}" text-anchor="middle" transform="rotate(-90 11 ${(top + bottom) / 2})">${escapeHTML(yLabel)}</text>
    </svg>
    <ul aria-label="曲线与当前工作点">${curves.map(({label, color, workpoint, dash}) => `<li><i style="--curve-color:${color};--curve-style:${dash ? 'dashed' : 'solid'}"></i>${escapeHTML(label)}${visible ? ` · ${toolNumber(workpoint)} ${escapeHTML(yUnit)}` : ''}</li>`).join('')}</ul>
  </figure>`;
}
