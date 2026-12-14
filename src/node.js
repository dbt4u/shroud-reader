// Node entry: readKsd with the zstd decoder built into Node (22.15+ / 23.8+).
// SPDX-License-Identifier: MIT
import { readFileSync } from 'node:fs';
import zlib from 'node:zlib';
import { readKsd } from './shroud-reader.js';

export * from './shroud-reader.js';

export const zstd = (frame) => new Uint8Array(zlib.zstdDecompressSync(frame));

export function readKsdFile(path) {
  return readKsd(readFileSync(path), { zstd });
}
