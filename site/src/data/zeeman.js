import { CATALOG, getLevelRecord } from './catalog.js';
import { PROPERTIES } from './properties.js';

const byState = Map.groupBy(PROPERTIES.magneticResponse.filter(record => record.stateId), record => record.stateId);
export const nuclearG = PROPERTIES.magneticResponse.find(record => record.quantity === 'nuclear-g-effective');
export const nuclearMoment = PROPERTIES.magneticResponse.find(record => record.quantity === 'nuclear-moment');

export function getZeemanLevel(stateId) {
  const records = byState.get(stateId);
  const level = getLevelRecord(stateId);
  if (!records || !level) return null;
  const { term, config, J } = level.attributes;
  const hfs = CATALOG.hyperfine.states[term];
  if (hfs?.levelId !== stateId) return null;
  const gJ = records.find(record => record.quantity === 'electron-g');
  const linear = records.find(record => record.quantity === 'linear-zeeman');
  if (J === 0 ? !linear : !gJ || !hfs.legacy.A) return null;
  return {
    term, config, J, Fs: hfs.legacy.levels.map(({F}) => F),
    hyperfineHz: hfs.legacy.A * 1e6, gJ: gJ?.measurement.value ?? null,
    gI: nuclearG.measurement.value, linearKHzPerGauss: linear?.measurement.value ?? null,
    source: gJ ?? linear, hyperfineSource: hfs,
  };
}
