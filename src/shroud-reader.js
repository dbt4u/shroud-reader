// shroud-reader: read Enshrouded save files (.ksd) in the browser and in Node.
// No dependencies. zstd decompression is passed in (see README).
// SPDX-License-Identifier: MIT

export const VERSION = '0.5.2';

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
 * Map markers from character_data: u32 count at 9 + name length + 50, then the records without gaps:
 * i64 x · i64 y (height) · i64 z (32.32 fixed point) · u8 colour · u32 symbol · u8 text length · text.
 * The position comes first, the text belongs to the position before it.
 * In all saves seen so far the game writes y = 0; a marker with height is kept and reported with `y`.
 */
export function markers(data) {
  if (!data || data.length < 9) return [];
  const v = dv(data), out = [];
  const start = 9 + v.getUint32(5, true) + 50;
  if (start + 4 > data.length) return out;
  const count = v.getUint32(start, true);
  let i = start + 4;
  while (out.length < count && i + 30 <= data.length) {
    const colour = data[i + 24], len = data[i + 29], e = i + 30 + len;
    if (e > data.length) break;
    let text;
    try { text = utf8(data.subarray(i + 30, e)); } catch { break; }
    const x = Number(v.getBigInt64(i, true)) / 2 ** 32;
    const y = Number(v.getBigInt64(i + 8, true)) / 2 ** 32;
    const z = Number(v.getBigInt64(i + 16, true)) / 2 ** 32;
    if (!(colour < 8 && Math.abs(y) < 2 ** 14 && x > 0 && z > 0 && x < 2 ** 14 && z < 2 ** 14)) break;
    const symbol = hex(data.subarray(i + 25, i + 29));
    out.push({ nr: out.length + 1, farbe: colour, symbol, symbol_name: MARKER_SYMBOLS[symbol] ?? null,
      text, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, z: Math.round(z * 1000) / 1000, offset: i });
    i = e;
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
 * Catalog of the game (catalog/enshrouded.js, or your own file from tools/catalog.mjs) with lookups.
 * Every lookup returns null for an unknown id.
 */
export function openCatalog(raw) {
  if (!raw?.items || !raw.classes) throw new TypeError('expected a catalog, see catalog/enshrouded.js');
  const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);
  const pair = (x) => (x ? { de: x[0], en: x[1] } : null);
  const item = (id) => {
    const x = own(raw.items, id);
    return x ? { id: Number(id), de: x[0], en: x[1], class: raw.classes[x[2]] ?? null, stack: x[3], rarity: x[4], tier: x[5], text_id: x[6] ?? null, debug: x[7] ?? null } : null;
  };
  let texts = null;
  return {
    meta: raw.meta,
    has: (id) => Object.hasOwn(raw.items, id),
    item,
    /** Items named by a text id (the id used in the game's language tables, e.g. in shroud-words). Often more than one. */
    byText: (id) => {
      if (!texts) { texts = new Map(); for (const [k, x] of Object.entries(raw.items)) if (x[6] != null) texts.set(x[6], [...(texts.get(x[6]) ?? []), Number(k)]); }
      return (texts.get(Number(id)) ?? []).map(item);
    },
    template: (guid) => { const id = own(raw.templates, guid); return id == null ? null : item(id); },
    recipe: (id) => { const x = own(raw.recipes, id); return x ? { id: Number(id), any: [], at: [], props: [], ...x } : null; },
    category: (id) => own(raw.categories, id),
    workshop: (id) => pair(own(raw.workshops, id)),
    prop: (id) => pair(own(raw.props, id)),
  };
}

/** Bytes of the optional parts of a slot: 1 level · 2 durability, max · 4 fill level · 0x10 upgrades · 0x20 gem. */
const SLOT_PARTS = [[0x01, 1], [0x02, 8], [0x04, 8], [0x10, 2], [0x20, 5]];
const SLOT_FLAGS = 0x37;

/** One slot at `q`: u8 place · u32 item id · u16 count · u8 flags · optional parts. Null when it cannot be one. */
function readSlot(data, v, q) {
  if (q + 8 > data.length) return null;
  const flags = data[q + 7];
  if (flags & ~SLOT_FLAGS) return null;
  let end = q + 8;
  for (const [bit, size] of SLOT_PARTS) if (flags & bit) end += size;
  if (end > data.length) return null;
  return { end, slot: { platz: data[q], item_id: v.getUint32(q + 1, true), anzahl: v.getUint16(q + 5, true), flags, stufe: flags & 1 ? data[q + 8] : null } };
}

/** `n` slots from `q` on, places rising and below `max`. */
function readSlots(data, v, q, n, max) {
  const slots = [];
  for (let last = -1; slots.length < n;) {
    const s = readSlot(data, v, q);
    if (!s || s.slot.platz <= last || s.slot.platz >= max) return null;
    slots.push(s.slot); last = s.slot.platz; q = s.end;
  }
  return { slots, end: q };
}

/** Equipment places by bit: worn for looks first, then worn for protection. */
export const EQUIPMENT_SLOTS = [
  { id: 'look_head', de: 'Aussehen Kopf' }, { id: 'look_chest', de: 'Aussehen Brust' }, { id: 'look_hands', de: 'Aussehen Hände' },
  { id: 'look_legs', de: 'Aussehen Beine' }, { id: 'look_feet', de: 'Aussehen Füße' },
  { id: 'head', de: 'Kopf' }, { id: 'chest', de: 'Brust' }, { id: 'hands', de: 'Hände' }, { id: 'legs', de: 'Beine' }, { id: 'feet', de: 'Füße' },
  { id: 'ring_1', de: 'Ring 1' }, { id: 'ring_2', de: 'Ring 2' }, { id: 'shield', de: 'Schild' },
  { id: 'hook', de: 'Greifhaken' }, { id: 'glider', de: 'Gleiter' }, { id: 'backpack', de: 'Rucksack' },
];

/**
 * Equipment and bags of a character (block player_character). Layout after a head of varying size:
 * u32 mask · one slot per set bit 0 to 15 (EQUIPMENT_SLOTS) · one u16 per set bit from 16 on ·
 * for both bags u8 rows (8 places) · u8 number of slots · slots of the bag · slots of the backpack · a short tail.
 * The second bag is the extra room of the worn backpack. Slots with count 0 are places the game keeps for an item.
 */
export function inventory(data) {
  if (!data) return null;
  const v = dv(data);
  for (let p = 0; p + 8 <= data.length; p++) {
    const mask = v.getUint32(p, true);
    if (!(mask & 0xffff) || mask >>> 24) continue;
    let q = p + 4, ok = true;
    const equipment = [];
    for (let bit = 0; bit < 16 && ok; bit++) {
      if (!(mask >>> bit & 1)) continue;
      const s = readSlot(data, v, q);
      if (!s || !s.slot.anzahl || s.slot.platz !== equipment.length) { ok = false; break; }
      equipment.push({ ...s.slot, slot: EQUIPMENT_SLOTS[bit].id, slot_de: EQUIPMENT_SLOTS[bit].de });
      q = s.end;
    }
    if (!ok) continue;
    for (let bit = 16; bit < 24; bit++) if (mask >>> bit & 1) q += 2;
    if (q + 4 > data.length || !data[q]) continue;
    const bags = [], heads = [[data[q], data[q + 1]], [data[q + 2], data[q + 3]]];
    q += 4;
    for (const [rows, n] of heads) {
      const r = rows <= 16 && n <= rows * 8 ? readSlots(data, v, q, n, rows * 8) : null;
      if (!r) break;
      bags.push({ plaetze: rows * 8, belegt: r.slots.filter((s) => s.anzahl).length, slots: r.slots });
      q = r.end;
    }
    if (bags.length === 2 && data.length - q < 64) return { equipment, bag: bags[0], backpack: bags[1] };
  }
  return null;
}

/**
 * Containers in entity_chunk00: chests, workstations, troughs, showcases, animals with produce.
 * Layout: u8 rows (8 places each) · u8 number of slots · slots.
 * Slots: see readSlot.
 * Magic chests and other named boxes carry a marker and are read without knowing any item.
 * All others are found by their items and need `items` (Set, object or an opened catalog).
 * Ids missing in `items` are kept and counted in `unbekannt`.
 * `plaetze` is rows × 8, checked for chests; for stations and troughs it is only an upper bound.
 */
export function containers(data, items, names = {}, extra) {
  if (!data) return [];
  const palette = templates(data), v = dv(data), out = [];
  const has = !items ? () => false : typeof items.has === 'function' ? (id) => items.has(id) : (id) => Object.hasOwn(items, id);
  const read = (p) => {
    const rows = data[p], n = data[p + 1];
    if (rows < 1 || rows > 16 || n < 1 || n > rows * 8) return null;
    const r = readSlots(data, v, p + 2, n, rows * 8);
    return r && { rows, slots: r.slots, unknown: items ? r.slots.filter((s) => !has(s.item_id)).length : 0, end: r.end };
  };
  for (let k = 2 + 16 * palette.length; k + 18 <= data.length; k++) {
    // k: 8 byte name key, zero when there is no name
    const tagged = k >= 9 && data[k - 5] === 0x09 && templateAt(data, k, palette) != null;
    const c = read(k + 8);
    if (!c || (!tagged && c.unknown === c.slots.length) || (!tagged && !items)) continue;
    const key = hex(data.subarray(k, k + 8)), name = Object.hasOwn(names, key) ? names[key] : null;
    const typ_hash = tagged ? hex(data.subarray(k - 4, k)) : null;
    const template = tagged ? templateAt(data, k, palette) : recordTemplate(data, k + 8, palette);
    const tn = templateName(template, extra);
    out.push({ id: name != null || tagged ? key : '@' + k, name, kind: tn.kind ?? (tagged ? 'chest' : null), typ: c.rows, typ_hash, template, art: tn.en, art_de: tn.de,
      plaetze: c.rows * 8, belegt: c.slots.length, unbekannt: c.unknown, slots: c.slots, offset: k });
    k = c.end - 1;
  }
  return out;
}

/**
 * Templates (blueprints) of placed objects, keyed by template guid.
 * Matched via data/names.json of Kombuchelada/enshrouded-save (MIT), German names from the game.
 * Other templates: pass your own map as `opts.templates` (guid → name).
 */
export const TEMPLATES = {
  'bc9da485-1665-46fa-aa45-c40911719925': { en: 'Huge Magic Chest', de: 'Riesige magische Truhe', kind: 'chest', hash: '0c17d5f7' },
  '439225f1-191d-415c-a335-013419b202e7': { en: 'Large Magic Chest', de: 'Große magische Truhe', kind: 'chest', hash: '12c66adb' },
  '35258d2b-393e-4d04-9392-bd990be5ae61': { en: 'Medium Magic Chest', de: 'Mittelgroße magische Truhe', kind: 'chest', hash: '5f2dd992' },
  '955ba32f-08ea-414d-bd98-ac75990aef04': { en: 'Small Magic Chest', de: 'Kleine magische Truhe', kind: 'chest', hash: '517714f1' },
  'bdebd6a9-9e59-4c65-b056-ad0070db97dc': { en: 'Large Chest', de: 'Große Truhe', kind: 'chest', hash: 'f1e9a0fa' },
  'd47db835-fe54-44fd-b5b3-d6c340673c41': { en: 'Wooden Chest', de: 'Holztruhe', kind: 'chest', hash: 'ee3c9c4d' },
  '5a855cee-052a-4152-82f7-a0a5a9a78868': { en: 'Ground Sign', de: 'Bodenschild', kind: 'sign', hash: '418aa5f1' },
  '0faa19b6-4b26-4d28-976d-6be4de75e373': { en: 'Wall Sign', de: 'Wandschild', kind: 'sign', hash: '97ed61bf' },
  '257f37ee-38b8-4b98-a1b4-c021b2cdc2de': { en: 'Notice Board', de: 'Anschlagbrett', kind: 'sign', hash: '599bff5b' },
  '4ab7d345-09ff-4e5e-9e86-531f67a253bd': { en: 'Fish Trophy Board', de: 'Fisch Trophäenhalter', kind: 'sign', hash: '046cb1a7' },
  '633c342a-ad89-4b53-831e-f795a1d0e4bf': { en: 'Seedbed', de: 'Saatbeet', kind: 'station' },
  'c57f0c12-9054-459a-a05b-c66a0cdfff24': { en: 'Grinding Stones', de: 'Schleifstein', kind: 'station' },
  '0f9e0a09-0010-44d3-8c72-8558ec5f7a34': { en: 'Blast Furnace', de: 'Hochofen', kind: 'station' },
  'a0f9182f-4db5-4c2a-b82d-4a6db0b0071d': { en: 'Smelter', de: 'Schmelze', kind: 'station' },
  '7e4a8652-468b-4aa0-b954-039775e9e9b8': { en: 'Charcoal Kiln', de: 'Kohle-Brennofen', kind: 'station' },
  '1cd1549d-4e80-4f7d-8fcc-50c229354979': { en: 'Laboratory', de: 'Labor', kind: 'station' },
  '0475005b-c1d9-4816-ad4d-94d9fffae417': { en: 'Alchemy Station', de: 'Alchemietisch', kind: 'station' },
  'a7f8bd1b-a9d3-4dbc-b1c2-b030c64de456': { en: 'Spinning Machine', de: 'Spinnmaschine', kind: 'station' },
};

/** Container type hash (u32 after kind byte 0x09) → template entry. */
export const CONTAINER_TYPES = Object.fromEntries(Object.entries(TEMPLATES).filter(([, t]) => t.hash).map(([g, t]) => [t.hash, { guid: g, ...t }]));

const guidString = (b) => {
  const h = hex([3, 2, 1, 0, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13, 14, 15].map((i) => b[i]));
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

/** Template palette at the start of entity_chunk00: u16 n · n × template guid. */
export function templates(data) {
  if (!data || data.length < 2) return [];
  const n = dv(data).getUint16(0, true);
  if (2 + 16 * n > data.length) return [];
  return Array.from({ length: n }, (_, i) => guidString(data.subarray(2 + 16 * i, 18 + 16 * i)));
}

/** Template guid of the record whose name key starts at `k` (marker 00 20 · u16 palette index, 9 bytes before). */
function templateAt(data, k, palette) {
  if (k < 9 || data[k - 9] !== 0x00 || data[k - 8] !== 0x20) return null;
  return palette[data[k - 7] | (data[k - 6] << 8)] ?? null;
}

/** Template of a container without a name: nearest record marker within 64 bytes before its row byte. */
function recordTemplate(data, p, palette) {
  for (let q = p - 4; q >= Math.max(0, p - 64); q--) {
    if (data[q] === 0x00 && data[q + 1] === 0x20) { const i = data[q + 2] | (data[q + 3] << 8); if (i < palette.length) return palette[i]; }
  }
  return null;
}

/** What a placed object is, from its catalog class. */
const CLASS_KINDS = [
  [/^BuildTools\/Storage/, 'chest'], [/^BuildTools\/Sign/, 'sign'], [/^BuildTools\/Collection/, 'showcase'],
  [/^BuildTools\/Animal\/Farming/, 'animal'], [/^BuildTools\/Animal/, 'trough'], [/^BuildTools\/(Production|NPC)/, 'station'],
];

/** `extra`: opened catalog, or a plain map guid → name. */
function templateName(guid, extra) {
  if (!guid) return { en: null, de: null, kind: null };
  const t = Object.hasOwn(TEMPLATES, guid) ? TEMPLATES[guid] : null;
  const c = typeof extra?.template === 'function' ? extra.template(guid) : null;
  const x = !c && extra && Object.hasOwn(extra, guid) ? extra[guid] : null;
  return {
    en: t?.en ?? c?.en ?? (Array.isArray(x) ? x[0] : x) ?? null,
    de: t?.de ?? c?.de ?? null,
    kind: t?.kind ?? CLASS_KINDS.find(([re]) => re.test(c?.class ?? ''))?.[1] ?? null,
  };
}

/**
 * Flame level of the world. Stored twice: world_metadata u32 at 53 and miscellaneous u8 at 20
 * (described by kbsns/Enshrouded-server-save-edit-tools). Matches the level the game shows.
 */
export function flameLevel(ksd) {
  const wm = block(ksd, 'world_metadata'), mi = block(ksd, 'miscellaneous');
  const ok = (x) => (x != null && x >= 0 && x <= 50 ? x : null);
  const a = ok(wm && wm.length >= 57 ? dv(wm).getUint32(53, true) : null);
  const b = ok(mi && mi.length > 20 ? mi[20] : null);
  if (a == null && b == null) return null;
  return { level: a ?? b, consistent: a == null || b == null || a === b };
}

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
 * `template` is the template guid, `art` / `art_de` its name when known (TEMPLATES or `extra`).
 */
export function namedObjects(ksd, names = customNames(block(ksd, 'custom_strings')), extra) {
  const ent = block(ksd, 'entity_chunk00'), out = [];
  if (!ent) return out;
  const palette = templates(ent);
  const keys = new Map(Object.keys(names).map((k) => [k, names[k]]));
  for (let p = 5; p + 8 <= ent.length; p++) {
    const key = hex(ent.subarray(p, p + 8));
    if (!keys.has(key) || key === '0000000000000000') continue;
    let kind = null, typ_hash = null;
    if (p >= 18 && ent[p - 18] === 0x20 && ent[p - 1] >= 1 && ent[p - 1] <= 4) kind = 'basis';
    else if (ent[p - 5] === 0x09) { kind = 'behaelter'; typ_hash = hex(ent.subarray(p - 4, p)); }
    else if (ent[p - 5] === 0x01) { kind = 'schild'; typ_hash = hex(ent.subarray(p - 4, p)); }
    const template = kind === 'basis' ? null : templateAt(ent, p, palette), tn = templateName(template, extra);
    out.push({ name: keys.get(key), key, kind, typ_hash, template, art: tn.en, art_de: tn.de, offset: p });
    p += 7;
  }
  return out;
}

/** What the known ids of the codex are: items and recipes from the catalog, the rest stays an id. */
function resolveKnowledge(kn, catalog) {
  if (!kn || !catalog) return kn;
  const items = [], recipes = [], other = [];
  kn.ids.forEach((id, i) => {
    if (!(kn.flags[i] & 1)) return;
    if (catalog.item(id)) items.push(id); else if (catalog.recipe(id)) recipes.push(id); else other.push(id);
  });
  return { ...kn, items, recipes, other };
}

/** Character save as entities. `opts.catalog`: opened catalog, sorts the codex into items and recipes. */
export function readCharacter(ksd, opts = {}) {
  const cd = block(ksd, 'character_data');
  const name = cd ? lpString(cd, 5)?.text ?? null : null;
  return {
    kind: 'character',
    header: ksd.header,
    character: { name, guid: ksd.header.guid, saved_at: ksd.header.time },
    inventory: inventory(block(ksd, 'player_character')),
    markers: markers(cd),
    fog: fogOfWar(ksd),
    knowledge: resolveKnowledge(knowledge(block(ksd, 'player_knowledge')), opts.catalog),
  };
}

/**
 * World save as entities. `opts.catalog`: opened catalog, names items and objects and finds all containers.
 * Without a catalog: `opts.items` (Set or object of valid item ids) and `opts.templates` (guid → name).
 */
export function readWorld(ksd, opts = {}) {
  const meta = block(ksd, 'world_metadata');
  const names = customNames(block(ksd, 'custom_strings'));
  const items = opts.catalog ?? opts.items, extra = opts.catalog ?? opts.templates;
  return {
    kind: 'world',
    header: ksd.header,
    world: { name: meta ? lpString(meta, 16)?.text ?? null : null, guid: meta ? hex(meta.subarray(0, 16)) : null, saved_at: ksd.header.time,
      flame_level: flameLevel(ksd)?.level ?? null, flame_consistent: flameLevel(ksd)?.consistent ?? null },
    names,
    bases: bases(ksd, names),
    objects: namedObjects(ksd, names, extra),
    templates: templates(block(ksd, 'entity_chunk00')),
    containers: containers(block(ksd, 'entity_chunk00'), items, names, extra),
    sections: ksd.blocks.map((x) => ({ name: x.name, type: x.type, size: x.size })),
  };
}

/** Entities for any save: character, world, or the plain blocks. */
export function entities(ksd, opts = {}) {
  const k = kind(ksd);
  if (k === 'character') return readCharacter(ksd, opts);
  if (k === 'world') return readWorld(ksd, opts);
  return { kind: k, header: ksd.header, sections: ksd.blocks.map((x) => ({ name: x.name, type: x.type, size: x.size })) };
}
