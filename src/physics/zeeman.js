import { I } from './constants.js';
import { BOHR_MAGNETON_HZ_PER_T, ELECTRON_SPIN_G, GAUSS_PER_TESLA, gyromagneticRatio, hyperfineGF } from './gyromagnetic.js';

export const bohrHzPerGauss = BOHR_MAGNETON_HZ_PER_T / GAUSS_PER_TESLA;
// CODATA 2022 proton/electron mass ratio; μ_N/μ_B is its reciprocal.
const nuclearToBohrMagneton = 1 / 1836.152673426;
// Earlier single-channel level objects used the adopted ¹⁷¹Yb moment implicitly.
const legacyNuclearMomentMuN = 0.4923;

export function zeemanGF({ J, gJ, gI, linearKHzPerGauss, branches, nuclearMomentMuN }, F) {
  if (branches) {
    const branch = branches[F];
    if (!branch) return null;
    if (branch.kind === 'measurement') return branch.gMeasured;
    if (branch.kind === 'model') return branch.gModel;
    // Pure 6sns ³S₁, F=3/2: project S=J=1 and I=1/2 onto F.
    const moment = branch.kind === 'single-channel' && nuclearMomentMuN === undefined
      ? legacyNuclearMomentMuN : nuclearMomentMuN;
    const rydbergNuclearG = -moment * nuclearToBohrMagneton / I;
    return hyperfineGF(I, 1, F, ELECTRON_SPIN_G, rydbergNuclearG);
  }
  if (J === 0) return linearKHzPerGauss * 1000 / bohrHzPerGauss;
  return hyperfineGF(I, J, F, gJ, gI);
}

export function zeemanSublevels(level, fieldGauss) {
  return level.Fs.flatMap(F => {
    const gF = zeemanGF(level, F);
    const gamma = Number.isFinite(gF) ? gyromagneticRatio(gF) : null;
    return Array.from({ length: 2 * F + 1 }, (_, index) => {
      const m = index - F;
      return { F, m, gF, gamma, shiftHz: zeemanShiftHz(level, F, m, fieldGauss) };
    });
  });
}

/** The branch label F is the state connected to B = 0 at fixed mF. */
export function zeemanShiftHz(level, F, m, fieldGauss) {
  const { J, gJ, gI, hyperfineHz: A, linearKHzPerGauss, branches, linearLimitGauss } = level;
  if (branches) {
    const gF = zeemanGF(level, F);
    return Number.isFinite(gF) && Math.abs(fieldGauss) <= linearLimitGauss ? gF * bohrHzPerGauss * m * fieldGauss : null;
  }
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
  const lowerShift = zeemanShiftHz(lower, channel.F, channel.m, fieldGauss);
  const upperShift = zeemanShiftHz(upper, channel.Fp, channel.mp, fieldGauss);
  return lowerShift === null || upperShift === null ? null : upperShift - lowerShift;
}
