import { CATALOG, getQuantity, getTransitionRecord } from './catalog.js';
import { getDecayRecord } from './decay.js';
import { branchingRate, decayRates } from '../physics/lifetime.js';

const coreIds = new Set(CATALOG.levels.coreLevelIds.filter(id => id !== CATALOG.hyperfine.saved65S.levelId));
const transitionsByUpper = Map.groupBy(CATALOG.transitions.coreTransitionIds.map(getTransitionRecord), record => record.upperLevelId);

export function getLifetimeData(levelId, preferredTransitionId) {
  if (!coreIds.has(levelId)) return null;
  const decay = getDecayRecord(levelId);
  const transitions = transitionsByUpper.get(levelId) ?? [];
  const candidates = transitions.filter(record => Number.isFinite(record.quantities.lifetime_ns?.value));
  const record = candidates.find(item => item.id === preferredTransitionId) ?? candidates[0];
  const lifetime = record ? getQuantity(record.id,'lifetime_ns') : null;
  const rates = decayRates(lifetime ? lifetime.value * 1e-9 : null);
  return { transitionId:record?.id ?? null, lifetime, decay, rates,
    branches:(decay?.branches ?? []).map(branch => ({...branch, rate:branchingRate(branch.value, rates?.gamma)})) };
}
