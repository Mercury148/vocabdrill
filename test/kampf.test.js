"use strict";
const test = require("node:test");
const assert = require("node:assert");
const spiel = require("../server/spiel.js");
const { erstelleKarte } = require("../server/karte.js");
const { erstelleRaid, TAKT, DAUER, KOSTEN } = require("../server/raid.js");
const { erstelleSaison, saisonVon } = require("../server/saison.js");
const { erstelleQuests, dailyHeute } = require("../server/quests.js");
const { pruefeFrage } = require("../server/runden.js");

// Eine kleine Klasse: n SuS, alle mit 300 XP in dieser Woche
function welt(n = 15) {
  const daten = { sus: {}, gruppen: {}, karte: {}, raid: {}, teams: {}, saison: {}, saisonArchiv: [] };
  const speicher = { daten, speichern() {}, protokoll() {} };
  for (let i = 0; i < n; i++) {
    const s = spiel.neueSuS("s" + i, "Tier" + i, "0000");
    s.letzteAktivitaet = Date.now(); s.wochen[spiel.isoWoche()] = 300; s.xp = i * 10;
    daten.sus[s.id] = s;
  }
  const haken = {}, karteHaken = {};
  const saison = erstelleSaison(speicher, haken);
  const karte = erstelleKarte(speicher, { themen: () => ["Environment", "Work", "Media"] }, karteHaken);
  haken.neueSaison = () => karte.neueSaison(); haken.siegerTeam = () => karte.siegerTeam();
  saison.pruefe();
  const quests = erstelleQuests(speicher, { matrix: karte.matrix, rolleVon: saison.rolleVon });
  karteHaken.energie = quests;
  // Aufgaben-Attrappe für den Raid: Antwort „ok“ ist richtig
  const runden = { aufgabe: (modus) => ({ art: "auswahl", frage: "?", optionen: ["ok", "nein"], loesung: "ok", modus }),
    pruefeFrage, oeffentlich: f => ({ art: f.art, frage: f.frage, optionen: f.optionen }), loesungFuer: () => ({}), statistik() {} };
  const raid = erstelleRaid(speicher, { saison, karte, runden, quests });
  karteHaken.angriffsBonus = raid.angriffsBonus;
  return { daten, speicher, saison, karte, raid, quests };
}
const abstand = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
const nachbar = (daten, tid) => { const b = daten.karte.sektoren.find(s => s.basis === tid); return daten.karte.sektoren.find(s => !s.basis && !s.spezial && abstand(s, b) === 1); };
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

test("Sektoren: Teams, nur angrenzend, Einsatz kostet Energie", () => {
  const { daten, karte } = welt(30);
  assert.equal(daten.karte.sektoren.filter(s => s.basis).length, 3);
  const s = ausTeam(daten, "t1");
  const mitte = daten.karte.sektoren.find(x => x.q === 0 && x.r === 0);
  assert.equal(karte.einsatzPruefen(s, mitte.id).ok, false);
  const nah = nachbar(daten, "t1");
  s.energie = 0;
  assert.equal(karte.einsatzPruefen(s, nah.id).ok, false);           // ohne Energie kein Einsatz
  s.energie = 35;
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 6, 4).ok, false);
  assert.equal(s.energie, 35);                                       // gescheitert kostet nichts
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 10, 0).menge, 15);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 8, 2).menge, 10);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 8, 2).menge, 10);
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 8, 2).ok, false);  // Energie alle
  assert.equal(s.energie, 5);
  assert.equal(daten.karte.einsatz[nah.id].t1, 35);
});

test("Spezialfelder liegen gleich verteilt, Energiematrix wächst mit dem Netz", () => {
  const { daten, karte } = welt(15);
  const sp = a => daten.karte.sektoren.filter(s => s.spezial === a).length;
  assert.deepEqual([sp("reaktor"), sp("bollwerk"), sp("stoersender")], [1, 3, 3]);
  assert.equal(karte.matrixTeam("t1").faktor, 1);                    // nur die Basis
  const basis = daten.karte.sektoren.find(s => s.basis === "t1");
  const ring = daten.karte.sektoren.filter(s => !s.basis && abstand(s, basis) === 1);
  for (const s of ring) s.besitzer = "t1";
  assert.equal(karte.matrixTeam("t1").netz, 1 + ring.length);
  assert.equal(karte.matrixTeam("t1").faktor, 1 + 0.05 * ring.length);
  // getrennter Sektor zählt nicht zum größten Netz
  daten.karte.sektoren.find(s => s.q === 0 && s.r === 2).besitzer = "t1";
  assert.equal(karte.matrixTeam("t1").netz, 1 + ring.length);
});

test("Quests: 3 Daily pro Tag, Belohnung mal Energiematrix", () => {
  const { daten, quests, karte } = welt(15);
  const s = ausTeam(daten, "t1");
  const heute = dailyHeute();
  assert.equal(heute.length, 3);
  assert.equal(new Set(heute.map(q => q.id)).size, 3);
  const a = quests.ansicht(s);
  assert.equal(a.daily.length, 3); assert.equal(a.energie, 0);
  // „runden“-Quests und Antwort-Quests mit vielen Ereignissen erfüllen
  let fertig = [];
  for (let i = 0; i < 30; i++) for (const m of ["uebersetzung", "rechtschreibung", "synonym", "falsefriend", "grammatik"])
    fertig.push(...quests.ereignis(s, "antwort", { modus: m, ergebnis: "richtig", combo: i + 1 }));
  for (let i = 0; i < 3; i++) fertig.push(...quests.ereignis(s, "runde", { modus: "synonym", richtig: 10, fehler: 0 }));
  assert.equal(fertig.filter(f => f.art === "daily").length, 3);
  assert.equal(s.energie, 45);
  // nichts doppelt
  assert.equal(quests.ereignis(s, "runde", { richtig: 10, fehler: 0 }).filter(f => f.art === "daily").length, 0);
  // Energiematrix: Basis + 3 Nachbarn = Netz aus 4 → +15 % → 17 statt 15
  const basis = daten.karte.sektoren.find(x => x.basis === "t1");
  daten.karte.sektoren.filter(x => !x.basis && abstand(x, basis) === 1).forEach(x => { x.besitzer = "t1"; });
  assert.equal(karte.matrix(s).faktor, 1.15);
  assert.equal(quests.ansicht(s).daily[0].energie, 17);
});

test("Auswertung: Eroberung, Verteidigung, Schild, Störsender, Bollwerk", () => {
  const { daten, karte } = welt(15);
  const nah = nachbar(daten, "t1");
  const neu = () => { daten.karte.woche = "2000-W01"; karte.pruefe(); };
  daten.karte.einsatz[nah.id] = { t1: 20 }; neu();
  assert.equal(nah.besitzer, "t1");
  daten.karte.einsatz[nah.id] = { t1: 10, t2: 16 }; neu();          // 10·1,2+5 = 17 > 16
  assert.equal(nah.besitzer, "t1");
  daten.karte.einsatz[nah.id] = { t2: 40 }; daten.karte.schilde[nah.id] = "t1"; neu();
  assert.equal(nah.besitzer, "t1");
  // Störsender: t2 hält einen und stört nah → keine Verteidigung
  daten.karte.sektoren.find(s => s.spezial === "stoersender").besitzer = "t2";
  daten.karte.einsatz[nah.id] = { t1: 10, t2: 11 };
  assert.ok(karte.stoeren(ausTeam(daten, "t2"), nah.id).ok);
  assert.equal(karte.stoeren(ausTeam(daten, "t2"), nah.id).ok, false);
  neu();
  assert.equal(nah.besitzer, "t2");
  // Bollwerk: Ecke und Nachbarn verteidigen mit ×1,5
  const bw = daten.karte.sektoren.find(s => s.spezial === "bollwerk"); bw.besitzer = "t3";
  daten.karte.einsatz[bw.id] = { t3: 10, t1: 19 }; neu();           // 10·1,5+5 = 20 > 19
  assert.equal(bw.besitzer, "t3");
  assert.ok(karte.siegerTeam());
});

// Raid-Hilfen: Uhr verstellen, um den Kampf vorzuspulen
function mitUhr(f) {
  const echt = Date.now; let jetzt = echt();
  Date.now = () => jetzt;
  try { return f(ms => { jetzt += ms; }); } finally { Date.now = echt; }
}
function gruppeMitRollen(daten, saison) {
  const g = Object.values(daten.gruppen).find(x => x.mitglieder.length >= 4);
  const [t, h, ...dps] = g.mitglieder.map(id => daten.sus[id]);
  saison.rolleWaehlen(t, "tank"); saison.rolleWaehlen(h, "healer"); for (const x of dps) saison.rolleWaehlen(x, "dps");
  for (const x of [t, h, ...dps]) x.energie = 100;
  return { g, t, h, dps };
}

test("Raid: Kampf kostet Energie, Boss nimmt nur im Kampf Schaden", () => {
  const { daten, saison, raid } = welt(15);
  const { g, t, h, dps } = gruppeMitRollen(daten, saison);
  const boss = () => daten.raid.teams[g.team];
  // Lernen allein macht keinen Schaden
  assert.equal(raid.ansicht(t).meinTeam.schaden, 0);
  assert.ok(boss().max >= 15000);
  const kid = raid.beitreten(t).kampf;
  for (const x of [h, ...dps]) assert.equal(raid.beitreten(x).kampf, kid);
  dps[0].energie = 5;                                               // zu wenig Energie → bleibt draußen
  const st = raid.starten(t, kid);
  assert.ok(st.ok); assert.deepEqual(st.draussen, [dps[0].name]);
  assert.equal(t.energie, 100 - KOSTEN);
  const r = raid.antwort(dps[1], kid, "ok");
  assert.ok(r.ok); assert.equal(boss().schaden, 100);
  raid.antwort(dps[1], kid, "ok");
  assert.equal(boss().schaden, 210);                                // Combo ×1,1
  raid.antwort(dps[1], kid, "nein");
  assert.equal(boss().schaden, 210);
});

test("Raid: Tank-Spott schützt die DPS, sonst trifft der Boss die DPS; Healer heilt", () => mitUhr(vor => {
  const { daten, saison, raid } = welt(15);
  const { t, h, dps } = gruppeMitRollen(daten, saison);
  const kid = raid.beitreten(t).kampf;
  for (const x of [h, ...dps]) raid.beitreten(x);
  raid.starten(t, kid);
  const tn = name => raid.kampfZustand(t, kid).zustand.tn.find(x => x.name === name);
  raid.antwort(t, kid, "ok");                                       // Spott für Schlag 1
  vor(TAKT);
  raid.kampfZustand(t, kid);
  assert.equal(tn(t.name).leben, 160 - 14);
  assert.equal(tn(dps[0].name).leben, 100);
  vor(TAKT);                                                        // Schlag 2 ohne Spott → DPS
  assert.equal(tn(dps[0].name).leben, 100 - 26);
  assert.equal(tn(t.name).leben, 160 - 14);
  // Healer: Gruppenheilung für die DPS
  assert.ok(raid.heilungWaehlen(h, kid, "gruppe").ok);
  raid.antwort(h, kid, "ok");
  assert.equal(tn(dps[0].name).leben, 100 - 4);
  // Einzelheilung für den Tank
  raid.heilungWaehlen(h, kid, "einzel"); raid.antwort(h, kid, "ok");
  assert.equal(tn(t.name).leben, 160);
  assert.ok(daten.raid.sus[h.id].heilung > 0);
  assert.ok(t.saisonStat[daten.saison.id].tank > 0);
  vor(DAUER);
  assert.equal(raid.kampfZustand(t, kid).zustand.status, "ende");
}));

test("Raid: Angriffe pro Gruppe begrenzt, Finishing Touch und Erstbesieger-Bonus", () => mitUhr(vor => {
  const { daten, saison, raid, karte } = welt(15);
  const { g, t, dps } = gruppeMitRollen(daten, saison);
  t.energie = 400;
  for (let i = 0; i < 2; i++) { const k = raid.beitreten(t).kampf; raid.starten(t, k); vor(DAUER + 1000); raid.kampfZustand(t, k); }
  assert.equal(raid.beitreten(t).ok, false);                        // höchstens 2 am Tag
  // nächster Tag (Tageszähler leeren), Boss fast tot → letzter Treffer
  daten.raid.gruppen[g.id].tage = {};
  daten.raid.teams[g.team].schaden = daten.raid.teams[g.team].max - 50;
  const kid = raid.beitreten(dps[0]).kampf; raid.starten(dps[0], kid);
  raid.antwort(dps[0], kid, "ok");
  const T = daten.raid.teams[g.team];
  assert.ok(T.besiegt); assert.equal(T.finisher, g.id);
  assert.equal(daten.raid.ersterKill, g.team);
  assert.ok(raid.angriffsBonus(g.team));
  assert.ok(g.mitglieder.every(id => daten.sus[id].erfolge.some(e => e.titel === "Gnadenstoß")));
  // Bonus auf Sektor-Angriffe: 10 · 1,25 = 13
  const nah = nachbar(daten, g.team); const s = daten.sus[g.mitglieder[0]]; s.energie = 50;
  assert.equal(karte.einsatzAbschliessen(s, nah.id, 8, 2).menge, 13);
}));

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
