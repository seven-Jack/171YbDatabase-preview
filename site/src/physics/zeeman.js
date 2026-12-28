import { I } from './constants.js';
import { BOHR_MAGNETON_HZ_PER_T, GAUSS_PER_TESLA, gyromagneticRatio, hyperfineGF } from '../wiki/gyromagnetic.js';

export const bohrHzPerGauss = BOHR_MAGNETON_HZ_PER_T / GAUSS_PER_TESLA;

export function zeemanGF({ J, gJ, gI, linearKHzPerGauss }, F) {
  if (J === 0) return linearKHzPerGauss * 1000 / bohrHzPerGauss;
  return hyperfineGF(I, J, F, gJ, gI);
}

export function zeemanSublevels(level, fieldGauss) {
  return level.Fs.flatMap(F => {
    const gF = zeemanGF(level, F);
    const gamma = gyromagneticRatio(gF);
    return Array.from({ length: 2 * F + 1 }, (_, index) => {
      const m = index - F;
      return { F, m, gF, gamma, shiftHz: zeemanShiftHz(level, F, m, fieldGauss) };
    });
  });
}

/** The branch label F is the state connected to B = 0 at fixed mF. */
export function zeemanShiftHz({ J, gJ, gI, hyperfineHz: A, linearKHzPerGauss }, F, m, fieldGauss) {
  if (J === 0) return 1000 * linearKHzPerGauss * m * fieldGauss;
  const B = fieldGauss * bohrHzPerGauss;
  const maxM = J + I;
  if (Math.abs(m) === maxM) return Math.sign(m) * (gJ * J + gI * I) * B;

  // In the basis |m−1/2,+1/2〉, |m+1/2,−1/2〉, the diagonal separation
  // is A·m − d and twice the off-diagonal element is A·sqrt((J+1/2)²−m²).
  const d = (gJ - gI) * B;
  const gap = Math.hypot(A * m - d, A * Math.sqrt(maxM ** 2 - m ** 2));
  const gapAtZero = Math.abs(A) * maxM;
  // Rationalization preserves the weak-field limit when the gaps nearly cancel.
  const gapChange = d * ((d - 2 * A * m) / (gap + gapAtZero));
  const branchSign = (F === maxM ? 1 : -1) * Math.sign(A);
  return gJ * B * m + branchSign * gapChange / 2;
}

export function zeemanTransitionHz(lower, upper, channel, fieldGauss) {
  if (!lower || !upper || !channel || !lower.Fs.includes(channel.F) || !upper.Fs.includes(channel.Fp)) return null;
  return zeemanShiftHz(upper, channel.Fp, channel.mp, fieldGauss) - zeemanShiftHz(lower, channel.F, channel.m, fieldGauss);
}
