# Grammatik – Prototyp und Ausbau

Stand: 16.12.2026 · **Prototyp**

## Was es gibt

- Modus „Grammatik“ in der App (Kachel mit Kennzeichen PROTOTYP), 8 Punkte pro Treffer, zählt wie alle Modi für XP,
  Kampfpunkte und Rekorde.
- Aufgaben in `inhalte/grammatik.json`: Themen mit kurzer deutscher Erklärung und Lückensätzen mit 4 Möglichkeiten.
  Jede Aufgabe hat eine Erklärung, die nach der Antwort erscheint.
- Themen im Prototyp (je 5 Aufgaben): Conditional sentences type 1 und 2, The passive, Present perfect vs. simple past.
- Prüfung am Server wie bei allen Modi (`server/runden.js`, Modus `grammatik`).

## Aufbau einer Aufgabe

```json
{ "satz": "If it ___ tomorrow, we will stay at home.",
  "optionen": ["rains", "will rain", "rained", "would rain"],
  "loesung": "rains",
  "erklaerung": "Im if-Satz Typ 1 steht das simple present – kein will." }
```

## Ausbau (Vorschläge)

1. **Weitere Themen für Klasse 9 / B1+:** Conditional type 3, reported speech, relative clauses (defining/non-defining),
   gerund vs. infinitive, modal verbs (must / have to / be allowed to), past perfect, question tags.
   Reihenfolge nach den Grammatikkapiteln in Access 5 – die Lehrkraft legt fest, welche.
2. **Weitere Aufgabentypen** (Feld `typ`, Standard `"auswahl"`):
   - `"eingabe"`: Verbform frei eintippen („If I ___ (know), I would tell you.“), Prüfung wie im Rechtschreib-Drill.
   - `"umstellen"`: Wörter in die richtige Reihenfolge tippen/ziehen (Wortstellung, Fragen).
   - `"fehler"`: Satz mit einem Fehler – das falsche Wort antippen.
   - `"umformen"`: Aktiv → Passiv, direkte → indirekte Rede (mehrere richtige Lösungen erlaubt).
3. **Import durch die Lehrkraft** wie bei den Vokabeln (eine Zeile pro Aufgabe:
   `Satz mit ___ | Lösung | Ablenker; Ablenker; Ablenker | Erklärung`).
4. **Auswertung für die Lehrkraft:** Quote je Grammatikthema in der SuS-Detailansicht.
