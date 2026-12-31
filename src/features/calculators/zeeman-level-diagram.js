import { signedToolNumber } from './calculation-scan.js';
import { escapeHTML } from '../references/source-panel.js';

export const fraction = value => (value % 1 ? `${Math.round(value * 2)}/2` : String(value)).replace('-', '−');
export const signedMagnetic = value => `${value > 0 ? '+' : ''}${fraction(value)}`;
export const shiftLabel = shiftHz => Number.isFinite(shiftHz) ? `${signedToolNumber(shiftHz / 1000, 6)} kHz` : '未收录';

export function renderZeemanLevelDiagram({ lower, upper, field, polarization, q }) {
  const width = 334, spacing = 22, firstUpper = 40;
  const firstLower = firstUpper + upper.rows.length * spacing + 55;
  const height = firstLower + (lower.rows.length - 1) * spacing + 16;

  function drawState(state, name, first) {
    const sorted = state.rows.toSorted((a, b) => (b.shiftHz ?? 0) - (a.shiftHz ?? 0) || b.m - a.m);
    const selectedY = first + sorted.findIndex(row => row.m === state.m) * spacing;
    const lines = sorted.map(({m, shiftHz}, index) => {
      const y = first + index * spacing;
      const selected = m === state.m;
      return `<g class="${selected ? 'zeeman-level-selected' : ''}${shiftHz === null ? ' zeeman-level-unavailable' : ''}"
          data-zeeman-diagram-state="${name}" data-mf="${m}" data-selected="${selected}" data-shift-hz="${shiftHz ?? ''}">
        <text x="10" y="${y + 4}">m<tspan baseline-shift="sub" font-size="9">F</tspan> = ${signedMagnetic(m)}</text>
        <path class="zeeman-level-line" d="M83 ${y}H${selected ? 221 : 205}"/>
        <text x="233" y="${y + 4}">${shiftLabel(shiftHz)}</text>
      </g>`;
    }).join('');
    const heading = `${name === 'upper' ? '上态' : '下态'} ${state.term} · F = ${fraction(state.F)}`;
    return { selectedY, heading, lines, first, sorted };
  }

  const u = drawState(upper, 'upper', firstUpper);
  const l = drawState(lower, 'lower', firstLower);
  const labelY = firstLower - 54;
  const label = `${polarization} · ΔmF = ${signedMagnetic(q)}`;
  const missing = [...upper.rows, ...lower.rows].some(row => row.shiftHz === null);
  const describe = state => `${state.heading}，${state.sorted.map(row => `mF ${signedMagnetic(row.m)}，${shiftLabel(row.shiftHz)}`).join('；')}`;
  return `<figure class="zeeman-channel-figure" data-zeeman-diagram>
    <svg viewBox="0 0 ${width} ${height}" class="zeeman-level-text" role="img" aria-labelledby="zeemanDiagramTitle zeemanDiagramDesc">
      <title id="zeemanDiagramTitle">B = ${escapeHTML(field)} 的塞曼能级与所选跃迁</title>
      <desc id="zeemanDiagramDesc">${escapeHTML(`${describe(u)}。${describe(l)}。${label}。竖直间距为示意。`)}</desc>
      <text class="zeeman-level-heading" x="10" y="${u.first - 24}">${escapeHTML(u.heading)}</text>
      <text class="zeeman-level-heading" x="10" y="${l.first - 21}">${escapeHTML(l.heading)}</text>
      ${u.lines}${l.lines}
      <path class="zeeman-channel-arrow" d="M221 ${l.selectedY - 1}V${u.selectedY + 9}" ${missing ? 'data-missing' : ''} data-zeeman-arrow/>
      <path class="zeeman-channel-arrowhead" d="M215 ${u.selectedY + 10}L221 ${u.selectedY + 1}L227 ${u.selectedY + 10}Z"/>
      <text class="zeeman-channel-label" x="119" y="${labelY}">${escapeHTML(label)}</text>
    </svg>
    <figcaption>右侧频移以各自 F 态的零场能量为基准（kHz）。竖直间距为示意，零场简并子态分行显示。</figcaption>
  </figure>`;
}
