/*
 * VocabDrill – Saisons, Teams, Gruppen, Rollen, Auszeichnungen
 * ------------------------------------------------------------
 * Saison = Schulhalbjahr: 1. Halbjahr 1. August – 31. Januar, 2. Halbjahr 1. Februar – 31. Juli.
 * Wechsel automatisch beim ersten Zugriff in der neuen Saison:
 *   1. Auszeichnungen der alten Saison vergeben (beste je Rolle, siegreiches Team in den Sektoren)
 *   2. alle SuS neu einteilen: 3 Teams, darin Gruppen mit höchstens 5 SuS – ausgeglichen nach Lernstand
 *   3. Rollen zurücksetzen (die SuS wählen neu), Sektorenkarte neu
 *
 * Die SuS wählen weder Gruppe noch Team – das Programm teilt zu (die Lehrkraft kann verschieben).
 * Neue SuS mitten in der Saison kommen ins kleinste Team, in eine Gruppe mit freiem Platz.
 *
 * Rollen (für die Raid-Kämpfe, siehe raid.js), pro Gruppe: 1 Tank, 1 Healer, Rest DPS (bei 5 SuS also 3 DPS).
 * Die SuS wählen ihre Rolle selbst, wer zuerst kommt; danach gilt sie für die ganze Saison (Lehrkraft kann zurücksetzen).
 */
"use strict";
const { heute } = require("./speicher.js");

const GRUPPE_MAX = 5;
const TEAMS = [
  { id: "t1", name: "Orion", farbe: "#9ccbb4" },
  { id: "t2", name: "Lyra", farbe: "#cdb173" },
  { id: "t3", name: "Draco", farbe: "#c4826d" }
];
const GRIECHISCH = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta", "Theta", "Iota", "Kappa"];
const ROLLEN = {
  tank: { name: "Tank", text: "Zieht im Raid die Schläge des Bosses auf sich: Beantworte vor jedem Schlag schnell eine Aufgabe richtig – sonst trifft der Boss deine DPS." },
  healer: { name: "Healer", text: "Hält im Raid alle am Leben: Vor jeder Aufgabe wählst du – Einzelheilung für den Tank oder Gruppenheilung für alle DPS." },
  dps: { name: "DPS", text: "Macht im Raid den Schaden am Boss – mit Aufgaben in seiner Schwäche. Je mehr richtige Antworten in Folge, desto stärker (Combo bis ×2)." }
};
// Auszeichnungen: Platz 1–3 je Rolle am Saisonende; kosmetisch: Titel und Namensrahmen
const TITEL = {
  tank: ["Unbrechbares Bollwerk", "Eiserne Wand", "Eiserne Wand"],
  healer: ["Herz der Crew", "Schutzengel", "Schutzengel"],
  dps: ["Bossbezwingung", "Sturmfront", "Sturmfront"]
};
const STUFEN = ["gold", "silber", "bronze"];

function saisonVon(d = new Date()) {
  const j = d.getFullYear(), m = d.getMonth() + 1;
  if (m >= 8) return { id: `${j}/${String(j + 1).slice(2)}-1`, titel: `${j}/${String(j + 1).slice(2)} · 1. Halbjahr`, ende: `${j + 1}-01-31` };
  if (m === 1) return { id: `${j - 1}/${String(j).slice(2)}-1`, titel: `${j - 1}/${String(j).slice(2)} · 1. Halbjahr`, ende: `${j}-01-31` };
  return { id: `${j - 1}/${String(j).slice(2)}-2`, titel: `${j - 1}/${String(j).slice(2)} · 2. Halbjahr`, ende: `${j}-07-31` };
}

function erstelleSaison(speicher, haken = {}) {
  const d = speicher.daten;
  const id = () => "g" + Math.random().toString(16).slice(2, 12);

  /* ---------- Teams und Gruppen ---------- */
  function teamsSicherstellen() {
    for (const t of TEAMS) d.teams[t.id] = { trophaeen: 0, ...d.teams[t.id], id: t.id, name: t.name, farbe: t.farbe };
  }
  const mitgliederVon = tid => Object.values(d.sus).filter(s => s.team === tid);
  const gruppenVon = tid => Object.values(d.gruppen).filter(g => g.team === tid);
  // Lernstand der letzten 28 Tage (für eine ausgeglichene Einteilung)
  function staerke(s) {
    const grenze = heute(new Date(Date.now() - 28 * 86400000));
    return Object.entries(s.tage || {}).filter(([t]) => t >= grenze).reduce((a, [, x]) => a + x, 0) + (s.xp || 0) * 0.05;
  }
  function neueGruppe(tid) {
    const belegt = new Set(gruppenVon(tid).map(g => g.name));
    const team = d.teams[tid];
    const name = GRIECHISCH.map(x => `${team.name} ${x}`).find(n => !belegt.has(n)) || `${team.name} ${gruppenVon(tid).length + 1}`;
    const g = { id: id(), name, team: tid, mitglieder: [], rollen: {}, erstellt: Date.now() };
    d.gruppen[g.id] = g;
    return g;
  }

  // Alle SuS neu einteilen: Schlangen-Verteilung nach Stärke auf 3 Teams, dann im Team auf Gruppen
  function einteilen(grund) {
    teamsSicherstellen();
    for (const g of Object.keys(d.gruppen)) delete d.gruppen[g];
    const alle = Object.values(d.sus).sort((a, b) => staerke(b) - staerke(a) || Math.random() - 0.5);
    const teams = TEAMS.map(() => []);
    alle.forEach((s, i) => { const runde = Math.floor(i / 3), pos = i % 3; teams[runde % 2 ? 2 - pos : pos].push(s); });
    teams.forEach((liste, ti) => {
      const tid = TEAMS[ti].id;
      const anzahl = Math.ceil(liste.length / GRUPPE_MAX);
      const gruppen = Array.from({ length: anzahl }, () => neueGruppe(tid));
      liste.forEach((s, i) => {
        const runde = Math.floor(i / anzahl), pos = i % anzahl;
        const g = gruppen[runde % 2 ? anzahl - 1 - pos : pos];
        g.mitglieder.push(s.id); s.team = tid; s.gruppe = g.id;
      });
    });
    speicher.speichern();
    speicher.protokoll(`Einteilung (${grund}): ${alle.length} SuS in ${Object.keys(d.gruppen).length} Gruppen, 3 Teams`);
  }

  // Neue SchülerIn mitten in der Saison: kleinstes Team, Gruppe mit freiem Platz
  function zuteilen(s) {
    teamsSicherstellen();
    const tid = TEAMS.map(t => t.id).sort((a, b) => mitgliederVon(a).length - mitgliederVon(b).length)[0];
    const frei = gruppenVon(tid).filter(g => g.mitglieder.length < GRUPPE_MAX).sort((a, b) => a.mitglieder.length - b.mitglieder.length)[0];
    const g = frei || neueGruppe(tid);
    g.mitglieder.push(s.id); s.team = tid; s.gruppe = g.id;
    speicher.speichern();
  }

  function entfernen(s) {
    const g = d.gruppen[s.gruppe];
    if (g) {
      g.mitglieder = g.mitglieder.filter(x => x !== s.id);
      delete g.rollen[s.id];
      if (!g.mitglieder.length) delete d.gruppen[g.id];
    }
    s.gruppe = null;
  }

  // Lehrkraft verschiebt eine SchülerIn in eine andere Gruppe (Rolle verfällt)
  function verschieben(s, gid) {
    const ziel = d.gruppen[gid];
    if (!ziel) return { ok: false, fehler: "Gruppe nicht gefunden" };
    if (ziel.id === s.gruppe) return { ok: true };
    if (ziel.mitglieder.length >= GRUPPE_MAX) return { ok: false, fehler: `${ziel.name} ist voll (höchstens ${GRUPPE_MAX}).` };
    entfernen(s);
    ziel.mitglieder.push(s.id); s.gruppe = ziel.id; s.team = ziel.team;
    speicher.speichern();
    return { ok: true };
  }

  /* ---------- Rollen ---------- */
  const rolleVon = s => { const g = d.gruppen[s.gruppe]; return (g && g.rollen[s.id]) || null; };
  function plaetze(g) {
    const n = g.mitglieder.length, belegt = { tank: 0, healer: 0, dps: 0 };
    for (const r of Object.values(g.rollen)) if (belegt[r] != null) belegt[r]++;
    const max = { tank: 1, healer: 1, dps: Math.max(1, n - 2) };
    return Object.fromEntries(Object.keys(ROLLEN).map(r => [r, { max: max[r], belegt: belegt[r], frei: max[r] - belegt[r] }]));
  }
  function rolleWaehlen(s, rolle) {
    const g = d.gruppen[s.gruppe];
    if (!g) return { ok: false, fehler: "Du bist noch keiner Gruppe zugeteilt." };
    if (!ROLLEN[rolle]) return { ok: false, fehler: "Unbekannte Rolle" };
    if (g.rollen[s.id]) return { ok: false, fehler: `Du bist schon ${ROLLEN[g.rollen[s.id]].name} – die Rolle gilt die ganze Saison.` };
    if (plaetze(g)[rolle].frei <= 0) return { ok: false, fehler: `In deiner Gruppe ist kein Platz mehr als ${ROLLEN[rolle].name}.` };
    g.rollen[s.id] = rolle;
    speicher.speichern();
    speicher.protokoll(`${s.name} spielt diese Saison ${ROLLEN[rolle].name} (${g.name})`);
    return { ok: true };
  }
  function rolleZuruecksetzen(s) { const g = d.gruppen[s.gruppe]; if (g) delete g.rollen[s.id]; speicher.speichern(); }

  /* ---------- Saison-Statistik je Rolle ---------- */
  function statPlus(s, rolle, menge) {
    if (!menge) return;
    const sid = d.saison.id;
    s.saisonStat = s.saisonStat || {};
    const st = s.saisonStat[sid] = s.saisonStat[sid] || {};
    st[rolle] = (st[rolle] || 0) + Math.round(menge);
  }
  function rollenWertung(sid = d.saison.id, n = 5) {
    return Object.fromEntries(Object.keys(ROLLEN).map(r => [r, Object.values(d.sus)
      .map(s => ({ s, wert: ((s.saisonStat || {})[sid] || {})[r] || 0 })).filter(x => x.wert > 0)
      .sort((a, b) => b.wert - a.wert).slice(0, n)]));
  }

  /* ---------- Kosmetik ---------- */
  function deko(s) {
    if (!s) return null;
    const e = (s.erfolge || []).find(x => x.id === s.titel) || null;
    const bester = (s.erfolge || []).reduce((b, x) => (x.platz && (!b || x.platz < b)) ? x.platz : b, 0);
    return { titel: e ? e.titel : "", rahmen: s.rahmenAus ? "" : (bester ? STUFEN[bester - 1] : "") };
  }
  function titelWaehlen(s, eid) {
    if (eid && !(s.erfolge || []).some(x => x.id === eid)) return { ok: false, fehler: "Diese Auszeichnung hast du nicht." };
    s.titel = eid || null;
    speicher.speichern();
    return { ok: true };
  }

  /* ---------- Saisonwechsel ---------- */
  function auszeichnen(alt) {
    const vergeben = [];
    const wertung = rollenWertung(alt.id, 3);
    for (const [rolle, liste] of Object.entries(wertung)) liste.forEach(({ s, wert }, i) => {
      s.erfolge = s.erfolge || [];
      const e = { id: `${alt.id}-${rolle}-${i + 1}`, saison: alt.id, saisonTitel: alt.titel, rolle, platz: i + 1, wert,
        titel: TITEL[rolle][i], text: `${i + 1}. Platz ${ROLLEN[rolle].name} · ${alt.titel}` };
      if (!s.erfolge.some(x => x.id === e.id)) s.erfolge.push(e);
      if (!s.titel) s.titel = e.id;
      vergeben.push({ name: s.name, rolle, platz: i + 1, titel: e.titel });
    });
    // Team mit den meisten Sektoren
    const sieger = haken.siegerTeam ? haken.siegerTeam() : null;
    if (sieger) for (const s of Object.values(d.sus).filter(x => x.team === sieger)) {
      s.erfolge = s.erfolge || [];
      const e = { id: `${alt.id}-sektoren`, saison: alt.id, saisonTitel: alt.titel, rolle: null, platz: 0,
        titel: `Herrschaft ${d.teams[sieger].name}`, text: `Siegerteam der Sektoren · ${alt.titel}` };
      if (!s.erfolge.some(x => x.id === e.id)) s.erfolge.push(e);
    }
    d.saisonArchiv = [{ id: alt.id, titel: alt.titel, sieger: sieger ? d.teams[sieger].name : null, vergeben }, ...(d.saisonArchiv || [])].slice(0, 20);
    speicher.protokoll(`Saison ${alt.titel} beendet: ${vergeben.length} Auszeichnungen${sieger ? ", Sektoren-Sieg " + d.teams[sieger].name : ""}`);
  }

  function pruefe() {
    teamsSicherstellen();
    const jetzt = saisonVon();
    if (!d.saison || !d.saison.id) {
      d.saison = { id: jetzt.id, titel: jetzt.titel, ende: jetzt.ende, start: Date.now() };
      einteilen("erste Saison");
      if (haken.neueSaison) haken.neueSaison();
      return;
    }
    if (d.saison.id !== jetzt.id) {
      auszeichnen(d.saison);
      d.saison = { id: jetzt.id, titel: jetzt.titel, ende: jetzt.ende, start: Date.now() };
      einteilen("neue Saison");
      if (haken.neueSaison) haken.neueSaison();
    }
    // Ältere Daten: SuS ohne Gruppe zuteilen
    for (const s of Object.values(d.sus)) if (!s.gruppe || !d.gruppen[s.gruppe]) { s.gruppe = null; zuteilen(s); }
  }

  return { pruefe, einteilen, zuteilen, entfernen, verschieben, rolleVon, rolleWaehlen, rolleZuruecksetzen, plaetze,
    statPlus, rollenWertung, deko, titelWaehlen, auszeichnen, aktuell: () => d.saison, GRUPPE_MAX };
}

module.exports = { erstelleSaison, saisonVon, ROLLEN, TEAMS, TITEL };
