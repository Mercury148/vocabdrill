"use strict";
const test = require("node:test");
const assert = require("node:assert");
const spiel = require("../server/spiel.js");
const { erstelleKarte } = require("../server/karte.js");
const { erstelleRaid } = require("../server/raid.js");

function welt(gruppenAnzahl = 3) {
  const daten = { sus: {}, gruppen: {}, karte: {}, raid: {} };
  const speicher = { daten, speichern() {}, protokoll() {} };
  const inhalte = { themen: () => ["Environment", "Work", "Media"] };
  const karte = erstelleKarte(speicher, inhalte);
  for (let i = 0; i < gruppenAnzahl; i++) {
    const g = { id: "g" + i, name: "G" + i, mitglieder: [] };
    for (let j = 0; j < 2; j++) {
      const s = spiel.neueSuS(`s${i}${j}`, `Tier${i}${j}`, "0000");
      s.gruppe = g.id; s.letzteAktivitaet = Date.now();
      s.wochen[spiel.isoWoche()] = 300;   // 300 KP → 12 Energie pro Gruppe
      daten.sus[s.id] = s; g.mitglieder.push(s.id);
    }
    daten.gruppen[g.id] = g; karte.basisVergeben(g);
  }
  return { daten, karte, speicher };
}
const nachbarVon = (karte, daten, gid) => {
  const basis = daten.karte.sektoren.find(s => s.basis === gid);
  return daten.karte.sektoren.find(s => !s.basis && (Math.abs(s.q - basis.q) + Math.abs(s.r - basis.r) + Math.abs(s.q + s.r - basis.q - basis.r)) / 2 === 1);
};

test("Karte: 37 Sektoren, Basen am Rand und verteilt", () => {
  const { daten } = welt(3);
  assert.equal(daten.karte.sektoren.length, 37);
  const basen = daten.karte.sektoren.filter(s => s.basis);
  assert.equal(basen.length, 3);
});

test("Einsatz: nur angrenzend, nur ab 7 richtig, Budget begrenzt", () => {
  const { daten, karte } = welt(2);
  const s = daten.sus.s00;
  const fern = daten.karte.sektoren.find(x => x.q === 0 && x.r === 0);
  assert.equal(karte.einsatzPruefen(s, fern.id).ok, false);
  const nah = nachbarVon(karte, daten, "g0");
  assert.equal(karte.einsatzPruefen(s, nah.id).ok, true);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 6, 4).ok, false);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 10, 0).menge, 3);
  for (let i = 0; i < 10; i++) karte.einsatzAbschliessen(s, nah.id, 8, 2);
  assert.equal(daten.karte.einsatz[nah.id].g0, 12);        // Budget 300/25 = 12
  assert.equal(karte.einsatzPruefen(s, nah.id).ok, false);
});

test("Auswertung: Eroberung, Verteidigungsbonus, Schild", () => {
  const { daten, karte } = welt(2);
  const nah = nachbarVon(karte, daten, "g0");
  daten.karte.einsatz[nah.id] = { g0: 4 };
  daten.karte.woche = "2000-W01"; karte.pruefe();                 // Wochenwechsel simulieren
  assert.equal(nah.besitzer, "g0");
  // Angriff mit 5 gegen Verteidigung 3·1,2+1 = 4,6 → erobert; 4 gegen 2·1,2+1 = 3,4 ebenfalls; 3 gegen 3·1,2+1 nicht
  daten.karte.einsatz[nah.id] = { g0: 3, g1: 4 };
  daten.karte.woche = "2000-W01"; karte.pruefe();
  assert.equal(nah.besitzer, "g0");
  daten.karte.einsatz[nah.id] = { g1: 9 }; daten.karte.schilde[nah.id] = "g0";
  daten.karte.woche = "2000-W01"; karte.pruefe();
  assert.equal(nah.besitzer, "g0");
  daten.karte.einsatz[nah.id] = { g1: 9 };
  daten.karte.woche = "2000-W01"; karte.pruefe();
  assert.equal(nah.besitzer, "g1");
});

test("Raid: eine Gruppe allein besiegt den Boss nie", () => {
  const { daten, karte, speicher } = welt(3);
  const raid = erstelleRaid(speicher, karte);
  const max = daten.raid.max;
  for (let i = 0; i < 400; i++) raid.treffer(daten.sus.s00, "x", 10);
  assert.ok(daten.raid.gesamt >= max);
  assert.equal(daten.raid.besiegt, null);                 // Schildkerne halten
  for (let i = 0; i < 100; i++) { raid.treffer(daten.sus.s10, "x", 10); raid.treffer(daten.sus.s20, "x", 10); }
  assert.ok(daten.raid.besiegt);
  assert.deepEqual(daten.raid.belohnt.sort(), ["g0", "g1", "g2"]);
  assert.equal(daten.karte.bonus.g1, 4);
});
