import article from './generated/gyromagnetic.js';
// Gyromagnetic-ratio formulae used by the Wiki article. The sign convention is
// ΔE = g_F μ_B m_F B and ω_L = γ_F B, so γ_F = g_F μ_B / ℏ.

import { nuclearG, nuclearMoment } from '../../catalog/zeeman.js';
import { formatMeasurementWithUncertainty } from '../../utils/format.js';

import { bohrMagnetonKHzPerGauss, gyromagneticRatio, hyperfineGF, landeGJ, YB171_NUCLEAR_G_BOHR } from '../../physics/gyromagnetic.js';

export {
  BOHR_MAGNETON_HZ_PER_T,
  GAUSS_PER_TESLA,
  ELECTRON_SPIN_G,
  YB171_GROUND_ZEEMAN_KHZ_PER_G,
  YB171_NUCLEAR_G_BOHR,
  bohrMagnetonKHzPerGauss,
  landeGJ,
  hyperfineGF,
  gyromagneticRatio,
} from '../../physics/gyromagnetic.js';

// Adopted/theoretical g_J values and linear Zeeman coefficients from Kroeze,
// Kristensen & Pucher (2026), Table 5. A null gJ marks J=0 states, which
// use the tabulated weak-field coefficient directly.
export const YB171_GYROMAGNETIC_EXAMPLES = Object.freeze([
  Object.freeze({state: '¹S₀', J: 0, F: 0.5, gJ: null, reported: -0.7505, uncertainty: 0.0006, evidence: '文献推导'}),
  Object.freeze({state: '³P₀', J: 0, F: 0.5, gJ: null, reported: -1.1496, uncertainty: 0.0006, evidence: '实验汇编'}),
  Object.freeze({state: '³P₁', J: 1, F: 0.5, gJ: 1.492820, reported: 2786.10, uncertainty: 0.06, evidence: '实验汇编'}),
  Object.freeze({state: '³P₁', J: 1, F: 1.5, gJ: 1.492820, reported: 1392.674, uncertainty: 0.029, evidence: '实验汇编'}),
  Object.freeze({state: '³P₂', J: 2, F: 1.5, gJ: 1.501, reported: 2521, uncertainty: null, evidence: '理论推导'}),
  Object.freeze({state: '³P₂', J: 2, F: 2.5, gJ: 1.501, reported: 1681, uncertainty: null, evidence: '理论推导'}),
  Object.freeze({state: '³D₁', J: 1, F: 0.5, gJ: 0.499, reported: 931, uncertainty: null, evidence: '理论推导'}),
  Object.freeze({state: '³D₁', J: 1, F: 1.5, gJ: 0.499, reported: 465, uncertainty: null, evidence: '理论推导'}),
  Object.freeze({state: '³S₁', J: 1, F: 0.5, gJ: 2.01, reported: 3751, uncertainty: 19, evidence: '实验汇编'}),
  Object.freeze({state: '³S₁', J: 1, F: 1.5, gJ: 2.01, reported: 1875, uncertainty: 9, evidence: '实验汇编'}),
]);

function formatNumber(value, digits = 6) {
  return Number(value.toPrecision(digits)).toString();
}

function formatReported(row) {
  if (row.uncertainty === null) return `约 ${row.reported}`;
  return `${row.reported} ± ${row.uncertainty}`;
}

export function gyromagneticExampleRows() {
  return YB171_GYROMAGNETIC_EXAMPLES.map(row => {
    if (row.gJ === null) {
      const gF = row.reported / bohrMagnetonKHzPerGauss();
      return {...row, gF, calculated: row.reported};
    }
    const gF = hyperfineGF(0.5, row.J, row.F, row.gJ);
    return {...row, gF, calculated: gyromagneticRatio(gF).khzPerGauss};
  });
}

export function initGyromagneticArticle(root) {
  root.innerHTML = article;
  const select = id => root.querySelector('#' + id);
  select('wikiGyroLSExample').textContent = `g_J = ${landeGJ(1, 1, 1).toFixed(6)}`;
  select('wikiGyroNuclearG').innerHTML = `g<sub>I</sub><sup>(B)</sup> = ${YB171_NUCLEAR_G_BOHR.toExponential(6)}`;
  select('wikiGyroNuclearBoundary').textContent = nuclearG.boundary;
  select('wikiGyroNuclearMoment').textContent = formatMeasurementWithUncertainty(nuclearMoment.measurement);
  select('wikiGyroNuclearMoment').dataset.nuclearMoment = nuclearMoment.measurement.value;
  select('wikiGyroBohrScale').textContent = bohrMagnetonKHzPerGauss().toFixed(6);

  const workedGF = hyperfineGF(0.5, 1, 1.5, 1.492820);
  const workedGamma = gyromagneticRatio(workedGF).khzPerGauss;
  select('wikiGyroWorkedGF').innerHTML = `g<sub>F</sub> = ${workedGF.toFixed(9)}`;
  select('wikiGyroWorkedGamma').textContent = workedGamma.toFixed(3);
  select('wikiGyroWorkedSplit').textContent = (workedGamma * 5 / 1e3).toFixed(3);

  const body = select('wikiGyroRows');
  for (const row of gyromagneticExampleRows()) {
    const tr = root.ownerDocument.createElement('tr');
    const values = [
      row.state,
      row.F === 0.5 ? '1/2' : row.F === 1.5 ? '3/2' : '5/2',
      row.gJ === null ? '—' : row.gJ.toString(),
      formatNumber(row.gF),
      formatNumber(row.calculated),
      formatReported(row),
      row.evidence,
    ];
    values.forEach((value, index) => {
      const cell = root.ownerDocument.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.scope = 'row';
      cell.textContent = value;
      tr.append(cell);
    });
    body.append(tr);
  }
}
