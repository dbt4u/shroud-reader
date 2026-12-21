// Feed broken and random data to the reader. Only KsdError may come out, never a crash or a hang.
// Run: node test/fuzz.js [folder with .ksd files] [rounds]
// SPDX-License-Identifier: MIT
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readKsd, entities, openCatalog, KsdError, zstd } from '../src/node.js';
import raw from '../catalog/enshrouded.js';

const catalog = openCatalog(raw);

const dir = process.argv[2], rounds = Number(process.argv[3] || 300);
let seed = 42;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) >>> 0; return seed % n; };

const samples = dir ? readdirSync(dir).filter((x) => x.includes('.ksd')).map((f) => readFileSync(join(dir, f))) : [];
// synthetic minimal file: header plus one raw block
const syn = new Uint8Array(0x30 + 20);
syn.set([0x53, 0x56, 0x32, 0x43, 2, 0, 0x30, 0]); syn[0x2c] = 1;
syn.set([0x53, 0x32, 0x42, 0x48, 2, 0, 0, 0], 0x30);
samples.push(syn);

const mutate = (b) => {
  const m = new Uint8Array(b);
  switch (rnd(4)) {
    case 0: return m.subarray(0, rnd(m.length + 1));                        // truncated
    case 1: for (let k = rnd(50) + 1; k--;) m[rnd(m.length)] = rnd(256); return m; // flipped bytes
    case 2: new DataView(m.buffer).setUint32(0x2c, rnd(2 ** 32), true); return m; // absurd block count
    default: { const r = new Uint8Array(rnd(4096)); r.set(m.subarray(0, Math.min(48, r.length))); for (let i = 48; i < r.length; i++) r[i] = rnd(256); return r; } // garbage
  }
};

let ok = 0, rejected = 0, slow = 0;
for (const s of samples) {
  for (let i = 0; i < rounds; i++) {
    const m = mutate(s), t = performance.now();
    try { entities(readKsd(m, { zstd }), { catalog }); ok++; } catch (e) {
      if (!(e instanceof KsdError)) { console.error('crash:', e); process.exit(1); }
      rejected++;
    }
    if (performance.now() - t > 2000) slow++;
  }
}
console.log(`${ok} read, ${rejected} rejected with KsdError, ${slow} slow`);
if (slow) process.exit(1);
