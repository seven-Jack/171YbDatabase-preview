import {
  rydbergC6Metadata, rydbergC6Rows, rydbergPairPotentialExtended, rydbergPairPotentialFine,
} from './generated/rydberg-c6.js';

export const RYDBERG_C6_DATASET = rydbergC6Metadata.sourceId;
export { rydbergC6Metadata, rydbergC6Rows };
const byTransition = new Map(rydbergC6Rows.map(row => [row.id, row]));
const fineByTransition = new Map(rydbergPairPotentialFine.map(curve => [curve.stateId, curve]));

/** Only exact R017 nS branches have a calculated same-state, stretched pair. */
export const getRydbergC6 = transitionId => byTransition.get(transitionId) ?? null;
export function getRydbergPairPotential(transitionId, tier = 'fine') {
  if (tier === 'extended' && transitionId === rydbergPairPotentialExtended.stateId) return rydbergPairPotentialExtended;
  return fineByTransition.get(transitionId) ?? null;
}

export function getRydbergPairCoverage() {
  const ratios = [];
  const unbracketed = [];
  for (const curve of rydbergPairPotentialFine) {
    const row = getRydbergC6(curve.stateId);
    const crossing = curve.tenPercentDeviationCrossing;
    if (crossing) ratios.push(crossing.linearEstimate_um / row.rc_um);
    else unbracketed.push({ n: row.n, outerRadius: curve.points.at(-1).R_um, deviation: curve.outerRelativeDeviation });
  }
  ratios.sort((a, b) => a - b);
  const middle = Math.floor(ratios.length / 2);
  return {
    c6Count: rydbergC6Rows.length,
    curveCount: rydbergPairPotentialFine.length,
    bracketedCount: ratios.length,
    minRatio: ratios.at(0),
    medianRatio: ratios.length % 2 ? ratios[middle] : (ratios[middle - 1] + ratios[middle]) / 2,
    maxRatio: ratios.at(-1),
    unbracketed,
  };
}
