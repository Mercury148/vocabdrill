# Übergabe für die nächste Sitzung

Stand: 16.12.2026 · Version **0.2.0** gebaut und als Release veröffentlicht:
<https://github.com/Mercury148/vocabdrill/releases/tag/v0.2.0> (Mac-DMG, Windows Setup und portable .exe).
Noch **nicht auf dem echten MacBook und nicht mit einer echten Klasse getestet** – alles bisher im Cloud-Container mit
Node, Electron unter `xvfb` und Playwright (Tablet/Handy nachgestellt).

Die Regeln stehen in `CLAUDE.md` (gilt immer, zuerst lesen). Gendern mit Binnen-I und „SuS“: Skill `gendern`.

## Wo der Code liegt

- Alle Arbeit liegt auf dem Branch **`claude/zen-ritchie-nvyrpz`**. `main` enthält nur den „Initial commit“.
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
| PvP Sektoren (Teams, Hex-Karte, Wochenauswertung) | `server/karte.js`, `web/karte.js` |
| PvE Raid-Boss mit Tank/Healer/DPS, Angriffe Di–Fr, Wutanfälle, Schildkern je Team | `server/raid.js` |
| SuS-App (Tierwahl, Ladebildschirm, Drills, Wörterbuch, Gruppe/Rolle, Sektoren, Raid, Abzeichen, Ranglisten) | `web/app.html`, `web/app.js` |
| Lehrkraft-Konsole (PIN, Fortschritt, Saison/Teams, Verschieben, Kampf-Übersicht, Vokabel-Import, CSV) | `web/lehrkraft.html`, `web/lehrkraft.js` |
| Desktop-Programm, Mac-tauglich (Bearbeiten-Menü, Dock, wach bleiben, Bonjour-Adresse) | `desktop/main.js` |
| Inhalte: Startwortschatz (Platzhalter), 30 False Friends, Grammatik-Prototyp, 837 Tiere mit Fakt und Steckbrief | `inhalte/` |
| Build ohne Artifacts direkt ins Release | `.github/workflows/programm-bauen.yml` |
| Konzepte | `KONZEPT-GRUPPENKAMPF.md`, `KONZEPT-GRAMMATIK.md` |

Tests: `npm test` – 14 Tests (Antwortprüfung, Wochenlimit, Streak, Saison/Einteilung/Rollen/Auszeichnungen,
Sektoren, Raid, jedes Tier hat Fakt und Steckbrief). Alle grün.

## Offen / nächste Schritte (nach Wichtigkeit)

1. **Erster Start am MacBook** durch die NutzerIn: DMG öffnen (Rechtsklick → Öffnen), Firewall „Erlauben“, mit
   Tablet/Handy im Schul-WLAN verbinden. Rückmeldungen dazu einarbeiten.
2. **Access-5-Vokabeln importieren** (Lehrkraft-Konsole → „Wortliste importieren“). Danach ggf. Startwortschatz
   abschalten. Achtung: Die Sektoren-Karte verteilt die Wortfelder nur beim Saisonstart; nach dem Import neuer Units
   passen die Sektor-Themen erst zur nächsten Saison (oder: Funktion „Karte neu verteilen“ für die Lehrkraft bauen –
   bisher nicht vorhanden, wurde mit den festen Halbjahres-Saisons entfernt).
3. **Balance mit echter Klasse prüfen:** Boss-HP (90 je aktiver SchülerIn, min. 700), Angriffe 20/Tag, Wut 30,
   Schildkern 12 %, Energie 1 je 25 Ø-KP. Stellschrauben in `KONZEPT-GRUPPENKAMPF.md`. Bekannt: In der allerersten
   Woche (noch keine „aktiven“ SuS) startet der Boss mit Minimum-HP und wächst erst mit; Gruppen, die erst nach den
   morgendlichen Angriffen entstehen, haben volle Leben.
4. **Tier-Fakten und Steckbriefe** (`inhalte/tierfakten.txt`, `inhalte/tierstats.txt`) wurden ohne Internetzugang aus
   Modellwissen geschrieben, vorsichtig gerundet. Bestände/Rote-Liste-Status mit der IUCN Red List abgleichen.
5. **Grammatik** ist Prototyp (4 Themen × 5 Aufgaben). Ausbau-Ideen in `KONZEPT-GRAMMATIK.md`.
6. Kleinere Ideen: Steckbrief komplett ansehen (z. B. Antippen auf dem Ladebildschirm), Datenordner aus iCloud
   „Dokumente“ heraushalten (Datenschutz, falls iCloud-Sync am Mac an ist – mit NutzerIn klären).

## Stolpersteine aus dieser Sitzung

- **Build starten:** Claude-Sitzungen dürfen nur auf den Arbeitsbranch pushen – Tags und das Starten des Ablaufs per
  API werden abgelehnt. Deshalb startet ein Commit mit **`[programm bauen]`** in der Nachricht den Build. Vorher die
  Version in `package.json` einmal erhöhen (nächste: **0.3.0**) und `npm install --package-lock-only` laufen lassen.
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
