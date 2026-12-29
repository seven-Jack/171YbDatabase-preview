import { CATALOG, CORE_TRANSITIONS, RYDBERG_QC_TRANSITIONS, RYDBERG_SERIES_TRANSITIONS, getLevelRecord, getTransitionRecord } from '../data/catalog.js';
import { channelKey, computeCGChannels, getFs } from '../physics/angular.js';

export const selectionTransitions = new Map([...CORE_TRANSITIONS, ...RYDBERG_QC_TRANSITIONS, ...RYDBERG_SERIES_TRANSITIONS]
  .map(transition => [transition.id, transition]));
const polarizationQ = new Map([['pi', 0], ['sigmap', 1], ['sigmam', -1]]);

export function saveSelection({ transition, F_lower, F_upper, pol, selectedChannel, toolLevelId }) {
  return {
    transitionId: transition.id, F_lower, F_upper, pol,
    key: selectedChannel ? channelKey(selectedChannel) : null,
    levelId: toolLevelId ?? null,
  };
}

export function resolveSelection(saved) {
  const transition = selectionTransitions.get(saved?.transitionId);
  if (!transition) throw Error('当前版本未收录该跃迁。');
  const { lowerLevelId, upperLevelId } = getTransitionRecord(transition.id);
  const J_lower = getLevelRecord(lowerLevelId).attributes.J;
  const J_upper = transition.upperJ ?? getLevelRecord(upperLevelId).attributes.J;
  const { F_lower, F_upper, pol, key, levelId = null } = saved;
  const q = polarizationQ.get(pol);
  if (!getFs(J_lower).includes(F_lower) || !getFs(J_upper).includes(F_upper) ||
      (transition.Fp !== undefined && transition.Fp !== F_upper) || q === undefined) {
    throw Error('超精细分支或偏振与当前数据不匹配。');
  }
  if (levelId !== null && !CATALOG.levels.coreLevelIds.includes(levelId)) throw Error('当前版本未收录该能级。');
  const selectedChannel = key === null ? null : computeCGChannels({transition, J_lower, J_upper, dReduced:transition.d_num || 0})
    .find(channel => channelKey(channel) === key && channel.F === F_lower && channel.Fp === F_upper && channel.q === q && Math.abs(channel.matEl) > 0);
  if (key !== null && !selectedChannel) throw Error('当前版本未收录该 mF 通道。');
  return { transition, F_lower, F_upper, pol, selectedChannel, toolLevelId:levelId };
}

export function encodeSelection(state) {
  const { transitionId, F_lower, F_upper, pol, key, levelId } = saveSelection(state);
  return JSON.stringify([transitionId, F_lower, F_upper, pol, key, levelId]);
}

export function decodeSelection(text) {
  if (text.length > 240) throw Error('选择记录过长。');
  const fields = JSON.parse(text);
  if (!Array.isArray(fields) || fields.length !== 6) throw Error('选择记录格式无效。');
  const [transitionId, F_lower, F_upper, pol, key, levelId] = fields;
  return resolveSelection({transitionId, F_lower, F_upper, pol, key, levelId});
}
