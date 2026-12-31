import { C, EA0, EPS0 } from './constants.js';

const h = 6.62607015e-34; // J s, SI defining constant
const alphaAtomicUnit = 1.64877727212e-41; // C² m²/J, CODATA 2022
const resonanceHalfWidthNm = 0.5;
const thzNm = C / 1e3;
const lightShiftFactor = alphaAtomicUnit * 1e4 / (2 * h * C * EPS0);

export function wavelengthFrequency(value) {
  const converted = thzNm / value;
  return Number.isFinite(converted) && converted > 0 ? converted : null;
}

export function compareMagicWavelengths(model, references) {
  return references.map(record => {
    const known = record.wavelength.value;
    const { roots } = model.scan(known - 2, known + 2);
    const [root] = roots.toSorted((a, b) => Math.abs(a.wavelength - known) - Math.abs(b.wavelength - known));
    return { record, root, difference: root?.wavelength - known };
  });
}

function scalarEvaluator({ lines, offsetHzPerWcm2 }) {
  const offset = -(offsetHzPerWcm2 ?? 0) / lightShiftFactor;
  const terms = lines.map(({frequencyTHz, dipoleEa0}) => {
    const amplitude = (2 / 3) * (EA0 * dipoleEa0) ** 2 / (h * 1e12 * alphaAtomicUnit);
    return { frequencyTHz, coefficient: amplitude * frequencyTHz };
  });
  return frequency => terms.reduce((alpha, term) =>
    alpha + term.coefficient / ((term.frequencyTHz - frequency) * (term.frequencyTHz + frequency)), offset);
}

function bracketedRoot(evaluate, lo, hi, sign) {
  // The brackets come from one off-resonant interval, so no pole can be mistaken for a root.
  while (hi - lo > 1e-10) {
    const mid = (lo + hi) / 2;
    if (Math.sign(evaluate(mid)) === sign) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Höhn Table I far-detuned electronic J=0 model. The published partial linewidths
 * were converted to Racah J-reduced dipoles using the supplement's decay formula. */
export function createScalarPolarizabilityModel(record) {
  const [lowerAlpha, upperAlpha] = record.levels.map(scalarEvaluator);
  const poles = record.levels.flatMap(level => level.lines.map(line => wavelengthFrequency(line.frequencyTHz))).sort((a, b) => a - b);
  const guards = poles.map(pole => ({ min: pole - resonanceHalfWidthNm, max: pole + resonanceHalfWidthNm, pole }));
  const evaluate = nm => {
    const frequency = wavelengthFrequency(nm);
    const lower = lowerAlpha(frequency), upper = upperAlpha(frequency);
    return { lower, upper, delta: upper - lower };
  };

  function at(nm, intensity) {
    if (!Number.isFinite(nm) || nm < record.wavelengthMinNm) return {status: 'out-of-range'};
    if (guards.some(guard => nm > guard.min && nm < guard.max)) return {status: 'resonance'};
    const result = evaluate(nm);
    const shift = -result.delta * lightShiftFactor * intensity;
    return {
      status: 'ok', ...result,
      shiftHz: intensity >= 0 && Number.isFinite(shift) ? shift : null,
    };
  }

  function scan(min, max) {
    const blocked = guards.filter(guard => min < guard.max && max > guard.min);
    const spans = [];
    let start = min;
    for (const guard of blocked) {
      if (start < guard.min) spans.push([start, guard.min]);
      start = Math.max(start, guard.max);
    }
    if (start < max) spans.push([start, max]);
    const roots = spans.flatMap(([left, right]) => {
      const roots = [];
      const steps = Math.ceil((right - left) / 0.25);
      let lo = left;
      let sign = Math.sign(evaluate(lo).delta);
      for (let index = 1; index <= steps; index++) {
        const hi = left + (right - left) * index / steps;
        const next = Math.sign(evaluate(hi).delta);
        if (sign !== next && sign !== 0) roots.push(bracketedRoot(nm => evaluate(nm).delta, lo, hi, sign));
        if (index === 1 && sign === 0) roots.push(lo);
        lo = hi;
        sign = next;
      }
      return roots.map(wavelength => ({ wavelength, alpha: evaluate(wavelength).lower }));
    });
    const curves = spans.map(([left, right]) => {
      const count = Math.max(2, Math.ceil(500 * (right - left) / (max - min)));
      return Array.from({length: count + 1}, (_, index) => {
        const wavelength = left + (right - left) * index / count;
        return { wavelength, ...evaluate(wavelength) };
      });
    });
    return { roots, blocked, curves };
  }

  return { at, scan, staticAlpha: [lowerAlpha(0), upperAlpha(0)], resonanceHalfWidthNm };
}
