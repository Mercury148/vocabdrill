# Gruppenkampf – PvP und PvE

Stand: 16.12.2026 · **Entschieden und gebaut:** PvP **und** PvE.

- **PvP: Sektoren** (Vorschlag 1) – Territorialkampf auf der Karte. Code: `server/karte.js`, Karte: `web/karte.js`.
- **PvE: Raid-Bosse** – jede Woche ein Boss, den nur mehrere Gruppen gemeinsam besiegen können. Code: `server/raid.js`.
- Verbindung: Ein besiegter Boss gibt den beteiligten Gruppen Energie für die Sektoren. Zusammenarbeit im PvE stärkt
  also jede Gruppe im PvP.
- Vorschläge 2 (Arena) und 3 (Expedition) bleiben unten als Ideen für später stehen.

## Sektoren – Regeln, wie gebaut

| Regel | Wert |
|---|---|
| Karte | 37 Sechseck-Sektoren (Radius 3); jeder Sektor = ein Wortfeld bzw. eine Unit, reihum verteilt |
| Basis | jede Gruppe bekommt einen Randsektor, möglichst weit von den anderen; nicht angreifbar |
| Energie-Budget pro Woche | Ø Kampfpunkte der Gruppe ÷ 25, abgerundet, höchstens 22 – plus Raid-Bonus |
| Einsatz | nur über eine **Einsatz-Runde** (10 Aufgaben Übersetzung im Wortfeld des Sektors) |
| Erfolg | ab 7/10 richtig: 2 Energie in den Sektor, fehlerfrei 3 |
| Ziele | eigene Sektoren (verstärken) und angrenzende fremde/neutrale (angreifen) |
| Sichtbarkeit | eigene Energie sieht die Gruppe, fremde nur mit Scanner; die Lehrkraft sieht alles |
| Auswertung | Montag 0 Uhr: meiste Energie gewinnt; Besitzende ×1,2 + 1 Grundwache; Gleichstand: Besitz bleibt, sonst Präzision |
| Saison | läuft, bis die Lehrkraft „Neue Saison“ startet (Sektoren neutral, Wortfelder neu verteilt, Basen bleiben) |

Powerups (je SchülerIn einmal pro Woche, wirken für die ganze Gruppe):

| Powerup | freigeschaltet | Wirkung |
|---|---|---|
| Scanner | 150 XP in der Woche | Energie aller Gruppen in einem Sektor sehen |
| Schild | 350 XP | eigener Sektor kann diese Woche nicht verloren gehen |
| Overdrive | 5 Schultage Streak | +50 % auf die eigene Energie in einem Sektor |
| Doppelzug | 600 XP | ein nicht angrenzender Sektor wird diese Woche zum Ziel (einmal pro Gruppe) |
| Präzision | fehlerfreie Runde | gewinnt einen Gleichstand in einem Sektor |

## Raid-Bosse – Regeln, wie gebaut

| Regel | Wert |
|---|---|
| Boss | jede Woche ein neuer (5 im Wechsel), jeweils mit einer Schwäche (ein Lernmodus) |
| Lebenspunkte | 120 je aktiver SchülerIn (aktiv = in den letzten 14 Tagen gelernt), mindestens 900 |
| Schaden | jede richtige Antwort in jedem Modus, in Höhe der gewonnenen Kampfpunkte (also mit Wochenlimit); Schwäche ×2 |
| Schildkerne | so viele wie gewertete Gruppen (ab 2 Mitgliedern), höchstens 3; eine Gruppe bricht einen Kern ab 12 % der HP |
| Sieg | HP auf 0 **und** alle Kerne gebrochen → eine Gruppe allein schafft es nie |
| Belohnung | jede Gruppe ab 5 % Schaden: +4 Energie für die Sektoren (diese Woche) und eine Trophäe |

| Boss | Schwäche |
|---|---|
| Der Falsche Freund | False-Friend-Finder |
| Typo-Titan | Rechtschreib-Drill |
| Das Synonymonster | Synonym-Finder |
| Grammatron 3000 | Grammatik |
| Der Übersetzungs-Kraken | Übersetz-Drill |

Stellschrauben, falls es in der Klasse zu leicht oder zu schwer ist: `HP_PRO_SUS`, `KERN_ANTEIL` in `server/raid.js`,
`ENERGIE_PRO_KP`, `MIN_RICHTIG`, `VERTEIDIGUNG` in `server/karte.js`.

---

# Ursprüngliche drei Vorschläge

## Was schon steht (gilt für alle drei Varianten)

- Gruppen mit **höchstens 5 SuS**, Beitritt per Code, Namen aus fester Liste.
- **Kampfpunkte (KP)** pro Woche mit **Wochenlimit** (max. 550): bis 300 XP voll, dann halb, dann ein Viertel.
  Wer mehr lernt, bekommt mehr – aber mit abnehmendem Ertrag. Eine Gruppe mit einer „Maschine“ kann eine Gruppe mit
  fünf normal Lernenden nicht einfach überrollen.
- **Gruppenwert** = Durchschnitt der KP pro Mitglied → kleine Gruppen sind nicht im Nachteil, jedes Mitglied zählt.
- **Powerups** werden pro Woche durch Lernen freigeschaltet (je eins pro Woche und SchülerIn):

  | Powerup | freigeschaltet durch |
  |---|---|
  | Scanner | 150 XP in der Woche |
  | Schild | 350 XP in der Woche |
  | Overdrive | 5 Schultage Streak |
  | Doppelzug | 600 XP in der Woche |
  | Präzision | eine fehlerfreie Runde in der Woche |

  Damit ist „mehr lernen“ belohnt (mehr Werkzeuge), ohne dass Punkte unbegrenzt wachsen.

Die drei Vorschläge unterscheiden sich darin, **wie** Gruppen gegeneinander antreten: um Raum (Karte), im direkten
Duell (Liga) oder im Wettrennen mit gemeinsamem Gegner (Expedition).

---

## Vorschlag 1 – „Sektoren“: Territorialkampf auf einer Karte

**Idee:** Eine retrofuturistische Karte (z. B. eine Raumstation oder ein Planet) aus ca. 40 Sechseck-Sektoren.
Jeder Sektor gehört zu einem **Wortfeld bzw. einer Unit** aus Access 5. Gruppen erobern und halten Sektoren.

**Ablauf einer Woche**
1. Jede Gruppe bekommt **Energie** aus ihrem Gruppenwert (z. B. 1 Energie pro 25 Ø-KP → höchstens 22 pro Woche).
2. Die Gruppe verteilt Energie auf Sektoren: **angrenzende** neutrale oder fremde Sektoren angreifen, eigene verstärken.
3. **Ein Angriff braucht Lernen:** Um Energie in einen Sektor zu setzen, spielt ein Mitglied eine Runde im Wortfeld
   dieses Sektors mit mindestens 7/10 richtig. Wer Units erobern will, muss genau diese Vokabeln können.
4. **Auswertung Montag 0 Uhr:** Pro Sektor gewinnt, wer mehr Energie darin hat. Die haltende Gruppe bekommt +20 %
   Verteidigungsbonus. Gleichstand → bleibt bei der bisherigen Gruppe.
5. Bestenliste: Anzahl Sektoren; Halbjahres-Saison, danach neue Karte.

**Powerups**
- Scanner: Energie der GegnerInnen in einem Sektor sehen.
- Schild: Ein Sektor kann eine Woche nicht angegriffen werden.
- Overdrive: +50 % Energie in einem Sektor.
- Doppelzug: auch einen nicht angrenzenden Sektor angreifen.
- Präzision: Gewinnt einen Gleichstand.

**Stärken:** sehr anschaulich, langfristige Motivation, Units werden zu Orten („Wir brauchen noch Unit 3!“),
Taktik und Absprache in der Gruppe.
**Schwächen:** größter Bauaufwand (Karte, Züge, Auswertung); Gruppen, die früh viel verlieren, können den Anschluss
verlieren → Ausgleich nötig (z. B. Startsektor nie einnehmbar, Saisons kurz halten).

---

## Vorschlag 2 – „Arena“: Wochenduelle in einer Liga

**Idee:** Jede Woche treten zwei Gruppen **direkt gegeneinander** an. Es gibt Ligen („Orbits“) mit Auf- und Abstieg.

**Ablauf einer Woche**
1. Montag: Paarungen nach Schweizer System (ähnlich starke Gruppen gegeneinander).
2. Ein Duell hat **3 Disziplinen**, z. B. Rechtschreibung, Übersetzung, False Friends. Beide Gruppen bekommen
   **dieselben 20 Aufgaben** pro Disziplin (fair, vergleichbar).
3. Jedes Mitglied spielt die Duell-Runden; gezählt wird die **Trefferquote der Gruppe** (nicht die Menge) – plus ein
   kleiner Bonus aus den Kampfpunkten der Woche.
4. Freitagabend: Wer 2 von 3 Disziplinen gewinnt, gewinnt das Duell. Sieg = 3 Ligapunkte, Unentschieden = 1.
5. Nach 4 Wochen steigen die besten Gruppen einer Liga auf, die letzten ab.

**Powerups**
- Scanner: Vor dem Duell sehen, in welcher Disziplin die GegnerInnen zuletzt schwach waren; eine Disziplin tauschen.
- Schild: Eine verlorene Disziplin zählt als unentschieden.
- Overdrive: Eine Disziplin zählt doppelt.
- Doppelzug: Ein Mitglied darf eine Duell-Runde wiederholen (bessere zählt).
- Präzision: +5 % Quote in einer Disziplin.

**Stärken:** klare, faire Vergleiche (gleiche Aufgaben, Quote statt Menge); Ligen halten jede Gruppe in einem
passenden Feld; mittlerer Bauaufwand; gut für Wettbewerb in der Stunde („Heute ist Duelltag“).
**Schwächen:** weniger „Welt“ zum Anschauen; wer in der Duellwoche fehlt, fehlt der Gruppe (Lösung: Quote nur aus
Mitgliedern, die gespielt haben, mindestens 2).

---

## Vorschlag 3 – „Expedition“: Rennen mit gemeinsamem Gegner

**Idee:** Alle Gruppen fliegen mit ihrem Schiff dieselbe Route durch ein Sternsystem (z. B. 30 Stationen) – ein
**Wettrennen**. Dazu kommt ein **gemeinsamer Gegner** der ganzen Klasse.

**Ablauf**
1. Kampfpunkte sind **Treibstoff**: Jede Woche fliegt das Schiff so weit, wie der Gruppenwert reicht.
2. Auf der Route liegen **Hindernisse** (Asteroidenfeld = Wortfeld „Environment“, Nebel = False Friends …).
   Ein Hindernis verlangt eine Mindestquote der Gruppe in diesem Bereich, sonst Umweg (−2 Stationen).
3. **Konflikt:** An Engstellen (Wurmlöcher) passt pro Woche nur eine Gruppe durch – die mit dem höheren Gruppenwert;
   die andere wartet eine Runde. Gruppen können **Stationen besetzen**, die anderen Treibstoff kosten.
4. **Gemeinsamer Gegner** („Das Mutterschiff“): Die ganze Klasse sammelt zusammen Treffer. Schafft die Klasse bis
   Freitag z. B. 2000 richtige Antworten, bekommen alle Gruppen einen Bonus. Das verbindet statt nur zu trennen.
5. Ende einer Expedition nach ca. 6–8 Wochen; Siegerehrung, neue Route.

**Powerups**
- Scanner: Nächstes Hindernis vorab sehen und vorbereiten.
- Schild: Einmal ohne Umweg durch ein Hindernis.
- Overdrive: +3 Stationen.
- Doppelzug: An einer Engstelle Vorrang trotz kleinerem Gruppenwert.
- Präzision: Besetzte Station einer anderen Gruppe ohne Kosten passieren.

**Stärken:** weniger Konfrontation, mehr Kooperation (Klassenziel), gut für Gruppen, die sonst nicht gewinnen; Fortschritt
für alle sichtbar; mittlerer Bauaufwand.
**Schwächen:** der „Kampf“ ist indirekter; die Führenden können weit wegziehen (Ausgleich: Windschatten-Bonus für
Gruppen weiter hinten).

---

## Vergleich

| | 1 Sektoren | 2 Arena | 3 Expedition |
|---|---|---|---|
| Art des Wettbewerbs | Raum erobern und halten | direkte Duelle, Liga | Rennen + Klassenziel |
| Konfliktstärke | hoch | mittel | niedrig |
| Fairness-Hebel | Verteidigungsbonus, Saisons | gleiche Aufgaben, Quote, Ligen | Windschatten, Klassenbonus |
| Bezug zu Units | stark (Sektor = Unit) | über Disziplinen | über Hindernisse |
| Bauaufwand | hoch | mittel | mittel |

**Gewählt:** Vorschlag 1 („Sektoren“) als PvP, dazu Raid-Bosse als PvE (Weiterentwicklung des gemeinsamen Gegners
aus Vorschlag 3).
