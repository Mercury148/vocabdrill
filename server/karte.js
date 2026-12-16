/*
 * VocabDrill – Sektoren (PvP): Territorialkampf der Gruppen auf einer Sechseck-Karte
 * ---------------------------------------------------------------------------------
 * 37 Sektoren (Radius 3). Jeder Sektor gehört zu einem Wortfeld bzw. einer Unit. Es kämpfen die 3 TEAMS (saison.js);
 * jedes Team hat eine Basis an einer Ecke der Karte, die nicht eingenommen werden kann. Saison = Schulhalbjahr.
 *
 * Woche für Woche:
 *   - Energie-Budget des Teams = Summe über seine Gruppen: Ø Kampfpunkte der Gruppe / 25, abgerundet (max. 22 je
 *     Gruppe) + Raid-Bonus. Lernen insgesamt füllt also das Budget – mit dem Wochenlimit, damit es fair bleibt.
 *   - Einsetzen geht nur über eine EINSATZ-RUNDE im Wortfeld des Sektors (10 Aufgaben Übersetzung). Ab 7 richtigen
 *     setzt das Team 2 Energie in den Sektor (fehlerfrei: 3), solange das Budget reicht.
 *   - Ziel: eigener Sektor (verstärken) oder ein an eigenes Gebiet angrenzender Sektor (angreifen).
 *   - Wer welche Energie wo hat, sehen nur die eigenen Leute – außer mit dem Powerup Scanner.
 *   - Auswertung Montag 0 Uhr: Pro Sektor gewinnt die meiste Energie. Die besitzende Gruppe hat +20 % und 1 Grundwache.
 *     Gleichstand: Besitz bleibt; sonst entscheidet Präzision; sonst bleibt der Sektor wie er ist.
 *
 * Powerups (je SchülerIn einmal pro Woche, wirken für das Team):
 *   scanner   Energie aller Gruppen in einem Sektor sehen
 *   schild    eigener Sektor kann diese Woche nicht verloren gehen
 *   overdrive +50 % auf die eigene Energie in einem Sektor
 *   doppelzug ein nicht angrenzender Sektor wird diese Woche zum gültigen Ziel
 *   fehlerfrei („Präzision“) gewinnt einen Gleichstand in einem Sektor
 */
"use strict";
const spiel = require("./spiel.js");

const RADIUS = 3;
const NACHBARN = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const ENERGIE_PRO_KP = 25, ENERGIE_MAX = 22, EINSATZ = 2, EINSATZ_PERFEKT = 3, MIN_RICHTIG = 7;
const VERTEIDIGUNG = 1.2, WACHE = 1;
// Basen der 3 Teams: jede zweite Ecke der Karte (120° auseinander)
const BASEN = { t1: { q: 0, r: -3 }, t2: { q: 3, r: 0 }, t3: { q: -3, r: 3 } };

const abstand = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

function erstelleKarte(speicher, inhalte) {
  const d = speicher.daten;
  const k = () => d.karte;

  function neueSaison(protokollText) {
    const saison = d.saison || {};
    const themen = inhalte.themen();
    const felder = [];
    for (let q = -RADIUS; q <= RADIUS; q++) for (let r = -RADIUS; r <= RADIUS; r++) {
      if (Math.abs(q + r) > RADIUS) continue;
      felder.push({ q, r });
    }
    // Sortiert von innen nach außen, Themen reihum – so liegt jedes Wortfeld mehrfach verteilt auf der Karte
    felder.sort((a, b) => abstand(a, { q: 0, r: 0 }) - abstand(b, { q: 0, r: 0 }) || Math.atan2(a.r, a.q) - Math.atan2(b.r, b.q));
    const sektoren = felder.map((f, i) => ({ id: "S" + String(i + 1).padStart(2, "0"), q: f.q, r: f.r,
      thema: themen[i % themen.length] || "Allgemein", besitzer: null, basis: null }));
    for (const s of sektoren) for (const [tid, b] of Object.entries(BASEN)) if (s.q === b.q && s.r === b.r) { s.basis = tid; s.besitzer = tid; }
    d.karte = { saison: saison.id || "", saisonTitel: saison.titel || "", start: Date.now(), woche: spiel.isoWoche(), sektoren,
      einsatz: {}, verbraucht: {}, bonus: {}, scans: {}, schilde: {}, overdrive: {}, praezision: {}, doppelzug: {}, verlauf: [] };
    speicher.speichern();
    speicher.protokoll(protokollText || `Sektoren: neue Karte für ${saison.titel || "die Saison"}`);
  }

  const team = tid => d.teams[tid] || null;
  const farbe = tid => (team(tid) || {}).farbe || "#66735f";

  function pruefe() {
    // Alte Karte aus der Zeit vor den Teams (Gruppen als Besitzer) oder ohne Sektoren → neu
    if (!d.karte || !Array.isArray(d.karte.sektoren) || !d.karte.sektoren.length || d.karte.sektoren.some(s => s.basis && !d.teams[s.basis])) neueSaison();
    if (k().woche !== spiel.isoWoche()) auswerten();
  }
  // Team mit den meisten Sektoren (ohne Basen); bei Gleichstand keins
  function siegerTeam() {
    const n = {};
    for (const s of k().sektoren) if (s.besitzer && !s.basis) n[s.besitzer] = (n[s.besitzer] || 0) + 1;
    const liste = Object.entries(n).sort((a, b) => b[1] - a[1]);
    return liste.length && (liste.length === 1 || liste[0][1] > liste[1][1]) ? liste[0][0] : null;
  }

  /* ---------- Wochenauswertung ---------- */
  function auswerten() {
    const K = k(), meldungen = [];
    for (const s of K.sektoren) {
      if (s.basis) continue;
      const e = { ...(K.einsatz[s.id] || {}) };
      for (const gid of K.overdrive[s.id] || []) if (e[gid]) e[gid] *= 1.5;
      const alt = s.besitzer;
      if (alt && d.teams[alt]) e[alt] = (e[alt] || 0) * VERTEIDIGUNG + WACHE;
      if (alt && K.schilde[s.id] === alt) continue;
      const kandidaten = Object.entries(e).filter(([gid, v]) => d.teams[gid] && v > 0);
      if (!kandidaten.length) continue;
      const max = Math.max(...kandidaten.map(([, v]) => v));
      const vorne = kandidaten.filter(([, v]) => Math.abs(v - max) < 1e-9).map(([gid]) => gid);
      let sieger = null;
      if (vorne.length === 1) sieger = vorne[0];
      else if (alt && vorne.includes(alt)) sieger = alt;
      else { const p = vorne.filter(gid => (K.praezision[s.id] || []).includes(gid)); if (p.length === 1) sieger = p[0]; }
      if (sieger && sieger !== alt) {
        meldungen.push({ sektor: s.id, thema: s.thema, von: alt ? d.teams[alt].name : null, an: d.teams[sieger].name });
        s.besitzer = sieger;
      }
    }
    K.verlauf.unshift({ woche: K.woche, meldungen });
    K.verlauf = K.verlauf.slice(0, 12);
    speicher.protokoll(`Sektoren: Woche ${K.woche} ausgewertet, ${meldungen.length} Sektoren haben den Besitz gewechselt`);
    Object.assign(K, { woche: spiel.isoWoche(), einsatz: {}, verbraucht: {}, bonus: {}, scans: {}, schilde: {}, overdrive: {}, praezision: {}, doppelzug: {} });
    for (const s of d.sus ? Object.values(d.sus) : []) if (s.powerupsBenutzt) for (const w of Object.keys(s.powerupsBenutzt)) if (w < K.woche) delete s.powerupsBenutzt[w];
    speicher.speichern();
  }

  /* ---------- Regeln ---------- */
  const sektor = id => k().sektoren.find(s => s.id === id);
  // Hier heißt „g“ immer das TEAM der SchülerIn
  const gruppeVon = s => (s && s.team && d.teams[s.team]) || null;

  function gruppenwert(g) {
    const w = spiel.isoWoche();
    const m = g.mitglieder.map(id => d.sus[id]).filter(Boolean);
    return m.length ? m.reduce((a, s) => a + spiel.kampfpunkte(spiel.wocheXp(s, w)), 0) / m.length : 0;
  }
  function budget(t) {
    const ausGruppen = Object.values(d.gruppen).filter(g => g.team === t.id)
      .reduce((a, g) => a + Math.min(ENERGIE_MAX, Math.floor(gruppenwert(g) / ENERGIE_PRO_KP)), 0);
    const g = t;
    const gesamt = ausGruppen + (k().bonus[g.id] || 0);
    return { gesamt, verbraucht: k().verbraucht[g.id] || 0, frei: Math.max(0, gesamt - (k().verbraucht[g.id] || 0)) };
  }
  function erreichbar(gid, ziel) {
    if (!ziel || (ziel.basis && ziel.basis !== gid)) return false;
    if (ziel.besitzer === gid) return true;
    if (k().doppelzug[gid] === ziel.id) return true;
    return k().sektoren.some(s => s.besitzer === gid && abstand(s, ziel) === 1);
  }

  // Vor der Einsatz-Runde: darf diese SchülerIn hier einsetzen?
  function einsatzPruefen(sus, sid) {
    pruefe();
    const g = gruppeVon(sus), s = sektor(sid);
    if (!g) return { ok: false, fehler: "Du bist noch keinem Team zugeteilt." };
    if (!s) return { ok: false, fehler: "Diesen Sektor gibt es nicht." };
    if (s.basis) return { ok: false, fehler: s.basis === g.id ? "Eure Basis ist sicher – setzt Energie lieber woanders ein." : "Basen können nicht angegriffen werden." };
    if (!erreichbar(g.id, s)) return { ok: false, fehler: "Dieser Sektor grenzt nicht an euer Gebiet. (Tipp: Powerup Doppelzug)" };
    if (budget(g).frei <= 0) return { ok: false, fehler: "Eure Energie für diese Woche ist aufgebraucht. Mehr lernen füllt sie wieder auf (bis zum Wochenlimit)." };
    return { ok: true, sektor: s, gruppe: g };
  }

  // Nach der Einsatz-Runde
  function einsatzAbschliessen(sus, sid, richtig, fehler) {
    const p = einsatzPruefen(sus, sid);
    if (!p.ok) return { ok: false, text: p.fehler };
    if (richtig < MIN_RICHTIG) return { ok: false, text: `Einsatz gescheitert: ${richtig}/10 richtig, nötig sind ${MIN_RICHTIG}. Versuch es noch einmal!` };
    const menge = Math.min(budget(p.gruppe).frei, fehler === 0 ? EINSATZ_PERFEKT : EINSATZ);
    const K = k();
    K.einsatz[sid] = K.einsatz[sid] || {};
    K.einsatz[sid][p.gruppe.id] = (K.einsatz[sid][p.gruppe.id] || 0) + menge;
    K.verbraucht[p.gruppe.id] = (K.verbraucht[p.gruppe.id] || 0) + menge;
    speicher.speichern();
    const ziel = p.sektor.besitzer === p.gruppe.id ? "verstärkt" : "angegriffen";
    return { ok: true, menge, text: `+${menge} Energie in Sektor ${sid} (${p.sektor.thema}) – ${ziel}!` };
  }

  /* ---------- Powerups ---------- */
  function powerupEinsetzen(sus, sid, id) {
    pruefe();
    const g = gruppeVon(sus), s = sektor(sid), w = spiel.isoWoche(), K = k();
    if (!g) return { ok: false, fehler: "Powerups wirken im Sektorenkampf nur mit Team." };
    if (!s) return { ok: false, fehler: "Diesen Sektor gibt es nicht." };
    const pu = spiel.powerups(sus).find(p => p.id === id);
    if (!pu || !pu.frei) return { ok: false, fehler: "Dieses Powerup ist diese Woche noch nicht freigeschaltet." };
    if (pu.benutzt) return { ok: false, fehler: "Dieses Powerup hast du diese Woche schon eingesetzt." };
    const liste = (feld) => { K[feld][sid] = K[feld][sid] || []; if (!K[feld][sid].includes(g.id)) K[feld][sid].push(g.id); };
    if (id === "scanner") { K.scans[g.id] = K.scans[g.id] || []; if (!K.scans[g.id].includes(sid)) K.scans[g.id].push(sid); }
    else if (id === "schild") {
      if (s.besitzer !== g.id || s.basis) return { ok: false, fehler: "Ein Schild geht nur auf einen eigenen Sektor (nicht die Basis)." };
      if (K.schilde[sid]) return { ok: false, fehler: "Hier steht schon ein Schild." };
      K.schilde[sid] = g.id;
    } else if (id === "overdrive") { if (s.basis) return { ok: false, fehler: "Nicht auf Basen." }; liste("overdrive"); }
    else if (id === "fehlerfrei") { if (s.basis) return { ok: false, fehler: "Nicht auf Basen." }; liste("praezision"); }
    else if (id === "doppelzug") {
      if (s.basis || s.besitzer === g.id) return { ok: false, fehler: "Doppelzug: einen fremden oder neutralen Sektor wählen, der nicht angrenzt." };
      if (K.doppelzug[g.id]) return { ok: false, fehler: "Euer Team hat diese Woche schon einen Doppelzug." };
      K.doppelzug[g.id] = sid;
    } else return { ok: false, fehler: "Unbekanntes Powerup" };
    sus.powerupsBenutzt = sus.powerupsBenutzt || {};
    sus.powerupsBenutzt[w] = [...(sus.powerupsBenutzt[w] || []), id];
    speicher.speichern();
    speicher.protokoll(`Powerup ${pu.name} von ${sus.name} (${g.name}) auf ${sid}`);
    return { ok: true, text: `${pu.name} auf Sektor ${sid} eingesetzt.` };
  }

  /* ---------- Ansicht ---------- */
  // ich: SchülerIn (sieht eigene Energie + gescannte) oder null für die Lehrkraft (sieht alles)
  function ansicht(sus) {
    pruefe();
    const K = k(), g = sus ? gruppeVon(sus) : null;
    const sichtbar = sid => !sus || (g && (K.scans[g.id] || []).includes(sid));
    const sektoren = K.sektoren.map(s => {
      const e = K.einsatz[s.id] || {};
      return { id: s.id, q: s.q, r: s.r, thema: s.thema, besitzer: s.besitzer, basis: s.basis,
        eigeneEnergie: g ? e[g.id] || 0 : null,
        energie: sichtbar(s.id) ? Object.fromEntries(Object.entries(e).filter(([gid]) => d.teams[gid])) : null,
        schild: !!K.schilde[s.id] && (!sus || (g && K.schilde[s.id] === g.id) || sichtbar(s.id)),
        ziel: g ? erreichbar(g.id, s) && !s.basis : false };
    });
    const teams = Object.values(d.teams).map(x => ({ id: x.id, name: x.name, farbe: farbe(x.id),
      sektoren: K.sektoren.filter(s => s.besitzer === x.id).length, trophaeen: x.trophaeen || 0,
      mitglieder: Object.values(d.sus).filter(s => s.team === x.id).length }))
      .sort((a, b) => b.sektoren - a.sektoren || a.name.localeCompare(b.name));
    return { saison: K.saisonTitel || K.saison, woche: K.woche, sektoren, teams, ich: g ? g.id : null,
      budget: g ? budget(g) : null, verlauf: K.verlauf.slice(0, 4),
      powerups: sus ? spiel.powerups(sus) : null,
      regeln: { einsatz: EINSATZ, einsatzPerfekt: EINSATZ_PERFEKT, minRichtig: MIN_RICHTIG, proKp: ENERGIE_PRO_KP, max: ENERGIE_MAX } };
  }

  function bonusGeben(gid, menge) { pruefe(); k().bonus[gid] = (k().bonus[gid] || 0) + menge; }

  pruefe();
  setInterval(() => { if (k().woche !== spiel.isoWoche()) pruefe(); }, 60000).unref();

  return { pruefe, ansicht, einsatzPruefen, einsatzAbschliessen, powerupEinsetzen, neueSaison, bonusGeben, sektor, siegerTeam };
}

module.exports = { erstelleKarte };
