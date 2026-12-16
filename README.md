# VocabDrill

Englisch-Lernprogramm für **Klasse 9** (CEFR **B1+**, Lehrwerk **Access 5 Hessen**). Läuft auf dem PC der Lehrkraft;
die SuS (SchülerInnen) lernen im selben WLAN im Browser – auf Tablet, Handy oder Laptop. Die Daten bleiben auf dem PC.

## Was es kann

- **Rechtschreib-Drill** (exakte Schreibweise), **Übersetz-Drill** (beide Richtungen, Tippfehler-tolerant),
  **Synonym-Finder**, **False-Friend-Finder** (z. B. *become* ≠ *bekommen*), **Wörterbuch** (übersetzen und auf
  Englisch erklären, beide Richtungen), **Grammatik** (Prototyp).
- **Game-ification:** XP und Level, Streaks (Schultage in Folge), Combos, Rekorde je Modus, Highscores,
  Powerups, Wochenlimit für Kampfpunkte (fair für alle, Fleiß lohnt sich trotzdem).
- **Tiernamen statt echter Namen:** SuS wählen ein Tier aus einer Liste (jedes nur einmal), bekommen einen Code zum
  Wiederanmelden.
- **Gruppen** bis 5 SuS mit Wochenwertung. Gruppenkampf: drei Vorschläge in `KONZEPT-GRUPPENKAMPF.md`.
- **Lehrkraft-Konsole** am PC: Klassen-PIN, Fortschritt aller SuS (XP, Quote, Streak, schwierige Wörter), Gruppen,
  Vokabel-Import (Wortliste aus Access 5), Export als CSV.

## Zugang

1. VocabDrill am PC starten → die Lehrkraft-Konsole zeigt **Adresse** und **Klassen-PIN** (6 Ziffern).
2. SuS öffnen die Adresse (z. B. `http://192.168.178.20:8418`) im Browser und geben die PIN ein.
3. Die PIN **wechselt automatisch alle 24 Stunden**. Geräte bleiben nach dem Wechsel noch 90 Minuten angemeldet;
   „Neue PIN jetzt“ meldet sofort alle ab.

Hinweise: Windows-Firewall-Frage mit „private Netzwerke erlauben“ beantworten. Gäste-WLANs trennen die Geräte oft
voneinander – dann ist der PC nicht erreichbar.

## Starten

```bash
npm ci
```

```bash
npm start
```

Ohne Desktop-Programm (nur Node.js): `node server/start.js` – gibt Adresse, PIN und den Link zur Lehrkraft-Ansicht aus.
Daten liegen in `Dokumente/VocabDrill` (`daten.json`, Sicherungen, Protokoll).

## Vokabeln aus Access 5 einspielen

In der Lehrkraft-Konsole unter „Wortliste importieren“: eine Zeile pro Wort, Spalten mit Tabulator (aus Excel) oder `|`:

```
englisch | deutsch | Erklärung (engl.) | Beispielsatz | Synonyme (Komma) | Wortart
```

Bis dahin üben die SuS mit dem Startwortschatz (120 Wörter B1+ in 6 Wortfeldern) – ein Platzhalter, nicht die
Originalliste des Verlags.

## Projekt

| Ordner | Inhalt |
|---|---|
| `desktop/` | Electron-Programm für den PC der Lehrkraft |
| `server/` | Server im WLAN, PIN, Konten, Gruppen, Lernrunden, Punkte, Datenhaltung |
| `web/` | App der SuS, Lehrkraft-Konsole, Gestaltung, Schriften |
| `inhalte/` | Vokabeln, False Friends, Tiernamen, Grammatikaufgaben |
| `test/` | Tests (`npm test`) |

Regeln für die Weiterentwicklung: `CLAUDE.md`.
