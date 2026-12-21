# Kanban - shroud-reader

Stand: 2026-12-21

Requirement-Basis ist [spec-v1.md](../spec-v1.md), jede Karte nennt ihren Abschnitt.

## Legende PASTIMER

- [M] - Machen / Action: einmalige Aktionen
- [T] - Tech: Entwicklung

```text
Kanban
├── 1. Wolke
│   └── [T-07] (s) fogAt(x, z) und alle Marker-Symbole benannt
├── 2. Backlog
│   ├── [T-14] (m) Im Spiel prüfen: Flammenstufe BigOne, Y-Nullpunkt, Objektpositionen
│   ├── [T-13] (s) Kleinkram aus dem Feedback
│   ├── [T-17] (m) 0.6: Verstehen: whereIs, canCraft, missingFor
│   ├── [T-18] (m) 0.7.5: Schaufenster „Was kann ich jetzt bauen?“
│   ├── [M-04] (s) Shroud-Words: item_ids als Liste je Text-ID ergänzen
│   ├── [M-05] (s) Drei Truhen im Spiel gegen die Anzeige prüfen
│   ├── [T-19] (s) Behälter in Spielständen vom November benennen
│   ├── [T-01] (m) 0.6: Tagebuch-Katalog (Geschichten, Sets, Tutorial, Quests)
│   ├── [T-02] (m) 0.8: Spielstand weiter deuten (Einstellungen, Überlebende, Charakterbogen)
│   ├── [T-03] (s) 0.7: Feldnamen festlegen, Doku je Funktion
│   ├── [T-05] (s) Hash-Feld im Blockverzeichnis klären
│   ├── [M-02] (s) Force-Push-Sperre auf Codeberg prüfen
│   └── [M-01] (s) 1.0: signierte Tags und Commits
├── 3. WIP
├── 4. Ready
├── 5. Done
│   ├── [T-20] (m) 0.5.1: Ausrüstung, Tasche, Rucksack, Text-ID im Katalog
│   ├── [T-16] (m) 0.5.0: Truhenfehler behoben, Katalog aus Spieldaten
│   ├── [T-15] (m) 0.4.0: Flammenstufe, Bauplan-Palette, Truhen und Werkstätten benannt
│   ├── [T-10] (m) Basen: Stufe, Lage, Name (FR-1)
│   ├── [T-11] (m) Höhe Y überall (FR-1b)
│   ├── [T-12] (m) Objekttypen in entity_chunk00 (FR-2, FR-3)
│   ├── [T-08] (m) 0.2.2: Fehler F-1 bis F-3 aus dem Feedback
│   ├── [T-09] (s) 0.2.2: Fehlercodes, message_de, Hinweis ohne zstd
│   ├── [T-06] (m) 0.1.0 bis 0.2.1: Datei-Ebene, Entitäten, Flammenblut-Ansicht, Härtung
│   └── [M-03] (s) Repos auf Codeberg und GitHub, Sync über den Client, Pages
└── 6. OnHold
    └── [T-04] (s) npm-Paket, nur bei echter Nachfrage
```

## [1] Wolke

### [T-07] (s) fogAt(x, z) und alle Marker-Symbole benannt
Spec 3.2 Nr. 2 und 3. Hilfsfunktion `fogAt(x, z)` für Meterkoordinaten. Die vier noch unsicheren Symbol-Hashes (`Truhe?`, `Schwert?`, `Tropfen oder Beutel?`) am Filter „Mapmarker filtern“ im Spiel klären.

## [2] Backlog

### [T-14] (m) Im Spiel prüfen: Flammenstufe BigOne, Y-Nullpunkt, Objektpositionen
1. ~~Behälter-Hashes zuordnen~~ erledigt in 0.4.0 über die Bauplan-Palette. Neu: Gegenprobe Flammenstufe mit BigOne-Spielstand (Anzeige 9).
2. Nullpunkt von Y: an bekannter Stelle (Meer, Weltboden) Basis oder Objekt mit Höhe vergleichen.
3. Positionen von Truhen, Werkstätten, Schildern in entity_chunk00 finden (zwei Spielstände, eine Truhe versetzt).

### [T-13] (s) Kleinkram aus dem Feedback
1. `zstdFrame`: Größe ohne Angabe schon beim Entpacken begrenzen.
2. Kommentar `knowledge`: Bit 2 „made“ ergänzen.
3. ~~`containers()`: Flag `0x10` klären~~ erledigt in 0.5.0 (Aufwertungen).
4. README: `customNames` enthält Schildtexte mit Zeilenumbrüchen.
5. `MARKER_SYMBOLS`: 4 Einträge mit `?` (siehe [T-07]).
Feldsprache (FR Punkt 5) gehört zu [T-03]: Vorschlag API englisch ab 1.0. FR-4 und FR-5 gehören zu [T-02], Methode: zwei Spielstände mit genau einer Änderung vergleichen.

### [T-17] (m) 0.6: Verstehen: whereIs, canCraft, missingFor
Auf Katalog und Behältern aufbauen. Werkstatt, Zubehör und Zutaten nach Wahl (`any`, `categories`) mitprüfen. Erste Messung: rund 600 von 1.698 bekannten Rezepten herstellbar, Obergrenze ohne diese Prüfungen und noch mit dem alten Truhenleser.

### [T-18] (m) 0.7.5: Schaufenster „Was kann ich jetzt bauen?“
Welt und Charakter laden, Rezept wählen, fehlende Zutaten und ihre Truhe sehen. Kern der Nebeltüte. Braucht [T-17] und [T-03].

### [M-04] (s) Shroud-Words: item_ids als Liste je Text-ID ergänzen
Request https://lab.nrw/hedgedoc/2m_9K-tzTKSm2dzsQoIatg. Quelle: `text_id` in `catalog/enshrouded.js`. Liste, weil 442 Text-IDs mehrere Gegenstände benennen. Nützt dem ev-Skill, die Nebeltüte kann den Katalog direkt nehmen.

### [M-05] (s) Drei Truhen im Spiel gegen die Anzeige prüfen
Abnahmepunkt 3 aus demselben Request.

### [T-19] (s) Behälter in Spielständen vom November benennen
Anderer Objekt-Marker als `00 20`. Inhalte werden gelesen, Name und Typ fehlen.

### [T-01] (m) 0.6: Tagebuch-Katalog (Geschichten, Sets, Tutorial, Quests)
Spec 3.2 Nr. 5 und 10, Spec 3.3. Die Kennungen stehen im Wissen (`player_knowledge`). Namen und Zuordnung kommen aus Spieldaten (`JournalRegistryResource`) und Community-Listen, heute abgeglichen im Lab mit `Reiseberichte/Kyba/skripte/journal_abgleich.py`. Die Library nimmt dafür eine Zuordnungsliste von außen an, wie die Gegenstands-IDs für Truhen. Ergänzt `catalog/enshrouded.js`. Danach zeigt die Flammenblut-Ansicht diese Punkte wie im Tagebuch. Herkunft: Lab-Kanban [M-21].

### [T-02] (m) 0.8: Spielstand weiter deuten (Einstellungen, Überlebende, Charakterbogen)
Spec 3.2 Nr. 6, 11, 12, 13. `game_settings` (127 Byte, Reihenfolge wie Server-Config), Flammenstufe und Altäre, Überlebende (vermutlich `entity_chunk00`), Rucksack (`player_character`, 38 Gegenstände erkannt). Grundlage: Fragen 11 und 20 in `docs/tools/ksd-js-strukturen.md` im Lab. Herkunft: Lab-Kanban [M-22].

### [T-03] (s) 0.7: Feldnamen festlegen, Doku je Funktion
Spec 4. Heute gemischt Deutsch (`farbe`, `plaetze`) und Englisch. Entscheiden, mit Übergangs-Aliasen, dann JSDoc je Funktion.

### [T-05] (s) Hash-Feld im Blockverzeichnis klären
Spec 3.1 Nr. 3. Fünftes Feld je Verzeichniseintrag (u32), vermutlich Hash über den Blocknamen.

### [M-02] (s) Force-Push-Sperre auf Codeberg prüfen
Spec 5 Nr. 5. Branch-Schutz `pages` und Tag-Schutz `v*` sind gesetzt, die API zeigt keine Force-Push-Einstellung. Einmal in den Repo-Einstellungen nachsehen.

### [M-01] (s) 1.0: signierte Tags und Commits
Spec 5 Nr. 6. Schlüssel (SSH oder GPG) bei Codeberg und GitHub hinterlegen, ab 1.0 jeden Tag signieren.

## [3] WIP

## [4] Ready

## [5] Done

### [T-20] (m) 0.5.1: Ausrüstung, Tasche, Rucksack, Text-ID im Katalog
Aus dem Request der Nebeltüte. Geprüft an 29 Charakterständen. Dazu `shroud-reader.html`, die Seite als eine Datei für den Doppelklick. Vor jedem Release `node tools/standalone.mjs` laufen lassen. Nimmt den Rucksack aus [T-02].

### [T-16] (m) 0.5.0: Truhenfehler behoben, Katalog aus Spieldaten
Quelle: Lab `data/keen/27234833` (ClassInfo, ItemInfo, Relations). Testwelt: 56 statt 32 Behälter, 707 statt 295 Plätze, 988 Gegenstände und 1.698 Rezepte im Wissen benannt. 1.546 Kennungen im Wissen sind noch offen, siehe [T-01]. Perks stehen noch nicht im Katalog.

### [T-15] (m) 0.4.0: Flammenstufe, Bauplan-Palette, Truhen und Werkstätten benannt
Aus Re-Prio 2026-12-14. Quellen aus dem Dialog „Ev laden“: kbsns (Flammenstufe), Kombuchelada (Palette, names.json). Ersetzt Teil 1 von [T-14] und die Flamme aus [T-02].
Erledigt in 0.4.0. Gegenprobe Flammenstufe mit BigOne-Spielstand (9) steht aus, siehe [T-14].

### [T-12] (m) Objekttypen in entity_chunk00 (FR-2, FR-3)
Kennbyte `09`/`01` plus 4 Byte Typ-Hash. `namedObjects()` mit kind, `containers()` mit Typ (Truhe/Werkstatt). Hash-Tabelle im Spiel zuordnen.

Erledigt in 0.3.0: `namedObjects()`, `typ_hash` in `containers()`. Zuordnung Hash → Truhe/Werkstatt siehe [T-14].

### [T-11] (m) Höhe Y überall (FR-1b)
Marker, Basen, Objekte. Einheit und Nullpunkt in der Spec festhalten. Hängt an [T-08] und [T-10].

Erledigt in 0.3.0 für Marker und Basen, Bezug in Spec 3.2a. Offen: Positionen der Objekte in entity_chunk00 und Nullpunkt von Y, siehe [T-14].

### [T-10] (m) Basen: Stufe, Lage, Name (FR-1)
Kopf `base`: GUID, 6 × u32 min/max XYZ in halben Metern. Eintrag in `entity_chunk00`: `0x20`, GUID, Stufe u8, Namensschlüssel. Erst gegen `test/world0.ksd` (12 Basen) prüfen. Offen: gleiches System wie Marker, Nullpunkt Y.

Erledigt in 0.3.0: `bases()`, an world0 geprüft (12 Basen, Stufe passt zur Kantenlänge).

### [T-09] (s) 0.2.2: Fehlercodes, message_de, Hinweis ohne zstd (FR-6, FR-7)
1. FR-6: ohne `opts.zstd` am Block `error` setzen statt still `data: null`.
2. FR-7: `KsdError` mit `code` und `message_de`, `message` bleibt unverändert.

Erledigt in 0.2.2.

### [T-08] (m) 0.2.2: Fehler F-1 bis F-3 aus dem Feedback
Feedback: https://lab.nrw/hedgedoc/mjRjkb3QS4mV4MXFserdTw (2026-12-14, Nebeltüte 1.6.0).
1. F-1: Blockgrenzen nach Offset sortiert berechnen, nicht nach Verzeichnisreihenfolge.
2. F-2: Marker mit y ≠ 0 nicht als Abbruch werten, y mitliefern. Bisher 185/185 mit y = 0, dokumentieren.
3. F-3: `readDirectory` nimmt `opts.limits` statt globaler `LIMITS`.
Danach Tests, Fuzz, integrity.json, Tag v0.2.2.

Erledigt in 0.2.2.

### [T-06] (m) 0.1.0 bis 0.2.1: Datei-Ebene, Entitäten, Flammenblut-Ansicht, Härtung
Details in [changelog.md](../changelog.md).

### [M-03] (s) Repos auf Codeberg und GitHub, Sync über den Client, Pages
Ein `git push` geht an beide Remotes, GitHub kennt Codeberg nicht. Pages auf beiden, Tags `v*` geschützt.

## [6] OnHold

### [T-04] (s) npm-Paket, nur bei echter Nachfrage
OnHold seit 2026-12-14. Browser über jsDelivr mit SRI, Node über `npm install git+https://codeberg.org/ClairLibre/shroud-reader.git#vX.Y.Z`. npm wäre eine weitere Plattform mit Konto und Token. `package.json` ist vorbereitet (`exports`, `files`), falls doch.
