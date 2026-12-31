import { CATALOG, getLevelRecord } from './catalog.js';
import { PROPERTIES } from './properties.js';
import { rydbergEntries } from './rydberg-series.js';

const byState = Map.groupBy(PROPERTIES.magneticResponse.filter(record => record.stateId), record => record.stateId);
export const nuclearG = PROPERTIES.magneticResponse.find(record => record.quantity === 'nuclear-g-effective');
export const nuclearMoment = PROPERTIES.magneticResponse.find(record => record.quantity === 'nuclear-moment');

const rydbergReview = PROPERTIES.rydbergZeeman;
const s26ByN = new Map(rydbergReview.fHalf.map(row => [row.n, row]));
const rydbergIds = new Map(rydbergEntries.map(({level, presentation}) => [level.id, presentation.n]));
const legacy65Id = 'yb171-6s65s-3s1-triplet-connected';
const paperId = rydbergReview.sourceIds[0];
const modelSources = [paperId, ...nuclearMoment.sourceIds];

function getRydbergZeemanLevel(stateId, {term, config, F}) {
  const legacy = stateId === legacy65Id;
  const n = legacy ? 65 : rydbergIds.get(stateId);
  if (!n) return null;
  const fHalf = s26ByN.get(n);
  const branches = {};
  if (fHalf && (F === 0.5 || legacy)) {
    branches[0.5] = {
      ...fHalf, kind: 'measurement', sourceIds: [paperId],
      sourceLocator: `Peper 等，表 S26，补充 PDF 第 ${fHalf.pdfPage} 页`,
    };
  }
  if (F === 1.5 || legacy) {
    branches[1.5] = {
      kind: 'single-channel', sourceIds: modelSources,
      sourceLocator: 'Peper 等，第 III A 节与式 (A21)；单通道角动量投影',
    };
  }
  return {
    term, config, n, legacy, branches, paperId, Fs: legacy ? [0.5, 1.5] : [F],
    linearLimitGauss: rydbergReview.linearLimitGauss, supplementUrl: rydbergReview.supplementUrl,
  };
}

export function getZeemanLevel(stateId) {
  const records = byState.get(stateId);
  const level = getLevelRecord(stateId);
  if (!level) return null;
  const rydberg = getRydbergZeemanLevel(stateId, level.attributes);
  if (rydberg) return rydberg;
  if (!records) return null;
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
