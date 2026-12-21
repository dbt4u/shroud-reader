// Write integrity.json: SHA-384 (SRI format) of the files people load from a CDN.
// Hashes are taken over LF line endings, as stored in git and served by Pages and jsDelivr.
// Run: node tools/integrity.js
// SPDX-License-Identifier: MIT
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const files = ['src/shroud-reader.js', 'catalog/enshrouded.js', 'vendor/fzstd.js'];
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const out = { version, algorithm: 'sha384', files: {} };
for (const f of files) {
  const text = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  out.files[f] = 'sha384-' + createHash('sha384').update(text, 'utf8').digest('base64');
}
writeFileSync('integrity.json', JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
