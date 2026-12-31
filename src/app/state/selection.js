import { CATALOG, CORE_TRANSITIONS, RYDBERG_QC_TRANSITIONS, RYDBERG_SERIES_TRANSITIONS, getLevelRecord, getTransitionRecord } from '../../catalog/catalog.js';
import { cg, channelKey, computeCGChannels, getFs } from '../../physics/angular.js';

export const selectionTransitions = new Map([...CORE_TRANSITIONS, ...RYDBERG_QC_TRANSITIONS, ...RYDBERG_SERIES_TRANSITIONS]
  .map(transition => [transition.id, transition]));
const polarizationQ = new Map([['pi', 0], ['sigmap', 1], ['sigmam', -1]]);
const polarizationLabel = ['σ⁻', 'π', 'σ⁺'];
const signed = value => value > 0 ? `+${value}` : String(value);

export class SelectionLinkError extends Error {
  constructor(message, requested = null, snapshot = null, status = 'mismatch') {
    super(message);
    this.snapshot = snapshot;
    this.issue = { status, message, requested };
  }
}

export function saveSelection({ transition, F_lower, F_upper, pol, selectedChannel, toolLevelId }) {
  return {
    transitionId: transition.id, F_lower, F_upper, pol,
    key: selectedChannel ? channelKey(selectedChannel) : null,
    levelId: toolLevelId ?? null,
  };
}

export function resolveSelection(saved) {
  const transition = selectionTransitions.get(saved?.transitionId);
  if (!transition) throw new SelectionLinkError('当前版本未收录所请求的跃迁。', saved);
  const { lowerLevelId, upperLevelId } = getTransitionRecord(transition.id);
  const J_lower = getLevelRecord(lowerLevelId).attributes.J;
  const J_upper = transition.upperJ ?? getLevelRecord(upperLevelId).attributes.J;
  const { F_lower, F_upper, pol, key, levelId = null } = saved;
  const q = polarizationQ.get(pol);
  if (!getFs(J_lower).includes(F_lower) || !getFs(J_upper).includes(F_upper) ||
      (transition.Fp !== undefined && transition.Fp !== F_upper) || q === undefined) {
    throw new SelectionLinkError('超精细分支或偏振与当前数据不匹配。', saved, { transition });
  }
  const base = { transition, F_lower, F_upper, pol, selectedChannel: null, toolLevelId: null };
  if (levelId !== null && !CATALOG.levels.coreLevelIds.includes(levelId)) {
    throw new SelectionLinkError('当前版本未收录所请求的能级。', saved, base);
  }
  const selectedChannel = key === null ? null : computeCGChannels({transition, J_lower, J_upper, dReduced:transition.d_num || 0})
    .find(channel => channelKey(channel) === key && channel.F === F_lower && channel.Fp === F_upper && channel.q === q && Math.abs(channel.matEl) > 0);
  if (key !== null && !selectedChannel) {
    const fields = typeof key === 'string' ? key.split('|') : [];
    const [F, m, Fp, mp, requestedQ] = fields.map(Number);
    const magnetic = (total, projection) => Math.abs(projection) <= total && Number.isInteger(total + projection);
    if (fields.length === 5 && fields.every(Boolean) && F === F_lower && Fp === F_upper &&
        requestedQ === q && magnetic(F, m) && magnetic(Fp, mp)) {
      if (mp - m !== q) {
        throw new SelectionLinkError(`${polarizationLabel[q+1]} 需要 ΔmF=${signed(q)}，当前 ΔmF=${signed(mp-m)}。`, saved, base, 'forbidden');
      }
      if (String(transition.multipole).startsWith('E1') && Math.abs(cg(F, m, 1, q, Fp, mp)) < 1e-10) {
        throw new SelectionLinkError('该 mF 通道的角向系数为零。', saved, base, 'forbidden');
      }
    }
    throw new SelectionLinkError('当前版本无法对应所请求的 mF 通道。', saved, base);
  }
  return { ...base, selectedChannel, toolLevelId:levelId };
}

export function encodeSelection(state) {
  const { transitionId, F_lower, F_upper, pol, key, levelId } = saveSelection(state);
  return JSON.stringify([transitionId, F_lower, F_upper, pol, key, levelId]);
}

export function decodeSelection(text) {
  if (text.length > 240) throw new SelectionLinkError('选择记录过长。');
  let fields;
  try { fields = JSON.parse(text); }
  catch { throw new SelectionLinkError('选择记录格式无效。'); }
  if (!Array.isArray(fields) || fields.length !== 6) throw new SelectionLinkError('选择记录格式无效。');
  const [transitionId, F_lower, F_upper, pol, key, levelId] = fields;
  return resolveSelection({transitionId, F_lower, F_upper, pol, key, levelId});
}
