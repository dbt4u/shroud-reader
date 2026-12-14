# Changelog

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
