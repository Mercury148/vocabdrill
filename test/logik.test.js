"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { pruefe } = require("../server/inhalte.js");
const spiel = require("../server/spiel.js");

test("Rechtschreibung: streng, to/the freiwillig", () => {
  assert.equal(pruefe("achieve", "to achieve", "en", true), "richtig");
  assert.equal(pruefe("to achieve", "to achieve", "en", true), "richtig");
  assert.equal(pruefe("acheive", "to achieve", "en", true), "falsch");
  assert.equal(pruefe("Environment", "the environment", "en", true), "richtig");
  assert.equal(pruefe("apply for", "to apply (for)", "en", true), "richtig");
  assert.equal(pruefe("apply", "to apply (for)", "en", true), "richtig");
});
test("Übersetzung: Tippfehler = fast, Alternativen, Artikel", () => {
  assert.equal(pruefe("acheive", "to achieve", "en", false), "fast");
  assert.equal(pruefe("schaffen", "erreichen; schaffen", "de", false), "richtig");
  assert.equal(pruefe("die Umwelt", "die Umwelt", "de", false), "richtig");
  assert.equal(pruefe("Umwelt", "die Umwelt", "de", false), "richtig");
  assert.equal(pruefe("Influencerin", "der/die Influencer(in)", "de", false), "richtig");
  assert.equal(pruefe("entschuldigen", "sich entschuldigen", "de", false), "richtig");
  assert.equal(pruefe("Hund", "die Umwelt", "de", false), "falsch");
  assert.equal(pruefe("", "die Umwelt", "de", false), "falsch");
});
test("Wochenlimit mit abnehmendem Ertrag", () => {
  assert.equal(spiel.kampfpunkte(100), 100);
  assert.equal(spiel.kampfpunkte(300), 300);
  assert.equal(spiel.kampfpunkte(500), 400);
  assert.equal(spiel.kampfpunkte(800), 500);
  assert.equal(spiel.kampfpunkte(99999), spiel.KAMPF_MAX);
});
test("Streak über Schultage, Wochenende unterbricht nicht", () => {
  const s = spiel.neueSuS("s1", "Axolotl", "1234");
  spiel.gutschreiben(s, 25, new Date("2026-12-10T10:00:00"));   // Do
  spiel.gutschreiben(s, 25, new Date("2026-12-11T10:00:00"));   // Fr
  spiel.gutschreiben(s, 25, new Date("2026-12-14T10:00:00"));   // Mo
  assert.equal(s.streak.tage, 3);
  assert.equal(spiel.streakAktuell(s, new Date("2026-12-15T08:00:00")), 3);  // Di morgens: hält noch
  assert.equal(spiel.streakAktuell(s, new Date("2026-12-16T08:00:00")), 0);  // Mi: Di verpasst
  spiel.gutschreiben(s, 25, new Date("2026-12-16T10:00:00"));
  assert.equal(s.streak.tage, 1);
});

test("Jedes Tier hat einen Fakt und einen Steckbrief", () => {
  const { erstelleInhalte } = require("../server/inhalte.js");
  const i = erstelleInhalte(require("node:path").join(__dirname, "..", "inhalte"), { daten: { eigeneVokabeln: [] } });
  const ohneFakt = i.tiere.filter(t => !i.fakt(t.name)).map(t => t.name);
  const ohneStats = i.tiere.filter(t => !i.stats.get(t.name.toLowerCase())).map(t => t.name);
  assert.deepEqual(ohneFakt, []);
  assert.deepEqual(ohneStats, []);
  assert.equal(new Set(i.tiere.map(t => t.name.toLowerCase())).size, i.tiere.length);   // jeder Name nur einmal
  const oryx = i.stats.get("arabian oryx").find(x => x.id === "status");
  assert.equal(oryx.wert, "Vulnerable (was Extinct in the Wild in 1972)");
  assert.ok(oryx.gefaehrdet);
});

test("Satzbau: gemischte Wörter, richtige Reihenfolge zählt, Quest", () => {
  const path = require("node:path");
  const { erstelleInhalte } = require("../server/inhalte.js");
  const { erstelleRunden } = require("../server/runden.js");
  const inhalte = erstelleInhalte(path.join(__dirname, "..", "inhalte"), { daten: { eigeneVokabeln: [] } });
  const ereignisse = [];
  const runden = erstelleRunden(inhalte, { ereignis: (s, art, e) => { ereignisse.push([art, e]); return []; } });
  const s = spiel.neueSuS("s1", "Dodo", "0000");
  const r = runden.starte(s, "satzbau");
  assert.ok(r.ok);
  assert.equal(r.frage.art, "satzbau");
  assert.ok(r.frage.optionen.length >= 4 && r.frage.optionen.length <= 14);
  assert.equal(JSON.stringify(r.frage).includes("loesung"), false);         // Lösung bleibt am Server
  // falsche Reihenfolge (umgedreht) → falsch, dann Lösung aus der Rückmeldung nehmen
  const a = runden.beantworte(s, r.runde, [...r.frage.optionen].reverse().join(" "));
  assert.ok(a.loesung.satz.length > 0);
  // nächste Frage: Lösung über das Wörterbuch des Satzes nachbauen ist umständlich – direkt prüfen
  const { pruefeFrage } = require("../server/runden.js");
  const f = { art: "satzbau", loesung: "She shared the video with her friends." };
  assert.equal(pruefeFrage(f, "she shared the video with her friends"), "richtig");
  assert.equal(pruefeFrage(f, "she shared the video with friends her"), "falsch");
  assert.ok(ereignisse.some(([art, e]) => art === "antwort" && e.modus === "satzbau"));
  // Daily Quest zählt Satzbau
  const { DAILY } = require("../server/quests.js");
  const q = DAILY.find(x => x.id === "saetze");
  assert.equal(q.wert({ modus: "satzbau", ergebnis: "richtig" }), 1);
});
