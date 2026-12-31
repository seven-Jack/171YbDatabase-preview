// Compatibility entry for the offline C₆ data generator.
const { legacyPaths, ...generator } = require('./data/generate/rydberg-c6.cjs');
module.exports = { ...generator, ...legacyPaths };
if (require.main === module) generator.exportRydbergC6({ check: process.argv.includes('--check') });
