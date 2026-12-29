import { rydbergC6Metadata, rydbergC6Rows, rydbergPairPotential } from './generated-rydberg-c6.js';

export const RYDBERG_C6_DATASET = rydbergC6Metadata.sourceId;
const byTransition = new Map(rydbergC6Rows.map(row => [row.id, row]));

/** Only exact R017 nS branches have a calculated same-state, stretched pair. */
export const getRydbergC6 = transitionId => byTransition.get(transitionId) ?? null;
export const getRydbergPairPotential = transitionId => transitionId === rydbergPairPotential.stateId ? rydbergPairPotential : null;
