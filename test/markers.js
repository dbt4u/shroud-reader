// Markers: synthetic character_data, no save file needed. The position stands before its text.
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { markers } from '../src/shroud-reader.js';

const enc = new TextEncoder();
function block(name, list, count = list.length) {
  const n = enc.encode(name), head = new Uint8Array(9 + n.length + 54), parts = [head];
  new DataView(head.buffer).setUint32(5, n.length, true);
  head.set(n, 9);
  new DataView(head.buffer).setUint32(9 + n.length + 50, count, true);
  for (const [text, x, y, z, colour, symbol] of list) {
    const t = enc.encode(text), r = new Uint8Array(30 + t.length), v = new DataView(r.buffer);
    [x, y, z].forEach((k, i) => v.setBigInt64(8 * i, BigInt(k * 2 ** 32), true));
    r[24] = colour; r.set(symbol, 25); r[29] = t.length; r.set(t, 30);
    parts.push(r);
  }
  parts.push(new Uint8Array(64).fill(57));
  return Uint8Array.from(parts.flatMap((p) => [...p]));
}
const GLIDER = [0x9e, 0x26, 0x03, 0x71], CRYSTAL = [0xbe, 0x9a, 0xb0, 0xee];
const list = [['', 100.5, 0, 200, 0, CRYSTAL], ['Brücke', 300, 0, 400.25, 2, GLIDER], ['last', 500, 12, 600, 7, CRYSTAL]];

for (const name of ['Kyba', 'Ä', 'A much longer name']) {
  const m = markers(block(name, list));
  assert.deepEqual(m.map((k) => [k.text, k.x, k.y, k.z, k.farbe, k.symbol]),
    [['', 100.5, 0, 200, 0, 'be9ab0ee'], ['Brücke', 300, 0, 400.25, 2, '9e260371'], ['last', 500, 12, 600, 7, 'be9ab0ee']]);
}
assert.equal(markers(block('Kyba', [])).length, 0);
assert.equal(markers(block('Kyba', list, 2)).length, 2);
assert.equal(markers(new Uint8Array(5)).length, 0);
assert.equal(markers(null).length, 0);
console.log('markers ok');
