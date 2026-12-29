import {
  rydbergC6Metadata, rydbergC6Rows, rydbergPairPotentialExtended, rydbergPairPotentialFine,
} from './generated-rydberg-c6.js';

export const RYDBERG_C6_DATASET = rydbergC6Metadata.sourceId;
const byTransition = new Map(rydbergC6Rows.map(row => [row.id, row]));
const fineByTransition = new Map(rydbergPairPotentialFine.map(curve => [curve.stateId, curve]));

/** Only exact R017 nS branches have a calculated same-state, stretched pair. */
export const getRydbergC6 = transitionId => byTransition.get(transitionId) ?? null;
export function getRydbergPairPotential(transitionId, tier = 'fine') {
  if (tier === 'extended' && transitionId === rydbergPairPotentialExtended.stateId) return rydbergPairPotentialExtended;
  return fineByTransition.get(transitionId) ?? null;
}
