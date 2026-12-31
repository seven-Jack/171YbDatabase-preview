const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');

const articles = ['gyromagnetic', 'lifetime'];
const wikiSources = articles.map(article => `docs/physics/wiki-${article}.md`);
const wikiModules = articles.map(article => `src/features/wiki/generated/${article}.js`);
const start = '<!-- wiki-article:begin -->';
const end = '<!-- wiki-article:end -->';

function generateWiki(root, { check = false, output = root } = {}) {
  for (const [index, source] of wikiSources.entries()) {
    const target = join(output, wikiModules[index]);
    const markdown = readFileSync(join(root, source), 'utf8');
    if (!markdown.startsWith(start + '\n') || !markdown.endsWith('\n' + end + '\n')) {
      throw new Error(`Expected one public HTML fragment in ${source}`);
    }
    const html = markdown.slice(start.length, -end.length - 1);
    const module = `// Generated from ${source}. Do not edit.\nexport default ${JSON.stringify(html)};\n`;
    if (check) {
      if (readFileSync(target, 'utf8') !== module) throw new Error(`Stale Wiki article: ${source}`);
    } else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, module);
    }
  }
}

module.exports = { generateWiki, wikiModules, wikiSources };
if (require.main === module) {
  generateWiki(resolve(__dirname, '../..'), { check: process.argv.includes('--check') });
}
