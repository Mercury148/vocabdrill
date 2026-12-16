# VocabDrill

Englisch-Lernprogramm für **Klasse 9** (CEFR **B1+**, Lehrwerk **Access 5 Hessen**). Läuft auf dem **MacBook** der
Lehrkraft (macOS 12 oder neuer, Intel und Apple Silicon; Windows geht auch); die SuS (SchülerInnen) lernen im selben WLAN
im Browser – auf Tablet, Handy oder Laptop. Die Daten bleiben auf dem Rechner der Lehrkraft.

## Was es kann

- **Rechtschreib-Drill** (exakte Schreibweise), **Übersetz-Drill** (beide Richtungen, Tippfehler-tolerant),
  **Synonym-Finder**, **False-Friend-Finder** (z. B. *become* ≠ *bekommen*), **Wörterbuch** (übersetzen und auf
  Englisch erklären, beide Richtungen), **Grammatik** (Prototyp), **Satzbau** (englische Sätze aus gemischten Wörtern bauen).
- **Game-ification:** XP und Level, Streaks (Schultage in Folge), Combos, Rekorde je Modus, Highscores,
  Powerups, Wochenlimit für Kampfpunkte (fair für alle, Fleiß lohnt sich trotzdem).
- **Tiernamen statt echter Namen:** SuS wählen eines von über 800 Tieren der letzten 500 Jahre (jedes nur einmal),
  bekommen einen Code zum Wiederanmelden.
- **Ladebildschirm** bei jedem Einloggen mit einem (Not-so-)Fun-Fact zum eigenen Tier und einem zufälligen Wert aus seinem
  Steckbrief (Größe, Lebensraum, Nahrung, Fressfeinde, Bestand, Gefährdung …) – auf Englisch.
- **Saisons = Schulhalbjahre:** Das Programm teilt alle SuS in **3 Teams** und **Gruppen bis 5** ein (ausgeglichen).
- **Quests und Energie:** Jeden Tag 3 Daily Quests (aus 10), jede Woche 1 Weekly Quest (aus 5). Sie bringen
  **Energie** – die Währung für Raid-Angriffe und Sektor-Einsätze.
- **PvP – Sektoren:** Die Teams erobern mit Energie Sektoren auf einer Karte; jeder Sektor ist ein Wortfeld, angreifen
  geht nur durch Lernen in diesem Wortfeld. Verbundene Sektoren erhöhen die Quest-Energie (**Energiematrix**),
  **Spezialfelder** bringen Raid-Schaden, Verteidigung oder einen Störsender.
- **PvE – Raid-Boss der Woche:** Jedes Team hat seinen eigenen Boss mit riesigen Lebenspunkten. Die Gruppen greifen ihn in
  **3-Minuten-Live-Kämpfen** an (passt in die Pause) – mit **Tank, Healer, DPS** (1/1/3 pro Gruppe). Wochen-Rangliste,
  Finishing-Touch-Titel, Bonus für das Team, das zuerst fertig ist.
- **Auszeichnungen:** Die Besten jeder Rolle bekommen am Saisonende Titel und Namensrahmen (Gold/Silber/Bronze).
  Regeln: `KONZEPT-GRUPPENKAMPF.md`.
- **Lehrkraft-Konsole** am Mac: Klassen-PIN, Fortschritt aller SuS (XP, Quote, Streak, schwierige Wörter), Gruppen,
  Vokabel-Import (Wortliste aus Access 5), Export als CSV.

## Zugang

1. VocabDrill am Mac starten → die Lehrkraft-Konsole zeigt **Adresse** und **Klassen-PIN** (6 Ziffern).
2. SuS öffnen die Adresse (z. B. `http://192.168.178.20:8418`) im Browser und geben die PIN ein.
3. Die PIN **wechselt automatisch alle 24 Stunden**. Geräte bleiben nach dem Wechsel noch 90 Minuten angemeldet;
   „Neue PIN jetzt“ meldet sofort alle ab.

Hinweise für den Mac:
- Fragt macOS „Eingehende Netzwerkverbindungen erlauben?“ → **Erlauben**.
- Statt der IP geht auch die feste Adresse `http://<name-des-macs>.local:8418` (steht in der Konsole).
- VocabDrill hält den Mac wach, solange es läuft. **Zugeklappt schläft das MacBook trotzdem** – dann sind die SuS getrennt.
- Fenster schließen beendet VocabDrill nicht (Dock-Symbol öffnet die Konsole wieder); beenden mit ⌘Q.
- Gäste-WLANs trennen die Geräte oft voneinander – dann ist der Mac nicht erreichbar.

## Installieren am Mac

1. Unter *Releases* die neueste Version öffnen und `VocabDrill-<version>-mac.dmg` herunterladen
   (Windows: `VocabDrill-Setup-<version>.exe` oder die portable `.exe`).
2. DMG öffnen, VocabDrill in „Programme“ ziehen.
3. Beim ersten Start: Rechtsklick auf VocabDrill → **Öffnen** (das Programm ist nicht bei Apple registriert). Alternativ
   Systemeinstellungen → Datenschutz & Sicherheit → „Dennoch öffnen“.

## Aus dem Quellcode starten (Entwicklung)

```bash
npm ci
```

```bash
npm start
```

Ohne Desktop-Programm (nur Node.js): `node server/start.js` – gibt Adresse, PIN und den Link zur Lehrkraft-Ansicht aus.
Daten liegen in `~/Documents/VocabDrill` (Windows: `Dokumente\VocabDrill`) (`daten.json`, Sicherungen, Protokoll).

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
| `desktop/` | Electron-Programm für den Mac der Lehrkraft |
| `server/` | Server im WLAN, PIN, Konten, Gruppen, Lernrunden, Punkte, Datenhaltung |
| `web/` | App der SuS, Lehrkraft-Konsole, Gestaltung, Schriften |
| `inhalte/` | Vokabeln, False Friends, Tiernamen, Grammatikaufgaben |
| `test/` | Tests (`npm test`) |

Regeln für die Weiterentwicklung: `CLAUDE.md`.
