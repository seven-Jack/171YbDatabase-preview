import { C, EA0, EPS0, HBAR, PhysicsInputError } from './constants.js';
import { powerFromRabiHz, spRabi, waistFromRabiHz } from './rabi.js';
import { checkedMagnitude, toSI } from './units.js';

function beamArea(waist_um) {
  const waist = toSI(waist_um, 'length', 'µm');
  return checkedMagnitude(Math.PI * waist * waist, 'waist', true);
}

function validateInverseIntensity(d_ea0, frequency_Hz) {
  const omega = checkedMagnitude(2 * Math.PI * frequency_Hz, 'rabi', frequency_Hz > 0);
  const electricField = checkedMagnitude(omega * HBAR / (d_ea0 * EA0), 'rabi', frequency_Hz > 0);
  return checkedMagnitude(electricField * electricField * EPS0 * C / 2, 'rabi', frequency_Hz > 0);
}

export function evaluateRabiWorkpoint(d_ea0, power_mW, waist_um) {
  const area = beamArea(waist_um);
  const power = toSI(power_mW, 'power', 'mW');
  const intensity = checkedMagnitude(2 * power / area, 'beamIntensity', power > 0);
  checkedMagnitude(2 * intensity / (C * EPS0), 'beamIntensity', power > 0);
  const result = spRabi(d_ea0, power_mW, waist_um);
  checkedMagnitude(result.fR, 'rabi', power > 0);
  if (power > 0) checkedMagnitude(result.tPi, 'rabi', true);
  return result;
}

export function solveRabiPower(d_ea0, frequency_Hz, waist_um) {
  beamArea(waist_um);
  validateInverseIntensity(d_ea0, frequency_Hz);
  return checkedMagnitude(powerFromRabiHz(d_ea0, frequency_Hz, waist_um), 'power', frequency_Hz > 0);
}

export function solveRabiWaist(d_ea0, frequency_Hz, power_mW) {
  if (frequency_Hz === 0 || power_mW === 0) {
    const message = frequency_Hz === 0
      ? power_mW === 0
        ? '原子处分量功率和目标频率均为 0，束腰无法唯一确定。'
        : '原子处分量功率为正时，任何有限束腰都产生正频率，无法达到零目标频率。'
      : '原子处分量功率为 0，任何有限束腰都无法达到正目标频率。';
    throw new PhysicsInputError('waist', message);
  }
  const power = toSI(power_mW, 'power', 'mW');
  const intensity = validateInverseIntensity(d_ea0, frequency_Hz);
  checkedMagnitude(2 * power / (Math.PI * intensity), 'waist', true);
  return waistFromRabiHz(d_ea0, frequency_Hz, power_mW);
}
