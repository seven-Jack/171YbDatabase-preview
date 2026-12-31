import { escapeHTML } from '../references/source-panel.js';
import { formatCalculationNumber } from './solved-quantity.js';
import { serializeCSV } from '../workspace/result-export.js';

const paletteSize = 5;
const dashes = ['', '7 4', '2 3', '8 3 2 3'];
export const toolNumber = (value, digits = 6) => Number.isFinite(value)
  ? formatCalculationNumber(value, digits).replace(/-/g, '−') : '未收录';
export const signedToolNumber = (value, digits) => `${value > 0 ? '+' : ''}${toolNumber(value, digits)}`;

export function createCalculationScan(markup, { filename, columns, rows }) {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  const figure = template.content.firstElementChild;
  const caption = figure.querySelector('figcaption');
  const heading = document.createElement('div');
  heading.className = 'tool-scan-heading';
  caption.before(heading);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '导出 CSV';
  button.setAttribute('aria-label', `导出 CSV：${caption.textContent}`);
  button.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([serializeCSV(columns, rows())], {type:'text/csv;charset=utf-8'}));
    const download = document.createElement('a');
    download.href = url;
    download.download = `${filename}.csv`;
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  heading.append(caption, button);
  return figure;
}

/** Draw a sampled curve and the exact evaluated operating point for each series. */
export function renderCalculationScan({ id, transitionId, title, xLabel, xUnit, yLabel, yUnit, min, max, x, series }) {
  if (!series.length) return '';
  const visible = x >= min && x <= max;
  const left = 64, right = 371, top = 12, bottom = 138;
  const positions = Array.from({length:101}, (_, index) => min + (max - min) * index / 100);
  const curves = series.map(({label, at}, index) => ({
    label, color: `var(--calc-series-${index % paletteSize + 1})`, dash: dashes[Math.floor(index / paletteSize) % dashes.length],
    points: positions.map(at), workpoint: at(x),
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
  return createCalculationScan(`<figure class="calculation-scan-card">
    <figcaption>${escapeHTML(title)}</figcaption>
    <p class="tool-scan-workpoint">当前工作点 ${toolNumber(x, 9)}${xUnit ? ` ${escapeHTML(xUnit)}` : ''}${visible ? '' : '（图外）'}</p>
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
  </figure>`, {
    filename:`171yb-${transitionId}-${id}`,
    columns:['transition_id', 'series', 'point', 'x', 'x_unit', 'y', 'y_unit'],
    rows:() => curves.flatMap(({label, points, workpoint}) => [
      ...points.map((value, index) => ({point:'sample', x:positions[index], y:value})),
      ...(Number.isFinite(workpoint) ? [{point:visible ? 'workpoint' : 'workpoint_off_plot', x, y:workpoint}] : []),
    ].map(row => ({...row, transition_id:transitionId, series:label, x_unit:xUnit, y_unit:yUnit}))),
  });
}
