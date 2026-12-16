# Gruppenkampf – PvP und PvE

Stand: 16.12.2026 · **Entschieden und gebaut** (Spielschleife mit Quests, Energie und Live-Raid am selben Tag umgebaut).

## Aufbau einer Saison

- **Saison = Schulhalbjahr** (1. Aug – 31. Jan, 1. Feb – 31. Jul), Wechsel automatisch (`server/saison.js`).
- **3 Teams** (Orion, Lyra, Draco), darin **Gruppen mit höchstens 5 SuS**. Beides teilt das Programm zu Beginn der Saison
  zu, ausgeglichen nach Lernstand – die SuS wählen nicht selbst. Neue SuS: kleinstes Team, Gruppe mit freiem Platz.
- **Rollen** pro Gruppe: 1 Tank, 1 Healer, 3 DPS (bei kleineren Gruppen weniger DPS). Die SuS wählen sie am
  Saisonanfang in ihrer Gruppe; sie gelten die ganze Saison.
- **Saisonende:** Platz 1–3 je Rolle bekommen Titel und Namensrahmen (Gold/Silber/Bronze), das Sektoren-Siegerteam
  eine Team-Auszeichnung. Danach neue Einteilung, neue Karte, Rollen neu wählen.

| Rolle | Platz 1 | Platz 2 und 3 |
|---|---|---|
| Tank | „Unbrechbares Bollwerk“ | „Eiserne Wand“ |
| Healer | „Herz der Crew“ | „Schutzengel“ |
| DPS | „Bossbezwingung“ | „Sturmfront“ |

Gewertet wird, was in der Saison in den Raid-Kämpfen erreicht wurde (DPS Schaden / Tank abgefangener Schaden / Healer
Heilung) – das entsteht nur durch richtige Antworten. Kosmetik gibt keine Spielvorteile.

## Spielschleife (seit 16.12.2026)

```
Lernen ──► Daily/Weekly Quests ──► Energie ──┬──► Raid-Angriff (3-Minuten-Live-Kampf der Gruppe) ──► Boss des Teams
                                             └──► Sektor-Einsatz (Einsatz-Runde im Wortfeld)      ──► Karte
     Karte: verbundene Sektoren (Energiematrix) ► mehr Quest-Energie · Spezialfelder ► Raid-Schaden, Verteidigung, Störsender
     Raid: erstes Team mit besiegtem Boss ► +25 % auf Sektor-Angriffe
```

Der Raid-Boss nimmt **nur in Kämpfen** Schaden – nicht mehr automatisch durch jede richtige Antwort.

## Energie und Quests – wie gebaut (`server/quests.js`)

| Regel | Wert |
|---|---|
| Energie-Konto | je SchülerIn, höchstens 400 (Überschuss verfällt) |
| Daily Quests | 10 Arten, jeden Tag 3 zufällig (für die ganze Klasse gleich), je **15 Energie** |
| Weekly Quest | 5 Arten, jede Woche eine (reihum), **80 Energie** |
| Energiematrix | Belohnung × (1 + 5 % je Sektor im größten verbundenen Netz des Teams über den ersten hinaus), höchstens ×1,75 |
| Ausgaben | Raid-Angriff 20 je TeilnehmerIn · Sektor-Einsatz 10 |

| Daily Quest | Ziel |
|---|---|
| Übersetze 10 Vokabeln | 10 richtig/fast im Übersetz-Drill |
| Schreib 8 Wörter im Rechtschreib-Drill richtig | 8 |
| Finde 6 Synonyme | 6 |
| Entlarve 3 False Friends | 3 |
| Bau 2 englische Sätze richtig (Satzbau) | 2 |
| Beantworte 25 Aufgaben richtig – egal wo | 25 (auch im Raid und in Einsatz-Runden) |
| Spiel 3 Runden zu Ende | 3 |
| Schaff eine Runde mit mindestens 8 von 10 | 1 |
| Spiel eine Runde ohne Fehler | 1 |
| Schaff 9 richtige Antworten in Folge | Combo 9 |

| Weekly Quest | Ziel |
|---|---|
| Mach bei 7 Raid-Angriffen mit | 7 Teilnahmen |
| Greif 3-mal erfolgreich einen fremden oder neutralen Sektor an | 3 |
| Verstärke 3-mal einen Sektor eures Teams | 3 |
| Meistere deine Rolle im Raid | DPS 10.000 Schaden · Tank 20 Schläge auf sich ziehen · Healer 1.500 Heilung |
| Erfülle 10 Daily Quests | 10 |

## PvP: Sektoren – Regeln, wie gebaut (`server/karte.js`)

| Regel | Wert |
|---|---|
| Karte | 37 Sechseck-Sektoren (Radius 3); jeder Sektor = ein Wortfeld bzw. eine Unit, reihum verteilt; neu je Saison |
| Parteien | die 3 Teams; Basen an drei Ecken (120° auseinander), nicht angreifbar |
| Einsatz | **Einsatz-Runde** (10 Aufgaben Übersetzung im Wortfeld des Sektors), Energie aus dem eigenen Konto |
| Erfolg | ab 7/10 richtig: kostet 10 Energie, bringt 10 Sektor-Energie (fehlerfrei 15); darunter kostenlos |
| Ziele | eigene Sektoren (verstärken) und angrenzende fremde/neutrale (angreifen) |
| Erstbesieger-Bonus | Team, das seinen Raid-Boss als erstes besiegt: +25 % auf Angriffe bis Ende der nächsten Woche |
| Sichtbarkeit | eigene Energie sieht das Team, fremde nur mit Scanner oder Störsender; die Lehrkraft sieht alles |
| Auswertung | Montag 0 Uhr: meiste Energie gewinnt; Besitzende ×1,2 (Bollwerk ×1,5) + 5 Grundwache; Gleichstand: Besitz bleibt, sonst Präzision |

Spezialfelder – gleichmäßig verteilt, damit kein Team bevorzugt ist:

| Feld | Lage | Wirkung |
|---|---|---|
| Reaktor ✺ | Mitte (1) | +20 % Raid-Schaden für alle DPS des Teams |
| Bollwerk ▣ | die 3 freien Ecken, je zwischen zwei Basen | dieser und angrenzende Sektoren desselben Teams verteidigen mit ×1,5 statt ×1,2 |
| Störsender ≋ | Ring 2, je zwischen zwei Basen (3) | 1× pro Woche je Störsender: fremden Sektor stören → keine Verteidigung und keine Grundwache bei der nächsten Auswertung, Energie darin sichtbar |

Powerups (je SchülerIn einmal pro Woche, wirken für das ganze Team):

| Powerup | freigeschaltet | Wirkung |
|---|---|---|
| Scanner | 150 XP in der Woche | Energie aller Teams in einem Sektor sehen |
| Schild | 350 XP | eigener Sektor kann diese Woche nicht verloren gehen |
| Overdrive | 5 Schultage Streak | +50 % auf die eigene Energie in einem Sektor |
| Doppelzug | 600 XP | ein nicht angrenzender Sektor wird diese Woche zum Ziel (einmal pro Team) |
| Präzision | fehlerfreie Runde | gewinnt einen Gleichstand in einem Sektor |

## PvE: Raid-Bosse – Regeln, wie gebaut (`server/raid.js`)

| Regel | Wert |
|---|---|
| Boss | jede Woche ein neuer (5 im Wechsel) mit einer Schwäche (ein Lernmodus); **jedes Team hat seinen eigenen** |
| Lebenspunkte | 8.000 je aktiver SchülerIn des Teams (letzte 14 Tage), mindestens 20.000, × Stärke-Faktor; wächst mit, wenn mehr SuS aktiv werden |
| Stärke-Faktor | nach jeder Woche je Team: Mo–Do besiegt ×1,2 · Fr–So besiegt ×1,05 · verfehlt mit < 60 % ×0,85 · sonst ×0,95 (0,4–3) |
| Angriffe | je Gruppe höchstens **2 pro Tag** und **10 pro Woche**; Start kostet jede TeilnehmerIn **20 Energie** |
| Kampf | **3 Minuten live**, alle Geräte gleichzeitig. Boss schlägt alle **9 s** zu, jeder 5. Schlag ist ein Wutschlag auf alle (−16) |
| Leben im Kampf | Tank 160, Healer 100, DPS 100 (bei 0 k.o.) |
| Ende | Zeit um, alle k.o. oder Boss besiegt |
| Finishing Touch | Gruppe mit dem letzten Treffer: Titel „Gnadenstoß“ (Kosmetik) für alle Mitglieder, Team-Trophäe |
| Erstbesieger | erstes Team mit besiegtem Boss: +25 % auf Sektor-Angriffe bis Ende der nächsten Woche |
| Wochenende | Rangliste der Gruppen nach Gesamtschaden, Healer-Rangliste, Finishing Touch je Team (Raid-Seite: „Ergebnis letzte Woche“) |

| Rolle | im Kampf |
|---|---|
| **Tank** | schnelle Auswahl-Aufgaben (englisches Wort → deutsche Bedeutung). Richtig **vor dem nächsten Schlag** = Spott: der Schlag trifft den Tank (−14). Sonst trifft er **alle DPS (−26)**. Weitere richtige Antworten im selben Takt: Gegenschlag 40 Schaden |
| **DPS** | Aufgaben in der **Schwäche des Bosses**: 100 Schaden je richtige Antwort, „fast richtig“ halb, Combo +10 % je Treffer in Folge bis ×2, Reaktor +20 % |
| **Healer** | wählt vor jeder Aufgabe: **Einzelheilung** (Auswahl-Aufgabe → Tank +45) oder **Gruppenheilung** (Übersetzung tippen aus den Fehlerwörtern der Gruppe → alle DPS +22, weckt k.o. auf) |

Ohne Tank trifft jeder Schlag die DPS; ohne Healer bleibt k.o., wer k.o. ist; ohne DPS fällt der Boss kaum. Die
Saison-Wertung je Rolle zählt: DPS Schaden, Tank abgefangener Schaden, Healer Heilung.

| Boss | Schwäche |
|---|---|
| Der Falsche Freund | False-Friend-Finder |
| Typo-Titan | Rechtschreib-Drill |
| Das Synonymonster | Synonym-Finder |
| Grammatron 3000 | Grammatik |
| Der Übersetzungs-Kraken | Übersetz-Drill |

Stellschrauben: `HP_PRO_SUS`, `HP_MIN`, `KOSTEN`, `PRO_TAG`, `PRO_WOCHE`, `DAUER`, `TAKT`, `SCHLAG_*`, `HEIL_*`,
`DPS_SCHADEN` in `server/raid.js`; `EINSATZ_*`, `VERTEIDIGUNG`, `WACHE`, `MATRIX_*`, `SPEZIAL` in `server/karte.js`;
`DAILY`, `WEEKLY`, `*_ENERGIE` in `server/quests.js`; `TITEL` in `server/saison.js`.

Vorgänger (bis 16.12.2026, ersetzt): Boss nahm Schaden durch jede richtige Antwort in Höhe der Kampfpunkte, ein
gemeinsamer Boss mit Schildkern je Team, Morgen-Angriffe Di–Fr; Sektor-Energie kam aus den Kampfpunkten der Gruppen.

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
