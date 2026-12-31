// Compatibility entry for the offline C₆ data generator.
const generator = require('./data/generate/rydberg-c6.cjs');
// These paths also remain readable for callers resolving them from the repository root.
const archive = 'data/literature/rydcalc-c6/rydberg-c6.json';
const generated = 'src/data/generated-rydberg-c6.js';
module.exports = { ...generator, archive, generated };
if (require.main === module) generator.exportRydbergC6({ check: process.argv.includes('--check') });
