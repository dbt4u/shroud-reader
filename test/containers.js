// Containers and catalog, on a hand-built entity block. Needs no save file.
// Run: node test/containers.js
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { containers, inventory, openCatalog, TEMPLATES } from '../src/node.js';
import raw from '../catalog/enshrouded.js';

const catalog = openCatalog(raw);
const u16 = (n) => [n & 255, n >> 8], u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];
const guid = (g) => { const b = g.replace(/-/g, '').match(/../g).map((x) => parseInt(x, 16)); return [3, 2, 1, 0, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13, 14, 15].map((i) => b[i]); };
const slot = (place, id, count, flags = 0, parts = 0) => [place, ...u32(id), ...u16(count), flags, ...Array(parts).fill(7)];

const chest = '439225f1-191d-415c-a335-013419b202e7';
const [a, b, c] = Object.keys(raw.items).map(Number).filter((x) => x > 1e6);
const slots = [slot(0, a, 5), slot(1, b, 1, 0x01, 1), slot(3, c, 1, 0x33, 16), slot(4, a, 1, 0x04, 8), slot(9, 1, 2), slot(39, b, 0)];
const key = [1, 2, 3, 4, 5, 6, 7, 8];
const data = new Uint8Array([...u16(1), ...guid(chest), 0x00, 0x20, 0, 0, 9, 9, 9, 9, 9, ...key, 5, slots.length, ...slots.flat(), ...Array(20).fill(0xff)]);

for (const items of [catalog, null]) {
  const [box, ...rest] = containers(data, items, { '0102030405060708': 'Test' }, catalog);
  assert.equal(rest.length, 0);
  assert.deepEqual([box.name, box.kind, box.art, box.plaetze, box.belegt], ['Test', 'chest', 'Large Magic Chest', 40, 6]);
  assert.deepEqual(box.slots.map((s) => s.platz), [0, 1, 3, 4, 9, 39]);
  assert.equal(box.slots[1].stufe, 7);
  assert.equal(box.unbekannt, items ? 1 : 0, 'an unknown item is counted and does not end the chest');
}

// character: hat (bit 5) and backpack (bit 15), two u16 (bits 16, 18), bag of 5 rows, backpack of 4 rows
const mask = (1 << 5) | (1 << 15) | (1 << 16) | (1 << 18);
const pc = new Uint8Array([...Array(40).fill(0xff), ...u32(mask), ...slot(0, a, 1, 0x11, 3), ...slot(1, b, 1), 3, 0, 9, 0,
  5, 2, 4, 1, ...slot(0, a, 0), ...slot(39, b, 7), ...slot(31, c, 3), ...Array(30).fill(0)]);
const inv = inventory(pc);
assert.deepEqual(inv.equipment.map((e) => e.slot), ['head', 'backpack']);
assert.deepEqual([inv.bag.plaetze, inv.bag.belegt, inv.bag.slots.length, inv.backpack.plaetze, inv.backpack.slots[0].anzahl], [40, 1, 2, 32, 3]);
assert.equal(inventory(new Uint8Array(500)), null);

// text id ↔ item id, the examples from the request of the Nebeltüte
assert.ok(catalog.byText(263744061).some((x) => x.id === 455684957 && x.de === 'Eisenerz'));
assert.ok(catalog.byText(2650965371).some((x) => x.id === 159114158 && x.de === 'Eisenbarren'));
assert.equal(catalog.item(455684957).text_id, 263744061);
assert.deepEqual(catalog.byText(1), []);

// built-in names agree with the catalog
for (const [g, t] of Object.entries(TEMPLATES)) if (catalog.template(g)) assert.equal(catalog.template(g).de, t.de, t.en);
for (const id of ['constructor', '__proto__', 0]) assert.equal(catalog.item(id), null);
for (const r of Object.values(raw.recipes)) for (const [id] of [...r.in, ...r.out]) assert.ok(catalog.has(id), 'recipe item ' + id);
console.log('containers, inventory and catalog ok');
