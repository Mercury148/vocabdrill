/*
 * VocabDrill – Raid-Bosse (PvE): die ganze Klasse gegen einen Boss pro Woche
 * --------------------------------------------------------------------------
 * - Jede Woche (Montag 0 Uhr) erscheint ein neuer Boss. Lebenspunkte richten sich nach der Zahl aktiver SuS
 *   (120 je aktiver SchülerIn der letzten 14 Tage, mindestens 900).
 * - Schaden machen ALLE Lernrunden: jede richtige Antwort trifft mit ihren Kampfpunkten (also mit Wochenlimit).
 *   Jeder Boss hat eine Schwäche: Treffer im passenden Modus zählen doppelt.
 * - Zusammenarbeit ist Pflicht: Der Boss hat SCHILDKERNE (so viele wie gewertete Gruppen, höchstens 3). Einen Kern
 *   bricht eine Gruppe, die mindestens 12 % der Lebenspunkte als Schaden gemacht hat. Erst wenn alle Kerne gebrochen
 *   sind UND die Lebenspunkte auf 0 sind, ist der Boss besiegt. Eine Gruppe allein schafft das nie.
 * - Belohnung für jede Gruppe mit mindestens 5 % Schaden: +4 Energie für die Sektoren in dieser Woche und eine Trophäe.
 */
"use strict";
const spiel = require("./spiel.js");

const BOSSE = [
  { id: "falschfreund", name: "Der Falsche Freund", schwaeche: "falsefriend", text: "Spricht fließend Denglisch und flüstert dir „become = bekommen“ ins Ohr." },
  { id: "typotitan", name: "Typo-Titan", schwaeche: "rechtschreibung", text: "Ernährt sich von vertauschten Buchstaben. Jedes richtig geschriebene Wort tut ihm weh." },
  { id: "synonymonster", name: "Das Synonymonster", schwaeche: "synonym", text: "Hat tausend Gesichter, aber nur eine Bedeutung." },
  { id: "grammatron", name: "Grammatron 3000", schwaeche: "grammatik", text: "Ein Roboter aus dem Jahr 1987, der jedes „if I would“ sammelt." },
  { id: "kraken", name: "Der Übersetzungs-Kraken", schwaeche: "uebersetzung", text: "Acht Arme, acht Sprachen, null Ahnung. Übersetzt alles wörtlich." }
];
const HP_PRO_SUS = 120, HP_MIN = 900, KERN_ANTEIL = 0.12, BELOHNUNG_ANTEIL = 0.05, BELOHNUNG_ENERGIE = 4, KERNE_MAX = 3;

function erstelleRaid(speicher, karte) {
  const d = speicher.daten;

  function aktiveSuS() {
    const grenze = Date.now() - 14 * 86400000;
    return Object.values(d.sus).filter(s => (s.letzteAktivitaet || 0) >= grenze).length;
  }
  const gewerteteGruppen = () => Object.values(d.gruppen).filter(g => g.mitglieder.length >= 2);

  function neuerBoss() {
    const w = spiel.isoWoche();
    const nr = +w.slice(-2);
    const boss = BOSSE[nr % BOSSE.length];
    const alt = d.raid && d.raid.woche ? { woche: d.raid.woche, boss: d.raid.boss, besiegt: d.raid.besiegt || null, schaden: d.raid.gesamt || 0, max: d.raid.max } : null;
    const max = Math.max(HP_MIN, HP_PRO_SUS * aktiveSuS());
    d.raid = { woche: w, boss: boss.id, max, gesamt: 0, gruppen: {}, sus: {}, besiegt: null, belohnt: [],
      verlauf: [...(alt ? [alt] : []), ...((d.raid && d.raid.verlauf) || [])].slice(0, 10) };
    speicher.speichern();
    speicher.protokoll(`Raid: ${boss.name} erscheint (${max} Lebenspunkte)`);
  }
  function pruefe() { if (!d.raid || d.raid.woche !== spiel.isoWoche()) neuerBoss(); }

  const bossInfo = () => BOSSE.find(b => b.id === d.raid.boss) || BOSSE[0];
  function kerne() {
    const anzahl = Math.max(1, Math.min(KERNE_MAX, gewerteteGruppen().length));
    const gebrochen = Object.entries(d.raid.gruppen).filter(([gid, n]) => d.gruppen[gid] && n >= KERN_ANTEIL * d.raid.max)
      .sort((a, b) => b[1] - a[1]).slice(0, anzahl).map(([gid]) => gid);
    return { anzahl, gebrochen };
  }

  // Wird bei jeder Antwort aufgerufen; kp = tatsächlich gewonnene Kampfpunkte dieser Antwort
  function treffer(sus, modus, kp) {
    pruefe();
    if (kp <= 0 || d.raid.besiegt) return 0;
    const schaden = Math.round(kp * (bossInfo().schwaeche === modus ? 2 : 1));
    const R = d.raid;
    R.gesamt += schaden;
    R.sus[sus.id] = (R.sus[sus.id] || 0) + schaden;
    if (sus.gruppe && d.gruppen[sus.gruppe]) R.gruppen[sus.gruppe] = (R.gruppen[sus.gruppe] || 0) + schaden;
    const k = kerne();
    if (R.gesamt >= R.max && k.gebrochen.length >= k.anzahl) besiegt();
    return schaden;
  }

  function besiegt() {
    const R = d.raid;
    R.besiegt = Date.now();
    for (const [gid, n] of Object.entries(R.gruppen)) {
      const g = d.gruppen[gid];
      if (!g || n < BELOHNUNG_ANTEIL * R.max) continue;
      g.trophaeen = (g.trophaeen || 0) + 1;
      karte.bonusGeben(gid, BELOHNUNG_ENERGIE);
      R.belohnt.push(gid);
    }
    speicher.speichern();
    speicher.protokoll(`Raid: ${bossInfo().name} besiegt! Belohnt: ${R.belohnt.map(g => d.gruppen[g].name).join(", ") || "–"}`);
  }

  function ansicht(sus) {
    pruefe();
    const R = d.raid, b = bossInfo(), k = kerne();
    const gruppen = Object.entries(R.gruppen).filter(([gid]) => d.gruppen[gid])
      .map(([gid, n]) => ({ id: gid, name: d.gruppen[gid].name, schaden: n, kern: k.gebrochen.includes(gid),
        belohnung: n >= BELOHNUNG_ANTEIL * R.max }))
      .sort((a, b2) => b2.schaden - a.schaden);
    const top = Object.entries(R.sus).filter(([id]) => d.sus[id]).sort((a, c) => c[1] - a[1]).slice(0, 10)
      .map(([id, n]) => ({ name: d.sus[id].name, schaden: n }));
    return { woche: R.woche, boss: b, max: R.max, schaden: Math.min(R.gesamt, R.max), rest: Math.max(0, R.max - R.gesamt),
      kerne: { anzahl: k.anzahl, gebrochen: k.gebrochen.map(gid => d.gruppen[gid].name) },
      kernSchwelle: Math.ceil(KERN_ANTEIL * R.max), belohnungSchwelle: Math.ceil(BELOHNUNG_ANTEIL * R.max), belohnungEnergie: BELOHNUNG_ENERGIE,
      besiegt: R.besiegt, gruppen, top, meinSchaden: sus ? R.sus[sus.id] || 0 : null, meineGruppe: sus ? sus.gruppe : null,
      verlauf: (R.verlauf || []).slice(0, 5).map(v => ({ ...v, name: (BOSSE.find(x => x.id === v.boss) || {}).name })) };
  }

  pruefe();
  return { treffer, ansicht, pruefe };
}

module.exports = { erstelleRaid, BOSSE };
