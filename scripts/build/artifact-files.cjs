const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { c6InputPaths, sourceManifest } = require('../data/generate/rydberg-c6.cjs');
const { propertyInputs } = require('../data/generate/properties-data.cjs');
const { wikiSources } = require('./generate-wiki.cjs');

const PUBLIC_RESOURCES = 'scripts/build/public-resources.json';
const GENERATED_RESOURCES = ['build-info.json', 'src/version.js'];
const ARTIFACT_MANIFEST = 'artifact-manifest.json';
// Files outside the published tree that can change generated data, validation,
// metadata or artifact acceptance. Keep this list explicit and covered by tests.
const BUILD_INPUTS = Object.freeze([
  'package.json',
  'build.cjs',
  'preflight.cjs',
  'scripts/build/artifact-files.cjs',
  PUBLIC_RESOURCES,
  'scripts/build/build.cjs',
  'scripts/checks/check-artifacts.cjs',
  'scripts/checks/preflight.cjs',
  'scripts/data/generate/decay-data.cjs',
  'scripts/data/generate/evidence-data.cjs',
  'scripts/data/export/export-data.cjs',
  'scripts/build/generate-light-theme.py',
  'scripts/build/generate-wiki.cjs',
  'scripts/data/generate/properties-data.cjs',
  'scripts/rydberg-c6-data.cjs',
  'scripts/data/generate/rydberg-c6.cjs',
  'scripts/data/import/import-rydberg-series.cjs',
  'scripts/data/paths.cjs',
  'scripts/checks/validate-data.cjs',
  'scripts/build/write-version.cjs',
  'scripts/references/build-index.py',
  'references/index.json',
  'references/runtime-source-ids.json',
  'data/schemas/quantity.schema.json',
  'data/schemas/transition.schema.json',
  ...propertyInputs,
  ...wikiSources,
]);
const relativePath = (root, file) => path.relative(root, file).split(path.sep).join('/');

function filesBelow(directory, include = () => true) {
  return fs.readdirSync(directory).sort().flatMap(name => {
    const file = path.join(directory, name);
    return include(file) ? collect(file, include) : [];
  });
}

function collect(file, include) {
  const stat = fs.lstatSync(file);
  if (stat.isDirectory()) return filesBelow(file, include);
  if (!stat.isFile()) throw new Error('Publishing symlinks or non-regular files is not supported: ' + file);
  return [file];
}

function publicPath(name) {
  return typeof name === 'string' && name.split('/').every(part =>
    /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part)) &&
    (name === 'index.html' || /^src\/.+\.(?:js|css)$/.test(name) ||
      /^data\/(?!literature\/|schemas\/).+\.(?:json|csv)$/.test(name) ||
      /^(?:assets|src\/assets)\/.+\.(?:svg|png|jpe?g|webp|ico|woff2|csv|json|md)$/.test(name));
}

function publicResources(root) {
  const { files: names, aliases = {} } = JSON.parse(fs.readFileSync(path.join(root, PUBLIC_RESOURCES), 'utf8'));
  if (!Array.isArray(names) || !names.includes('index.html') || new Set(names).size !== names.length ||
      !names.every(name => publicPath(name) && !GENERATED_RESOURCES.includes(name))) {
    throw new Error('Invalid public resource list: ' + PUBLIC_RESOURCES);
  }
  const aliasesOk = aliases !== null && typeof aliases === 'object' && !Array.isArray(aliases) &&
    Object.entries(aliases).every(([url, source]) =>
      publicPath(url) && /^(?:data|assets)\//.test(url) && !names.includes(url) && names.includes(source));
  if (!aliasesOk) throw new Error('Invalid public resource aliases: ' + PUBLIC_RESOURCES);
  return { names, aliases };
}

function regularFile(root, relative) {
  const parts = relative.split('/');
  let absolute = root;
  for (const [index, part] of parts.entries()) {
    absolute = path.join(absolute, part);
    const info = fs.lstatSync(absolute);
    if (index === parts.length - 1 ? !info.isFile() : !info.isDirectory()) {
      throw new Error('Public resource must be a regular file with no symlink components: ' + relative);
    }
  }
  return absolute;
}

function publicationFiles(root, names = publicResources(root).names) {
  return names.map(name => regularFile(root, name));
}

function readArtifactManifest(root) {
  const manifest = JSON.parse(fs.readFileSync(regularFile(root, ARTIFACT_MANIFEST), 'utf8'));
  if (!Array.isArray(manifest.files) ||
      !manifest.files.every(entry => publicPath(entry?.path) || GENERATED_RESOURCES.includes(entry?.path))) {
    throw new Error('Invalid public artifact paths');
  }
  const names = manifest.files.map(entry => entry.path);
  if (new Set(names).size !== names.length || !['index.html', ...GENERATED_RESOURCES].every(name => names.includes(name))) {
    throw new Error('Missing or duplicate public artifact paths');
  }
  return manifest;
}

function sourceFingerprint(root, { publicationRoot = root, sourceFiles = publicationFiles(publicationRoot, publicResources(root).names) } = {}) {
  const files = new Map(sourceFiles.map(file => [relativePath(publicationRoot, file), file]));
  for (const name of BUILD_INPUTS) {
    const file = path.join(root, name);
    if (fs.existsSync(file)) files.set(name, file);
  }
  if (fs.existsSync(path.join(root, sourceManifest))) {
    for (const name of c6InputPaths(root)) {
      if (!files.has(name)) files.set(name, regularFile(root, name));
    }
  }
  const hash = crypto.createHash('sha256');
  for (const name of [...files.keys()].sort()) {
    hash.update(name + '\0');
    hash.update(crypto.createHash('sha256').update(fs.readFileSync(files.get(name))).digest());
  }
  return hash.digest('hex');
}

module.exports = {
  ARTIFACT_MANIFEST, BUILD_INPUTS, GENERATED_RESOURCES, filesBelow, publicationFiles,
  publicResources, readArtifactManifest, regularFile, relativePath, sourceFingerprint,
};
