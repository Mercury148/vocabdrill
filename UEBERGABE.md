# Übergabe für die nächste Sitzung

Stand: 16.12.2026 (abends) · Version **0.2.0** gebaut und als Release veröffentlicht:
<https://github.com/Mercury148/vocabdrill/releases/tag/v0.2.0> (Mac-DMG, Windows Setup und portable .exe).
Noch **nicht auf dem echten MacBook und nicht mit einer echten Klasse getestet** – alles bisher im Cloud-Container mit
Node, Electron unter `xvfb` und Playwright (Tablet/Handy nachgestellt).
**Version 0.3.0 – vorerst nur Windows** (Mac-Build scheiterte dreimal an fehlenden GitHub-Mac-Runnern, „capacity
constraints“; die NutzerIn wollte erst Windows). Mac nachholen: Commit mit `[programm bauen]` ohne `[nur windows]` bei
gleicher Version 0.3.0 – dann lädt der Mac-Build die DMG ins schon veröffentlichte Release nach.
Inhalt: neue Spielschleife mit Quests, Energie, Live-Raid je Team, Energiematrix und
Spezialfeldern – siehe „Diese Sitzung“ unten.

Die Regeln stehen in `CLAUDE.md` (gilt immer, zuerst lesen). Gendern mit Binnen-I und „SuS“: Skill `gendern`.

## Wo der Code liegt

- Die Arbeit bis 0.2.0 liegt auf **`claude/zen-ritchie-nvyrpz`**, der Umbau dieser Sitzung auf
  **`claude/cool-goldberg-adzanl`** (baut darauf auf). `main` enthält nur den „Initial commit“.
  Es gibt **keinen Pull Request**. Ob und wann nach `main` gemergt wird, entscheidet die NutzerIn – nicht von selbst
  auf `main` pushen. (Erst wenn der Ablauf auf `main` liegt, geht auch *Actions → Programm bauen → Run workflow*.)
- Das Repo `Mercury148/vocabdrill` ist **öffentlich**.

## Was fertig ist

| Bereich | Dateien |
|---|---|
| Server im WLAN, Klassen-PIN (6 Ziffern, Wechsel alle 24 h, 90 min Übergang), Lehrkraft nur lokal | `server/server.js` |
| Daten mit Schutz (atomar, .bak, tägliche Sicherung, defekte Datei beiseite) | `server/speicher.js` |
| Lernrunden, Antwortprüfung am Server, Heil- und Einsatz-Runden | `server/runden.js`, `server/inhalte.js` |
| XP, Level, Streak, Combo, Wochenlimit (Kampfpunkte), Powerups, Bestenlisten | `server/spiel.js` |
| Saisons (Schulhalbjahr), 3 Teams, zugeteilte Gruppen ≤ 5, Rollen, Auszeichnungen | `server/saison.js` |
| Energie und Quests (10 Daily, 3 pro Tag; 5 Weekly, 1 pro Woche) | `server/quests.js` |
| PvP Sektoren (Teams, Hex-Karte, Einsatz kostet Energie, Energiematrix, Spezialfelder, Wochenauswertung) | `server/karte.js`, `web/karte.js` |
| PvE Raid: Boss je Team, 3-Minuten-Live-Kampf (Lobby, Tank-Spott, DPS, Healer-Wahl), Limits, Finishing Touch, Erstbesieger-Bonus, Wochen-Ranglisten | `server/raid.js` |
| SuS-App (Tierwahl, Ladebildschirm, Drills, Wörterbuch, Gruppe/Rolle, Sektoren, Raid, Abzeichen, Ranglisten) | `web/app.html`, `web/app.js` |
| Lehrkraft-Konsole (PIN, Fortschritt, Saison/Teams, Verschieben, Kampf-Übersicht, Vokabel-Import, CSV) | `web/lehrkraft.html`, `web/lehrkraft.js` |
| Desktop-Programm, Mac-tauglich (Bearbeiten-Menü, Dock, wach bleiben, Bonjour-Adresse) | `desktop/main.js` |
| Inhalte: Startwortschatz (Platzhalter), 30 False Friends, Grammatik-Prototyp, 837 Tiere mit Fakt und Steckbrief | `inhalte/` |
| Build ohne Artifacts direkt ins Release | `.github/workflows/programm-bauen.yml` |
| Konzepte | `KONZEPT-GRUPPENKAMPF.md`, `KONZEPT-GRAMMATIK.md` |

Tests: `npm test` – 18 Tests (Antwortprüfung, Wochenlimit, Streak, Saison/Einteilung/Rollen/Auszeichnungen,
Quests, Satzbau, Energiematrix, Spezialfelder, Sektoren mit Energie, Raid-Kampf mit Tank/Healer/DPS, Limits, Finishing Touch,
jedes Tier hat Fakt und Steckbrief). Alle grün.

## Update-Suche (wie PedalwErgonomie) – eingebaut nach 0.3.0

- Ab der **nächsten** Version (0.3.1/0.4.0) sucht das Programm selbst nach Updates: Windows-Installer aktualisiert sich
  selbst, Mac und portable .exe zeigen einen Hinweis mit Download-Seite. Fußleiste unten in der Lehrkraft-Konsole +
  Menü „Nach Updates suchen“.
- **0.3.0 hat das noch nicht:** Wer 0.3.0 installiert hat, muss die nächste Version einmal von Hand installieren
  (Installer drüber, Daten bleiben in Dokumente\VocabDrill). Ab dann geht es automatisch.
- Im Container geprüft: Fußleiste (unverpackt und gepackt), `app-update.yml` im gepackten Programm, `electron-updater`
  im `app.asar`, Update-Suche gegen GitHub („ist aktuell“). Nicht prüfbar im Container: der echte Download/Neustart unter
  Windows (Electron traut dem Zertifikat des Container-Proxys nicht) – beim nächsten Release am Windows-PC testen.
- Das GitHub-Release muss **veröffentlicht** (nicht Entwurf) sein und `latest.yml` + `.blockmap` enthalten; der
  Build-Ablauf lädt beides jetzt mit hoch.

## Diese Sitzung: neue Spielschleife (Wunsch der NutzerIn)

- Raid-Bosse nehmen **keinen automatischen Schaden** mehr durch Lernen. Lernen → **Quests** → **Energie** → Energie für
  **Raid-Angriffe** (20) oder **Sektor-Einsätze** (10).
- **Live-Raid:** Gruppe öffnet Lobby, startet, 3 Minuten Kampf an allen Geräten gleichzeitig (Abfrage jede Sekunde, der
  Server rechnet die Schläge nach der Uhr nach). Tank muss vor jedem Schlag (9 s) eine Aufgabe richtig haben, sonst
  trifft es die DPS; Healer wählt Einzel-/Gruppenheilung. Kämpfe leben nur im Speicher: Wird das Programm mitten im
  Kampf beendet, ist der Kampf weg (die Energie auch) – der bis dahin gemachte Schaden bleibt.
- Im Browser durchgespielt (4 Geräte: Tank/DPS am Tablet, Healer/DPS am Handy): Lobby, Start, Spott, Treffer auf DPS,
  Heilung, Combo, Quest-Meldungen, Finishing Touch, Ende-Bildschirm, Ranglisten, Lehrkraft-Ansicht.
- „2 Sätze übersetzen“ als Quest-Idee der NutzerIn: Freie Satz-Übersetzungen lassen sich am Server nicht sicher prüfen.
  Deshalb gibt es den neuen Modus **Satzbau** (Wörter eines englischen Beispielsatzes antippen, Hinweis: deutsches
  Schlüsselwort) und die Daily Quest „Bau 2 englische Sätze richtig“. Grammatik hat dafür keine eigene Daily Quest
  mehr (zählt aber für „25 Aufgaben richtig“). Grenze: Nur die Originalreihenfolge zählt – Sätze, in denen eine andere
  Reihenfolge auch stimmt („Yesterday I …“ / „I … yesterday“), gelten dann als falsch. Beispielsätze beim Import
  möglichst eindeutig halten. Sätze kommen aus der Spalte „Beispielsatz“ (Startwortschatz: 120).

## Offen / nächste Schritte (nach Wichtigkeit)

1. **Erster Start am MacBook** durch die NutzerIn: DMG öffnen (Rechtsklick → Öffnen), Firewall „Erlauben“, mit
   Tablet/Handy im Schul-WLAN verbinden. Rückmeldungen dazu einarbeiten.
2. **Access-5-Vokabeln importieren** (Lehrkraft-Konsole → „Wortliste importieren“). Danach ggf. Startwortschatz
   abschalten. Achtung: Die Sektoren-Karte verteilt die Wortfelder nur beim Saisonstart; nach dem Import neuer Units
   passen die Sektor-Themen erst zur nächsten Saison (oder: Funktion „Karte neu verteilen“ für die Lehrkraft bauen –
   bisher nicht vorhanden, wurde mit den festen Halbjahres-Saisons entfernt).
3. **Balance mit echter Klasse prüfen:** Boss-HP 8.000 je aktiver SchülerIn (min. 20.000) – geschätzt aus einem Bot,
   der viel schneller antwortet als SuS (Bot: ~17.000 Schaden pro Kampf mit 4 Leuten; SuS am Tablet vermutlich ein
   Drittel). Der Stärke-Faktor je Team gleicht Woche für Woche aus. Weitere Stellschrauben: Takt 9 s, Schläge 14/26/16,
   Heilung 45/22, Energie 15/80, Kosten 20/10, Limits 2/Tag, 10/Woche (`KONZEPT-GRUPPENKAMPF.md`). Prüfen: Schafft
   der Tank 9 s am Handy? Reicht die Energie für 7 Raids + Sektoren pro Woche?
4. **Tier-Fakten und Steckbriefe** (`inhalte/tierfakten.txt`, `inhalte/tierstats.txt`) wurden ohne Internetzugang aus
   Modellwissen geschrieben, vorsichtig gerundet. Bestände/Rote-Liste-Status mit der IUCN Red List abgleichen.
5. **Grammatik** ist Prototyp (4 Themen × 5 Aufgaben). Ausbau-Ideen in `KONZEPT-GRAMMATIK.md`.
6. Kleinere Ideen: Steckbrief komplett ansehen (z. B. Antippen auf dem Ladebildschirm), Datenordner aus iCloud
   „Dokumente“ heraushalten (Datenschutz, falls iCloud-Sync am Mac an ist – mit NutzerIn klären).

## Stolpersteine aus dieser Sitzung

- **Build starten:** Claude-Sitzungen dürfen nur auf den Arbeitsbranch pushen – Tags und das Starten des Ablaufs per
  API werden abgelehnt. Deshalb startet ein Commit mit **`[programm bauen]`** in der Nachricht den Build. Vorher die
  Version in `package.json` einmal erhöhen (nächste: **0.4.0**) und `npm install --package-lock-only` laufen lassen.
  Nur auf ausdrücklichen Wunsch bauen.
- **Kein Artifact-Speicher:** Das monatliche GitHub-Kontingent der NutzerIn ist voll. Builds laden direkt ins Release
  (erst Entwurf, dann freigegeben). So beibehalten. Prüfen: `gh api repos/Mercury148/vocabdrill/actions/artifacts`
  → `total_count` muss 0 bleiben.
- **Mac-Runner-Warteschlange:** GitHub hatte zeitweise keine freien `macos-latest`-Runner (Job nach 15 min
  abgebrochen, „capacity constraints“). Lösung: nur den Mac-Job neu starten –
  `gh api -X POST repos/Mercury148/vocabdrill/actions/runs/<run_id>/rerun-failed-jobs`. Der Windows-Teil bleibt im
  Release-Entwurf liegen, die Freigabe passiert automatisch danach.
- **Datenformat:** Ältere `daten.json` (selbst gegründete Gruppen, Karte mit Gruppen als BesitzerInnen) werden beim
  Laden automatisch umgewandelt (Einteilung in Teams, neue Karte). Neue Felder nur ergänzen, nie umbenennen.

## Testen im Container (bewährt)

```bash
npm ci
```

```bash
node server/start.js --daten /tmp/vd-test --port 8418
```

Gibt Adresse, Klassen-PIN und den Lehrkraft-Link (mit Schlüssel) aus. Dann mit Playwright: Lehrkraft-Link in einem
eigenen Browser-Kontext öffnen (PIN über `/api/lk/status` lesen), SuS in weiteren Kontexten (`devices['Galaxy Tab S4
landscape']`, `devices['Pixel 7']`) mit PIN anmelden und per `fetch('/api/registrieren', …)` Tiere wählen. Für
richtige Antworten im Test hilft das Wörterbuch (`/api/woerterbuch?q=`). Saisonende simulieren: Server stoppen, in
`daten.json` `saison.id` auf ein altes Halbjahr setzen (und `saisonStat` umschlüsseln), Server starten.

Desktop-Programm im Container:

```bash
xvfb-run -a node_modules/.bin/electron . --no-sandbox --remote-debugging-port=9335
```

Gepacktes Programm (gleiches `app.asar` wie im DMG) prüfen:

```bash
npx electron-builder --linux dir --publish never
```
