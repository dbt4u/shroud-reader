# shroud-reader

Read Enshrouded save files (`.ksd`) in the browser and in Node. No dependencies, no upload: files stay on your device.

Demo: https://clairlibre.codeberg.page/shroud-reader/ · Mirror: https://dbt4u.github.io/shroud-reader/

## Use in a web page

Load a fixed release, never a branch, and let the browser check the hash. Each release lists its hashes in `integrity.json`.

```html
<script type="importmap">
{
  "imports": {
    "shroud-reader": "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/src/shroud-reader.js",
    "shroud-reader/catalog": "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/catalog/enshrouded.js",
    "fzstd": "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/vendor/fzstd.js"
  },
  "integrity": {
    "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/src/shroud-reader.js": "sha384-Gclz4MyAUJ0iciJic+DxUioaqeLd2AZZ+fn9WZLr9TE/Vm4SQud1pTe9AinyJzt6",
    "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/catalog/enshrouded.js": "sha384-/srARmlNVI+hcWia4xRVNne/qdzsNEphyc8r1pNjQWU3z7ib/HQO6Z6JFLUtBI15",
    "https://cdn.jsdelivr.net/gh/dbt4u/shroud-reader@v0.5.3/vendor/fzstd.js": "sha384-/9U+PI4QddC9gB4/70Oc1Jky1kqgNYz0C+Bne06NjReFT5QhWw5R7nz2a+sIGmQ9"
  }
}
</script>
<script type="module">
  import { readKsd, entities, openCatalog } from 'shroud-reader';
  import raw from 'shroud-reader/catalog';
  import { decompress } from 'fzstd';
  const save = readKsd(bytes, { zstd: decompress });
  const catalog = openCatalog(raw);           // optional: names for items, objects and recipes
  console.log(entities(save, { catalog }));
</script>
```

1. A tag can be moved, a hash cannot: if the file changes, the browser refuses it. Import-map integrity works in current Chrome, Firefox and Safari; older browsers ignore it.
2. Even safer: copy `src/shroud-reader.js` (and `vendor/fzstd.js`) into your own project and check them against `integrity.json`.
3. GitHub Pages and jsDelivr allow loading from other sites (CORS). Codeberg Pages does not, use it only for the example page.
4. Pages must be served over http(s); browsers block modules from `file://`. For use without a server take `shroud-reader.html`, the example page in one file (`node tools/standalone.mjs` rebuilds it).

## Security

Save files are untrusted input.

1. Limits (`LIMITS`) for file size, block count and unpacked size guard against broken or crafted files; override per call with `{ limits }`.
2. Problems with a file come out as `KsdError`. A block that cannot be read carries `error` and the rest is still read.
3. `test/fuzz.js` feeds truncated, altered and random data; nothing else may come out.
4. The example page renders text from saves only as text, never as HTML, and its Content Security Policy forbids any network access.
5. Release tags `v*` are protected on Codeberg and GitHub.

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

Browser: the core takes a zstd decoder, so you choose one. `readKsdAsync` accepts asynchronous decoders such as `DecompressionStream('zstd')`.

```js
import { readKsd } from './src/shroud-reader.js';
const save = readKsd(bytes, { zstd: (frame) => myZstd(frame) });
```

The example page uses the browser's own `DecompressionStream('zstd')` where available, otherwise the bundled [fzstd](https://github.com/101arrowz/fzstd) in `vendor/` (MIT, see `vendor/fzstd.LICENSE`).

Without a decoder you still get header, directory and raw blocks; compressed blocks carry their exact `frame`.

## API

| # | Function | Returns |
|---|---|---|
| 1 | `readKsd(bytes, { zstd, limits })` | `{ header, blocks, directory }`; throws `KsdError` |
| 1a | `readKsdAsync(bytes, { zstd, limits })` | same, for asynchronous decoders |
| 1b | `LIMITS`, `KsdError`, `MESSAGES_DE` | default safety limits; error type for broken files with stable `code`, English `message` and German `message_de` |
| 2 | `readHeader(bytes)` | header fields |
| 3 | `readDirectory(bytes)` | `{ offset, entries: [{ name, offset, length, hash }] }` |
| 4 | `zstdFrame(bytes, at)` | `{ length, contentSize }` of one zstd frame |
| 5 | `kind(save)` | `character`, `world`, `global` or `unknown` |
| 6 | `strings(data, min)` | readable texts in a block |
| 7 | `fogOfWar(save)` | `{ width, height, cells, revealed }` |
| 8 | `entities(save, { catalog })` | what the game shows: `readCharacter` or `readWorld` |
| 9 | `readCharacter(save, { catalog })` | `{ character: { name }, progress, inventory, markers, fog, knowledge }`; with a catalog `knowledge` lists `items`, `recipes`, `other` |
| 10 | `readWorld(save, { catalog })` | `{ world: { name, flame_level }, names, bases, objects, templates, containers, sections }` |
| 11 | `markers(data)` | map markers: colour, symbol, text, x, y, z (metres; y is 0 in all saves seen) |
| 12 | `knowledge(data)` | codex ids with flags: known, made, seen |
| 13 | `customNames(data)` | your own names for chests, altars and signs (sign texts may contain line breaks) |
| 14 | `containers(data, catalog)` | chests, workstations, troughs, showcases and animals with `kind`, `art`, `art_de`, `plaetze`, `belegt` and `slots: [{ platz, item_id, anzahl, stufe }]`; without a catalog only named chests |
| 15 | `bases(save, names)` | per base: name, guid, level (`stufe` 1 to 4), `min`, `max`, `mitte` in metres, edge length `baugebiet_m` |
| 16 | `namedObjects(save)` | every named object with `kind`: `basis`, `behaelter`, `schild` or null, plus `template`, `art`, `art_de` |
| 17 | `flameLevel(save)` | `{ level, consistent }`: flame level of the world, stored twice in the save |
| 18 | `templates(data)` | template (blueprint) guids of entity_chunk00; objects point into this list |
| 19 | `TEMPLATES`, `CONTAINER_TYPES` | known templates (chests, signs, workstations) with English and German name; pass more as `opts.templates` |
| 20 | `inventory(data)` | `{ equipment, bag, backpack }` of a character; equipment carries `slot` and `slot_de`, slots with `anzahl` 0 are places kept for an item |
| 20a | `progress(data, knowledge)` | `{ level, xp, skills: [{ id, stufe }], points: { earned, spent, free }, classes: { core, wizard, … }, attributes: { constitution, spirit, … } }`; points, classes and attributes are calculated, null for skills of a newer game version |
| 20b | `LEVEL_CAP`, `SKILL_POINTS_PER_LEVEL`, `SKILL_POINT_SOURCES`, `SKILL_COSTS`, `SKILL_CLASSES`, `SKILL_ATTRIBUTES`, `ATTRIBUTES_PER_FLAME_LEVEL` | tables behind the skill points and classes: 1 point per shroud root, 3 per root at an elixir well, 212 in all |
| 21 | `openCatalog(raw)` | `item(id)` (with `text_id` and `debug`), `byText(textId)`, `template(guid)`, `recipe(id)`, `category(id)`, `workshop(id)`, `prop(id)`, `has(id)`, `meta`; null for unknown ids |

New game version: `node tools/catalog.mjs <folder with ItemInfo.json and Relations.json>`.

Coordinates: x and z in metres, the same system as the markers. y is height in metres; its zero point is not known yet, so compare heights only with each other.

## Example page

`index.html` with the *Baum der Weisheit* (`example/wisdom-tree.js`): a floating, draggable tree panel that remembers position, width and open branches.

Two views, switched by *Technisch*:

1. Flammenblut view (default): tabs *Tagebuch*, *Welt* and *Charakter* like the screens in the game. Things the reader cannot decode yet are shown as *noch im Nebel*.
2. Technical view: header, blocks, keys and offsets per file.

## Test

```
node test/test.js <folder with .ksd files>
node test/fuzz.js [folder with .ksd files] [rounds]
node tools/integrity.js
```

Plans up to 1.0: [spec-v1.md](spec-v1.md).

## Deutsch

Liest Enshrouded-Spielstände im Browser und in Node, ohne Abhängigkeiten und ohne Upload. Beispielseite mit dem Baum der Weisheit unter https://clairlibre.codeberg.page/shroud-reader/.

## License

MIT, see [LICENSE](LICENSE). Third-party code and trademark notice: [NOTICE.md](NOTICE.md). Enshrouded is a trademark of Keen Games GmbH; this project is not affiliated with Keen Games.
