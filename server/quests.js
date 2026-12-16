/*
 * VocabDrill – Quests und Energie
 * -------------------------------
 * Energie ist die Währung für den Gruppenkampf. Jede SchülerIn hat ein eigenes Energie-Konto (höchstens ENERGIE_MAX).
 * Energie gibt es NUR für Quests – also für Lernen:
 *
 *   Daily Quests   10 Arten, jeden Tag sind 3 davon aktiv (für die ganze Klasse gleich, zufällig nach Datum gezogen).
 *                  Je erfüllter Quest DAILY_ENERGIE.
 *   Weekly Quest   5 Arten, jede Woche ist eine aktiv (reihum). Sie gibt dem Spiel die Richtung vor
 *                  (Raid, Angriff, Verteidigung, Rolle, Fleiß). Belohnung WEEKLY_ENERGIE.
 *
 * Die Belohnung wächst mit der ENERGIEMATRIX des eigenen Teams (karte.js): je größer das Netz aus direkt verbundenen
 * Sektoren, desto mehr Energie pro Quest.
 *
 * Ausgegeben wird Energie für Raid-Angriffe (raid.js) und Sektor-Einsätze (karte.js).
 *
 * Ereignisse (von runden.js, raid.js, karte.js gemeldet):
 *   antwort  { modus, ergebnis: "richtig"|"fast"|"falsch", combo }
 *   runde    { modus, richtig, fehler }
 *   raid     {}                                  Teilnahme an einem Raid-Angriff
 *   rolle    { art: "schaden"|"spott"|"heilung", menge }
 *   sektor   { angriff: true|false }             erfolgreicher Einsatz
 */
"use strict";
const spiel = require("./spiel.js");
const { heute } = require("./speicher.js");

const ENERGIE_MAX = 400, DAILY_ENERGIE = 15, WEEKLY_ENERGIE = 80, DAILY_PRO_TAG = 3;
const treffer = e => e.ergebnis !== "falsch";

const DAILY = [
  { id: "uebersetzen", text: "Übersetze 10 Vokabeln", ziel: 10, bei: "antwort", wert: e => e.modus === "uebersetzung" && treffer(e) ? 1 : 0 },
  { id: "rechtschreiben", text: "Schreib 8 Wörter im Rechtschreib-Drill richtig", ziel: 8, bei: "antwort", wert: e => e.modus === "rechtschreibung" && e.ergebnis === "richtig" ? 1 : 0 },
  { id: "synonyme", text: "Finde 6 Synonyme", ziel: 6, bei: "antwort", wert: e => e.modus === "synonym" && treffer(e) ? 1 : 0 },
  { id: "falsefriends", text: "Entlarve 3 False Friends", ziel: 3, bei: "antwort", wert: e => e.modus === "falsefriend" && treffer(e) ? 1 : 0 },
  { id: "saetze", text: "Bau 2 englische Sätze richtig (Satzbau)", ziel: 2, bei: "antwort", wert: e => e.modus === "satzbau" && treffer(e) ? 1 : 0 },
  { id: "treffer", text: "Beantworte 25 Aufgaben richtig – egal wo", ziel: 25, bei: "antwort", wert: e => treffer(e) ? 1 : 0 },
  { id: "runden", text: "Spiel 3 Runden zu Ende", ziel: 3, bei: "runde", wert: () => 1 },
  { id: "gut", text: "Schaff eine Runde mit mindestens 8 von 10", ziel: 1, bei: "runde", wert: e => e.richtig >= 8 ? 1 : 0 },
  { id: "fehlerfrei", text: "Spiel eine Runde ohne Fehler", ziel: 1, bei: "runde", wert: e => e.fehler === 0 ? 1 : 0 },
  { id: "combo", text: "Schaff 9 richtige Antworten in Folge", ziel: 9, bei: "antwort", max: true, wert: e => e.combo || 0 }
];
// Ziel der Rollen-Quest hängt von der Rolle ab
const ROLLEN_ZIEL = { dps: { art: "schaden", ziel: 10000, text: "10.000 Schaden am Boss" },
  tank: { art: "spott", ziel: 20, text: "20 Schläge des Bosses auf dich ziehen" },
  healer: { art: "heilung", ziel: 1500, text: "1.500 Leben heilen" } };
const WEEKLY = [
  { id: "raid", text: "Mach bei 7 Raid-Angriffen mit", ziel: 7, bei: "raid", wert: () => 1 },
  { id: "angriff", text: "Greif 3-mal erfolgreich einen fremden oder neutralen Sektor an", ziel: 3, bei: "sektor", wert: e => e.angriff ? 1 : 0 },
  { id: "verteidigung", text: "Verstärke 3-mal einen Sektor eures Teams", ziel: 3, bei: "sektor", wert: e => e.angriff ? 0 : 1 },
  { id: "rolle", text: "Meistere deine Rolle im Raid", rolle: true, bei: "rolle" },
  { id: "tagwerk", text: "Erfülle 10 Daily Quests", ziel: 10, bei: "daily", wert: () => 1 }
];

// Fester Zufall aus einem Text (gleiche Auswahl für alle SuS am selben Tag)
function zufall(text) {
  let h = 2166136261;
  for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function dailyHeute(tag = heute()) {
  const r = zufall("vocabdrill-" + tag), pool = [...DAILY];
  const out = [];
  while (out.length < DAILY_PRO_TAG && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
function weeklyDieseWoche(woche = spiel.isoWoche()) { return WEEKLY[(+woche.slice(-2) + +woche.slice(0, 4)) % WEEKLY.length]; }

/**
 * haken.matrix(s)   → { faktor, netz } Energiematrix des Teams der SchülerIn
 * haken.rolleVon(s) → "tank" | "healer" | "dps" | null
 */
function erstelleQuests(speicher, haken = {}) {
  const matrix = s => (haken.matrix && haken.matrix(s)) || { faktor: 1, netz: 0 };
  const rolle = s => (haken.rolleVon && haken.rolleVon(s)) || "dps";

  // Stand der SchülerIn auf heute / diese Woche bringen
  function stand(s) {
    const t = heute(), w = spiel.isoWoche();
    if (typeof s.energie !== "number") s.energie = 0;
    const q = s.quests = s.quests || {};
    if (q.tag !== t) { q.tag = t; q.daily = {}; q.dailyFertig = []; }
    if (q.woche !== w) { q.woche = w; q.weekly = 0; q.weeklyFertig = false; q.weeklyId = weeklyDieseWoche(w).id; q.weeklyRolle = null; }
    return q;
  }
  const weeklyZiel = (s, wq) => wq.rolle ? ROLLEN_ZIEL[stand(s).weeklyRolle || rolle(s)] : { ziel: wq.ziel, text: wq.text };

  function gutschreiben(s, basis) {
    const m = matrix(s);
    const menge = Math.round(basis * m.faktor);
    const vorher = s.energie;
    s.energie = Math.min(ENERGIE_MAX, s.energie + menge);
    return { menge, verfallen: menge - (s.energie - vorher), faktor: m.faktor };
  }

  /** Meldet ein Ereignis. → Liste erfüllter Quests [{ art, text, energie }] für die Rückmeldung */
  function ereignis(s, art, e = {}) {
    if (!s) return [];
    const q = stand(s), fertig = [];
    for (const d of dailyHeute(q.tag)) {
      if (d.bei !== art || q.dailyFertig.includes(d.id)) continue;
      const w = d.wert(e) || 0;
      if (!w) continue;
      q.daily[d.id] = d.max ? Math.max(q.daily[d.id] || 0, w) : (q.daily[d.id] || 0) + w;
      if (q.daily[d.id] >= d.ziel) {
        q.daily[d.id] = d.ziel; q.dailyFertig.push(d.id);
        const g = gutschreiben(s, DAILY_ENERGIE);
        fertig.push({ art: "daily", text: d.text, energie: g.menge, verfallen: g.verfallen });
        fertig.push(...ereignis(s, "daily", {}));
      }
    }
    const wq = WEEKLY.find(x => x.id === q.weeklyId) || weeklyDieseWoche();
    if (wq.bei === art && !q.weeklyFertig) {
      let w = 0;
      if (wq.rolle) { q.weeklyRolle = q.weeklyRolle || rolle(s); const z = ROLLEN_ZIEL[q.weeklyRolle]; w = e.art === z.art ? e.menge || 0 : 0; }
      else w = wq.wert(e) || 0;
      if (w) {
        q.weekly += w;
        const z = weeklyZiel(s, wq).ziel;
        if (q.weekly >= z) {
          q.weekly = z; q.weeklyFertig = true;
          const g = gutschreiben(s, WEEKLY_ENERGIE);
          fertig.push({ art: "weekly", text: wq.rolle ? `${wq.text}: ${weeklyZiel(s, wq).text}` : wq.text, energie: g.menge, verfallen: g.verfallen });
        }
      }
    }
    if (fertig.length) speicher.protokoll(`Quest: ${s.name} – ${fertig.map(f => f.text).join(", ")}`);
    return fertig;
  }

  function hat(s, n) { stand(s); return s.energie >= n; }
  function ausgeben(s, n) { stand(s); if (s.energie < n) return false; s.energie -= n; return true; }

  // Für die App: Energie, heutige Daily Quests, Weekly Quest, Energiematrix
  function ansicht(s) {
    const q = stand(s), m = matrix(s);
    const wq = WEEKLY.find(x => x.id === q.weeklyId) || weeklyDieseWoche();
    const wz = weeklyZiel(s, wq);
    const morgen = new Date(); morgen.setHours(24, 0, 0, 0);
    return {
      energie: s.energie, max: ENERGIE_MAX, matrix: m,
      daily: dailyHeute(q.tag).map(d => ({ id: d.id, text: d.text, ziel: d.ziel, stand: Math.min(d.ziel, q.daily[d.id] || 0),
        fertig: q.dailyFertig.includes(d.id), energie: Math.round(DAILY_ENERGIE * m.faktor) })),
      weekly: { id: wq.id, text: wq.rolle ? `${wq.text}: ${wz.text}` : wq.text, ziel: wz.ziel, stand: Math.min(wz.ziel, q.weekly || 0),
        fertig: !!q.weeklyFertig, energie: Math.round(WEEKLY_ENERGIE * m.faktor) },
      neueDailys: morgen.getTime()
    };
  }

  return { ereignis, hat, ausgeben, ansicht, stand };
}

module.exports = { erstelleQuests, DAILY, WEEKLY, ROLLEN_ZIEL, dailyHeute, weeklyDieseWoche, ENERGIE_MAX, DAILY_ENERGIE, WEEKLY_ENERGIE };
