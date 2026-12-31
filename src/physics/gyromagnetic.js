// Gyromagnetic-ratio formulae. The sign convention is
// ΔE = g_F μ_B m_F B and ω_L = γ_F B, so γ_F = g_F μ_B / ℏ.

export const BOHR_MAGNETON_HZ_PER_T = 1.39962449171e10; // CODATA 2022
export const GAUSS_PER_TESLA = 1e4;
export const ELECTRON_SPIN_G = 2.00231930436092;

// Kroeze et al. Table 5 reports the 171Yb 1S0 Zeeman coefficient directly.
// Since J = 0 and F = I, this equals g_I^(B) μ_B/h and fixes the signed
// nuclear contribution in Bohr-magneton units without importing another
// nuclear-moment convention.
export const YB171_GROUND_ZEEMAN_KHZ_PER_G = -0.7505;
export const YB171_NUCLEAR_G_BOHR = YB171_GROUND_ZEEMAN_KHZ_PER_G
  / bohrMagnetonKHzPerGauss();

export function bohrMagnetonKHzPerGauss() {
  return BOHR_MAGNETON_HZ_PER_T / GAUSS_PER_TESLA / 1e3;
}

export function landeGJ(L, S, J, gL = 1, gS = ELECTRON_SPIN_G) {
  if (![L, S, J, gL, gS].every(Number.isFinite)) throw new TypeError('角动量与 g 因子必须是有限数值');
  if (L < 0 || S < 0 || J <= 0) throw new RangeError('L、S 不能为负，J 必须大于零');
  const j = J * (J + 1);
  return (gL * (j + L * (L + 1) - S * (S + 1))
    + gS * (j - L * (L + 1) + S * (S + 1))) / (2 * j);
}

export function hyperfineGF(I, J, F, gJ, gINuclearBohr = YB171_NUCLEAR_G_BOHR) {
  if (![I, J, F, gJ, gINuclearBohr].every(Number.isFinite)) throw new TypeError('角动量与 g 因子必须是有限数值');
  if (I < 0 || J < 0 || F <= 0) throw new RangeError('I、J 不能为负，F 必须大于零');
  if (F < Math.abs(I - J) - 1e-12 || F > I + J + 1e-12) throw new RangeError('F 不满足 |I−J| ≤ F ≤ I+J');
  const f = F * (F + 1);
  const i = I * (I + 1);
  const j = J * (J + 1);
  return gJ * (f + j - i) / (2 * f)
    + gINuclearBohr * (f + i - j) / (2 * f);
}

export function gyromagneticRatio(gFactor) {
  if (!Number.isFinite(gFactor)) throw new TypeError('g 因子必须是有限数值');
  const hzPerTesla = gFactor * BOHR_MAGNETON_HZ_PER_T;
  return Object.freeze({
    radPerSecondPerTesla: 2 * Math.PI * hzPerTesla,
    hzPerTesla,
    mhzPerGauss: hzPerTesla / GAUSS_PER_TESLA / 1e6,
    khzPerGauss: hzPerTesla / GAUSS_PER_TESLA / 1e3,
  });
}
