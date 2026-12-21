# shroud-reader: Spezifikation v1

```text
spec-v1
├── 1 Ziel
├── 2 Grundsätze
├── 3 Umfang v1
│   ├── 3.1 Datei-Ebene
│   ├── 3.2 Entitäten
│   └── 3.3 Kataloge von außen
├── 4 API und Stabilität
├── 5 Sicherheit
├── 6 Lizenzen
├── 7 Beispielseite
├── 8 Versionen bis 1.0
└── 9 Abgrenzung
```

Stand: 2026-12-14, Version 0.2.1. Requirement-Basis: Die Karten in [.kanban/kanban.md](.kanban/kanban.md) verweisen auf die Abschnitte hier. Offene Arbeit steht im Kanban, Erledigtes in [changelog.md](changelog.md).

## 1 Ziel

Eine kleine, freie JavaScript-Library, die Enshrouded-Spielstände (`.ksd`) liest
und als Entitäten liefert, wie man sie aus dem Spiel kennt: Welt, Charakter,
Tagebuch. Grundlage für Anwendungen wie die Nebeltüte, in der jeder sein eigenes
Reisetagebuch führt.

## 2 Grundsätze

| # | Grundsatz | Bedeutung |
|---|---|---|
| 1 | Nur lesen | Die Library schreibt nie in einen Spielstand. |
| 2 | Lokal | Spielstände verlassen das Gerät nicht. Keine Netzzugriffe in `src/`. |
| 3 | Ohne Abhängigkeiten | `src/` kommt ohne Pakete aus. Den zstd-Entpacker reicht die Anwendung herein. |
| 4 | Browser und Node | Ein ES-Modul für beide, Node ab 22.15 mit eingebautem zstd. |
| 5 | Unabhängig | Codeberg ist das Original, GitHub ein gleichrangiger Spiegel, synchron über den Client. |
| 6 | Keine Spieldaten | Das Repo enthält keine Dateien oder Texte von Keen Games. Namen kommen über Kataloge von außen (3.3). |

## 3 Umfang v1

Reifegrade wie im Lab (`docs/tools/ksd-js-strukturen.md`): ✓ gelesen und
gegen die Python-Auswertung geprüft · ◐ teilweise · ○ offen.

### 3.1 Datei-Ebene

| # | Teil | Stand 0.2.1 | Ziel v1 |
|---|---|---|---|
| 1 | Kopf `SV2C` | ✓ | ✓ |
| 2 | Blöcke `S2BH`, zstd und roh | ✓ | ✓ |
| 3 | Verzeichnis mit Blocknamen | ✓ | ✓, Bedeutung des Hash-Felds geklärt |
| 4 | Grenzen gegen kaputte Dateien | ✓ | ✓ |

### 3.2 Entitäten

| # | Entität | Spielstand | Stand 0.5.1 | Ziel v1 |
|---|---|---|---|---|
| 1 | Name, GUID, Speicherzeit | beide | ✓ | ✓ |
| 2 | Marker (Farbe, Symbol, Text, Position) | Charakter | ✓ | ✓, alle Symbole benannt |
| 3 | Nebelkarte | Charakter | ✓ | ✓, plus `fogAt(x, z)` |
| 4 | Wissen (Kennungen mit Flags) | Charakter | ✓ | ✓ |
| 5 | Geschichten, Sets, Tutorial | Charakter | ○ | ✓ über Katalog |
| 6 | Rucksack und Ausrüstung | Charakter | ✓ | ✓ |
| 7 | Eigene Namen | Welt | ✓ | ✓ |
| 8 | Basen | Welt | ✓ Name, Stufe, Lage, Baugebiet | ✓ |
| 9 | Truhen und Werkstätten mit Inhalt | Welt | ✓ vollständig, auch Tröge, Vitrinen, Tiere | ✓ |
| 9a | Benannte Objekte (Basis, Behälter, Schild) | Welt | ✓ | ✓ |
| 10 | Quests | Welt | ○ | ✓ über Katalog |
| 11 | Flammenaltäre und Flammenstufe | Welt | ✓ Flammenstufe, Altäre über Basen | ✓ |
| 12 | Überlebende | Welt | ○ | ◐ |
| 13 | Einstellungen (Schwierigkeit) | Welt | ○ | ✓ |

### 3.2a Koordinaten

1. x und z in Metern, Marker und Basen im selben System. Geprüft: Zu jeder Basismitte liegt ein eigener Marker 3 bis 600 m entfernt.
2. y ist die Höhe in Metern. Basen speichern halbe Meter, die Library rechnet um. Der Nullpunkt ist noch unbekannt (Beispielwelt 770 bis 2022 m), Höhen also nur untereinander vergleichen.
3. Marker haben ein Höhenfeld, das Spiel schreibt dort bisher immer 0.

### 3.2b Flammenstufe und Baupläne

1. Flammenstufe: `world_metadata` u32 bei 53 und `miscellaneous` u8 bei 20, beide gleich. Verlauf der Testwelt 4, 6, 8; die Anzeige im Spiel entspricht dem Wert (BigOne zeigt 9, dort ist die Welt weiter). Gegenprobe mit einem BigOne-Spielstand steht aus.
2. `entity_chunk00` beginnt mit der Bauplan-Palette: u16 n, n × GUID. Ein Objekt-Datensatz beginnt mit `00 20` und u16 Index in die Palette. Bei benannten Truhen und Schildern liegt der Marker 9 Byte vor dem Namensschlüssel, bei Werkstätten 31 bis 51 Byte vor dem Inventar.

### 3.2c Behälter

1. Aufbau: u8 Reihen (je 8 Plätze), u8 Anzahl belegter Plätze, dann die Plätze. Je Platz: u8 Platz ab 0, u32 Gegenstand, u16 Menge, u8 Flags, dann Zusatzteile.
2. Zusatzteile in dieser Reihenfolge: Flag 1 Stufe (1 Byte), 2 Haltbarkeit (8), 4 Füllstand (8), 0x10 Aufwertungen (2), 0x20 Juwel (5).
3. Geprüft an 7 Weltständen: Jeder gefundene Behälter wird bis zum letzten Platz gelesen, kein unbekannter Gegenstand. Test in `test/containers.js`.
4. Spielstände vor 1.0.2.4 vom November nutzen einen anderen Objekt-Marker. Inhalte werden gelesen, Name und Typ der Behälter noch nicht.

### 3.2d Ausrüstung und Taschen

1. Block `player_character`, nach einem Kopf mit wechselnder Länge: u32 Muster, je gesetztem Bit 0 bis 15 ein Platz der Ausrüstung, je Bit ab 16 ein u16 (Bedeutung offen).
2. Danach für Tasche und Rucksack je u8 Reihen (8 Plätze) und u8 Anzahl, dann die Plätze der Tasche, dann die des Rucksacks. Aufbau der Plätze wie in 3.2c.
3. Bit 0 bis 4 Aussehen (Kopf, Brust, Hände, Beine, Füße), 5 bis 9 Rüstung, 10 und 11 Ringe, 12 Schild, 13 Greifhaken, 14 Gleiter, 15 Rucksack. Bit 2 und 3 sind aus der Reihenfolge abgeleitet, in den Testständen nie belegt.
4. Die feste Tasche hat 5 Reihen, der kleine Rucksack bringt 2, der große 4 dazu.

### 3.3 Katalog

`catalog/enshrouded.js` liefert Namen, Klassen, Baupläne und Rezepte und liegt im
Repo. Er ist optional: Ohne Katalog bleibt die Kennung sichtbar. Für eine neue
Spielversion baut `tools/catalog.mjs` ihn aus `ItemInfo.json` und
`Relations.json` neu. Geschichten, Sets, Tutorial und Quests folgen.

## 4 API und Stabilität

| # | Ebene | Funktionen | Stabil ab |
|---|---|---|---|
| 1 | Datei | `readKsd`, `readKsdAsync`, `readHeader`, `readDirectory`, `zstdFrame`, `KsdError`, `LIMITS` | 1.0 |
| 2 | Entitäten | `entities`, `readCharacter`, `readWorld` | 1.0 |
| 3 | Bausteine | `markers`, `knowledge`, `customNames`, `containers`, `fogOfWar`, `strings` | 1.0 |

Vor 1.0 dürfen sich Feldnamen ändern. Ab 1.0 gilt Semantic Versioning:
Brüche nur mit neuer Hauptversion.

Feldnamen: heute gemischt Deutsch (`farbe`, `plaetze`) wie im Lab, und
Englisch. Bis 1.0 klären, ob durchgängig Englisch, mit Übergangs-Aliasen.

## 5 Sicherheit

| # | Maßnahme | Stand |
|---|---|---|
| 1 | Spielstände gelten als nicht vertrauenswürdig: Grenzen (`LIMITS`), nur `KsdError` nach außen, Fuzz-Test | 0.2.1 |
| 2 | Texte aus Spielständen erreichen die Seite nur als Text, nie als HTML | 0.2.1 |
| 3 | Beispielseite mit Content Security Policy ohne Netzzugriff | 0.2.1 |
| 4 | Prüfsummen (SHA-384) je Release in `integrity.json`, Einbindung mit Import-Map und `integrity` | 0.2.1 |
| 5 | Tags `v*` geschützt, kein Force-Push auf `pages` | 0.2.1 |
| 6 | Signierte Tags und Commits | 1.0 |

## 6 Lizenzen

MIT für `src/`, `example/`, `test/`. Drittkomponenten in `NOTICE.md`
(heute nur fzstd, MIT, nur für die Beispielseite). Jede Quelldatei trägt eine
SPDX-Kopfzeile. Hinweis auf die Marke Enshrouded von Keen Games ohne Verbindung
zu Keen Games.

## 7 Beispielseite

Zwei Felder (Welt, Charakter), Baum der Weisheit mit Flammenblut-Ansicht
(Welt, Charakter, Tagebuch) und technischer Ansicht, Nebelkarte. Sie zeigt nur,
was die Library liefert, und bleibt bewusst klein. Größere Anwendungen
(basis-raster, Nebeltüte) leben in eigenen Repos.

## 8 Versionen bis 1.0

| # | Version | Inhalt |
|---|---|---|
| 1 | 0.1 | Datei-Ebene, erste Beispielseite |
| 2 | 0.2 | Entitäten, Flammenblut-Ansicht, Härtung, Prüfsummen |
| 3 | 0.3 | Basen mit Stufe und Lage, benannte Objekte, Typ-Hashes, Höhe (aus dem ersten Feedback) |
| 4 | 0.4 | Flammenstufe, Bauplan-Palette, Truhen und Werkstätten benannt |
| 5 | 0.5 | Katalog mit Gegenständen, Bauplänen und Rezepten, Behälter vollständig, Rucksack und Ausrüstung |
| 6 | 0.6 | Verstehen: Wo liegt es, was kann ich herstellen, was fehlt; Geschichten, Sets, Tutorial, Quests |
| 7 | 0.7 | API-Feldnamen festlegen, Doku je Funktion (npm-Paket nur bei echter Nachfrage) |
| 8 | 0.7.5 | Schaufenster: Welt und Charakter laden, „Was kann ich jetzt bauen, was fehlt, in welcher Truhe liegt es?“ |
| 9 | 0.8 | Einstellungen, Überlebende, Charakterbogen, soweit gedeutet |
| 10 | 1.0 | stabile API, signierte Tags, erste Anwendung (basis-raster) läuft darauf |

## 9 Abgrenzung

1. Kein Schreiben, kein Editor für Spielstände.
2. Keine Server-Verwaltung (das macht der ev-Skill).
3. Keine Spieldaten, keine Übersetzungen im Repo (Wörterbuch: Shroud Words).
