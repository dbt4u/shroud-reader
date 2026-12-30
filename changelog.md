# Changelog

## 0.5.3 - 2026-12-30

New:

1. `progress()` and `readCharacter().progress`: level, experience within the level and learned skills with rank.
2. `points`: skill points earned, spent and free. The save does not store them; they follow from level, knowledge and the costs in the skill tree of Enshrouded 1.0.2.4. Checked against 18 saves of one character from level 1 to 50: spent never exceeds earned, and matches it exactly in seven of them.
3. `classes`: skill points spent per class, the twelve classes of the skill tree plus `core`. The class follows from the position in the tree; eleven nodes between two classes are assigned by hand.
4. `attributes`: attribute points from learned skills. The final values are not in the save; the flame level of the world adds 1 per level gained, food and buffs are not included.
5. `test/progress.js`: test with built data, runs without a save file.

## 0.5.2 - 2026-12-27

Fixed:

1. `markers()` was off by one: text, colour and symbol of a marker were given with the position of the next marker. The first entry was a phantom without text, the last marker was missing. The number of markers was right all the same, so it went unnoticed.
2. The position stands before its text, and the block states the number of markers. `markers()` now reads this number. Checked against two saves with 185 and 227 markers, every marker has a known symbol.
3. `offset` of a marker now points to its position.

New:

4. `test/markers.js`: test with built data, runs without a save file.

## 0.5.1 - 2026-12-21

Answers the request of the Nebeltüte for item ids. First release with the catalog; 0.5.0 was not published on its own.

1. `inventory()` and `readCharacter().inventory`: worn equipment (`EQUIPMENT_SLOTS`, 16 places from head to backpack, looks included), the bag and the extra room of the backpack. Checked against 29 character saves from October to December 2026, no unknown item. A brand-new character without a bag gives null.
2. Catalog items carry `text_id`, the id used in the language tables of the game and in shroud-words, and `debug`, the internal name.
3. `openCatalog().byText(id)` returns all items of a text id. It is a list: 442 text ids name more than one item.
4. The catalog is now 947 KB (about 300 KB compressed).
5. Example page: equipment, bag and backpack of the character.
6. `shroud-reader.html`: the example page in one file, opens by double click without server or internet. Built by `tools/standalone.mjs`, linked on the example page.
7. The tree starts at the top right and scrolls inside the window instead of growing out of it.

## 0.5.0 - 2026-12-21

The reader now understands what it reads.

Fixed:

1. `containers()` cut chests short. It stopped at the first item missing in the item list and misread items with a level, gem or fill level. Every chest is now read to its last slot: 707 instead of 295 slots in the test world.
2. `platz` was the place of the following item. It is now the item's own place and starts at 0.
3. `plaetze` was the number of filled slots. It is now the size of the chest (rows × 8); `belegt` is the number of filled slots.
4. German name of the Charcoal Kiln: Kohle-Brennofen.

New:

5. `catalog/enshrouded.js`: catalog of Enshrouded 1.0.2.4 with 4,386 items (German and English name, class, stack size, rarity, tier), 1,724 templates, 2,570 recipes, workshops and props. Optional, 745 KB (about 220 KB compressed).
6. `openCatalog()` with `item`, `template`, `recipe`, `category`, `workshop`, `prop`. Pass it as `{ catalog }` to `entities`, `readWorld` or `readCharacter`.
7. With the catalog, `containers()` also finds troughs, showcases and animals with produce (`kind`: `chest`, `station`, `trough`, `showcase`, `animal`): 56 instead of 32 containers in the test world. Without it, magic chests are still read.
8. Slots carry `stufe` (item level); containers carry `unbekannt`, the number of items missing in the catalog.
9. `knowledge` lists the known `items` and `recipes`; everything else is in `other`.
10. `tools/catalog.mjs` builds the catalog for a new game version.
11. Example page: contents of chests, workstations, troughs and showcases, known items by class, known recipes by workshop with ingredients.
12. `test/containers.js` tests containers and catalog without a save file; the fuzz test uses the catalog.

## 0.4.0 - 2026-12-14

1. `flameLevel()`: flame level of the world, read from `world_metadata` and `miscellaneous`, with a check that both agree. `readWorld().world.flame_level`. Checked against six snapshots of one world (4, 4, 6, 6, 8, 8).
2. `templates()`: the template palette at the start of `entity_chunk00` (505 templates in the test world). Placed objects point into it.
3. `TEMPLATES`: built-in names (English and German) for chests, signs and workstations: Huge, Large, Medium and Small Magic Chest, Large Chest, Wooden Chest, Ground Sign, Wall Sign, Notice Board, Fish Trophy Board, Seedbed, Grinding Stones, Blast Furnace, Smelter, Charcoal Kiln, Laboratory, Alchemy Station, Spinning Machine. More via `opts.templates`.
4. `containers()` tells chests from workstations: `kind` (`chest`, `station`), `template`, `art`, `art_de`. In the test world 29 of 32 containers are named.
5. `namedObjects()` returns `template`, `art`, `art_de` for chests and signs.
6. `CONTAINER_TYPES` now maps the type hash to its template.
7. Example page: flame level in the journal and the world tab, named chests and signs grouped by type.
8. NOTICE credits the projects whose format notes helped (kbsns, Kombuchelada).
9. npm package on hold; use jsDelivr in the browser or a git URL in Node.

## 0.3.0 - 2026-12-14

From the first feedback, checked against a real world (12 bases).

1. `bases()`: name, GUID, level (`stufe`), bounding box `min`, `max`, `mitte` in metres and `baugebiet_m`, read from the base block head and its entry in `entity_chunk00`. `readWorld().bases` uses it.
2. `namedObjects()`: every named object with `kind` (`basis`, `behaelter`, `schild`) and `typ_hash`. `readWorld().objects` uses it.
3. `containers()` returns `typ_hash` and `art`; `CONTAINER_TYPES` maps hashes once they are matched in the game.
4. Coordinates documented: x, z in metres shared by markers and bases, y height in metres with unknown zero point.
5. Example page shows base names, level and build area.

## 0.2.2 - 2026-12-14

Fixes from the first feedback (Nebeltüte 1.6.0).

1. Block regions follow offset order, not directory order; an unsorted directory no longer empties blocks.
2. A marker with height no longer ends the marker list; markers carry `y`.
3. `readDirectory` honours `opts.limits`.
4. Without a zstd decoder compressed blocks carry `error` with code `NO_ZSTD` instead of staying silently empty.
5. `KsdError` has a stable `code` and a German `message_de`; `message` is unchanged. Blocks carry `errorCode`. New export `MESSAGES_DE`.
6. Comment on `knowledge` names bit 2 (made).

## 0.2.1 - 2026-12-14

1. Safety limits (`LIMITS`) for file size, block count and unpacked size; problems come out as `KsdError`, unreadable blocks carry `error`.
2. `readKsdAsync` for asynchronous zstd decoders.
3. Fuzz test `test/fuzz.js`.
4. `integrity.json` with SHA-384 hashes, README shows import map with `integrity`; tool `tools/integrity.js`.
5. Example page: Content Security Policy without network access, script and styles moved to `example/app.js` and `example/page.css`, footer with license notes.
6. `NOTICE.md`, SPDX headers in all source files, package metadata.
7. `spec-v1.md`, `.kanban/kanban.md`, this changelog.
8. Release tags `v*` protected on Codeberg and GitHub.

## 0.2.0 - 2026-12-14

1. Entities: `readCharacter` (name, markers, fog of war, knowledge), `readWorld` (name, own names, bases, containers with an item list), `entities`.
2. Example page: switch between Flammenblut view (Welt, Charakter, Tagebuch) and technical view; separate fields for world and character; tree width adjustable on both edges.

## 0.1.0 - 2026-12-14

1. Read `.ksd` files: SV2C header, S2BH blocks, zstd frames, block directory with names.
2. Node entry with built-in zstd, CLI, test against real saves.
3. Example page with the Baum der Weisheit.
4. Repositories on Codeberg (original) and GitHub, synced by one `git push`.
