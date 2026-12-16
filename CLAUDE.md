# VocabDrill – Regeln für dieses Projekt

Englisch-Lernprogramm für den Unterricht. Läuft auf dem Rechner der Lehrkraft; die SuS greifen im selben WLAN per Browser
darauf zu (Tablet, Handy, Laptop).

**Host-Rechner ist ein MacBook – macOS ist die Hauptplattform.** Alles muss am Mac laufen und dort zuerst geprüft werden.
Windows und Linux gehen mit demselben Code mit, sind aber zweitrangig. Kein Windows-spezifischer Code ohne Mac-Gegenstück
(Pfade immer mit `path.join`, Datenordner über `app.getPath("documents")`, keine Laufwerksbuchstaben, keine `.bat`). Aufbau übernommen vom Tablet-Zugang aus **PedalwErgonomie**
(`Mercury148/pedalwergonomie`, `desktop/tablet-server.js`).

**Stand, offene Punkte und Stolpersteine der letzten Sitzung: `UEBERGABE.md`** (zu Beginn einer Sitzung lesen).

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
| Satzbau | englischer Beispielsatz (4–14 Wörter) in gemischten Wörtern → antippen in der richtigen Reihenfolge; Hinweis: deutsches Schlüsselwort. Nur die Originalreihenfolge zählt |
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
- Allgemein: **Kein frei eingegebener Text, den andere SuS sehen** (Schutz vor Beleidigungen/Mobbing). Team- und
  Gruppennamen vergibt das Programm (`TEAMS`, `GRIECHISCH` in `server/saison.js`).
- **Ladebildschirm:** Bei jedem Einloggen (jedem Öffnen der App) erscheint ein Fakt zum eigenen Tier, mindestens 3 Sekunden,
  dann antippen. Fakten in `inhalte/tierfakten.txt` (englisch, einfaches B1-Englisch; bei ausgestorbenen Arten auch
  „not-so-fun facts“, wie sie verschwunden sind). Darunter steht ein **zufällig gezogener Steckbrief-Wert** aus
  `inhalte/tierstats.txt` (Größe, Gewicht, Lebensraum, Nahrung, Fressfeinde, Bestand, Rote-Liste-Status, Lebensdauer,
  Tempo …; englisch). **Jedes Tier in `tiere.txt` braucht einen Fakt und einen Steckbrief** (Test prüft das). Nur Werte
  aufnehmen, die stimmen – lieber gerundet und als Spanne, Unsicheres weglassen. Bestände/Status gelegentlich mit der
  IUCN Red List abgleichen.
- Zum Wiederanmelden an einem anderen Gerät vergibt das Programm einen **4-stelligen Code**; die Lehrkraft sieht ihn
  und kann einen neuen vergeben.
- **Gruppen und Teams werden zugeteilt, nicht gewählt** (siehe „Saisons, Teams, Rollen“).

## Game-ification (server/spiel.js)

- **XP** unbegrenzt → Level, persönliche Rekorde, Gesamt-Bestenliste. Wer mehr lernt, steigt höher.
- **Kampfpunkte (KP)** = XP der Woche mit **Wochenlimit** und abnehmendem Ertrag: bis 300 XP voll, 300–600 halb,
  600–1000 ein Viertel, danach nichts mehr → **höchstens 550 KP pro Woche**. KP zählen für die Wochenwertung der Gruppen.
  So bleibt das Feld ausgeglichen, Fleiß lohnt sich trotzdem.
- **Gruppenwertung** = Durchschnitt der KP pro Mitglied (kleine Gruppen nicht im Nachteil), gewertet ab 2 Mitgliedern.
- **Streak** = Schultage in Folge mit mindestens 20 XP. Samstag/Sonntag unterbrechen nicht.
- **Combo** in einer Runde: ab 3 richtigen in Folge +10 % je weitere 3, höchstens +50 %.
- **Powerups** werden pro Woche durch Lernen freigeschaltet (Scanner, Schild, Overdrive, Doppelzug, Präzision) und je
  SchülerIn einmal pro Woche in den Sektoren eingesetzt.
- **Energie und Quests (server/quests.js):** Energie ist die Währung für Raid-Angriffe (20) und Sektor-Einsätze (10),
  je SchülerIn ein Konto (höchstens 400). Energie gibt es **nur für Quests**: 10 Daily Quests, davon jeden Tag 3 zufällig
  (für die ganze Klasse gleich), je 15 Energie; 5 Weekly Quests, jede Woche eine (reihum), 80 Energie. Die Belohnung
  wächst mit der Energiematrix des Teams (karte.js). Werte stehen nur in `server/quests.js`.
- Woche = ISO-Kalenderwoche (Montag 0 Uhr, Uhrzeit des Rechners).
- Werte für Punkte und Limits stehen nur in `server/spiel.js`. Wer sie ändert, ändert diese Liste mit.

## Saisons, Teams, Rollen (server/saison.js)

- **Saison = Schulhalbjahr:** 1. August – 31. Januar und 1. Februar – 31. Juli. Wechsel automatisch.
- Zu Beginn jeder Saison teilt das Programm **alle SuS in 3 Teams** (Orion, Lyra, Draco) und darin in **Gruppen mit
  höchstens 5** ein – ausgeglichen nach Lernstand (Schlangen-Verteilung nach XP der letzten 28 Tage). Neue SuS kommen
  ins kleinste Team in eine Gruppe mit freiem Platz. Die Lehrkraft kann einzelne SuS verschieben oder (Notfall) alles
  neu einteilen. SuS können Gruppe und Team **nicht** selbst wählen.
- **Rollen** für die Raid-Kämpfe, pro Gruppe **1 Tank, 1 Healer, Rest DPS** (bei 5 SuS: 3 DPS). Die SuS wählen am
  Saisonanfang selbst in ihrer Gruppe (wer zuerst kommt); die Rolle gilt die ganze Saison, nur die Lehrkraft kann sie
  zurücksetzen. Ohne Rolle kämpft man als DPS.
- **Auszeichnungen am Saisonende:** je Rolle Platz 1–3 (nach der in der Saison erzeugten Rollen-Kraft, also nach
  Lernen) bekommen einen **Titel** und einen **Namensrahmen** (Gold/Silber/Bronze); das Team mit den meisten Sektoren
  bekommt eine Team-Auszeichnung. Kosmetik ist rein zum Angeben – sie gibt **keine Spielvorteile**. Die SuS wählen,
  welchen Titel sie zeigen, und können den Rahmen ausblenden. Sichtbar in Ranglisten, Gruppe, Raid, Kopfzeile und
  Ladebildschirm. Auszeichnungen bleiben für immer (`erfolge` an der SchülerIn), auch über Saisons hinweg.

## Gruppenkampf: PvP und PvE

Entschieden: beides. Alle Regeln und Werte stehen in `KONZEPT-GRUPPENKAMPF.md` – bei Änderungen dort mitpflegen.

- **PvP – Sektoren** (`server/karte.js`, Zeichnung `web/karte.js`): die **3 Teams** kämpfen auf 37 Sechseck-Sektoren,
  jeder = Wortfeld/Unit. Ein Einsatz kostet **Energie aus dem eigenen Konto** und geht **nur durch Lernen im Wortfeld des
  Sektors** (Einsatz-Runde, ab 7/10; darunter kostenlos). Auswertung montags 0 Uhr. Basen an drei Ecken, nicht
  angreifbar. **Energiematrix:** größtes Netz verbundener Sektoren → mehr Quest-Energie. **Spezialfelder** (symmetrisch):
  Reaktor (Mitte, +20 % Raid-Schaden), 3 Bollwerke (Verteidigung ×1,5), 3 Störsender (1× pro Woche einen fremden Sektor
  stören). Neue Karte mit jeder Saison.
- **PvE – Raid-Bosse** (`server/raid.js`): ein Boss pro Woche, **jedes Team hat seinen eigenen** mit riesigem HP-Pool. Er
  nimmt **nur in Kämpfen** Schaden, nie automatisch durch Lernen. Ein Kampf = **3 Minuten live** für die Gruppe (Lobby,
  Start kostet je 20 Energie, höchstens 2 pro Tag und 10 pro Woche je Gruppe). **Tank** zieht mit schnellen Aufgaben
  vor jedem Schlag den Boss auf sich, sonst trifft er die DPS; **DPS** machen Schaden in der Schwäche des Bosses (Combo);
  **Healer** wählt vor jeder Aufgabe Einzelheilung (Tank) oder Gruppenheilung (alle DPS). Finishing Touch → Titel
  „Gnadenstoß“ für die Gruppe; erstes Team mit besiegtem Boss → +25 % auf Sektor-Angriffe. Wochen-Ranglisten (Gruppen
  nach Schaden, Healer). Der Boss passt seine Stärke je Team an die Vorwoche an.
- Grundsätze: Fortschritt im Kampf entsteht **nur durch Lernen**, nie durch Klicken oder Zeit: Energie nur für Quests,
  Schaden/Heilung/Spott nur durch richtige Antworten. Fremde Energie bleibt verborgen (außer Scanner).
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

- **Updates** (wie PedalwErgonomie, `desktop/main.js` + `desktop/preload.js`): 3 s nach dem Start sucht das Programm im
  GitHub-Release dieses Repos nach einer neueren Version (`electron-updater`, `publish` in `package.json`). Windows-
  Installer: lädt im Hintergrund, installiert beim Beenden oder per „Jetzt neu starten“. macOS und portable .exe: nur
  Hinweis mit Download-Seite (können sich nicht selbst ersetzen). Fußleiste der Lehrkraft-Konsole zeigt Version,
  Fortschritt und „Nach Update suchen“; dazu Menü „Nach Updates suchen“. Der Build lädt dafür `latest*.yml` und
  `.blockmap` mit ins Release – **nicht entfernen**.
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
- Tests: `npm test` (Antwortprüfung, Wochenlimit, Streak, Saison/Einteilung/Rollen/Auszeichnungen, Quests, Energiematrix,
  Spezialfelder, Sektoren, Raid-Kampf). Oberfläche mit Playwright prüfen, z. B.
  `devices['Galaxy Tab S4 landscape']` und `devices['Pixel 7']`.
- **Builds nur auf ausdrücklichen Wunsch** (wie bei PedalwErgonomie): Version in `package.json` einmal erhöhen, pushen,
  mit **`[programm bauen]` in der Commit-Nachricht** (startet den Build; Claude-Sitzungen können weder Tags pushen noch
  den Ablauf per API starten) – alternativ Tag `v<version>` pushen oder *Actions → Programm bauen* (nur wenn der
  Ablauf auf `main` liegt). Andere Pushes überspringt der Ablauf sofort. Mit zusätzlich **`[nur windows]`** in der
  Nachricht wird ohne macOS gebaut und freigegeben (wenn GitHub keine freien Mac-Runner hat). Ablauf: `.github/workflows/programm-bauen.yml`, baut Mac-DMG und Windows.
- **Keine Artifacts benutzen:** Das monatliche GitHub-Speicherkontingent ist knapp. Die Builds landen direkt als Dateien
  im GitHub-Release `v<version>` dieses Repos (erst Entwurf, nach allen Builds freigegeben). Release-Dateien zählen nicht
  zum Kontingent; das Repo ist öffentlich, Actions-Minuten kosten daher nichts. Dieses Vorgehen beibehalten.
