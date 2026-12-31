const catalogFiles = Object.freeze({
  'rydberg-series.json': 'data/levels/rydberg/rydberg-series.json',
  'properties.json': 'data/polarizability/properties.json',
  'evidence.json': 'data/provenance/evidence.json',
});

function dataPath(name) {
  return catalogFiles[name] ?? `data/${name}`;
}

module.exports = { dataPath };
