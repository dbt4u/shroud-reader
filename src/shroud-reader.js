// shroud-reader: read Enshrouded save files (.ksd) in the browser and in Node.
// No dependencies. zstd decompression is passed in (see README).
// SPDX-License-Identifier: MIT

export const VERSION = '0.1.0';

const SV2C = 0x43325653; // "SV2C" little endian
const S2BH = 0x48423253; // "S2BH"
const ZSTD = 0xfd2fb528;

const u8 = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const ascii = (b) => String.fromCharCode(...b);

/** Parse the 48 byte SV2C file header. */
export function readHeader(bytes) {
  const b = u8(bytes), v = view(b);
  if (b.length < 0x30 || v.getUint32(0, true) !== SV2C) throw new Error('not a .ksd file (SV2C header missing)');
  return {
    magic: 'SV2C',
    version: v.getUint16(4, true),
    headerLength: v.getUint16(6, true),
    fileSize: v.getUint32(8, true),
    guid: hex(b.subarray(0x0c, 0x1c)),
    revision: v.getUint32(0x1c, true),
    time: new Date(v.getUint32(0x20, true) * 1000),
    reserved: v.getUint32(0x24, true),
    payloadSize: v.getUint32(0x28, true),
    blockCount: v.getUint32(0x2c, true),
  };
}

/**
 * Find the block directory at the end of the file.
 * Each entry: u32 name pointer (relative to the entry), u32 name length,
 * u32 block offset, u32 region length, u32 hash. Names follow without separators.
 */
export function readDirectory(bytes, count = readHeader(bytes).blockCount) {
  const b = u8(bytes), v = view(b), n = count;
  for (let p = b.length - 20 * n; p >= 0x30; p--) {
    let sum = 0, ok = true;
    for (let k = 0; k < n; k++) {
      const len = v.getUint32(p + 20 * k + 4, true);
      if (len > 256) { ok = false; break; }
      sum += len;
    }
    if (!ok || p + 20 * n + sum !== b.length) continue;
    const out = [];
    for (let k = 0; k < n; k++) {
      const e = p + 20 * k;
      const ptr = v.getUint32(e, true), len = v.getUint32(e + 4, true);
      out.push({
        name: ascii(b.subarray(e + ptr, e + ptr + len)),
        offset: v.getUint32(e + 8, true),
        length: v.getUint32(e + 12, true),
        hash: v.getUint32(e + 16, true),
      });
    }
    if (out.every((x) => x.offset < b.length && v.getUint32(x.offset, true) === S2BH)) {
      return { offset: p, entries: out };
    }
  }
  return null;
}

/** Exact byte length of the zstd frame starting at `at`, plus its declared content size. */
export function zstdFrame(bytes, at = 0) {
  const b = u8(bytes), v = view(b);
  if (v.getUint32(at, true) !== ZSTD) return null;
  const fhd = b[at + 4];
  const fcsFlag = fhd >> 6, single = (fhd >> 5) & 1, checksum = (fhd >> 2) & 1, dictFlag = fhd & 3;
  let p = at + 5 + (single ? 0 : 1) + [0, 1, 2, 4][dictFlag];
  const fcsSize = [single ? 1 : 0, 2, 4, 8][fcsFlag];
  let contentSize = null;
  if (fcsSize === 1) contentSize = b[p];
  else if (fcsSize === 2) contentSize = v.getUint16(p, true) + 256;
  else if (fcsSize === 4) contentSize = v.getUint32(p, true);
  else if (fcsSize === 8) contentSize = v.getUint32(p, true) + v.getUint32(p + 4, true) * 2 ** 32;
  p += fcsSize;
  for (;;) {
    const h = b[p] | (b[p + 1] << 8) | (b[p + 2] << 16);
    const last = h & 1, type = (h >> 1) & 3, size = h >>> 3;
    p += 3 + (type === 1 ? 1 : size);
    if (last) break;
    if (p > b.length) throw new Error('truncated zstd frame');
  }
  if (checksum) p += 4;
  return { length: p - at, contentSize };
}

/**
 * Read a whole .ksd file.
 * @param {Uint8Array|ArrayBuffer} bytes
 * @param {{zstd?: (frame: Uint8Array) => Uint8Array}} [opts] zstd decompressor; without it
 *   compressed blocks keep `data: null` and only their frame is returned.
 */
export function readKsd(bytes, opts = {}) {
  const b = u8(bytes), v = view(b);
  const header = readHeader(b);
  const directory = readDirectory(b, header.blockCount);
  const starts = directory
    ? directory.entries.map((e) => e.offset)
    : scanBlocks(b, header.headerLength);
  const end = directory ? directory.offset : b.length;
  const blocks = starts.map((o, i) => {
    const regionEnd = Math.min(starts[i + 1] ?? end, end);
    const blk = {
      index: i,
      name: directory?.entries[i]?.name ?? null,
      offset: o,
      type: b[o + 8],
      flag: b[o + 9],
      key: v.getUint32(o + 10, true),
      codec: 'raw',
      frame: null,
      size: 0,
      data: null,
    };
    const z = o + 14;
    if (z + 4 <= regionEnd && v.getUint32(z, true) === ZSTD) {
      const f = zstdFrame(b, z);
      blk.codec = 'zstd';
      blk.frame = b.subarray(z, z + f.length);
      blk.size = f.contentSize;
      if (opts.zstd) {
        blk.data = u8(opts.zstd(blk.frame));
        blk.size = blk.data.length;
      }
    } else {
      blk.data = b.subarray(z, regionEnd);
      blk.size = blk.data.length;
    }
    return blk;
  });
  return { header, blocks, directory };
}

/** Fallback when no directory is found: S2BH markers followed by u32 = 2. */
export function scanBlocks(bytes, start = 0x30) {
  const b = u8(bytes), v = view(b), out = [];
  for (let i = start; i + 8 <= b.length; i++) {
    if (v.getUint32(i, true) === S2BH && v.getUint32(i + 4, true) === 2) out.push(i);
  }
  return out;
}

/** Guess which file a save is from its block names. */
export function kind(ksd) {
  const names = new Set(ksd.blocks.map((x) => x.name));
  if (names.has('character_data')) return 'character';
  if (names.has('world_metadata')) return 'world';
  if (names.has('known_players')) return 'global';
  return 'unknown';
}

/** Printable strings (UTF-8, min length) inside a block, e.g. marker texts in character_data. */
export function strings(data, min = 4) {
  if (!data) return [];
  const out = [];
  const text = new TextDecoder('utf-8', { fatal: false }).decode(data);
  const re = new RegExp(`[\\p{L}\\p{N}][\\p{L}\\p{N}\\p{P}\\p{Zs}]{${min - 1},}`, 'gu');
  for (const m of text.matchAll(re)) out.push(m[0].trim());
  return out;
}

/**
 * Fog of war grid from a character save: 1280 x 1280, one byte per cell.
 * Returns { width, height, cells, revealed } or null.
 */
export function fogOfWar(ksd) {
  const blk = ksd.blocks.find((x) => x.name === 'fogofwar');
  if (!blk?.data) return null;
  const side = 1280, cells = blk.data.subarray(blk.data.length - side * side);
  if (cells.length !== side * side) return null;
  let n = 0;
  for (const c of cells) if (c) n++;
  return { width: side, height: side, cells, revealed: n / cells.length };
}
