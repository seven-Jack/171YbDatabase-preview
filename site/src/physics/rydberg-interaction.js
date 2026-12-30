const mhzPerGhz = 1000;

function rydbergInteractionShift(c6GHzUm6, distanceUm) {
  return Math.sign(c6GHzUm6) * 10 ** (Math.log10(Math.abs(c6GHzUm6) * mhzPerGhz) - 6 * Math.log10(distanceUm));
}

export function rydbergCautionDistance({ rc_um }, potential) {
  if (potential) return potential.tenPercentDeviationCrossing?.linearEstimate_um ?? potential.points.at(-1).R_um;
  return rc_um;
}

export function evaluateRydbergInteraction(row, distanceUm, rabiMHz, potential) {
  const { c6_GHz_um6: c6, rc_um: rc } = row;
  const hasDistance = Number.isFinite(distanceUm) && distanceUm > 0;
  const hasRabi = Number.isFinite(rabiMHz) && rabiMHz > 0;
  // Both sides of |V(R_b)|/h = Ω/2π are ordinary frequencies in MHz.
  const blockadeUm = hasRabi ? 10 ** ((Math.log10(Math.abs(c6) * mhzPerGhz) - Math.log10(rabiMHz)) / 6) : null;
  const caution = rydbergCautionDistance(row, potential);
  const gridEnd = potential?.points.at(-1).R_um;
  const warningAt = distance => {
    if (gridEnd !== undefined && distance > gridEnd) return 'outside-grid';
    if (distance < rc) return 'invalid';
    if (distance < caution || distance === caution && potential && !potential.tenPercentDeviationCrossing) return 'caution';
    return null;
  };
  const shift = hasDistance ? rydbergInteractionShift(c6, distanceUm) : null;
  const shiftOutOfRange = shift !== null && (!Number.isFinite(shift) || shift === 0 && c6 !== 0);
  return {
    shiftMHz: shiftOutOfRange ? null : shift,
    shiftOutOfRange,
    blockadeUm,
    distanceWarning: hasDistance ? warningAt(distanceUm) : null,
    blockadeWarning: blockadeUm === null ? null : warningAt(blockadeUm),
  };
}

// The scan was calculated from large to small R, so the lower-R point stores the overlap for each segment.
export const isContinuousPairSegment = inner => inner.overlapWithPreviousR >= 0.5;
export const interpolatePairShift = (inner, outer, weight) => inner.V_over_h_MHz + weight * (outer.V_over_h_MHz - inner.V_over_h_MHz);

function samplePairPotential(points, distanceUm) {
  const index = points.findIndex(point => point.R_um >= distanceUm);
  const outer = points[index];
  if (outer?.R_um === distanceUm) {
    return { shiftMHz: outer.V_over_h_MHz, interpolated: false, mixed: outer.targetOverlap < 0.5 };
  }
  if (index < 1) return null;
  const inner = points[index - 1];
  const weight = (distanceUm - inner.R_um) / (outer.R_um - inner.R_um);
  const shiftMHz = interpolatePairShift(inner, outer, weight);
  const branchChange = !isContinuousPairSegment(inner);
  return { shiftMHz, interpolated: true, branchChange, mixed: branchChange || Math.min(inner.targetOverlap, outer.targetOverlap) < 0.5 };
}

function pairBlockadeRadius(points, rabiMHz) {
  if (!(Number.isFinite(rabiMHz) && rabiMHz > 0)) return null;
  for (let index = points.length - 1; index >= 0; index--) {
    const outer = points[index];
    const outerShift = outer.V_over_h_MHz;
    if (Math.abs(outerShift) === rabiMHz) return outer.R_um;
    const inner = points[index - 1];
    if (!inner || !isContinuousPairSegment(inner)) continue;
    const innerShift = inner.V_over_h_MHz;
    const roots = [-rabiMHz, rabiMHz]
      .map(target => (target - innerShift) / (outerShift - innerShift))
      .filter(weight => weight > 0 && weight < 1);
    if (roots.length) return inner.R_um + Math.max(...roots) * (outer.R_um - inner.R_um);
  }
  return null;
}

export function evaluateRydbergPairPotential({ points }, distanceUm, rabiMHz) {
  const blockadeUm = pairBlockadeRadius(points, rabiMHz);
  return {
    sample: samplePairPotential(points, distanceUm),
    blockadeUm,
    blockadeShiftMHz: blockadeUm === null ? null : samplePairPotential(points, blockadeUm).shiftMHz,
  };
}
