import { C, EA0, EPS0, HBAR } from './constants.js';

export function decayRates(lifetimeSeconds) {
  if (!Number.isFinite(lifetimeSeconds) || lifetimeSeconds <= 0) return null;
  const gamma = 1 / lifetimeSeconds;
  return { gamma, linewidthHz:gamma / (2 * Math.PI) };
}

export function branchingRate(beta, gamma) {
  return Number.isFinite(beta) && Number.isFinite(gamma) ? beta * gamma : null;
}

/** detuningHz is Delta/(2*pi). gamma is the total upper-state decay rate. */
export function scatteringRate(gamma, detuningHz, saturation) {
  if (![gamma, detuningHz, saturation].every(Number.isFinite) || gamma <= 0 || saturation < 0) return null;
  const detuningOverGamma = 2 * Math.PI * detuningHz / gamma;
  return gamma / 2 * (saturation / (1 + saturation + 4 * detuningOverGamma ** 2));
}

export function saturationIntensity(gamma, dipoleEa0) {
  if (![gamma, dipoleEa0].every(Number.isFinite) || gamma <= 0 || dipoleEa0 === 0) return null;
  return C * EPS0 / 4 * (HBAR * gamma / (Math.abs(dipoleEa0) * EA0)) ** 2;
}
