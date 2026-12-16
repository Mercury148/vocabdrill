/*
 * VocabDrill – Game-ification: XP, Level, Streaks, Wochenlimit, Powerups, Highscores
 * -----------------------------------------------------------------------------------
 * Zwei Punktekonten:
 *   XP           unbegrenzt, für Level und persönliche Bestenlisten. Wer mehr lernt, steigt höher.
 *   Kampfpunkte  pro Woche gedeckelt (abnehmender Ertrag, siehe kampfpunkte()). Nur sie zählen für Gruppen und den
 *                Gruppenkampf – so bleibt das Feld ausgeglichen, Fleiß lohnt sich aber trotzdem.
 * Woche = ISO-Kalenderwoche, Wechsel Montag 0 Uhr (Ortszeit des Rechners).
 */
"use strict";
const { heute } = require("./speicher.js");

// Punkte je richtiger Antwort
const PUNKTE = { rechtschreibung: 10, uebersetzung: 8, uebersetzungFast: 5, synonym: 6, falsefriend: 12, grammatik: 8, bedeutung: 5, satzbau: 10 };
const TAGESZIEL = 20;   // so viele XP an einem Schultag halten den Streak

// Wochenlimit: die ersten 300 XP zählen voll, die nächsten 300 halb, die nächsten 400 zu einem Viertel → max. 550
const STUFEN = [{ bis: 300, faktor: 1 }, { bis: 600, faktor: 0.5 }, { bis: 1000, faktor: 0.25 }];
const KAMPF_MAX = 550;

// Powerups: werden mit Lernen in der laufenden Woche freigeschaltet (je eins pro Woche). Was sie im Gruppenkampf
// bewirken, hängt vom gewählten Kampfmodus ab (KONZEPT-GRUPPENKAMPF.md).
const POWERUPS = [
  { id: "scanner", name: "Scanner", text: "ab 150 XP in dieser Woche", wirkung: "Energie aller Gruppen in einem Sektor sehen", pruefe: s => s.wocheXp >= 150 },
  { id: "schild", name: "Schild", text: "ab 350 XP in dieser Woche", wirkung: "Eigener Sektor kann diese Woche nicht verloren gehen", pruefe: s => s.wocheXp >= 350 },
  { id: "overdrive", name: "Overdrive", text: "5 Schultage Streak", wirkung: "+50 % auf eure Energie in einem Sektor", pruefe: s => s.streak >= 5 },
  { id: "doppelzug", name: "Doppelzug", text: "ab 600 XP in dieser Woche", wirkung: "Einen nicht angrenzenden Sektor angreifen", pruefe: s => s.wocheXp >= 600 },
  { id: "fehlerfrei", name: "Präzision", text: "eine Runde ohne Fehler in dieser Woche", wirkung: "Gewinnt einen Gleichstand in einem Sektor", pruefe: s => s.perfekt }
];

const RANG = ["KadettIn", "FunkerIn", "NavigatorIn", "PilotIn", "KommandantIn", "Orbit-Legende"];

function isoWoche(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - tag);
  const jahr = t.getUTCFullYear();
  const woche = Math.ceil(((t - Date.UTC(jahr, 0, 1)) / 86400000 + 1) / 7);
  return `${jahr}-W${String(woche).padStart(2, "0")}`;
}

function kampfpunkte(roh) {
  let rest = Math.max(0, roh), unten = 0, summe = 0;
  for (const s of STUFEN) {
    const teil = Math.min(rest, s.bis - unten);
    summe += teil * s.faktor; rest -= teil; unten = s.bis;
  }
  return Math.round(summe);
}

// Level n braucht 50·n·(n−1) XP: 2 → 100, 3 → 300, 4 → 600, 5 → 1000 …
function level(xp) {
  let n = 1;
  while (50 * (n + 1) * n <= xp) n++;
  const von = 50 * n * (n - 1), bis = 50 * (n + 1) * n;
  return { level: n, von, bis, rang: RANG[Math.min(RANG.length - 1, Math.floor((n - 1) / 4))] };
}

// Vorheriger Schultag (Wochenenden zählen nicht und unterbrechen den Streak nicht)
function vorherigerSchultag(datum) {
  const d = new Date(datum + "T12:00:00");
  do d.setDate(d.getDate() - 1); while (d.getDay() === 0 || d.getDay() === 6);
  return heute(d);
}
function streakAktuell(s, jetzt = new Date()) {
  const st = s.streak || {};
  if (!st.letzter) return 0;
  const h = heute(jetzt);
  // Hält, wenn heute oder am letzten Schultag gelernt wurde (Samstag/Sonntag unterbrechen nicht)
  return st.letzter === h || st.letzter >= vorherigerSchultag(h) ? st.tage || 0 : 0;
}

function neueSuS(id, name, code) {
  return { id, name, code, erstellt: Date.now(), xp: 0, wochen: {}, tage: {}, streak: { tage: 0, letzter: "" },
    best: {}, modusStat: {}, wortStat: {}, gruppe: null, letzteAktivitaet: 0, runden: 0, perfektWoche: "" };
}

function wocheXp(s, woche = isoWoche()) { return (s.wochen && s.wochen[woche]) || 0; }

// XP gutschreiben (eine richtige Antwort): Woche, Tag, Streak
function gutschreiben(s, xp, jetzt = new Date()) {
  if (xp <= 0) return;
  const w = isoWoche(jetzt), h = heute(jetzt);
  s.xp += xp;
  s.wochen[w] = (s.wochen[w] || 0) + xp;
  const vorher = s.tage[h] || 0;
  s.tage[h] = vorher + xp;
  s.letzteAktivitaet = jetzt.getTime();
  // Tagesziel erreicht → Streak zählen (nur einmal pro Tag)
  if (vorher < TAGESZIEL && s.tage[h] >= TAGESZIEL && s.streak.letzter !== h) {
    const tag = jetzt.getDay();
    const fortsetzung = s.streak.letzter && s.streak.letzter >= vorherigerSchultag(h);
    // Am Wochenende zählt Lernen nicht extra, hält den Streak aber (oder startet ihn neu)
    if (tag === 0 || tag === 6) { if (!fortsetzung) s.streak.tage = 1; }
    else s.streak.tage = fortsetzung ? (s.streak.tage || 0) + 1 : 1;
    s.streak.letzter = h;
  }
  // Tage älter als 120 Tage aufräumen
  const grenze = heute(new Date(jetzt.getTime() - 120 * 86400000));
  for (const t of Object.keys(s.tage)) if (t < grenze) delete s.tage[t];
}

function powerups(s) {
  const zustand = { wocheXp: wocheXp(s), streak: streakAktuell(s), perfekt: s.perfektWoche === isoWoche() };
  const benutzt = (s.powerupsBenutzt && s.powerupsBenutzt[isoWoche()]) || [];
  return POWERUPS.map(p => ({ id: p.id, name: p.name, text: p.text, wirkung: p.wirkung, frei: !!p.pruefe(zustand), benutzt: benutzt.includes(p.id) }));
}

// Öffentliches Bild einer SchülerIn (für die SuS selbst)
function profil(s) {
  const w = wocheXp(s);
  return { id: s.id, name: s.name, xp: s.xp, ...level(s.xp), streak: streakAktuell(s), tagesziel: TAGESZIEL,
    heuteXp: s.tage[heute()] || 0, wocheXp: w, kampfpunkte: kampfpunkte(w), kampfMax: KAMPF_MAX, stufen: STUFEN,
    best: s.best, powerups: powerups(s), gruppe: s.gruppe, runden: s.runden };
}

function gruppenWertung(daten, woche = isoWoche()) {
  return Object.values(daten.gruppen).map(g => {
    const m = g.mitglieder.map(id => daten.sus[id]).filter(Boolean);
    const punkte = m.map(s => kampfpunkte(wocheXp(s, woche)));
    const summe = punkte.reduce((a, b) => a + b, 0);
    // Durchschnitt pro Mitglied: kleine Gruppen sind nicht im Nachteil, und jedes Mitglied zählt
    return { id: g.id, name: g.name, mitglieder: m.map(s => s.name), anzahl: m.length, summe,
      wert: m.length ? Math.round(summe / m.length) : 0, gewertet: m.length >= 2 };
  }).sort((a, b) => (b.gewertet - a.gewertet) || b.wert - a.wert || b.summe - a.summe);
}

function bestenlisten(daten) {
  const alle = Object.values(daten.sus);
  const top = (f, n = 15) => alle.map(s => ({ name: s.name, wert: f(s) })).filter(e => e.wert > 0)
    .sort((a, b) => b.wert - a.wert).slice(0, n);
  const modi = ["rechtschreibung", "uebersetzung", "synonym", "falsefriend", "grammatik", "satzbau"];
  return {
    woche: isoWoche(),
    gruppen: gruppenWertung(daten),
    wocheSuS: top(s => kampfpunkte(wocheXp(s))),
    gesamt: top(s => s.xp),
    streak: top(s => streakAktuell(s)),
    modi: Object.fromEntries(modi.map(m => [m, top(s => (s.best && s.best[m]) || 0, 10)]))
  };
}

module.exports = { PUNKTE, TAGESZIEL, KAMPF_MAX, isoWoche, kampfpunkte, level, streakAktuell, neueSuS, wocheXp,
  gutschreiben, powerups, profil, gruppenWertung, bestenlisten, vorherigerSchultag };
