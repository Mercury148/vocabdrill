---
name: gendern
description: Gendern mit Binnen-I (SchülerIn, LehrerInnen, NutzerInnen) statt generischem Maskulinum; „SuS“ als Kurzform für SchülerInnen. Immer anwenden, wenn deutscher Text geschrieben oder geändert wird – Oberfläche in web/, Meldungen in server/ und desktop/, README.md, CLAUDE.md, Konzepte, Code-Kommentare, Commit-Nachrichten, Pull Requests und Antworten an die NutzerIn des Repos.
---

# Gendern mit Binnen-I

Übernommen aus dem Projekt PedalwErgonomie. Das ist der Person, der dieses Projekt gehört, persönlich sehr wichtig.
Deutsche Texte nennen Personen nicht im generischen Maskulinum, sondern mit **Binnen-I**.

## Regel

| statt | so |
|---|---|
| der Schüler, die Schüler | die SchülerIn, die SchülerInnen – oder kurz **SuS** |
| Schülerinnen und Schüler | SuS (Kurzform) oder SchülerInnen |
| des Schülers, dem Schüler | der SchülerIn |
| Lehrer, Lehrerin oder Lehrer | LehrerIn, LehrerInnen – oder neutral **Lehrkraft** |
| Nutzer, Benutzer | NutzerIn, NutzerInnen |
| Spieler, Teilnehmer | SpielerIn, TeilnehmerInnen |
| Gewinner, Gegner | GewinnerIn, GegnerInnen |
| Mitschüler, Partner | MitschülerInnen, PartnerIn |
| Schülerdaten, Spielername | SchülerInnendaten, SpielerInnenname |

- **SuS** ist die feste Abkürzung für „SchülerInnen“ (Singular und Plural): „Die SuS wählen ein Tier“,
  „jede SchülerIn bekommt einen Code“.
- **Lehrkraft** ist neutral und wird bevorzugt, wenn die Person gemeint ist, die das Programm am Rechner bedient
  („Die Lehrkraft sieht den Fortschritt“).
- Artikel und Pronomen im Singular weiblich: „die SchülerIn“, „der SchülerIn“, „wie sie lernen möchte“.
  Lieber umformulieren als „er/sie“: „wie die SchülerIn lernen möchte“.
- Plural immer mit „-Innen“: „SchülerInnen“, „SpielerInnen“.
- Doppelnennungen („Schülerinnen und Schüler“) und andere Formen (Sternchen, Doppelpunkt, Unterstrich)
  durch das Binnen-I oder SuS ersetzen, damit alles einheitlich ist.
- Neutrale Wörter sind auch gut, wenn sie natürlich klingen („Person“, „Klasse“, „Gruppe“, „Team“).
- In der Oberfläche werden SuS direkt mit **du** angesprochen; dann entfällt das Gendern meist von selbst.

## Nicht ändern

- **Dinge und Firmen**, keine Personen: „Verlag“ (Cornelsen), „Server“, „Browser“.
- **Feste Begriffe anderer**: Buchtitel („Access 5 Hessen“), Produkt- und Menünamen fremder Programme, Zitate,
  „Windows-Benutzerkonto“.
- **Rechtstexte** wie Schriftlizenzen: Nur auf ausdrücklichen Wunsch ändern.
- **Englische Lerninhalte** (Vokabeln, Erklärungen, Beispielsätze, Grammatikaufgaben): Englisch ist meist neutral;
  dort auf neutrale Formen achten („they“, „police officer“, „firefighter“), aber nicht gendern.
- **Tiernamen** (SpielerInnennamen) bleiben, wie sie sind.

## Vorgehen

1. Beim Schreiben gleich gendern, nicht erst hinterher.
2. Vor jedem Commit die geänderten Dateien prüfen, z. B.:
   ```bash
   git diff --cached -U0 | grep -E '^\+' | grep -n -E '\b(Schüler[ns]?|Schülerin|Lehrer[ns]?|Lehrerin|Nutzer[ns]?|Benutzer[ns]?|Spieler[ns]?|Teilnehmer[ns]?|Gewinner[ns]?|Gegner[ns]?|Mitschüler[ns]?|Partner[ns]?)\b'
   ```
   Treffer gendern, außer sie fallen unter „Nicht ändern“.
3. In Antworten an die NutzerIn genauso schreiben.
