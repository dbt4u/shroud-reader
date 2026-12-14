# Changelog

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
