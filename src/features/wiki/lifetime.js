import template from './generated/lifetime.js';
import { getQuantity } from '../../catalog/catalog.js';
import { formatDecayBranch } from '../database/decay-details.js';
import { d1Example, d1Rate } from './d1.js';
import {
  cascadeDiagram, density, firstJump, hyperfineDiagram, initFirstJump,
  initRydbergPicture, rydbergJumpSequence, rydbergPicture, waitingTimeDiagram,
} from './figures.js';

const example = d1Example();
const firstBranch = example.lines[0].branch.value;
const decayedAtLifetime = 1000 * (1 - Math.exp(-1));
const articleValues = {
  firstJump: firstJump,
  lifetime: example.lifetime.value,
  waitingTime: waitingTimeDiagram(example.lifetime.value),
  firstBranchCount: Math.round(1000 * firstBranch),
  firstBranchPercent: (100 * firstBranch).toFixed(1),
  decayedCount: Math.round(decayedAtLifetime),
  decayedFirstBranchCount: Math.round(decayedAtLifetime * firstBranch),
  density: density,
  hyperfine: hyperfineDiagram(),
  cascade: cascadeDiagram(example.lifetime.value, example.pLifetime),
  rydbergPicture: rydbergPicture,
  rydbergJumpSequence: rydbergJumpSequence,
};
const article = template.replace(/<!-- wiki:(\w+) -->/g, (_, slot) => {
  if (!Object.hasOwn(articleValues, slot)) throw new Error(`Unknown Wiki article slot: ${slot}`);
  return articleValues[slot];
});

const examples = [
  {rates: [2, 1], note: '总速率为 3 μs⁻¹。平均等待 1/3 μs，落到末态 1 的概率是 2/3。'},
  {rates: [4, 2], note: '总速率加倍，寿命减半。实线比原来的虚线下降得更快，两条通道的比例仍为 2∶1。'},
  {rates: [1.5, 1.5], note: '总速率仍为 3 μs⁻¹，衰减曲线不变。两条通道各占一半，末态分布变了。'},
];

// SVG plot covers 0–1.2 µs horizontally and 0–100% remaining population vertically.
const plotArea = {left: 60, right: 423, bottom: 197, height: 160, endTime: 1.2};
function decayPath(totalRate) {
  const {left, right, bottom, height, endTime} = plotArea;
  const span = right - left;
  return 'M' + Array.from({length: span + 1}, (_, offset) => {
    const time = offset / span * endTime;
    const y = bottom - height * Math.exp(-totalRate * time);
    return (left + offset) + ',' + y.toFixed(3);
  }).join('L');
}

export function initLifetimeArticle(root) {
  root.innerHTML = article;
  const {lifetime, lines, predicted, total} = example;
  initFirstJump(root, example);
  initRydbergPicture(root);
  const select = id => root.querySelector('#wiki' + id);
  const million = rate => `${(rate/1e6).toFixed(2)} × 10⁶`;
  const addRow = (id, label, ...values) => {
    const row = select(id).insertRow();
    const heading = root.ownerDocument.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const value of values) row.insertCell().textContent = value;
  };

  select('D1Lifetime').textContent = `${lifetime.value} ± ${lifetime.uncertainty} ${lifetime.unit}`;
  for (const {branch, wavelength, dipole, uncertainty, rate, inferred} of lines) {
    const beta = formatDecayBranch(branch);
    addRow('D1Branches', branch.label, beta, `约 ${Math.round(1000 * branch.value)} 个`);
    addRow('Prediction', branch.label, wavelength.toFixed(1),
      `${dipole.toFixed(2)}(${Math.round(uncertainty*100)})`,
      (rate / 1e6).toPrecision(3), Number((rate / predicted * 100).toPrecision(3)) + '%');
    addRow('Inferred', branch.label, beta, inferred < 1e5
      ? `${(inferred/1e4).toFixed(2)} × 10⁴` : million(inferred));
  }
  select('PredictedLife').textContent = Math.round(1e9 / predicted) + ' ns';
  select('PredictedTotal').textContent = million(predicted) + ' s⁻¹';
  select('RateTotal').textContent = million(total) + ' s⁻¹';
  // Use the database's J-reduced 1389 nm inputs and the same SI constants as the workbench.
  const wavelength = getQuantity('T5', 'wavelength_vac_nm')?.value;
  const dipole = getQuantity('T5', 'd_num')?.value;
  if (wavelength > 0 && dipole > 0 && lifetime?.value > 0) {
    const partialRate = d1Rate(wavelength, dipole);
    select('RateWavelength').textContent = wavelength.toFixed(2);
    select('RateDipole').textContent = dipole.toFixed(2);
    select('RatePartial').textContent = million(partialRate) + ' s⁻¹';
    select('RateBranch').textContent = `${(100 * partialRate / total).toFixed(1)}%`;
  }
  const buttons = [...root.querySelectorAll('.segments button')];

  function showExample(index) {
    const {rates, note} = examples[index];
    const [first, second] = rates;
    const totalRate = first + second;
    const lifetime = 1 / totalRate;
    const {left, right, bottom, height, endTime} = plotArea;
    const x = left + (right - left) * lifetime / endTime;
    const y = bottom - height / Math.E;

    buttons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
    select('Sum').textContent = `Γ = ${first} + ${second} = ${totalRate} μs⁻¹`;
    select('Life').textContent = `τ = ${lifetime.toFixed(3)} μs`;
    rates.forEach((rate, channel) => {
      const number = channel + 1;
      select('A' + number).setAttribute('stroke-width', 2 * rate);
      select('Rate' + number).textContent = `${['A₁', 'A₂'][channel]} = ${rate}`;
      select('B' + number).textContent = `${Number((100 * rate / totalRate).toFixed(1))}%`;
    });
    const path = decayPath(totalRate);
    select('Curve').setAttribute('d', path);
    select('Shade').setAttribute('d', `${path}L${right} ${bottom}H${left}Z`);
    select('Ref').setAttribute('d', index === 1 ? decayPath(3) : '');
    select('Dot').setAttribute('cx', x);
    select('Dot').setAttribute('cy', y);
    select('Tau').setAttribute('x', x + 8);
    select('Marks').setAttribute('d', `M${left} ${y}H${x}V${bottom}`);
    select('Conclusion').textContent = note;
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => showExample(index)));
  showExample(0);
}
