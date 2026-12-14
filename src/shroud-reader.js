// shroud-reader: read Enshrouded save files (.ksd) in the browser and in Node.
// No dependencies. zstd decompression is passed in (see README).
// SPDX-License-Identifier: MIT

export const VERSION = '0.3.0';

/**
 * Safety limits. A save file is untrusted input: these caps keep broken or crafted
 * files from exhausting memory or time. Override per call with `opts.limits`.
 */
export const LIMITS = Object.freeze({
  fileSize: 256 * 2 ** 20,  // 256 MiB per .ksd
  blockCount: 4096,         // blocks per file
  blockSize: 64 * 2 ** 20,  // 64 MiB unpacked per block
  totalSize: 512 * 2 ** 20, // 512 MiB unpacked per file
});

/** German texts for KsdError codes. */
export const MESSAGES_DE = {
  NO_SV2C: 'keine .ksd-Datei (SV2C-Kopf fehlt)',
  ZSTD_TRUNCATED: 'zstd-Frame abgeschnitten',
  ZSTD_INVALID: 'ungültiger zstd-Block',
  FILE_TOO_LARGE: 'Datei größer als erlaubt',
  TOO_MANY_BLOCKS: 'zu viele Blöcke',
  BLOCK_SIZE: 'Block hat eine unerwartete Größe',
  TOTAL_SIZE: 'Spielstand entpackt größer als erlaubt',
  NO_ZSTD: 'kein zstd-Decoder übergeben',
  BROKEN: 'beschädigte .ksd-Datei',
};

/**
 * Every problem with the file itself is reported as KsdError.
 * `code` is stable, `message` stays English, `message_de` is the German text.
 */
export class KsdError extends Error {
  constructor(message, cause, code = 'BROKEN') {
    super(message, cause ? { cause } : undefined);
    this.name = 'KsdError'; this.code = code; this.message_de = MESSAGES_DE[code] ?? MESSAGES_DE.BROKEN;
  }
}

const SV2C = 0x43325653; // "SV2C" little endian
const S2BH = 0x48423253; // "S2BH"
const ZSTD = 0xfd2fb528;

const u8 = (b) => {
  if (b instanceof Uint8Array) return b;
  if (b instanceof ArrayBuffer || ArrayBuffer.isView(b)) return new Uint8Array(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength);
  throw new TypeError('expected Uint8Array or ArrayBuffer');
};
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const ascii = (b) => String.fromCharCode(...b);
const lim = (opts) => ({ ...LIMITS, ...(opts?.limits || {}) });

/** Parse the 48 byte SV2C file header. */
export function readHeader(bytes) {
  const b = u8(bytes), v = view(b);
  if (b.length < 0x30 || v.getUint32(0, true) !== SV2C) throw new KsdError('not a .ksd file (SV2C header missing)', undefined, 'NO_SV2C');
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
export function readDirectory(bytes, count = readHeader(bytes).blockCount, opts) {
  const b = u8(bytes), v = view(b), n = count;
  if (!(n > 0) || n > lim(opts).blockCount || 20 * n > b.length - 0x30) return null;
  // names are at most 256 bytes each, so the directory starts within this window
  const lowest = Math.max(0x30, b.length - 20 * n - 256 * n);
  for (let p = b.length - 20 * n; p >= lowest; p--) {
    let sum = 0, ok = true;
    for (let k = 0; k < n; k++) {
      const len = v.getUint32(p + 20 * k + 4, true);
      if (len > 256) { ok = false; break; }
      sum += len;
    }
    if (!ok || p + 20 * n + sum !== b.length) continue;
    const out = [];
    for (let k = 0; k < n && ok; k++) {
      const e = p + 20 * k;
      const ptr = v.getUint32(e, true), len = v.getUint32(e + 4, true);
      const offset = v.getUint32(e + 8, true);
      if (e + ptr + len > b.length || offset + 14 > b.length) { ok = false; break; }
      out.push({ name: ascii(b.subarray(e + ptr, e + ptr + len)), offset, length: v.getUint32(e + 12, true), hash: v.getUint32(e + 16, true) });
    }
    if (ok && out.every((x) => v.getUint32(x.offset, true) === S2BH)) return { offset: p, entries: out };
  }
  return null;
}

/** Exact byte length of the zstd frame starting at `at`, plus its declared content size. */
export function zstdFrame(bytes, at = 0) {
  const b = u8(bytes), v = view(b);
  if (at + 6 > b.length || v.getUint32(at, true) !== ZSTD) return null;
  const fhd = b[at + 4];
  const fcsFlag = fhd >> 6, single = (fhd >> 5) & 1, checksum = (fhd >> 2) & 1, dictFlag = fhd & 3;
  let p = at + 5 + (single ? 0 : 1) + [0, 1, 2, 4][dictFlag];
  const fcsSize = [single ? 1 : 0, 2, 4, 8][fcsFlag];
  if (p + fcsSize > b.length) throw new KsdError('truncated zstd frame header', undefined, 'ZSTD_TRUNCATED');
  let contentSize = null;
  if (fcsSize === 1) contentSize = b[p];
  else if (fcsSize === 2) contentSize = v.getUint16(p, true) + 256;
  else if (fcsSize === 4) contentSize = v.getUint32(p, true);
  else if (fcsSize === 8) contentSize = v.getUint32(p, true) + v.getUint32(p + 4, true) * 2 ** 32;
  p += fcsSize;
  for (;;) {
    if (p + 3 > b.length) throw new KsdError('truncated zstd frame', undefined, 'ZSTD_TRUNCATED');
    const h = b[p] | (b[p + 1] << 8) | (b[p + 2] << 16);
    const last = h & 1, type = (h >> 1) & 3, size = h >>> 3;
    if (type === 3) throw new KsdError('invalid zstd block', undefined, 'ZSTD_INVALID');
    p += 3 + (type === 1 ? 1 : size);
    if (p > b.length) throw new KsdError('truncated zstd frame', undefined, 'ZSTD_TRUNCATED');
    if (last) break;
  }
  if (checksum) p += 4;
  if (p > b.length) throw new KsdError('truncated zstd frame', undefined, 'ZSTD_TRUNCATED');
  return { length: p - at, contentSize };
}

function parse(bytes, opts) {
  const L = lim(opts);
  const b = u8(bytes);
  if (b.length > L.fileSize) throw new KsdError(`file larger than ${L.fileSize} bytes`, undefined, 'FILE_TOO_LARGE');
  const v = view(b);
  const header = readHeader(b);
  if (header.blockCount > L.blockCount) throw new KsdError(`too many blocks (${header.blockCount})`, undefined, 'TOO_MANY_BLOCKS');
  const directory = readDirectory(b, header.blockCount, opts);
  const starts = (directory ? directory.entries.map((e) => e.offset) : scanBlocks(b, header.headerLength)).slice(0, L.blockCount);
  const end = directory ? directory.offset : b.length;
  // directory order need not be offset order: a block ends at the next higher start
  const sorted = [...new Set(starts)].sort((a, c) => a - c);
  const nextStart = (o) => { const k = sorted.findIndex((x) => x > o); return k < 0 ? end : sorted[k]; };
  const blocks = starts.map((o, i) => {
    const regionEnd = Math.max(o, Math.min(nextStart(o), end));
    const blk = {
      index: i, name: directory?.entries[i]?.name ?? null, offset: o,
      type: b[o + 8], flag: b[o + 9], key: o + 14 <= b.length ? v.getUint32(o + 10, true) : 0,
      codec: 'raw', frame: null, size: 0, data: null, error: null,
    };
    const z = o + 14;
    if (z + 4 <= regionEnd && v.getUint32(z, true) === ZSTD) {
      blk.codec = 'zstd';
      try {
        const f = zstdFrame(b, z);
        blk.frame = b.subarray(z, z + f.length);
        blk.size = f.contentSize;
        if (f.contentSize != null && f.contentSize > L.blockSize) { blk.error = `block declares ${f.contentSize} bytes, above the limit`; blk.errorCode = 'BLOCK_SIZE'; }
      } catch (e) { setError(blk, e); }
    } else {
      blk.data = b.subarray(Math.min(z, regionEnd), regionEnd);
      blk.size = blk.data.length;
    }
    return blk;
  });
  return { header, blocks, directory, limits: L };
}

function checkUnpacked(blk, data, L, total) {
  if (!(data instanceof Uint8Array)) data = u8(data);
  if (data.length > L.blockSize || (blk.size != null && data.length !== blk.size)) throw new KsdError(`block ${blk.name ?? blk.index}: unexpected size ${data.length}`, undefined, 'BLOCK_SIZE');
  if (total + data.length > L.totalSize) throw new KsdError('save unpacks to more than the total size limit', undefined, 'TOTAL_SIZE');
  return data;
}

/**
 * Read a whole .ksd file.
 * @param {Uint8Array|ArrayBuffer} bytes
 * @param {{zstd?: (frame: Uint8Array) => Uint8Array, limits?: object}} [opts] zstd decompressor;
 *   without it compressed blocks keep `data: null`, their frame and `error` code NO_ZSTD.
 * Blocks that cannot be read carry `error` instead of `data`; a broken header throws KsdError.
 */
export function readKsd(bytes, opts = {}) {
  let ksd;
  try { ksd = parse(bytes, opts); } catch (e) { throw e instanceof KsdError ? e : new KsdError('broken .ksd file: ' + e.message, e, 'BROKEN'); }
  if (opts.zstd) {
    let total = 0;
    for (const blk of ksd.blocks) {
      if (!blk.frame || blk.error) continue;
      try { blk.data = checkUnpacked(blk, opts.zstd(blk.frame), ksd.limits, total); total += blk.data.length; } catch (e) { setError(blk, e); }
    }
  } else if (!opts.deferZstd) noZstd(ksd);
  return ksd;
}

function setError(blk, e) { blk.error = e.message; blk.errorCode = e.code ?? 'BROKEN'; }
function noZstd(ksd) {
  for (const blk of ksd.blocks) if (blk.frame && !blk.error) { blk.error = 'no zstd decoder given'; blk.errorCode = 'NO_ZSTD'; }
}

/** Like readKsd, for asynchronous decoders such as DecompressionStream. */
export async function readKsdAsync(bytes, opts = {}) {
  const ksd = readKsd(bytes, { ...opts, zstd: undefined, deferZstd: true });
  if (opts.zstd) {
    let total = 0;
    for (const blk of ksd.blocks) {
      if (!blk.frame || blk.error) continue;
      try { blk.data = checkUnpacked(blk, await opts.zstd(blk.frame), ksd.limits, total); total += blk.data.length; } catch (e) { setError(blk, e); }
    }
  } else noZstd(ksd);
  return ksd;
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

// ---------------------------------------------------------------------------
// Entities (0.2.0): what the game shows, read from the blocks.
// Field names follow shroud-lab docs/tools/ksd-js-strukturen.md.

const block = (ksd, name) => ksd.blocks.find((x) => x.name === name)?.data ?? null;
const dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const utf8 = (b) => new TextDecoder('utf-8', { fatal: true }).decode(b);

/** First length-prefixed (u32) printable string at or after `from`. */
function lpString(b, from = 0, max = 64) {
  const v = dv(b);
  for (let p = from; p + 4 < b.length; p++) {
    const n = v.getUint32(p, true);
    if (n < 2 || n > max || p + 4 + n > b.length) continue;
    try {
      const s = utf8(b.subarray(p + 4, p + 4 + n));
      if (/^[\p{L}\p{N}][\p{L}\p{N}\p{P}\p{Zs}]*$/u.test(s)) return { text: s, offset: p };
    } catch { /* not utf-8 */ }
  }
  return null;
}

/** Marker symbols, named after the in-game marker filter. `?` = not yet sure. */
export const MARKER_SYMBOLS = {
  be9ab0ee: 'Kristall', '9e260371': 'Gleiter', ec9ab1d9: 'Blatt', '8430ba5e': 'Fahne',
  '2cfba528': 'Tier', '2dd02ffe': 'Fisch', '5013763a': 'Truhe?', ff58650e: 'Schwert?',
  e9ecc4a1: 'Tropfen oder Beutel?', '2d43b91d': 'Tropfen oder Beutel?',
};

/**
 * Map markers from character_data. Records follow each other without gaps:
 * u8 colour · u32 symbol · u8 text length · text · i64 x · i64 y (height) · i64 z (32.32 fixed point).
 * In all saves seen so far the game writes y = 0; a marker with height is kept and reported with `y`.
 */
export function markers(data) {
  if (!data) return [];
  const v = dv(data), out = [];
  const nameLen = v.getUint32(5, true);
  let i = 9 + nameLen + 48;
  while (i + 30 <= data.length) {
    const colour = data[i], len = data[i + 5], e = i + 6 + len;
    if (e + 24 > data.length) break;
    let text;
    try { text = utf8(data.subarray(i + 6, e)); } catch { break; }
    const x = Number(v.getBigInt64(e, true)) / 2 ** 32;
    const y = Number(v.getBigInt64(e + 8, true)) / 2 ** 32;
    const z = Number(v.getBigInt64(e + 16, true)) / 2 ** 32;
    if (!(colour < 8 && Math.abs(y) < 2 ** 14 && x > 0 && z > 0 && x < 2 ** 14 && z < 2 ** 14)) break;
    const symbol = hex(data.subarray(i + 1, i + 5));
    out.push({ nr: out.length + 1, farbe: colour, symbol, symbol_name: MARKER_SYMBOLS[symbol] ?? null,
      text, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, z: Math.round(z * 1000) / 1000, offset: i });
    i = e + 24;
  }
  return out;
}

/** Knowledge (codex): u32 1 · u32 n · n × u32 id · n × u32 flags. Bit 1 known/collected, bit 2 made, bit 4 seen. */
export function knowledge(data) {
  if (!data || data.length < 8) return null;
  const v = dv(data), n = v.getUint32(4, true);
  if (8 + 8 * n > data.length) return null;
  const ids = new Uint32Array(n), flags = new Uint32Array(n);
  let known = 0, seen = 0, made = 0;
  for (let k = 0; k < n; k++) {
    ids[k] = v.getUint32(8 + 4 * k, true);
    const f = (flags[k] = v.getUint32(8 + 4 * n + 4 * k, true));
    if (f & 1) known++;
    if (f & 2) made++;
    if (f & 4) seen++;
  }
  return { count: n, known, made, seen, ids, flags, has: (id) => ids.indexOf(id) >= 0 };
}

/** Custom names (custom_strings): u32 count, then key (8 bytes) · u32 length · text. */
export function customNames(data) {
  const out = {};
  if (!data) return out;
  const v = dv(data);
  for (let p = 4; p + 12 <= data.length;) {
    const key = hex(data.subarray(p, p + 8)), n = v.getUint32(p + 8, true);
    if (p + 12 + n > data.length) break;
    out[key] = new TextDecoder().decode(data.subarray(p + 12, p + 12 + n));
    p += 12 + n;
  }
  return out;
}

/**
 * Containers (chests, workstations) in entity_chunk00. Needs a set of valid item ids,
 * e.g. from a community item list, because records are found by pattern.
 */
export function containers(data, items, names = {}) {
  if (!data || !items) return [];
  const has = (id) => (items.has ? items.has(id) : id in items);
  const v = dv(data), out = [];
  const slot = (p) => {
    if (p + 8 > data.length) return null;
    const id = v.getUint32(p, true);
    if (!has(id)) return null;
    const count = v.getUint16(p + 4, true), flags = data[p + 6];
    if (flags & ~0x13) return null;
    const q = p + 7 + (flags & 1 ? 3 : 0) + (flags & 2 ? 8 : 0);
    return q < data.length ? { item_id: id, anzahl: count, flags, platz: data[q], len: q + 1 - p } : null;
  };
  for (let p = 11; p < data.length - 8;) {
    const s = slot(p), typ = data[p - 3], cap = data[p - 2];
    if (s && cap >= 1 && s.platz >= 1 && s.platz <= cap && typ >= 1 && typ <= 32) {
      const key = data.subarray(p - 11, p - 3), slots = [];
      let q = p, last = 0;
      for (let r = slot(q); r && r.platz > last && r.platz <= cap; r = slot(q)) {
        slots.push({ platz: r.platz, item_id: r.item_id, anzahl: r.anzahl, flags: r.flags });
        last = r.platz; q += r.len;
      }
      const id = key.subarray(0, 6).some((x) => x) ? hex(key) : '@' + (p - 11);
      const k = p - 11, tagged = k >= 5 && data[k - 5] === 0x09;
      const typ_hash = tagged ? hex(data.subarray(k - 4, k)) : null;
      out.push({ id, name: names[hex(key)] ?? null, typ, typ_hash, art: CONTAINER_TYPES[typ_hash] ?? null, plaetze: cap, belegt: slots.length, slots, offset: p - 11 });
      p = q;
      continue;
    }
    p++;
  }
  return out;
}

/**
 * Known container type hashes (u32 before the name key, after kind byte 0x09).
 * Seen in saves, meaning still to be matched in the game; extend when known.
 */
export const CONTAINER_TYPES = {};

/**
 * Bases. Block `baseNN` starts with GUID (16 bytes) and 6 × u32 bounding box
 * min x, y, z, max x, y, z in half metres (y is height, zero point unknown).
 * entity_chunk00 holds per base: 0x20 · GUID · u8 level (altar 1 to 4) · 8 byte name key.
 * Edge length is 40 m × level. x and z use the same metres as the markers.
 */
export function bases(ksd, names = {}) {
  const ent = block(ksd, 'entity_chunk00');
  const index = new Map();
  if (ent) for (let p = 1; p + 25 <= ent.length; p++) if (ent[p - 1] === 0x20 && ent[p + 16] >= 1 && ent[p + 16] <= 4) index.set(hex(ent.subarray(p, p + 16)), p);
  return ksd.blocks.filter((x) => /^base\d+$/.test(x.name)).map((x) => {
    const out = { block: x.name, name: null, guid: null, stufe: null, min: null, max: null, mitte: null, baugebiet_m: null, size: x.size };
    const d = x.data;
    if (!d || d.length < 40) return out;
    const v = dv(d), c = [0, 1, 2, 3, 4, 5].map((i) => v.getUint32(16 + 4 * i, true) / 2);
    out.guid = hex(d.subarray(0, 16));
    out.min = { x: c[0], y: c[1], z: c[2] }; out.max = { x: c[3], y: c[4], z: c[5] };
    out.mitte = { x: (c[0] + c[3]) / 2, y: (c[1] + c[4]) / 2, z: (c[2] + c[5]) / 2 };
    out.baugebiet_m = c[3] - c[0];
    const p = index.get(out.guid);
    if (p != null) {
      out.stufe = ent[p + 16];
      const key = ent.subarray(p + 17, p + 25);
      if (key.some((b) => b)) out.name = names[hex(key)] ?? null;
    }
    return out;
  });
}

/**
 * Named objects in entity_chunk00: every place a custom_strings key is used.
 * kind: 'basis' (0x20 · GUID · level before the key), 'behaelter' (0x09 · u32 type hash),
 * 'schild' (0x01 · u32 type hash, text is the sign), null when unknown (e.g. the player).
 */
export function namedObjects(ksd, names = customNames(block(ksd, 'custom_strings'))) {
  const ent = block(ksd, 'entity_chunk00'), out = [];
  if (!ent) return out;
  const keys = new Map(Object.keys(names).map((k) => [k, names[k]]));
  for (let p = 5; p + 8 <= ent.length; p++) {
    const key = hex(ent.subarray(p, p + 8));
    if (!keys.has(key) || key === '0000000000000000') continue;
    let kind = null, typ_hash = null;
    if (p >= 18 && ent[p - 18] === 0x20 && ent[p - 1] >= 1 && ent[p - 1] <= 4) kind = 'basis';
    else if (ent[p - 5] === 0x09) { kind = 'behaelter'; typ_hash = hex(ent.subarray(p - 4, p)); }
    else if (ent[p - 5] === 0x01) { kind = 'schild'; typ_hash = hex(ent.subarray(p - 4, p)); }
    out.push({ name: keys.get(key), key, kind, typ_hash, offset: p });
    p += 7;
  }
  return out;
}

/** Character save as entities. */
export function readCharacter(ksd) {
  const cd = block(ksd, 'character_data');
  const name = cd ? lpString(cd, 5)?.text ?? null : null;
  return {
    kind: 'character',
    header: ksd.header,
    character: { name, guid: ksd.header.guid, saved_at: ksd.header.time },
    markers: markers(cd),
    fog: fogOfWar(ksd),
    knowledge: knowledge(block(ksd, 'player_knowledge')),
  };
}

/** World save as entities. `opts.items`: Set or object of valid item ids (enables containers). */
export function readWorld(ksd, opts = {}) {
  const meta = block(ksd, 'world_metadata');
  const names = customNames(block(ksd, 'custom_strings'));
  return {
    kind: 'world',
    header: ksd.header,
    world: { name: meta ? lpString(meta, 16)?.text ?? null : null, guid: meta ? hex(meta.subarray(0, 16)) : null, saved_at: ksd.header.time },
    names,
    bases: bases(ksd, names),
    objects: namedObjects(ksd, names),
    containers: containers(block(ksd, 'entity_chunk00'), opts.items, names),
    sections: ksd.blocks.map((x) => ({ name: x.name, type: x.type, size: x.size })),
  };
}

/** Entities for any save: character, world, or the plain blocks. */
export function entities(ksd, opts) {
  const k = kind(ksd);
  if (k === 'character') return readCharacter(ksd);
  if (k === 'world') return readWorld(ksd, opts);
  return { kind: k, header: ksd.header, sections: ksd.blocks.map((x) => ({ name: x.name, type: x.type, size: x.size })) };
}
