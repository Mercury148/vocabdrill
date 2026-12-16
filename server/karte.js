/*
 * VocabDrill – Sektoren (PvP): Territorialkampf der Gruppen auf einer Sechseck-Karte
 * ---------------------------------------------------------------------------------
 * 37 Sektoren (Radius 3). Jeder Sektor gehört zu einem Wortfeld bzw. einer Unit. Jede Gruppe hat eine Basis am Rand,
 * die nicht eingenommen werden kann.
 *
 * Woche für Woche:
 *   - Energie-Budget der Gruppe = Gruppenwert (Ø Kampfpunkte der Mitglieder) / 25, abgerundet (max. 22) + Raid-Bonus.
 *     Lernen insgesamt füllt also das Budget – mit dem Wochenlimit, damit es fair bleibt.
 *   - Einsetzen geht nur über eine EINSATZ-RUNDE im Wortfeld des Sektors (10 Aufgaben Übersetzung). Ab 7 richtigen
 *     setzt die Gruppe 2 Energie in den Sektor (fehlerfrei: 3), solange das Budget reicht.
 *   - Ziel: eigener Sektor (verstärken) oder ein an eigenes Gebiet angrenzender Sektor (angreifen).
 *   - Wer welche Energie wo hat, sehen nur die eigenen Leute – außer mit dem Powerup Scanner.
 *   - Auswertung Montag 0 Uhr: Pro Sektor gewinnt die meiste Energie. Die besitzende Gruppe hat +20 % und 1 Grundwache.
 *     Gleichstand: Besitz bleibt; sonst entscheidet Präzision; sonst bleibt der Sektor wie er ist.
 *
 * Powerups (je SchülerIn einmal pro Woche, wirken für die Gruppe):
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
// Entsättigte Gruppenfarben, passend zur Gestaltung
const FARBEN = ["#9ccbb4", "#c4a86a", "#c4826d", "#7fa3ad", "#a49ac0", "#aaa96b", "#c79bb0", "#8fb07a", "#d0c3a0", "#6f9a8a"];

const abstand = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

function erstelleKarte(speicher, inhalte) {
  const d = speicher.daten;
  const k = () => d.karte;

  function neueSaison(protokollText) {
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
    d.karte = { saison: ((d.karte && d.karte.saison) || 0) + 1, start: Date.now(), woche: spiel.isoWoche(), sektoren,
      einsatz: {}, verbraucht: {}, bonus: {}, scans: {}, schilde: {}, overdrive: {}, praezision: {}, doppelzug: {}, verlauf: [] };
    for (const g of Object.values(d.gruppen)) basisVergeben(g);
    speicher.speichern();
    speicher.protokoll(protokollText || `Sektoren: Saison ${d.karte.saison} gestartet`);
  }

  // Basis: freier Randsektor, möglichst weit weg von den anderen Basen
  function basisVergeben(g) {
    const ks = k().sektoren;
    if (ks.some(s => s.basis === g.id)) return;
    const basen = ks.filter(s => s.basis);
    const frei = ks.filter(s => !s.basis && !s.besitzer && abstand(s, { q: 0, r: 0 }) === RADIUS);
    if (!frei.length) return;
    frei.sort((a, b) => Math.min(99, ...basen.map(x => abstand(b, x))) - Math.min(99, ...basen.map(x => abstand(a, x))));
    frei[0].basis = g.id; frei[0].besitzer = g.id;
  }
  function gruppeWeg(gid) {
    for (const s of k().sektoren) if (s.besitzer === gid || s.basis === gid) { s.besitzer = null; s.basis = null; }
  }
  // Farben nach Gründungsreihenfolge
  function farbe(gid) {
    const g = d.gruppen[gid];
    if (!g) return "#66735f";
    if (g.farbe == null) {
      const belegt = new Set(Object.values(d.gruppen).map(x => x.farbe).filter(x => x != null));
      g.farbe = FARBEN.findIndex((_, i) => !belegt.has(i)); if (g.farbe < 0) g.farbe = 0;
    }
    return FARBEN[g.farbe];
  }

  function pruefe() {
    if (!d.karte || !Array.isArray(d.karte.sektoren) || !d.karte.sektoren.length) neueSaison();
    for (const g of Object.values(d.gruppen)) { basisVergeben(g); farbe(g.id); }
    for (const s of k().sektoren) if ((s.besitzer && !d.gruppen[s.besitzer]) || (s.basis && !d.gruppen[s.basis])) { s.besitzer = null; s.basis = null; }
    if (k().woche !== spiel.isoWoche()) auswerten();
  }

  /* ---------- Wochenauswertung ---------- */
  function auswerten() {
    const K = k(), meldungen = [];
    for (const s of K.sektoren) {
      if (s.basis) continue;
      const e = { ...(K.einsatz[s.id] || {}) };
      for (const gid of K.overdrive[s.id] || []) if (e[gid]) e[gid] *= 1.5;
      const alt = s.besitzer;
      if (alt && d.gruppen[alt]) e[alt] = (e[alt] || 0) * VERTEIDIGUNG + WACHE;
      if (alt && K.schilde[s.id] === alt) continue;
      const kandidaten = Object.entries(e).filter(([gid, v]) => d.gruppen[gid] && v > 0);
      if (!kandidaten.length) continue;
      const max = Math.max(...kandidaten.map(([, v]) => v));
      const vorne = kandidaten.filter(([, v]) => Math.abs(v - max) < 1e-9).map(([gid]) => gid);
      let sieger = null;
      if (vorne.length === 1) sieger = vorne[0];
      else if (alt && vorne.includes(alt)) sieger = alt;
      else { const p = vorne.filter(gid => (K.praezision[s.id] || []).includes(gid)); if (p.length === 1) sieger = p[0]; }
      if (sieger && sieger !== alt) {
        meldungen.push({ sektor: s.id, thema: s.thema, von: alt ? d.gruppen[alt].name : null, an: d.gruppen[sieger].name });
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
  const gruppeVon = s => (s && s.gruppe && d.gruppen[s.gruppe]) || null;

  function gruppenwert(g) {
    const w = spiel.isoWoche();
    const m = g.mitglieder.map(id => d.sus[id]).filter(Boolean);
    return m.length ? m.reduce((a, s) => a + spiel.kampfpunkte(spiel.wocheXp(s, w)), 0) / m.length : 0;
  }
  function budget(g) {
    const gesamt = Math.min(ENERGIE_MAX, Math.floor(gruppenwert(g) / ENERGIE_PRO_KP)) + (k().bonus[g.id] || 0);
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
    if (!g) return { ok: false, fehler: "Für Sektoren brauchst du eine Gruppe." };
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
    if (!g) return { ok: false, fehler: "Powerups wirken im Sektorenkampf nur mit Gruppe." };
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
      if (K.doppelzug[g.id]) return { ok: false, fehler: "Eure Gruppe hat diese Woche schon einen Doppelzug." };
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
        energie: sichtbar(s.id) ? Object.fromEntries(Object.entries(e).filter(([gid]) => d.gruppen[gid])) : null,
        schild: !!K.schilde[s.id] && (!sus || (g && K.schilde[s.id] === g.id) || sichtbar(s.id)),
        ziel: g ? erreichbar(g.id, s) && !s.basis : false };
    });
    const gruppen = Object.values(d.gruppen).map(x => ({ id: x.id, name: x.name, farbe: farbe(x.id),
      sektoren: K.sektoren.filter(s => s.besitzer === x.id).length, trophaeen: x.trophaeen || 0 }))
      .sort((a, b) => b.sektoren - a.sektoren || a.name.localeCompare(b.name));
    return { saison: K.saison, woche: K.woche, sektoren, gruppen, ich: g ? g.id : null,
      budget: g ? budget(g) : null, verlauf: K.verlauf.slice(0, 4),
      powerups: sus ? spiel.powerups(sus) : null,
      regeln: { einsatz: EINSATZ, einsatzPerfekt: EINSATZ_PERFEKT, minRichtig: MIN_RICHTIG, proKp: ENERGIE_PRO_KP, max: ENERGIE_MAX } };
  }

  function bonusGeben(gid, menge) { pruefe(); k().bonus[gid] = (k().bonus[gid] || 0) + menge; }

  pruefe();
  setInterval(() => { if (k().woche !== spiel.isoWoche()) pruefe(); }, 60000).unref();

  return { pruefe, ansicht, einsatzPruefen, einsatzAbschliessen, powerupEinsetzen, basisVergeben: g => { pruefe(); basisVergeben(g); farbe(g.id); speicher.speichern(); },
    gruppeWeg: gid => { gruppeWeg(gid); speicher.speichern(); }, neueSaison, bonusGeben, sektor };
}

module.exports = { erstelleKarte };
