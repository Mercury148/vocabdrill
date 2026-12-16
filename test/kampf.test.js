"use strict";
const test = require("node:test");
const assert = require("node:assert");
const spiel = require("../server/spiel.js");
const { erstelleKarte } = require("../server/karte.js");
const { erstelleRaid } = require("../server/raid.js");
const { erstelleSaison, saisonVon } = require("../server/saison.js");

// Eine kleine Klasse: n SuS, alle mit 300 XP in dieser Woche
function welt(n = 15) {
  const daten = { sus: {}, gruppen: {}, karte: {}, raid: {}, teams: {}, saison: {}, saisonArchiv: [] };
  const speicher = { daten, speichern() {}, protokoll() {} };
  for (let i = 0; i < n; i++) {
    const s = spiel.neueSuS("s" + i, "Tier" + i, "0000");
    s.letzteAktivitaet = Date.now(); s.wochen[spiel.isoWoche()] = 300; s.xp = i * 10;
    daten.sus[s.id] = s;
  }
  const haken = {};
  const saison = erstelleSaison(speicher, haken);
  const karte = erstelleKarte(speicher, { themen: () => ["Environment", "Work", "Media"] });
  haken.neueSaison = () => karte.neueSaison(); haken.siegerTeam = () => karte.siegerTeam();
  saison.pruefe();
  const raid = erstelleRaid(speicher, karte, saison);
  return { daten, speicher, saison, karte, raid };
}
const abstand = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
const nachbar = (daten, tid) => { const b = daten.karte.sektoren.find(s => s.basis === tid); return daten.karte.sektoren.find(s => !s.basis && abstand(s, b) === 1); };
const ausTeam = (daten, tid) => Object.values(daten.sus).find(s => s.team === tid);

test("Saison = Schulhalbjahr", () => {
  assert.equal(saisonVon(new Date("2026-12-16")).id, "2026/27-1");
  assert.equal(saisonVon(new Date("2027-01-31")).id, "2026/27-1");
  assert.equal(saisonVon(new Date("2027-02-01")).id, "2026/27-2");
  assert.equal(saisonVon(new Date("2027-08-01")).id, "2027/28-1");
});

test("Einteilung: 3 Teams, Gruppen höchstens 5, ausgeglichen", () => {
  const { daten } = welt(28);
  const proTeam = ["t1", "t2", "t3"].map(t => Object.values(daten.sus).filter(s => s.team === t).length);
  assert.ok(Math.max(...proTeam) - Math.min(...proTeam) <= 1, String(proTeam));
  for (const g of Object.values(daten.gruppen)) assert.ok(g.mitglieder.length <= 5 && g.mitglieder.length >= 3, g.name + " " + g.mitglieder.length);
  assert.ok(Object.values(daten.sus).every(s => daten.gruppen[s.gruppe].mitglieder.includes(s.id)));
});

test("Neue SchülerIn kommt ins kleinste Team", () => {
  const { daten, saison } = welt(7);
  const s = spiel.neueSuS("neu", "Neu", "0000"); daten.sus.neu = s;
  saison.zuteilen(s);
  const n = t => Object.values(daten.sus).filter(x => x.team === t).length;
  assert.ok(Math.max(n("t1"), n("t2"), n("t3")) - Math.min(n("t1"), n("t2"), n("t3")) <= 1);
});

test("Rollen: 1 Tank, 1 Healer, Rest DPS; gilt die ganze Saison", () => {
  const { daten, saison } = welt(15);
  const g = Object.values(daten.gruppen).find(x => x.mitglieder.length === 5);
  const [a, b, c, d2, e] = g.mitglieder.map(id => daten.sus[id]);
  assert.ok(saison.rolleWaehlen(a, "tank").ok);
  assert.equal(saison.rolleWaehlen(b, "tank").ok, false);
  assert.equal(saison.rolleWaehlen(a, "dps").ok, false);
  assert.ok(saison.rolleWaehlen(b, "healer").ok);
  for (const s of [c, d2, e]) assert.ok(saison.rolleWaehlen(s, "dps").ok);
});

test("Sektoren: Teams, nur angrenzend, Budget aus allen Gruppen des Teams", () => {
  const { daten, karte } = welt(30);
  assert.equal(daten.karte.sektoren.filter(s => s.basis).length, 3);
  const s = ausTeam(daten, "t1");
  const mitte = daten.karte.sektoren.find(x => x.q === 0 && x.r === 0);
  assert.equal(karte.einsatzPruefen(s, mitte.id).ok, false);
  const nah = nachbar(daten, "t1");
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 6, 4).ok, false);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 10, 0).menge, 3);
  for (let i = 0; i < 30; i++) karte.einsatzAbschliessen(s, nah.id, 8, 2);
  assert.equal(daten.karte.einsatz[nah.id].t1, 24);      // 2 Gruppen × 300/25 = 24
});

test("Auswertung: Eroberung, Verteidigungsbonus, Schild", () => {
  const { daten, karte } = welt(15);
  const nah = nachbar(daten, "t1");
  const neu = () => { daten.karte.woche = "2000-W01"; karte.pruefe(); };
  daten.karte.einsatz[nah.id] = { t1: 4 }; neu();
  assert.equal(nah.besitzer, "t1");
  daten.karte.einsatz[nah.id] = { t1: 3, t2: 4 }; neu();          // 3·1,2+1 = 4,6 > 4
  assert.equal(nah.besitzer, "t1");
  daten.karte.einsatz[nah.id] = { t2: 9 }; daten.karte.schilde[nah.id] = "t1"; neu();
  assert.equal(nah.besitzer, "t1");
  daten.karte.einsatz[nah.id] = { t2: 9 }; neu();
  assert.equal(nah.besitzer, "t2");
  assert.equal(karte.siegerTeam(), "t2");
});

test("Raid-Rollen: Tank baut Schild, Healer heilt, DPS macht Schaden", () => {
  const { daten, saison, raid } = welt(15);
  const g = Object.values(daten.gruppen)[0];
  const [t, h, d1] = g.mitglieder.map(id => daten.sus[id]);
  saison.rolleWaehlen(t, "tank"); saison.rolleWaehlen(h, "healer"); saison.rolleWaehlen(d1, "dps");
  const st = () => daten.raid.gruppen[g.id];
  assert.equal(raid.treffer(t, "rechtschreibung", 10).art, "schild");
  assert.equal(st().schild, 20);                                   // Rechtschreibung ×2
  st().leben = 50;
  const heil = raid.treffer(h, "uebersetzung", 10, { heilung: true });
  assert.equal(heil.art, "heilung"); assert.equal(st().leben, 70);
  const x = raid.treffer(d1, daten.raid.boss === "kraken" ? "synonym" : "uebersetzung", 10);
  assert.equal(x.art, "schaden"); assert.equal(x.schaden, 10);
  st().leben = 20;                                                 // angeschlagen → halber Schaden
  assert.equal(raid.treffer(d1, "synonym", 10).schaden, daten.raid.boss === "synonymonster" ? 10 : 5);
  // Volle Leben/Schild: Überschuss geht halb als Schaden an den Boss
  st().leben = 100; st().schild = 60;
  assert.equal(raid.treffer(h, "uebersetzung", 10).schaden, 5);
  assert.equal(raid.treffer(t, "uebersetzung", 10).schaden, 5);
  assert.ok(t.saisonStat[daten.saison.id].tank >= 30);
});

test("Raid: nur alle Teams zusammen besiegen den Boss", () => {
  const { daten, raid } = welt(15);
  const a = ausTeam(daten, "t1"), b = ausTeam(daten, "t2"), c = ausTeam(daten, "t3");
  for (let i = 0; i < 300; i++) raid.treffer(a, "x", 10);
  assert.ok(daten.raid.gesamt >= daten.raid.max);
  assert.equal(daten.raid.besiegt, null);
  for (let i = 0; i < 100; i++) { raid.treffer(b, "x", 10); raid.treffer(c, "x", 10); }
  assert.ok(daten.raid.besiegt);
  assert.deepEqual(daten.raid.belohnt.sort(), ["t1", "t2", "t3"]);
  assert.equal(daten.karte.bonus.t2, 6);
});

test("Saisonende: Auszeichnungen je Rolle, Titel, neue Einteilung", () => {
  const { daten, saison } = welt(15);
  const alle = Object.values(daten.sus);
  alle.forEach((s, i) => saison.statPlus(s, ["tank", "healer", "dps"][i % 3], 100 + i));
  const alt = daten.saison.id;
  daten.saison.id = "1999/00-1"; daten.saison.titel = "1999/00 · 1. Halbjahr";
  for (const s of alle) s.saisonStat = { "1999/00-1": s.saisonStat[alt] };
  saison.pruefe();
  assert.equal(daten.saison.id, saisonVon().id);
  const gold = alle.filter(s => (s.erfolge || []).some(e => e.platz === 1));
  assert.equal(gold.length, 3);
  for (const s of gold) assert.equal(saison.deko(s).rahmen, "gold");
  assert.ok(daten.saisonArchiv[0].vergeben.length === 9);
  assert.ok(Object.values(daten.gruppen).every(g => Object.keys(g.rollen).length === 0));
});
