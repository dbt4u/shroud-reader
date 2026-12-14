#!/usr/bin/env node
// Usage: shroud-reader <file.ksd> [...]
// SPDX-License-Identifier: MIT
import { readKsdFile, kind } from './node.js';

for (const f of process.argv.slice(2)) {
  const k = readKsdFile(f);
  const h = k.header;
  console.log(`${f}  ${kind(k)}  rev ${h.revision}  ${h.time.toISOString()}  ${h.blockCount} blocks`);
  for (const b of k.blocks) {
    console.log(`  ${String(b.index).padStart(2)}  ${(b.name ?? '?').padEnd(24)} ${b.codec.padEnd(4)} ${String(b.size).padStart(9)} B`);
  }
}
