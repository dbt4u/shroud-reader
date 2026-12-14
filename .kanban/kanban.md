# Kanban - shroud-reader

Stand: 2026-12-14

Requirement-Basis ist [spec-v1.md](../spec-v1.md), jede Karte nennt ihren Abschnitt.

## Legende PASTIMER

- [M] - Machen / Action: einmalige Aktionen
- [T] - Tech: Entwicklung

```text
Kanban
├── 1. Wolke
│   └── [T-07] (s) fogAt(x, z) und alle Marker-Symbole benannt
├── 2. Backlog
│   ├── [T-01] (m) 0.3: Kataloge von außen (Geschichten, Sets, Tutorial, Quests)
│   ├── [T-02] (m) 0.4: Spielstand weiter deuten (Einstellungen, Flamme, Überlebende, Rucksack)
│   ├── [T-03] (s) 0.5: Feldnamen festlegen, Doku je Funktion
│   ├── [T-04] (s) 0.5: npm-Paket
│   ├── [T-05] (s) Hash-Feld im Blockverzeichnis klären
│   ├── [M-02] (s) Force-Push-Sperre auf Codeberg prüfen
│   └── [M-01] (s) 1.0: signierte Tags und Commits
├── 3. WIP
├── 4. Ready
├── 5. Done
│   ├── [T-06] (m) 0.1.0 bis 0.2.1: Datei-Ebene, Entitäten, Flammenblut-Ansicht, Härtung
│   └── [M-03] (s) Repos auf Codeberg und GitHub, Sync über den Client, Pages
└── 6. OnHold
```

## [1] Wolke

### [T-07] (s) fogAt(x, z) und alle Marker-Symbole benannt
Spec 3.2 Nr. 2 und 3. Hilfsfunktion `fogAt(x, z)` für Meterkoordinaten. Die vier noch unsicheren Symbol-Hashes (`Truhe?`, `Schwert?`, `Tropfen oder Beutel?`) am Filter „Mapmarker filtern“ im Spiel klären.

## [2] Backlog

### [T-01] (m) 0.3: Kataloge von außen (Geschichten, Sets, Tutorial, Quests)
Spec 3.2 Nr. 5 und 10, Spec 3.3. Die Kennungen stehen im Wissen (`player_knowledge`). Namen und Zuordnung kommen aus Spieldaten (`JournalRegistryResource`) und Community-Listen, heute abgeglichen im Lab mit `Reiseberichte/Kyba/skripte/journal_abgleich.py`. Die Library nimmt dafür eine Zuordnungsliste von außen an, wie die Gegenstands-IDs für Truhen. Format festlegen, ohne Inhalte von Keen im Repo. Danach zeigt die Flammenblut-Ansicht diese Punkte wie im Tagebuch. Herkunft: Lab-Kanban [M-21].

### [T-02] (m) 0.4: Spielstand weiter deuten (Einstellungen, Flamme, Überlebende, Rucksack)
Spec 3.2 Nr. 6, 11, 12, 13. `game_settings` (127 Byte, Reihenfolge wie Server-Config), Flammenstufe und Altäre, Überlebende (vermutlich `entity_chunk00`), Rucksack (`player_character`, 38 Gegenstände erkannt). Grundlage: Fragen 11 und 20 in `docs/tools/ksd-js-strukturen.md` im Lab. Herkunft: Lab-Kanban [M-22].

### [T-03] (s) 0.5: Feldnamen festlegen, Doku je Funktion
Spec 4. Heute gemischt Deutsch (`farbe`, `plaetze`) und Englisch. Entscheiden, mit Übergangs-Aliasen, dann JSDoc je Funktion.

### [T-04] (s) 0.5: npm-Paket
Spec 4. `package.json` ist vorbereitet (`exports`, `files`). Veröffentlichen erst nach [T-03].

### [T-05] (s) Hash-Feld im Blockverzeichnis klären
Spec 3.1 Nr. 3. Fünftes Feld je Verzeichniseintrag (u32), vermutlich Hash über den Blocknamen.

### [M-02] (s) Force-Push-Sperre auf Codeberg prüfen
Spec 5 Nr. 5. Branch-Schutz `pages` und Tag-Schutz `v*` sind gesetzt, die API zeigt keine Force-Push-Einstellung. Einmal in den Repo-Einstellungen nachsehen.

### [M-01] (s) 1.0: signierte Tags und Commits
Spec 5 Nr. 6. Schlüssel (SSH oder GPG) bei Codeberg und GitHub hinterlegen, ab 1.0 jeden Tag signieren.

## [3] WIP

## [4] Ready

## [5] Done

### [T-06] (m) 0.1.0 bis 0.2.1: Datei-Ebene, Entitäten, Flammenblut-Ansicht, Härtung
Details in [changelog.md](../changelog.md).

### [M-03] (s) Repos auf Codeberg und GitHub, Sync über den Client, Pages
Ein `git push` geht an beide Remotes, GitHub kennt Codeberg nicht. Pages auf beiden, Tags `v*` geschützt.

## [6] OnHold
