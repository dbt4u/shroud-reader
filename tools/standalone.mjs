// Build shroud-reader.html: the example page in one file, opens by double click without a server.
// Run: node tools/standalone.mjs
// SPDX-License-Identifier: MIT
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
/** Replace exactly one place, so that a changed source stops the build instead of breaking the page. */
const swap = (s, from, to) => {
  if (s.split(from).length !== 2) throw new Error('expected exactly once: ' + from);
  return s.split(from).join(to);
};

/** An ES module without imports as a function call that returns its exports. */
function wrap(file) {
  const names = [];
  let s = read(file)
    .replace(/^export default /m, () => { names.push('default: $default'); return 'const $default = '; })
    .replace(/^export (async function|function|const|class|var) (\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; })
    .replace(/^export \{ (\w+) \};$/gm, (_, n) => { names.push(n); return ''; });
  if (/^(import|export)\b/m.test(s)) throw new Error('unexpected import or export in ' + file);
  return `(() => {\n${s}\nreturn { ${names.join(', ')} };\n})()`;
}

let app = read('example/app.js');
app = app.replace(/^import \{ ([^}]+) \} from '\.\.\/src\/shroud-reader\.js';$/m, (_, n) => `const { ${n} } = $reader;`);
app = swap(app, "import rawCatalog from '../catalog/enshrouded.js';", 'const rawCatalog = $catalog.default;');
app = swap(app, "import { createWisdomTree } from './wisdom-tree.js';", 'const { createWisdomTree } = $tree;');
app = swap(app, "await import('../vendor/fzstd.js')", '$fzstd');
if (/^import\b|\bimport\(/m.test(app)) throw new Error('unexpected import in example/app.js');

const script = `\n'use strict';\n(() => {\n/* fzstd\n${read('vendor/fzstd.LICENSE')}*/\n`
  + `const $fzstd = ${wrap('vendor/fzstd.js')};\nconst $reader = ${wrap('src/shroud-reader.js')};\n`
  + `const $catalog = ${wrap('catalog/enshrouded.js')};\nconst $tree = ${wrap('example/wisdom-tree.js')};\n${app}\n})();\n`;
const style = `\n${read('example/wisdom-tree.css')}\n${read('example/page.css')}\n`;
if (/<\/script|<!--/i.test(script) || /<\/style/i.test(style)) throw new Error('source would end the inline block');

let html = read('index.html');
html = swap(html, "script-src 'self'; style-src 'self'; img-src 'self' data: blob:;", `script-src ${sha(script)}; style-src ${sha(style)}; img-src data: blob:;`);
html = swap(html, '<link rel="stylesheet" href="example/wisdom-tree.css">\n', '');
html = swap(html, '<link rel="stylesheet" href="example/page.css">', `<style>${style}</style>`);
html = swap(html, '<script type="module" src="example/app.js"></script>', `<script>${script}</script>`);
html = html.replace(/ *<!-- offline -->[\s\S]*?<!-- \/offline -->\n/, '');
writeFileSync('shroud-reader.html', html);
console.log(`shroud-reader.html: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
