// Compatibility entry for the offline C₆ data generator.
const generator = require('./data/generate/rydberg-c6.cjs');
module.exports = generator;
if (require.main === module) generator.exportRydbergC6({ check: process.argv.includes('--check') });
