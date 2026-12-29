const mhzPerGhz = 1000;

function rydbergInteractionShift(c6GHzUm6, distanceUm) {
  return Math.sign(c6GHzUm6) * 10 ** (Math.log10(Math.abs(c6GHzUm6) * mhzPerGhz) - 6 * Math.log10(distanceUm));
}

export const rydbergCautionDistance = ({ Fp, rc_um }) => (Fp === 1.5 ? 1.5 : 1) * rc_um;

export function evaluateRydbergInteraction(row, distanceUm, rabiMHz) {
  const { c6_GHz_um6: c6, rc_um: rc } = row;
  const hasDistance = Number.isFinite(distanceUm) && distanceUm > 0;
  const hasRabi = Number.isFinite(rabiMHz) && rabiMHz > 0;
  // Both sides of |V(R_b)|/h = Ω/2π are ordinary frequencies in MHz.
  const blockadeUm = hasRabi ? 10 ** ((Math.log10(Math.abs(c6) * mhzPerGhz) - Math.log10(rabiMHz)) / 6) : null;
  const caution = rydbergCautionDistance(row);
  const warningAt = distance => distance < rc ? 'invalid' : distance < caution ? 'caution' : null;
  return {
    shiftMHz: hasDistance ? rydbergInteractionShift(c6, distanceUm) : null,
    blockadeUm,
    distanceWarning: hasDistance ? warningAt(distanceUm) : null,
    blockadeWarning: blockadeUm === null ? null : warningAt(blockadeUm),
  };
}
