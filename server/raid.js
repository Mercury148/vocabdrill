/*
 * VocabDrill – Raid-Bosse (PvE) mit Rollen: Tank, Healer, DPS
 * -----------------------------------------------------------
 * Jede Woche (Montag 0 Uhr) ein neuer Boss. Lebenspunkte: 90 je aktiver SchülerIn (letzte 14 Tage), mindestens 700;
 * werden in der Woche mehr SuS aktiv, wächst er mit.
 * Jede richtige Antwort in jedem Modus erzeugt so viel „Kraft“ wie Kampfpunkte (also mit Wochenlimit). Was die Kraft
 * bewirkt, hängt von der ROLLE ab (Rollen wählen die SuS am Saisonanfang in ihrer Gruppe, saison.js):
 *
 *   DPS     Schaden am Boss. Schwäche des Bosses ×2. Ist die Gruppe angeschlagen (unter 40 Leben) nur halber, bei 0
 *           Leben ein Viertel Schaden. → DPS brauchen Tank und Healer.
 *   Tank    baut den SCHILD der Gruppe auf (max. 60). Rechtschreib-Drill und Grammatik zählen doppelt (Präzision).
 *           Der Schild fängt die Angriffe des Bosses ab. Ist der Schild voll, gehen 50 % als Schaden an den Boss.
 *   Healer  heilt die Gruppe (Leben max. 100). Heil-Runden – Fehlerwörter der ganzen Gruppe – zählen doppelt.
 *           Ist niemand verletzt, gehen 50 % als Schaden an den Boss.
 *   (ohne Rolle oder ohne Gruppe: wie DPS)
 *
 * Der Boss greift an: Dienstag bis Freitag jeden Morgen jede Gruppe mit 20, dazu ein Wutanfall (30 auf alle Gruppen),
 * wenn er unter 50 % und unter 25 % Leben fällt. Zuerst trifft es den Schild, dann das Leben der Gruppe.
 *
 * Zusammenarbeit: Der Boss hat einen SCHILDKERN je Team (3). Ein Team bricht seinen Kern ab 12 % der Lebenspunkte
 * Schaden. Besiegt ist der Boss erst, wenn die Lebenspunkte weg UND alle Kerne gebrochen sind – nur alle Teams
 * gemeinsam schaffen das. Belohnung je Team mit mindestens 5 % Schaden: +6 Energie für die Sektoren, eine Trophäe.
 *
 * Für die Saison-Auszeichnungen zählt je Rolle die erzeugte Kraft (Schaden / Schild / Heilung) – also das Lernen.
 */
"use strict";
const spiel = require("./spiel.js");
const { heute } = require("./speicher.js");

const BOSSE = [
  { id: "falschfreund", name: "Der Falsche Freund", schwaeche: "falsefriend", text: "Spricht fließend Denglisch und flüstert dir „become = bekommen“ ins Ohr." },
  { id: "typotitan", name: "Typo-Titan", schwaeche: "rechtschreibung", text: "Ernährt sich von vertauschten Buchstaben. Jedes richtig geschriebene Wort tut ihm weh." },
  { id: "synonymonster", name: "Das Synonymonster", schwaeche: "synonym", text: "Hat tausend Gesichter, aber nur eine Bedeutung." },
  { id: "grammatron", name: "Grammatron 3000", schwaeche: "grammatik", text: "Ein Roboter aus dem Jahr 1987, der jedes „if I would“ sammelt." },
  { id: "kraken", name: "Der Übersetzungs-Kraken", schwaeche: "uebersetzung", text: "Acht Arme, acht Sprachen, null Ahnung. Übersetzt alles wörtlich." }
];
const HP_PRO_SUS = 90, HP_MIN = 700, KERN_ANTEIL = 0.12, BELOHNUNG_ANTEIL = 0.05, BELOHNUNG_ENERGIE = 6;
const LEBEN_MAX = 100, SCHILD_MAX = 60, ANGRIFF = 20, WUT = 30, WUT_SCHWELLEN = [0.5, 0.25];
const TANK_MODI = ["rechtschreibung", "grammatik"];

function erstelleRaid(speicher, karte, saison) {
  const d = speicher.daten;

  const aktiveSuS = () => { const g = Date.now() - 14 * 86400000; return Object.values(d.sus).filter(s => (s.letzteAktivitaet || 0) >= g).length; };
  const teamsMitSuS = () => Object.values(d.teams).filter(t => Object.values(d.sus).some(s => s.team === t.id));
  const bossInfo = () => BOSSE.find(b => b.id === d.raid.boss) || BOSSE[0];

  function neuerBoss() {
    const w = spiel.isoWoche();
    const boss = BOSSE[+w.slice(-2) % BOSSE.length];
    const alt = d.raid && d.raid.woche ? { woche: d.raid.woche, boss: d.raid.boss, besiegt: d.raid.besiegt || null, schaden: d.raid.gesamt || 0, max: d.raid.max } : null;
    const max = Math.max(HP_MIN, HP_PRO_SUS * aktiveSuS());
    d.raid = { version: 2, woche: w, boss: boss.id, max, gesamt: 0, teams: {}, gruppen: {}, sus: {}, angriffe: [], wut: [],
      besiegt: null, belohnt: [], verlauf: [...(alt ? [alt] : []), ...((d.raid && d.raid.verlauf) || [])].slice(0, 10) };
    speicher.speichern();
    speicher.protokoll(`Raid: ${boss.name} erscheint (${max} Lebenspunkte)`);
  }

  const gruppenStand = gid => {
    const R = d.raid;
    R.gruppen[gid] = R.gruppen[gid] || { leben: LEBEN_MAX, schild: 0, schaden: 0, geblockt: 0, geheilt: 0 };
    return R.gruppen[gid];
  };
  const susStand = sid => { const R = d.raid; R.sus[sid] = R.sus[sid] || { schaden: 0, schild: 0, heilung: 0 }; return R.sus[sid]; };

  // Treffer des Bosses auf eine Gruppe: erst Schild, dann Leben
  function trifft(gid, wucht) {
    const g = gruppenStand(gid);
    const ab = Math.min(g.schild, wucht);
    g.schild -= ab; g.geblockt += ab;
    g.leben = Math.max(0, g.leben - (wucht - ab));
  }
  function alleTreffen(wucht) { for (const g of Object.values(d.gruppen)) if (g.mitglieder.length) trifft(g.id, wucht); }

  // Morgendliche Angriffe Di–Fr bis heute nachholen
  function angriffe() {
    const R = d.raid, jetzt = new Date();
    const montag = new Date(jetzt); montag.setHours(12, 0, 0, 0); montag.setDate(montag.getDate() - ((montag.getDay() + 6) % 7));
    for (let i = 1; i <= 4; i++) {
      const tag = new Date(montag); tag.setDate(montag.getDate() + i);
      const t = heute(tag);
      if (t > heute(jetzt) || R.angriffe.includes(t)) continue;
      R.angriffe.push(t); alleTreffen(ANGRIFF);
    }
  }

  function pruefe() {
    if (!d.raid || d.raid.woche !== spiel.isoWoche() || d.raid.version !== 2) neuerBoss();
    // Werden im Lauf der Woche mehr SuS aktiv, wächst der Boss mit (er wird nie kleiner)
    if (!d.raid.besiegt) d.raid.max = Math.max(d.raid.max, HP_PRO_SUS * aktiveSuS());
    angriffe();
  }

  const lebenFaktor = g => !g ? 1 : g.leben >= 40 ? 1 : g.leben > 0 ? 0.5 : 0.25;

  function kerne() {
    const teams = teamsMitSuS();
    const schwelle = KERN_ANTEIL * d.raid.max;
    return { anzahl: Math.max(1, teams.length), liste: teams.map(t => ({ id: t.id, name: t.name, farbe: t.farbe, schaden: d.raid.teams[t.id] || 0,
      gebrochen: (d.raid.teams[t.id] || 0) >= schwelle })) };
  }

  function schaden(sus, menge) {
    if (menge <= 0) return 0;
    const R = d.raid, n = Math.round(menge);
    const vorher = R.gesamt;
    R.gesamt += n;
    susStand(sus.id).schaden += n;
    if (sus.gruppe && d.gruppen[sus.gruppe]) gruppenStand(sus.gruppe).schaden += n;
    if (sus.team) R.teams[sus.team] = (R.teams[sus.team] || 0) + n;
    // Wutanfälle beim Unterschreiten von 50 % und 25 %
    for (const sch of WUT_SCHWELLEN) {
      const grenze = R.max * (1 - sch);
      if (vorher < grenze && R.gesamt >= grenze && !R.wut.includes(sch)) { R.wut.push(sch); alleTreffen(WUT); speicher.protokoll(`Raid: Wutanfall bei ${sch * 100} %`); }
    }
    const k = kerne();
    if (R.gesamt >= R.max && k.liste.every(x => x.gebrochen)) besiegt();
    return n;
  }

  /**
   * Bei jeder Antwort. kp = gewonnene Kampfpunkte, opt.heilung = Heil-Runde.
   * → { rolle, art: "schaden"|"schild"|"heilung", menge, schaden } für die Rückmeldung
   */
  function treffer(sus, modus, kp, opt = {}) {
    pruefe();
    if (kp <= 0 || d.raid.besiegt) return null;
    const rolle = saison.rolleVon(sus) || "dps";
    const g = sus.gruppe && d.gruppen[sus.gruppe] ? gruppenStand(sus.gruppe) : null;
    const st = susStand(sus.id);
    let art = "schaden", menge = 0, dmg = 0;
    if (rolle === "tank" && g) {
      menge = kp * (TANK_MODI.includes(modus) ? 2 : 1);
      const rein = Math.min(menge, SCHILD_MAX - g.schild);
      g.schild += rein; st.schild += menge; art = "schild";
      dmg = schaden(sus, (menge - rein) * 0.5 * lebenFaktor(g));
    } else if (rolle === "healer" && g) {
      menge = kp * (opt.heilung ? 2 : 1);
      const rein = Math.min(menge, LEBEN_MAX - g.leben);
      g.leben += rein; g.geheilt += rein; st.heilung += menge; art = "heilung";
      dmg = schaden(sus, (menge - rein) * 0.5 * lebenFaktor(g));
    } else {
      menge = kp * (bossInfo().schwaeche === modus ? 2 : 1) * lebenFaktor(g);
      dmg = schaden(sus, menge); menge = dmg;
    }
    saison.statPlus(sus, rolle === "tank" && g ? "tank" : rolle === "healer" && g ? "healer" : "dps", art === "schaden" ? dmg : menge);
    return { rolle, art, menge: Math.round(menge), schaden: dmg };
  }

  function besiegt() {
    const R = d.raid;
    R.besiegt = Date.now();
    for (const [tid, n] of Object.entries(R.teams)) {
      if (!d.teams[tid] || n < BELOHNUNG_ANTEIL * R.max) continue;
      d.teams[tid].trophaeen = (d.teams[tid].trophaeen || 0) + 1;
      karte.bonusGeben(tid, BELOHNUNG_ENERGIE);
      R.belohnt.push(tid);
    }
    speicher.speichern();
    speicher.protokoll(`Raid: ${bossInfo().name} besiegt! Belohnt: ${R.belohnt.map(t => d.teams[t].name).join(", ") || "–"}`);
  }

  function ansicht(sus) {
    pruefe();
    const R = d.raid, b = bossInfo(), k = kerne();
    const meineGruppe = sus && sus.gruppe && d.gruppen[sus.gruppe] ? d.gruppen[sus.gruppe] : null;
    const gruppeBild = g => {
      const st = gruppenStand(g.id);
      return { id: g.id, name: g.name, team: g.team, leben: st.leben, schild: st.schild, schaden: st.schaden, geblockt: st.geblockt, geheilt: st.geheilt,
        mitglieder: g.mitglieder.map(id => d.sus[id]).filter(Boolean).map(m => ({ name: m.name, ich: sus && m.id === sus.id,
          rolle: g.rollen[m.id] || null, deko: saison.deko(m), ...(R.sus[m.id] || { schaden: 0, schild: 0, heilung: 0 }) })) };
    };
    const top = rolle => Object.entries(R.sus).filter(([id]) => d.sus[id]).map(([id, x]) => ({ name: d.sus[id].name, deko: saison.deko(d.sus[id]),
      wert: rolle === "tank" ? x.schild : rolle === "healer" ? x.heilung : x.schaden, rolle: saison.rolleVon(d.sus[id]) || "dps" }))
      .filter(x => x.rolle === rolle && x.wert > 0).sort((a, c) => c.wert - a.wert).slice(0, 5);
    const naechster = (() => { const t = new Date(); for (let i = 1; i <= 7; i++) { const x = new Date(t); x.setDate(t.getDate() + i); if (x.getDay() >= 2 && x.getDay() <= 5) return heute(x); } return null; })();
    return { woche: R.woche, boss: b, max: R.max, schaden: Math.min(R.gesamt, R.max), rest: Math.max(0, R.max - R.gesamt), besiegt: R.besiegt,
      kerne: k, kernSchwelle: Math.ceil(KERN_ANTEIL * R.max), belohnungSchwelle: Math.ceil(BELOHNUNG_ANTEIL * R.max), belohnungEnergie: BELOHNUNG_ENERGIE,
      werte: { lebenMax: LEBEN_MAX, schildMax: SCHILD_MAX, angriff: ANGRIFF, wut: WUT, naechsterAngriff: naechster, wutOffen: WUT_SCHWELLEN.filter(x => !R.wut.includes(x)) },
      meineGruppe: meineGruppe ? gruppeBild(meineGruppe) : null, meineRolle: sus ? saison.rolleVon(sus) : null,
      gruppen: Object.values(d.gruppen).filter(g => g.mitglieder.length).map(gruppeBild).sort((a, c) => c.schaden - a.schaden),
      top: { dps: top("dps"), tank: top("tank"), healer: top("healer") },
      verlauf: (R.verlauf || []).slice(0, 5).map(v => ({ ...v, name: (BOSSE.find(x => x.id === v.boss) || {}).name })) };
  }

  return { treffer, ansicht, pruefe };
}

module.exports = { erstelleRaid, BOSSE };
