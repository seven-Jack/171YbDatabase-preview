import {propertiesData} from './generated/properties.js';

function freeze(value) {
  if (value && typeof value==='object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

/** Reference-only physical-property records; no model is evaluated at runtime. */
export const PROPERTIES=freeze(propertiesData);
export const PROPERTIES_VERSION=PROPERTIES.propertiesVersion;
export const CLOCK_MAGIC_REFERENCES = Object.freeze(PROPERTIES.magicWavelengths.filter(record =>
  ['magic-clock-459', 'triple-magic-759'].includes(record.id)));
export const getPropertySource=sourceId=>PROPERTIES.sources.find(source=>source.id===sourceId)||null;
export const getStaticPolarizability=stateId=>PROPERTIES.staticPolarizabilities.find(record=>record.stateId===stateId)||null;
export const getDynamicPolarizabilityModel=transitionId=>PROPERTIES.dynamicPolarizabilityModels?.find(record=>record.transitionId===transitionId)||null;
export const getInteractionAnchor=id=>PROPERTIES.interactionAnchors.find(record=>record.id===id)||null;
