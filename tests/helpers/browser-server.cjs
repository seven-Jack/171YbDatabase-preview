// Serves the actual build under a repository Pages prefix for browser tests.
const fs = require('node:fs');
const path = require('node:path');
const { checkArtifacts } = require('../../scripts/checks/check-artifacts.cjs');
const { sourceFingerprint } = require('../../scripts/build/artifact-files.cjs');
const { readVersion } = require('../../scripts/build/write-version.cjs');
const { createPreviewServer } = require('../../scripts/preview/preview.cjs');
const projectRoot = path.resolve(__dirname, '../..');
const root = path.join(projectRoot, 'dist');
const port = Number(process.env.PORT || 4173);
const prefix = '/171YbDatabase-preview/';
function verifyBrowserBuild(project, output = path.join(project, 'dist')) {
  if (!fs.existsSync(path.join(output, 'index.html'))) {
    throw new Error('Missing dist/index.html. Run npm run check before browser tests.');
  }
  const { buildInfo } = checkArtifacts(output, { quiet: true, project });
  const checkout = readVersion(project).appCommit;
  if (buildInfo.appCommit !== checkout || buildInfo.sourceFingerprint !== sourceFingerprint(project)) {
    throw new Error(
      'Browser artifact SHA ' + buildInfo.appCommit + ' does not match the current build inputs (checkout SHA ' +
      checkout + '). Run npm run check before browser tests.'
    );
  }
  return buildInfo;
}

function serve() {
  const build = verifyBrowserBuild(projectRoot);
  const server = createPreviewServer({ root });
  server.listen({ port, host: '127.0.0.1', backlog: 511 }, () => {
    console.log('Pages build preview: http://127.0.0.1:' + port + prefix + ' (build SHA ' + build.appCommit + ').');
  });
  process.on('SIGINT', () => server.close(() => process.exit(0)));
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}

module.exports = { verifyBrowserBuild };
if (require.main === module) serve();
