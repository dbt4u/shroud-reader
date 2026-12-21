# Notice

## shroud-reader

Copyright (c) 2026 ClairLibre. Licensed under the MIT License, see [LICENSE](LICENSE).

## Third-party code

| # | Component | Files | License | Copyright |
|---|---|---|---|---|
| 1 | [fzstd](https://github.com/101arrowz/fzstd) 0.1.1 | `vendor/fzstd.js` | MIT, see [vendor/fzstd.LICENSE](vendor/fzstd.LICENSE) | (c) 2020 Arjun Barrett |

fzstd is only used by the example page. The library itself (`src/`) has no dependencies.

## Format knowledge from other projects

No code was copied. Facts were checked against our own saves.

| # | Project | License | What it contributed |
|---|---|---|---|
| 1 | [kbsns/Enshrouded-server-save-edit-tools](https://github.com/kbsns/Enshrouded-server-save-edit-tools) | MIT | where the flame level is stored |
| 2 | [Kombuchelada/enshrouded-save](https://github.com/Kombuchelada/enshrouded-save) | MIT | template palette in `entity_chunk00`; template guids and English names of the entries in `TEMPLATES` from its `data/names.json` |

German names in `TEMPLATES` are the in-game names (via the shroud-words dictionary).

## Trademarks

Enshrouded is a trademark of Keen Games GmbH. shroud-reader is an independent
community project and is not affiliated with, endorsed or sponsored by Keen Games.
It reads save files that players create themselves.

## Game data

`catalog/enshrouded.js` holds names, classes, templates and recipes from Enshrouded.
They are (c) Keen Games GmbH and not covered by the MIT License of this project.
They are included so that fans can understand their own saves.
