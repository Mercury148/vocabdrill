# VocabDrill – Regeln für dieses Projekt

Englisch-Lernprogramm für den Unterricht. Läuft auf dem Rechner der Lehrkraft; die SuS greifen im selben WLAN per Browser
darauf zu (Tablet, Handy, Laptop).

**Host-Rechner ist ein MacBook – macOS ist die Hauptplattform.** Alles muss am Mac laufen und dort zuerst geprüft werden.
Windows und Linux gehen mit demselben Code mit, sind aber zweitrangig. Kein Windows-spezifischer Code ohne Mac-Gegenstück
(Pfade immer mit `path.join`, Datenordner über `app.getPath("documents")`, keine Laufwerksbuchstaben, keine `.bat`). Aufbau übernommen vom Tablet-Zugang aus **PedalwErgonomie**
(`Mercury148/pedalwergonomie`, `desktop/tablet-server.js`).

## Sprache und Schreibweise

- Antworten, Oberfläche, Doku, Kommentare und Commit-Nachrichten auf **Deutsch**.
- **Gendern mit Binnen-I** (SchülerIn, LehrerInnen, NutzerInnen) statt generischem Maskulinum. Ist der Person, der das
  Projekt gehört, persönlich sehr wichtig. Regeln und Ausnahmen: Skill `gendern` (`.claude/skills/gendern/SKILL.md`).
- **SuS** = SchülerInnen (fester Begriff im Projekt). Wer am Rechner sitzt, heißt **Lehrkraft**.
- In der App werden SuS mit **du** angesprochen.
- Lerninhalte (Vokabeln, Erklärungen, Beispielsätze, Grammatikaufgaben) sind **Englisch**, Hinweise dazu Deutsch.

## Zielgruppe und Inhalte

- **Klasse 9**, Niveau **CEFR B1+**, Lehrwerk **Access 5 Hessen** (Cornelsen).
- **Keine Verlagsinhalte erfinden oder als Original ausgeben.** `inhalte/vokabeln.txt` ist ein selbst erstellter
  Startwortschatz (B1+, Wortfelder) und ausdrücklich ein Platzhalter. Die echte Wortliste aus Access 5 spielt die
  Lehrkraft über den Import in der Lehrkraft-Konsole ein (Unit für Unit, gespeichert in `daten.json` → `eigeneVokabeln`).
- Vokabeln gehen in **beide Richtungen** (Deutsch → Englisch und Englisch → Deutsch) und haben möglichst eine englische
  Erklärung (einfaches B1-Englisch), einen Beispielsatz und Synonyme.
- Formate der Inhaltsdateien stehen jeweils oben in der Datei. Mehrere richtige Antworten mit `;` trennen.
- Englische Beispielsätze neutral formulieren („they“, „police officer“), keine Klischees.

## Lernmodi (server/runden.js)

| Modus | Regel |
|---|---|
| Rechtschreib-Drill | Deutsch → Englisch tippen, **Schreibweise muss exakt stimmen** (Groß/klein und „to“/„the“ egal) |
| Übersetz-Drill | beide Richtungen, **Rechtschreibung zählt weniger**: kleine Tippfehler = „fast richtig“ (weniger Punkte) |
| Synonym-Finder | englisches Wort → passendes Synonym aus 4 Möglichkeiten |
| False-Friend-Finder | 4 Wortpaare, eins ist ein False Friend (z. B. become – bekommen); Erklärung danach |
| Grammatik | **Prototyp**, Lückensätze; Ausbau siehe `KONZEPT-GRAMMATIK.md` |
| Wörterbuch | übersetzen und erklären lassen, Suche in beide Richtungen, zeigt False Friends mit an |

- **Antworten prüft immer der Server**, nie der Browser. Lösungen gehen erst nach der Antwort an das Gerät. So lassen
  sich Punkte nicht fälschen. Diesen Grundsatz bei neuen Modi beibehalten.

## Zugang und Sicherheit (server/server.js)

- Port **8418** (PedalwErgonomie nutzt 8417 – beide laufen nebeneinander).
- **Klassen-PIN: 6 Ziffern, wechselt automatisch alle 24 Stunden** (gemessen ab dem letzten Wechsel) und auf Knopfdruck.
  Geräte mit der alten PIN bleiben nach einem automatischen Wechsel noch 90 Minuten drin (niemand fliegt mitten in der
  Stunde raus); „Neue PIN jetzt“ meldet sofort alle Geräte ab. Nach 5 Fehlversuchen 1 Minute Sperre pro Adresse.
- **Lehrkraft-Ansicht (Master-Account) nur am Rechner selbst** (127.0.0.1) mit dem Schlüssel, den das Programm bei jedem
  Start neu erzeugt. Nie über das Netz freigeben.
- Cookies: `HttpOnly`, `SameSite=Strict`. Keine Daten an Dritte, keine CDNs, keine Online-Schriften – alles läuft offline
  im WLAN (Schriften liegen in `web/fonts/`).
- Diese Schutzmechanismen nicht abschwächen.

## SpielerInnennamen und Gruppen

- SuS **wählen** einen Namen aus `inhalte/tiere.txt` (Tiere, die in den letzten **500 Jahren** gelebt haben, also seit
  1526; ausgestorbene mit Jahreszahl, z. B. Dodo † 1681). Keine Namen, die in Klasse 9 zu Wortwitzen einladen. **Keine frei eingegebenen Namen**, nichts selbst generieren. Jeder Name nur **einmal**, first come,
  first served (Prüfung am Server). Liste darf ergänzt werden.
- Allgemein: **Kein frei eingegebener Text, den andere SuS sehen** (Schutz vor Beleidigungen/Mobbing). Gruppennamen
  kommen ebenfalls aus einer festen Liste (`GRUPPENNAMEN` in `server/server.js`).
- Zum Wiederanmelden an einem anderen Gerät vergibt das Programm einen **4-stelligen Code**; die Lehrkraft sieht ihn
  und kann einen neuen vergeben.
- **Gruppen: höchstens 5 SuS.** Beitritt nur mit dem Gruppen-Code (5 Zeichen). Leere Gruppen lösen sich auf.

## Game-ification (server/spiel.js)

- **XP** unbegrenzt → Level, persönliche Rekorde, Gesamt-Bestenliste. Wer mehr lernt, steigt höher.
- **Kampfpunkte (KP)** = XP der Woche mit **Wochenlimit** und abnehmendem Ertrag: bis 300 XP voll, 300–600 halb,
  600–1000 ein Viertel, danach nichts mehr → **höchstens 550 KP pro Woche**. Nur KP zählen für Gruppen/Gruppenkampf.
  So bleibt das Feld ausgeglichen, Fleiß lohnt sich trotzdem.
- **Gruppenwertung** = Durchschnitt der KP pro Mitglied (kleine Gruppen nicht im Nachteil), gewertet ab 2 Mitgliedern.
- **Streak** = Schultage in Folge mit mindestens 20 XP. Samstag/Sonntag unterbrechen nicht.
- **Combo** in einer Runde: ab 3 richtigen in Folge +10 % je weitere 3, höchstens +50 %.
- **Powerups** werden pro Woche durch Lernen freigeschaltet (Scanner, Schild, Overdrive, Doppelzug, Präzision) und je
  SchülerIn einmal pro Woche in den Sektoren eingesetzt.
- Woche = ISO-Kalenderwoche (Montag 0 Uhr, Uhrzeit des Rechners).
- Werte für Punkte und Limits stehen nur in `server/spiel.js`. Wer sie ändert, ändert diese Liste mit.

## Gruppenkampf: PvP und PvE

Entschieden: beides. Alle Regeln und Werte stehen in `KONZEPT-GRUPPENKAMPF.md` – bei Änderungen dort mitpflegen.

- **PvP – Sektoren** (`server/karte.js`, Zeichnung `web/karte.js`): 37 Sechseck-Sektoren, jeder = Wortfeld/Unit.
  Energie kommt aus den Kampfpunkten der Gruppe (mit Wochenlimit); eingesetzt wird sie **nur durch Lernen im Wortfeld
  des Sektors** (Einsatz-Runde, ab 7/10). Auswertung montags 0 Uhr. Basen sind nicht angreifbar.
- **PvE – Raid-Bosse** (`server/raid.js`): ein Boss pro Woche, jede richtige Antwort ist ein Treffer (in Höhe der
  Kampfpunkte), Schwäche ×2. **Schildkerne** sorgen dafür, dass nur mehrere Gruppen zusammen gewinnen können.
  Belohnung: Energie für die Sektoren und Trophäen.
- Grundsätze: Fortschritt im Kampf entsteht **nur durch Lernen**, nie durch Klicken oder Zeit. Alles läuft über die
  gedeckelten Kampfpunkte, damit das Feld ausgeglichen bleibt. Fremde Energie bleibt verborgen (außer Scanner).
  Kampfregeln nur am Server prüfen.

## Daten (server/speicher.js)

- Alles in `daten.json` im Datenordner (Desktop-Programm: `~/Documents/VocabDrill` am Mac, `Dokumente\VocabDrill` unter Windows). Der Datenordner liegt **nie** im
  Programmordner (Updates leeren diesen).
- Schutz wie bei der KundInnenkartei von PedalwErgonomie, **nie entfernen**: atomar speichern (`.tmp` → umbenennen),
  vorige Fassung als `daten.json.bak`, tägliche Sicherung in `sicherungen/` (14 Tage). Ist `daten.json` nicht lesbar,
  wird sie beiseitegelegt (`daten-defekt-…json`) und nie überschrieben.
- Format nur **abwärtskompatibel** erweitern: neue Felder ergänzen, nichts umbenennen oder entfernen; beim Laden alte
  Formen umwandeln, nie leeren.
- `protokoll.txt` im Datenordner zeigt Start, PIN-Wechsel, neue Konten, Importe und Fehler.
- Datenschutz: Es werden **keine echten Namen** gespeichert – nur Tiername, Code und Lernstand.

## macOS-Besonderheiten (desktop/main.js)

- **Bearbeiten-Menü nie entfernen** – ohne die Menü-Rollen gehen ⌘C/⌘V/⌘A in Eingabefeldern nicht (Vokabel-Import!).
- Fenster schließen beendet das Programm am Mac nicht: Server läuft weiter, Klick aufs Dock-Symbol öffnet die Konsole
  wieder; Beenden mit ⌘Q.
- `powerSaveBlocker` („prevent-app-suspension“) hält den Mac wach, solange VocabDrill läuft. Zugeklappt schläft ein
  MacBook trotzdem → Hinweis in der Konsole.
- Firewall: macOS fragt „Eingehende Netzwerkverbindungen erlauben?“ → Erlauben. Hinweis steht in der Konsole.
- Zusätzlich zur IP zeigt die Konsole die Bonjour-Adresse (`http://<rechnername>.local:8418`), die sich nicht ändert.
- Build: DMG, universal (Intel + Apple Silicon), ab macOS 12, nur ad hoc signiert (`identity: "-"`) wie bei
  PedalwErgonomie. Erstes Öffnen: Rechtsklick → Öffnen bzw. Systemeinstellungen → Datenschutz & Sicherheit →
  „Dennoch öffnen“. Ein DMG lässt sich nur auf macOS bauen (GitHub-Runner `macos-latest`).

## Gestaltung

- **Retrofuturismus**: Konsolen-Panels mit Eckwinkeln (`.konsole`), feine Scanlines, Punktraster, leichter Glow.
- Farben **entsättigt im Grün-/Mint-/Oliv-Spektrum**, Variablen in `web/stil.css` (`--mint`, `--oliv`, `--salbei` …).
  Akzente nur Bernstein (Rekorde/Hinweise) und Rost (Fehler). Keine knalligen Farben.
- Schriften: **Chakra Petch** (Oberfläche) und **IBM Plex Mono** (Zahlen, Etiketten) – lokal, OFL-Lizenz liegt bei.
- Bedienung für Finger (Tablet/Handy) und Tastatur (Enter = prüfen/weiter, 1–4 = Antwort wählen).

## Entwicklung

- Ohne Electron starten: `node server/start.js --daten <ordner>` (gibt Adresse, PIN und Lehrkraft-Link aus).
- Desktop-Programm: `npm ci`, dann `npm start` (unter Linux im Container: `xvfb-run -a node_modules/.bin/electron . --no-sandbox`).
  Das gepackte Programm lässt sich im Container mit `npx electron-builder --linux dir` prüfen (gleiches `app.asar` wie am Mac).
- Tests: `npm test` (Antwortprüfung, Wochenlimit, Streak, Sektoren, Raid). Oberfläche mit Playwright prüfen, z. B.
  `devices['Galaxy Tab S4 landscape']` und `devices['Pixel 7']`.
- **Builds nur auf ausdrücklichen Wunsch** (wie bei PedalwErgonomie): Version in `package.json` einmal erhöhen, pushen,
  dann *Actions → Programm bauen* starten (`.github/workflows/programm-bauen.yml`; baut das Mac-DMG, Windows nur mit
  Häkchen). Das DMG liegt danach als Download („Artifact“) am Lauf.
