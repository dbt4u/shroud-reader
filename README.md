# shroud-reader

Read Enshrouded save files (`.ksd`) in the browser and in Node. No dependencies, no upload: files stay on your device.

Demo: https://clairlibre.codeberg.page/shroud-reader/ · Mirror: https://dbt4u.github.io/shroud-reader/

## Format

| # | Part | Content |
|---|---|---|
| 1 | Header `SV2C` (48 bytes) | version, file size, GUID, revision (save counter), unix time, block count |
| 2 | Blocks `S2BH` (14 byte head) | u32 = 2, u8 type, u8 flag, u32 key, then one zstd frame (flag 1) or raw data (flag 0) |
| 3 | Directory (end of file) | per block: u32 name pointer relative to the entry, u32 name length, u32 offset, u32 region length, u32 hash; names follow |

Known block names: `character_data`, `player_character`, `voiceover`, `player_knowledge`, `fogofwar` (character), `world_metadata`, `game_settings`, `base00`…, `custom_strings`, `world_knowledge`, … (world), `known_players`, `adventure_subscriptions`, `user_data` (global).

## Use

Node 22.15 or newer (built-in zstd):

```js
import { readKsdFile, fogOfWar } from 'shroud-reader';
const save = readKsdFile('character0.ksd');
console.log(save.header.revision, save.blocks.map((b) => b.name));
console.log(fogOfWar(save).revealed); // share of the map uncovered
```

```
node src/cli.js character0.ksd world0.ksd
```

Browser: the core takes a zstd decoder, so you choose one.

```js
import { readKsd } from './src/shroud-reader.js';
const save = readKsd(bytes, { zstd: (frame) => myZstd(frame) });
```

The example page uses the browser's own `DecompressionStream('zstd')` where available, otherwise the bundled [fzstd](https://github.com/101arrowz/fzstd) in `vendor/` (MIT, see `vendor/fzstd.LICENSE`).

Without a decoder you still get header, directory and raw blocks; compressed blocks carry their exact `frame`.

## API

| # | Function | Returns |
|---|---|---|
| 1 | `readKsd(bytes, { zstd })` | `{ header, blocks, directory }` |
| 2 | `readHeader(bytes)` | header fields |
| 3 | `readDirectory(bytes)` | `{ offset, entries: [{ name, offset, length, hash }] }` |
| 4 | `zstdFrame(bytes, at)` | `{ length, contentSize }` of one zstd frame |
| 5 | `kind(save)` | `character`, `world`, `global` or `unknown` |
| 6 | `strings(data, min)` | readable texts in a block |
| 7 | `fogOfWar(save)` | `{ width, height, cells, revealed }` |
| 8 | `entities(save, { items })` | what the game shows: `readCharacter` or `readWorld` |
| 9 | `readCharacter(save)` | `{ character: { name }, markers, fog, knowledge }` |
| 10 | `readWorld(save, { items })` | `{ world: { name }, names, bases, containers, sections }` |
| 11 | `markers(data)` | map markers: colour, symbol, text, x, z |
| 12 | `knowledge(data)` | codex ids with flags: known, made, seen |
| 13 | `customNames(data)` | your own names for chests and altars |
| 14 | `containers(data, items)` | chests and workstations with slots; needs a set of valid item ids |

## Example page

`index.html` with the *Baum der Weisheit* (`example/wisdom-tree.js`): a floating, draggable tree panel that remembers position, width and open branches.

Two views, switched by *Technisch*:

1. Flammenblut view (default): tabs *Tagebuch*, *Welt* and *Charakter* like the screens in the game. Things the reader cannot decode yet are shown as *noch im Nebel*.
2. Technical view: header, blocks, keys and offsets per file.

## Test

```
node test/test.js <folder with .ksd files>
```

## Deutsch

Liest Enshrouded-Spielstände im Browser und in Node, ohne Abhängigkeiten und ohne Upload. Beispielseite mit dem Baum der Weisheit unter https://clairlibre.codeberg.page/shroud-reader/.

## License

MIT. Enshrouded is a trademark of Keen Games GmbH; this project is not affiliated with Keen Games.
