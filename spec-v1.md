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

| # | Entität | Spielstand | Stand 0.4.0 | Ziel v1 |
|---|---|---|---|---|
| 1 | Name, GUID, Speicherzeit | beide | ✓ | ✓ |
| 2 | Marker (Farbe, Symbol, Text, Position) | Charakter | ✓ | ✓, alle Symbole benannt |
| 3 | Nebelkarte | Charakter | ✓ | ✓, plus `fogAt(x, z)` |
| 4 | Wissen (Kennungen mit Flags) | Charakter | ✓ | ✓ |
| 5 | Geschichten, Sets, Tutorial | Charakter | ○ | ✓ über Katalog |
| 6 | Rucksack und Ausrüstung | Charakter | ○ | ◐ |
| 7 | Eigene Namen | Welt | ✓ | ✓ |
| 8 | Basen | Welt | ✓ Name, Stufe, Lage, Baugebiet | ✓ |
| 9 | Truhen und Werkstätten mit Inhalt | Welt | ✓ mit Gegenstandsliste, Typ benannt (Truhe, Werkstatt) | ✓ |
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

### 3.3 Kataloge von außen

Die Library kennt nur Kennungen. Namen und Zuordnungen bekommt sie als
optionale Kataloge, zum Beispiel `{ items, journal, quests }`. Wer Spieldaten
besitzt, erzeugt sie selbst. Das Format beschreibt v1, Inhalte liefert das Repo
nicht mit. Ohne Katalog bleibt die Kennung sichtbar, in der Flammenblut-Ansicht
als „noch im Nebel“.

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
| 5 | 0.5 | Kataloge von außen: Geschichten, Sets, Tutorial, Quests |
| 6 | 0.6 | Einstellungen, Überlebende, Rucksack, Charakterbogen, soweit gedeutet |
| 7 | 0.7 | API-Feldnamen festlegen, Doku je Funktion (npm-Paket nur bei echter Nachfrage) |
| 8 | 1.0 | stabile API, signierte Tags, erste Anwendung (basis-raster) läuft darauf |

## 9 Abgrenzung

1. Kein Schreiben, kein Editor für Spielstände.
2. Keine Server-Verwaltung (das macht der ev-Skill).
3. Keine Spieldaten, keine Übersetzungen im Repo (Wörterbuch: Shroud Words).
