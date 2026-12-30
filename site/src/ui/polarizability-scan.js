import { toolNumber } from './calculation-scan.js';
import { escapeHTML as esc } from './source-panel.js';

export function renderPolarizabilityScan({ min, max, scan, references, current, source, comparisons }) {
  const left = 77, right = 463, top = 20, bottom = 235;
  const x = wavelength => left + (right - left) * (wavelength - min) / (max - min);
  const transform = alpha => Math.asinh(alpha / 200);
  const visible = wavelength => wavelength >= min && wavelength <= max;
  const visibleReferences = references.filter(record =>
    visible(record.wavelength.value) && Number.isFinite(record.alpha1S0.value));
  const ordinate = alpha => Math.abs(transform(alpha));
  const extent = 1.1 * Math.max(transform(200),
    ...visibleReferences.map(record => ordinate(record.alpha1S0.value)),
    ...scan.curves.flatMap(curve => curve.map(point => Math.max(ordinate(point.lower), ordinate(point.upper)))));
  const y = alpha => (top + bottom) / 2 - (bottom - top) / 2 * transform(alpha) / extent;
  const yTicks = [-10000, -2000, -500, -100, 0, 100, 500, 2000, 10000].filter(alpha => Math.abs(transform(alpha)) <= extent);
  const paths = ['lower', 'upper'].map(side => scan.curves.map(curve =>
    `<path class="polarizability-${side}" d="${curve.map((point, index) =>
      `${index ? 'L' : 'M'}${x(point.wavelength).toFixed(2)} ${y(point[side]).toFixed(2)}`).join(' ')}"/>`).join('')).join('');
  return `<figure class="calculation-scan-card polarizability-scan">
    <figcaption>¹S₀ 与 ³P₀ 的动态标量极化率</figcaption>
    <p>${esc(source)}</p>
    <svg viewBox="0 0 492 283" role="img" aria-label="文献模型极化率扫描，横轴真空波长，纵轴极化率，带有共振屏蔽区、模型交点和实验参考点">
      ${scan.blocked.map(guard => {
        const start = x(Math.max(min, guard.min)), width = x(Math.min(max, guard.max)) - start;
        return `<rect data-resonance-band="${guard.pole}" class="polarizability-band" x="${start}" y="${top}" width="${width}" height="${bottom - top}">
          <title>共振 ${toolNumber(guard.pole)} nm</title></rect>`;
      }).join('')}
      ${yTicks.map(tick => `<path class="calculation-gridline" d="M${left} ${y(tick)} H${right}"/>
        <text x="${left - 6}" y="${y(tick) + 4}" text-anchor="end">${toolNumber(tick)}</text>`).join('')}
      ${Array.from({length: 5}, (_, index) => {
        const tick = min + (max - min) * index / 4;
        const digits = Math.min(12, Math.max(5, Math.ceil(Math.log10(max / (max - min))) + 2));
        return `<text x="${x(tick)}" y="255" text-anchor="middle">${toolNumber(tick, digits)}</text>`;
      }).join('')}
      <path class="calculation-axis" d="M${left} ${top} V${bottom} H${right}"/>
      ${paths}
      ${visibleReferences.map(record => {
        const cx = x(record.wavelength.value), cy = y(record.alpha1S0.value);
        return `<path data-experimental-wavelength="${record.wavelength.value}" class="polarizability-experiment"
          d="M${cx - 7} ${cy} H${cx + 7} M${cx} ${cy - 7} V${cy + 7}"><title>${esc(`${record.wavelength.value} nm · 实验参考`)}</title></path>`;
      }).join('')}
      ${scan.roots.map(({wavelength, alpha}) => `<circle class="polarizability-root" data-model-root="${wavelength}" cx="${x(wavelength)}" cy="${y(alpha)}" r="4"><title>${toolNumber(wavelength, 10)} nm · 模型交点</title></circle>`).join('')}
      ${visible(current.wavelength) ? `<path class="calculation-working-line" d="M${x(current.wavelength)} ${top} V${bottom}"/>` : ''}
      ${visible(current.wavelength) && current.status === 'ok' ? ['lower', 'upper'].map(side =>
        `<circle class="polarizability-${side} polarizability-workpoint" cx="${x(current.wavelength)}" cy="${y(current[side])}" r="5">
          <title>${toolNumber(current.wavelength, 8)} nm · ${toolNumber(current[side], 8)} a.u.</title></circle>`).join('') : ''}
      <text x="${(left + right) / 2}" y="280" text-anchor="middle">真空波长 λ（nm）</text>
      <text x="16" y="${(top + bottom) / 2}" text-anchor="middle" transform="rotate(-90 16 ${(top + bottom) / 2})">α（a.u.，非线性刻度）</text>
    </svg>
    <ul class="polarizability-legend" aria-label="图例">
      <li data-series="lower">¹S₀</li><li data-series="upper">³P₀</li><li>○ 模型交点</li><li>＋ 实验参考点</li><li>阴影 · 共振屏蔽区</li><li>虚线 · 当前波长</li>
    </ul>
    <p>阴影为共振屏蔽区。实验参考点的横坐标取实验波长，纵坐标取汇编中的 ¹S₀ 半经验模型值。</p>
    ${comparisons}`;
}
