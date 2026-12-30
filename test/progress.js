// Progress: synthetic player_character, no save file needed. Skill points are calculated.
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { progress, SKILL_CLASSES, SKILL_COSTS } from '../src/shroud-reader.js';

function block(level, xp, skills) {
  const d = new Uint8Array(70 + 5 * skills.length), v = new DataView(d.buffer);
  v.setUint32(58, level, true); v.setUint32(62, xp, true); v.setUint32(66, skills.length, true);
  skills.forEach(([id, rank], k) => { v.setUint32(70 + 5 * k, id, true); d[74 + 5 * k] = rank; });
  return d;
}
const ONE = 2778233134, TWO = 3077911823; // nodes that cost 1 and 2 points per rank
const know = { ids: [18240839, 15481918, 7], flags: [1, 4, 1] }; // 3 points known, 1 point only seen, no source

const NONE = { constitution: 0, spirit: 0, endurance: 0, strength: 0, dexterity: 0, intelligence: 0 };
assert.deepEqual(progress(block(1, 0, [])), { level: 1, xp: 0, skills: [], points: { earned: 0, spent: 0, free: 0 }, classes: {}, attributes: NONE });
const p = progress(block(5, 74, [[ONE, 1], [TWO, 3], [TWO, 0]]), know);
assert.deepEqual([p.level, p.xp, p.skills.length], [5, 74, 3]);
assert.deepEqual(p.points, { earned: 11, spent: 7, free: 4 });
assert.deepEqual(p.classes, { core: 7 });
assert.deepEqual(progress(block(9, 0, [[473572828, 1], [190967951, 0]])).attributes, { ...NONE, intelligence: 1 }); // rank 0 does not count
// every node that costs points belongs to exactly one class
const paid = Object.entries(SKILL_COSTS).filter(([c]) => c !== '0').flatMap(([, ids]) => ids).sort();
assert.deepEqual(Object.values(SKILL_CLASSES).flat().sort(), paid);
assert.equal(progress(block(5, 0, [[1, 1]]), know).points, null); // unknown node
assert.equal(progress(block(1, 0, [[TWO, 1]])).points, null); // more spent than earned
assert.equal(progress(block(0, 0, [])), null);
assert.equal(progress(block(5, 0, [[ONE, 1]]).slice(0, 72)), null); // cut off
assert.equal(progress(null), null);
console.log('progress: ok');
