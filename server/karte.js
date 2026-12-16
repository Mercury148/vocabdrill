/*
 * VocabDrill – Sektoren (PvP): Territorialkampf der Teams auf einer Sechseck-Karte
 * -------------------------------------------------------------------------------
 * 37 Sektoren (Radius 3). Jeder Sektor gehört zu einem Wortfeld bzw. einer Unit. Es kämpfen die 3 TEAMS (saison.js);
 * jedes Team hat eine Basis an einer Ecke der Karte, die nicht eingenommen werden kann. Saison = Schulhalbjahr.
 *
 * Woche für Woche:
 *   - Angreifen und Verstärken kostet ENERGIE aus dem eigenen Konto (quests.js – Energie gibt es für Quests).
 *   - Eingesetzt wird über eine EINSATZ-RUNDE im Wortfeld des Sektors (10 Aufgaben Übersetzung). Ab 7 richtigen
 *     kostet sie EINSATZ_KOSTEN Energie und bringt EINSATZ Sektor-Energie (fehlerfrei EINSATZ_PERFEKT) in den Sektor.
 *     Unter 7 richtigen kostet sie nichts.
 *   - Ziel: eigener Sektor (verstärken) oder ein an eigenes Gebiet angrenzender Sektor (angreifen).
 *   - Das Team, das diese oder letzte Woche als erstes seinen Raid-Boss besiegt hat, bekommt +25 % auf Angriffe.
 *   - Wer welche Energie wo hat, sehen nur die eigenen Leute – außer mit Scanner oder Störsender.
 *   - Auswertung Montag 0 Uhr: Pro Sektor gewinnt die meiste Energie. Die Besitzenden haben ×1,2 und eine Grundwache.
 *     Gleichstand: Besitz bleibt; sonst entscheidet Präzision; sonst bleibt der Sektor wie er ist.
 *
 * ENERGIEMATRIX: Das größte Netz aus direkt verbundenen Sektoren eines Teams (Basis zählt mit) erhöht die Energie aus
 * Quests: +5 % je Sektor über den ersten hinaus, höchstens +75 %.
 *
 * SPEZIALFELDER (gleichmäßig verteilt, damit kein Team bevorzugt ist):
 *   reaktor     Mitte der Karte: +20 % Raid-Schaden für alle DPS des Teams
 *   bollwerk    die 3 freien Ecken: der Sektor und angrenzende Sektoren desselben Teams verteidigen mit ×1,5 statt ×1,2
 *   stoersender zwischen je zwei Basen: einmal pro Woche einen fremden Sektor stören – er verliert in der nächsten
 *               Auswertung Verteidigungsbonus und Grundwache, und das störende Team sieht die Energie darin
 *
 * Powerups (je SchülerIn einmal pro Woche, wirken für das Team):
 *   scanner   Energie aller Teams in einem Sektor sehen
 *   schild    eigener Sektor kann diese Woche nicht verloren gehen
 *   overdrive +50 % auf die eigene Energie in einem Sektor
 *   doppelzug ein nicht angrenzender Sektor wird diese Woche zum gültigen Ziel
 *   fehlerfrei („Präzision“) gewinnt einen Gleichstand in einem Sektor
 */
"use strict";
const spiel = require("./spiel.js");

const RADIUS = 3;
const NACHBARN = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const EINSATZ_KOSTEN = 10, EINSATZ = 10, EINSATZ_PERFEKT = 15, MIN_RICHTIG = 7;
const VERTEIDIGUNG = 1.2, BOLLWERK_VERTEIDIGUNG = 1.5, WACHE = 5;
const MATRIX_JE_SEKTOR = 0.05, MATRIX_MAX = 0.75, ANGRIFFS_BONUS = 0.25, REAKTOR_BONUS = 0.2;
// Basen der 3 Teams: jede zweite Ecke der Karte (120° auseinander)
const BASEN = { t1: { q: 0, r: -3 }, t2: { q: 3, r: 0 }, t3: { q: -3, r: 3 } };
const SPEZIAL = {
  reaktor: { name: "Reaktor", kurz: "+20 % Raid-Schaden", text: "Alle DPS des Teams machen im Raid 20 % mehr Schaden.", felder: [[0, 0]] },
  bollwerk: { name: "Bollwerk", kurz: "Verteidigung ×1,5", text: "Dieser Sektor und angrenzende Sektoren desselben Teams verteidigen mit ×1,5 statt ×1,2.", felder: [[3, -3], [-3, 0], [0, 3]] },
  stoersender: { name: "Störsender", kurz: "1× pro Woche stören", text: "Einmal pro Woche: einen fremden Sektor stören. Er verliert bei der nächsten Auswertung Verteidigungsbonus und Grundwache, und ihr seht die Energie darin.", felder: [[2, -2], [-2, 0], [0, 2]] }
};
const spezialAn = (q, r) => Object.keys(SPEZIAL).find(k => SPEZIAL[k].felder.some(([a, b]) => a === q && b === r)) || null;

const abstand = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

/**
 * haken.energie          quests.js: { hat(s, n), ausgeben(s, n), ereignis(s, art, e) }
 * haken.angriffsBonus(t) → true, wenn das Team gerade den Erstbesieger-Bonus aus dem Raid hat
 */
function erstelleKarte(speicher, inhalte, haken = {}) {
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
      thema: themen[i % themen.length] || "Allgemein", besitzer: null, basis: null, spezial: spezialAn(f.q, f.r) }));
    for (const s of sektoren) for (const [tid, b] of Object.entries(BASEN)) if (s.q === b.q && s.r === b.r) { s.basis = tid; s.besitzer = tid; }
    d.karte = { saison: saison.id || "", saisonTitel: saison.titel || "", start: Date.now(), woche: spiel.isoWoche(), sektoren,
      einsatz: {}, scans: {}, schilde: {}, overdrive: {}, praezision: {}, doppelzug: {}, gestoert: {}, stoerungen: {}, verlauf: [] };
    speicher.speichern();
    speicher.protokoll(protokollText || `Sektoren: neue Karte für ${saison.titel || "die Saison"}`);
  }

  const team = tid => d.teams[tid] || null;
  const farbe = tid => (team(tid) || {}).farbe || "#66735f";

  function pruefe() {
    // Alte Karte aus der Zeit vor den Teams (Gruppen als Besitzer) oder ohne Sektoren → neu
    if (!d.karte || !Array.isArray(d.karte.sektoren) || !d.karte.sektoren.length || d.karte.sektoren.some(s => s.basis && !d.teams[s.basis])) neueSaison();
    // Ältere Karten (vor den Spezialfeldern): Felder ergänzen
    const K = k();
    for (const s of K.sektoren) if (s.spezial === undefined) s.spezial = s.basis ? null : spezialAn(s.q, s.r);
    for (const f of ["einsatz", "scans", "schilde", "overdrive", "praezision", "doppelzug", "gestoert", "stoerungen"]) K[f] = K[f] || {};
    if (K.woche !== spiel.isoWoche()) auswerten();
  }
  // Team mit den meisten Sektoren (ohne Basen); bei Gleichstand keins
  function siegerTeam() {
    const n = {};
    for (const s of k().sektoren) if (s.besitzer && !s.basis) n[s.besitzer] = (n[s.besitzer] || 0) + 1;
    const liste = Object.entries(n).sort((a, b) => b[1] - a[1]);
    return liste.length && (liste.length === 1 || liste[0][1] > liste[1][1]) ? liste[0][0] : null;
  }

  /* ---------- Energiematrix und Spezialfelder ---------- */
  const nachbarnVon = s => k().sektoren.filter(x => abstand(x, s) === 1);
  // Größtes Netz aus direkt verbundenen Sektoren eines Teams (Basis zählt mit)
  function netz(tid) {
    const eigene = k().sektoren.filter(s => s.besitzer === tid), gesehen = new Set();
    let groesstes = 0;
    for (const start of eigene) {
      if (gesehen.has(start.id)) continue;
      let n = 0; const stapel = [start]; gesehen.add(start.id);
      while (stapel.length) {
        const s = stapel.pop(); n++;
        for (const x of nachbarnVon(s)) if (x.besitzer === tid && !gesehen.has(x.id)) { gesehen.add(x.id); stapel.push(x); }
      }
      groesstes = Math.max(groesstes, n);
    }
    return groesstes;
  }
  function matrixTeam(tid) {
    pruefe();
    const n = netz(tid);
    return { netz: n, faktor: Math.round(100 * (1 + Math.min(MATRIX_MAX, MATRIX_JE_SEKTOR * Math.max(0, n - 1)))) / 100 };
  }
  const matrix = s => s && s.team && d.teams[s.team] ? matrixTeam(s.team) : { netz: 0, faktor: 1 };
  const spezialAnzahl = (tid, art) => k().sektoren.filter(s => s.besitzer === tid && s.spezial === art).length;
  const raidBonus = tid => { pruefe(); return spezialAnzahl(tid, "reaktor") ? REAKTOR_BONUS : 0; };
  function verteidigung(s, tid) {
    const bollwerk = [s, ...nachbarnVon(s)].some(x => x.spezial === "bollwerk" && x.besitzer === tid);
    return bollwerk ? BOLLWERK_VERTEIDIGUNG : VERTEIDIGUNG;
  }
  const stoerLadungen = tid => Math.max(0, spezialAnzahl(tid, "stoersender") - (k().stoerungen[tid] || 0));
  const angriffsBonus = tid => haken.angriffsBonus && haken.angriffsBonus(tid) ? ANGRIFFS_BONUS : 0;

  /* ---------- Wochenauswertung ---------- */
  function auswerten() {
    const K = k(), meldungen = [];
    for (const s of K.sektoren) {
      if (s.basis) continue;
      const e = { ...(K.einsatz[s.id] || {}) };
      for (const gid of K.overdrive[s.id] || []) if (e[gid]) e[gid] *= 1.5;
      const alt = s.besitzer;
      if (alt && d.teams[alt]) e[alt] = K.gestoert[s.id] ? (e[alt] || 0) : (e[alt] || 0) * verteidigung(s, alt) + WACHE;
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
        meldungen.push({ sektor: s.id, thema: s.thema, von: alt ? d.teams[alt].name : null, an: d.teams[sieger].name, spezial: s.spezial });
        s.besitzer = sieger;
      }
    }
    K.verlauf.unshift({ woche: K.woche, meldungen });
    K.verlauf = K.verlauf.slice(0, 12);
    speicher.protokoll(`Sektoren: Woche ${K.woche} ausgewertet, ${meldungen.length} Sektoren haben den Besitz gewechselt`);
    Object.assign(K, { woche: spiel.isoWoche(), einsatz: {}, scans: {}, schilde: {}, overdrive: {}, praezision: {}, doppelzug: {}, gestoert: {}, stoerungen: {} });
    for (const s of d.sus ? Object.values(d.sus) : []) if (s.powerupsBenutzt) for (const w of Object.keys(s.powerupsBenutzt)) if (w < K.woche) delete s.powerupsBenutzt[w];
    speicher.speichern();
  }

  /* ---------- Regeln ---------- */
  const sektor = id => k().sektoren.find(s => s.id === id);
  // Hier heißt „g“ immer das TEAM der SchülerIn
  const gruppeVon = s => (s && s.team && d.teams[s.team]) || null;
  function erreichbar(gid, ziel) {
    if (!ziel || (ziel.basis && ziel.basis !== gid)) return false;
    if (ziel.besitzer === gid) return true;
    if (k().doppelzug[gid] === ziel.id) return true;
    return k().sektoren.some(s => s.besitzer === gid && abstand(s, ziel) === 1);
  }
  const hatEnergie = (s, n) => !haken.energie || haken.energie.hat(s, n);

  // Vor der Einsatz-Runde: darf diese SchülerIn hier einsetzen?
  function einsatzPruefen(sus, sid) {
    pruefe();
    const g = gruppeVon(sus), s = sektor(sid);
    if (!g) return { ok: false, fehler: "Du bist noch keinem Team zugeteilt." };
    if (!s) return { ok: false, fehler: "Diesen Sektor gibt es nicht." };
    if (s.basis) return { ok: false, fehler: s.basis === g.id ? "Eure Basis ist sicher – setzt Energie lieber woanders ein." : "Basen können nicht angegriffen werden." };
    if (!erreichbar(g.id, s)) return { ok: false, fehler: "Dieser Sektor grenzt nicht an euer Gebiet. (Tipp: Powerup Doppelzug)" };
    if (!hatEnergie(sus, EINSATZ_KOSTEN)) return { ok: false, fehler: `Ein Einsatz kostet ${EINSATZ_KOSTEN} Energie. Energie bekommst du für Daily und Weekly Quests.` };
    return { ok: true, sektor: s, gruppe: g };
  }

  // Nach der Einsatz-Runde
  function einsatzAbschliessen(sus, sid, richtig, fehler) {
    const p = einsatzPruefen(sus, sid);
    if (!p.ok) return { ok: false, text: p.fehler };
    if (richtig < MIN_RICHTIG) return { ok: false, text: `Einsatz gescheitert: ${richtig}/10 richtig, nötig sind ${MIN_RICHTIG}. Es hat dich keine Energie gekostet – versuch es noch einmal!` };
    if (haken.energie && !haken.energie.ausgeben(sus, EINSATZ_KOSTEN)) return { ok: false, text: "Nicht genug Energie." };
    const angriff = p.sektor.besitzer !== p.gruppe.id;
    const bonus = angriff ? angriffsBonus(p.gruppe.id) : 0;
    const menge = Math.round((fehler === 0 ? EINSATZ_PERFEKT : EINSATZ) * (1 + bonus));
    const K = k();
    K.einsatz[sid] = K.einsatz[sid] || {};
    K.einsatz[sid][p.gruppe.id] = (K.einsatz[sid][p.gruppe.id] || 0) + menge;
    speicher.speichern();
    const quests = haken.energie ? haken.energie.ereignis(sus, "sektor", { angriff }) : [];
    return { ok: true, menge, angriff, quests,
      text: `−${EINSATZ_KOSTEN} Energie → +${menge} in Sektor ${sid.slice(1)} (${p.sektor.thema}) – ${angriff ? "angegriffen" : "verstärkt"}!${bonus ? " (inkl. Erstbesieger-Bonus)" : ""}` };
  }

  /* ---------- Störsender ---------- */
  function stoeren(sus, sid) {
    pruefe();
    const g = gruppeVon(sus), s = sektor(sid), K = k();
    if (!g) return { ok: false, fehler: "Du bist noch keinem Team zugeteilt." };
    if (!s || s.basis || !s.besitzer || s.besitzer === g.id) return { ok: false, fehler: "Stören geht nur auf einen Sektor eines anderen Teams (keine Basis)." };
    if (!stoerLadungen(g.id)) return { ok: false, fehler: "Euer Team hat diese Woche keinen Störimpuls mehr. Haltet einen Störsender, dann gibt es jede Woche einen." };
    if (K.gestoert[sid]) return { ok: false, fehler: "Dieser Sektor ist schon gestört." };
    K.gestoert[sid] = g.id;
    K.stoerungen[g.id] = (K.stoerungen[g.id] || 0) + 1;
    K.scans[g.id] = K.scans[g.id] || []; if (!K.scans[g.id].includes(sid)) K.scans[g.id].push(sid);
    speicher.speichern();
    speicher.protokoll(`Störsender: ${sus.name} (${g.name}) stört ${sid}`);
    return { ok: true, text: `Sektor ${sid.slice(1)} ist gestört: keine Verteidigung bei der nächsten Auswertung.` };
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
    return { ok: true, text: `${pu.name} auf Sektor ${sid.slice(1)} eingesetzt.` };
  }

  /* ---------- Ansicht ---------- */
  // sus: SchülerIn (sieht eigene Energie + gescannte) oder null für die Lehrkraft (sieht alles)
  function ansicht(sus) {
    pruefe();
    const K = k(), g = sus ? gruppeVon(sus) : null;
    const sichtbar = sid => !sus || (g && (K.scans[g.id] || []).includes(sid));
    const sektoren = K.sektoren.map(s => {
      const e = K.einsatz[s.id] || {};
      return { id: s.id, q: s.q, r: s.r, thema: s.thema, besitzer: s.besitzer, basis: s.basis, spezial: s.spezial,
        eigeneEnergie: g ? e[g.id] || 0 : null,
        energie: sichtbar(s.id) ? Object.fromEntries(Object.entries(e).filter(([gid]) => d.teams[gid])) : null,
        schild: !!K.schilde[s.id] && (!sus || (g && K.schilde[s.id] === g.id) || sichtbar(s.id)),
        gestoert: !!K.gestoert[s.id] && (!sus || (g && (K.gestoert[s.id] === g.id || s.besitzer === g.id))),
        ziel: g ? erreichbar(g.id, s) && !s.basis : false };
    });
    const teams = Object.values(d.teams).map(x => ({ id: x.id, name: x.name, farbe: farbe(x.id),
      sektoren: K.sektoren.filter(s => s.besitzer === x.id && !s.basis).length, trophaeen: x.trophaeen || 0,
      netz: netz(x.id), spezial: Object.fromEntries(Object.keys(SPEZIAL).map(a => [a, spezialAnzahl(x.id, a)])),
      mitglieder: Object.values(d.sus).filter(s => s.team === x.id).length }))
      .sort((a, b) => b.sektoren - a.sektoren || a.name.localeCompare(b.name));
    return { saison: K.saisonTitel || K.saison, woche: K.woche, sektoren, teams, ich: g ? g.id : null,
      energie: sus && typeof sus.energie === "number" ? sus.energie : null,
      matrix: g ? matrixTeam(g.id) : null, angriffsBonus: g ? angriffsBonus(g.id) : 0,
      stoerLadungen: g ? stoerLadungen(g.id) : 0, verlauf: K.verlauf.slice(0, 4),
      powerups: sus ? spiel.powerups(sus) : null,
      spezialInfo: SPEZIAL,
      regeln: { kosten: EINSATZ_KOSTEN, einsatz: EINSATZ, einsatzPerfekt: EINSATZ_PERFEKT, minRichtig: MIN_RICHTIG, wache: WACHE,
        verteidigung: VERTEIDIGUNG, bollwerk: BOLLWERK_VERTEIDIGUNG, matrixJe: MATRIX_JE_SEKTOR, matrixMax: MATRIX_MAX, angriffsBonus: ANGRIFFS_BONUS } };
  }

  pruefe();
  setInterval(() => { if (k().woche !== spiel.isoWoche()) pruefe(); }, 60000).unref();

  return { pruefe, ansicht, einsatzPruefen, einsatzAbschliessen, powerupEinsetzen, stoeren, neueSaison, sektor, siegerTeam,
    matrix, matrixTeam, raidBonus, EINSATZ_KOSTEN };
}

module.exports = { erstelleKarte, SPEZIAL, BASEN };
