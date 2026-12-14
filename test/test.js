// SPDX-License-Identifier: MIT
// Run: node test/test.js <folder with .ksd files>
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { readKsdFile, kind, fogOfWar } from '../src/node.js';

const dir = process.argv[2];
if (!dir) { console.log('usage: node test/test.js <folder with .ksd files>'); process.exit(0); }
let n = 0;
for (const f of readdirSync(dir).filter((x) => x.includes('.ksd'))) {
  const k = readKsdFile(join(dir, f));
  assert.ok(k.directory, f + ': directory');
  assert.equal(k.blocks.length, k.header.blockCount, f + ': block count');
  for (const b of k.blocks) if (b.codec === 'zstd') assert.ok(b.data.length > 0, f + ': ' + b.name);
  if (kind(k) === 'character' && k.blocks.some((b) => b.name === 'fogofwar')) assert.ok(fogOfWar(k), f + ': fog');
  console.log('ok', f, kind(k), k.blocks.length);
  n++;
}
console.log(n, 'files ok');
