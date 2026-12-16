/*
 * VocabDrill – Lernrunden
 * -----------------------
 * Der Server stellt die Fragen und prüft die Antworten; die Lösungen gehen erst nach der Antwort an den Browser.
 * So lassen sich Punkte nicht am Gerät „erschummeln“. Eine Runde hat 10 Fragen.
 *
 * Modi:
 *   rechtschreibung  deutsch → englisch tippen, Schreibweise muss genau stimmen
 *   uebersetzung     beide Richtungen tippen, kleine Tippfehler zählen als „fast richtig“
 *   synonym          englisches Wort → passendes Synonym aus 4 Möglichkeiten
 *   falsefriend      4 Wortpaare, eins ist ein False Friend – welches?
 *   grammatik        Prototyp: Lückensätze mit 4 Möglichkeiten
 *   satzbau          englischer Beispielsatz in gemischten Wörtern → in die richtige Reihenfolge bringen
 *   bedeutung        (nur im Raid) englisches Wort → deutsche Bedeutung aus 4 Möglichkeiten – schnell zu beantworten
 */
"use strict";
const crypto = require("node:crypto");
const { pruefe, varianten } = require("./inhalte.js");
const spiel = require("./spiel.js");

const FRAGEN_PRO_RUNDE = 10;
const MODI = ["rechtschreibung", "uebersetzung", "synonym", "falsefriend", "grammatik", "satzbau"];
const SATZ_MIN = 4, SATZ_MAX = 14;   // so viele Wörter darf ein Satz im Satzbau haben

const mische = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const erste = s => String(s).split(";")[0].trim();

// Wörter mit Fehlern kommen öfter dran, gut gekonnte seltener, neue etwas bevorzugt
function gewichteteAuswahl(woerter, stat, n) {
  const pool = woerter.map(w => {
    const [r, f] = stat[w.id] || [0, 0];
    const g = r + f === 0 ? 1.5 : Math.max(0.25, 1 + 2 * f - 0.5 * r);
    return { w, g };
  });
  const out = [];
  while (out.length < n && pool.length) {
    const summe = pool.reduce((a, p) => a + p.g, 0);
    let x = Math.random() * summe, i = 0;
    while (i < pool.length - 1 && (x -= pool[i].g) > 0) i++;
    out.push(pool.splice(i, 1)[0].w);
  }
  return out;
}

// Beispielsatz in Wörter zerlegen; das Satzzeichen am Ende steht fest und wird nicht mitgemischt
function satzTeile(satz) {
  const s = String(satz || "").trim().replace(/\s+/g, " ");
  const m = /^(.*?)([.!?]+)$/.exec(s);
  return { woerter: (m ? m[1] : s).split(" ").filter(Boolean), zeichen: m ? m[2] : "" };
}
const satzGlatt = s => String(s || "").toLowerCase().replace(/[.!?]+$/, "").replace(/\s+/g, " ").trim();

function pruefeFrage(f, antwort) {
  if (f.art === "satzbau") return satzGlatt(antwort) === satzGlatt(f.loesung) ? "richtig" : "falsch";
  if (f.art === "eingabe") return pruefe(antwort, f.loesung, f.sprache, f.streng);
  return String(antwort) === f.loesung ? "richtig" : "falsch";
}
// Was nach der Antwort an den Browser geht
function loesungFuer(f, antwort) {
  return { eingabe: String(antwort || ""),
    richtig: f.art === "eingabe" ? erste(f.loesung) : f.loesung,
    satz: f.art === "satzbau" ? f.loesung : "",
    alleRichtigen: f.art === "eingabe" ? f.loesung : "",
    wort: f.wort ? { en: f.wort.en, de: f.wort.de, erklaerung: f.wort.erklaerung, beispiel: f.wort.beispiel, synonyme: f.wort.synonyme } : null,
    ff: f.ff || null, erklaerung: f.erklaerungText || "" };
}
// Statistik je Wort und Modus
function statistik(sus, modus, f, gut) {
  if (f.wortId) {
    const s = sus.wortStat[f.wortId] || [0, 0];
    if (gut) s[0]++; else s[1]++;
    sus.wortStat[f.wortId] = s;
  }
  const ms = sus.modusStat[modus] || [0, 0];
  if (gut) ms[0]++; else ms[1]++;
  sus.modusStat[modus] = ms;
}

/**
 * haken.ereignis(sus, art, e)                      → Quests (quests.js): erfüllte Quests für die Rückmeldung
 * haken.heilWoerter(sus)                           → Wort-ids, die die Gruppe falsch hatte (Gruppenheilung im Raid)
 * haken.einsatzPruefen(sus, sektorId)              → { ok, fehler, sektor }
 * haken.einsatzAbschliessen(sus, sektorId, r, f)   → { ok, menge, text }
 */
function erstelleRunden(inhalte, haken = {}) {
  const ereignis = (sus, art, e) => haken.ereignis ? haken.ereignis(sus, art, e) : [];
  const runden = new Map();   // id → Runde (nur im Speicher; nach 2 h verworfen)
  setInterval(() => { const alt = Date.now() - 2 * 3600000; for (const [id, r] of runden) if (r.start < alt) runden.delete(id); }, 600000).unref();

  function fragenFuer(modus, sus, opt) {
    let woerter = inhalte.vokabeln();
    if (opt.thema && woerter.some(w => w.thema === opt.thema)) woerter = woerter.filter(w => w.thema === opt.thema);
    // Heil-Runde: Fehlerwörter der ganzen Gruppe (bei weniger als 10 wird mit gewichteter Auswahl aufgefüllt)
    if (opt.heilung && haken.heilWoerter) {
      const ids = new Set(haken.heilWoerter(sus));
      const fehler = woerter.filter(w => ids.has(w.id));
      if (fehler.length >= FRAGEN_PRO_RUNDE) woerter = fehler;
      else if (fehler.length) woerter = [...fehler, ...gewichteteAuswahl(woerter.filter(w => !ids.has(w.id)), sus.wortStat, FRAGEN_PRO_RUNDE - fehler.length)];
    }

    if (modus === "rechtschreibung") {
      return gewichteteAuswahl(woerter, sus.wortStat, FRAGEN_PRO_RUNDE).map(w => {
        const ziel = erste(w.en).replace(/^(to|the|a|an) /i, "").replace(/\s*\([^)]*\)/g, "");
        return { art: "eingabe", wortId: w.id, frage: w.de, hilfe: w.erklaerung, info: `${w.wortart ? w.wortart + " · " : ""}${ziel.length} Buchstaben`,
          sprache: "en", vorsatz: /^to /i.test(w.en) ? "to" : /^the /i.test(w.en) ? "the" : "", loesung: w.en, streng: true, wort: w };
      });
    }
    if (modus === "uebersetzung") {
      const richtung = ["de-en", "en-de", "mix"].includes(opt.richtung) ? opt.richtung : "mix";
      return gewichteteAuswahl(woerter, sus.wortStat, FRAGEN_PRO_RUNDE).map(w => {
        const r = richtung === "mix" ? (Math.random() < 0.5 ? "de-en" : "en-de") : richtung;
        return r === "de-en"
          ? { art: "eingabe", wortId: w.id, richtung: r, frage: w.de, hilfe: w.erklaerung, sprache: "en", loesung: w.en, streng: false, wort: w }
          : { art: "eingabe", wortId: w.id, richtung: r, frage: w.en, hilfe: w.erklaerung, sprache: "de", loesung: w.de, streng: false, wort: w };
      });
    }
    if (modus === "synonym") {
      const mitSyn = woerter.filter(w => w.synonyme.length);
      const alle = inhalte.vokabeln();
      return gewichteteAuswahl(mitSyn.length >= 4 ? mitSyn : alle.filter(w => w.synonyme.length), sus.wortStat, FRAGEN_PRO_RUNDE).map(w => {
        const richtig = w.synonyme[crypto.randomInt(w.synonyme.length)];
        const tabu = new Set([...w.synonyme, ...varianten(w.en, "en")].map(s => s.toLowerCase()));
        // Ablenker: andere Wörter derselben Wortart, die kein Synonym sind
        const kandidaten = mische(alle.filter(x => x.id !== w.id && (!w.wortart || x.wortart === w.wortart)))
          .map(x => erste(x.en).replace(/^(to|the|a|an) /i, "")).filter(x => !tabu.has(x.toLowerCase()));
        const optionen = mische([richtig, ...[...new Set(kandidaten)].slice(0, 3)]);
        return { art: "auswahl", wortId: w.id, frage: erste(w.en).replace(/^(the|a|an) /i, ""), info: w.wortart, hilfe: w.erklaerung,
          optionen, loesung: richtig, wort: w };
      });
    }
    if (modus === "falsefriend") {
      return mische(inhalte.falseFriends).slice(0, FRAGEN_PRO_RUNDE).map(ff => {
        const echt = mische(inhalte.echtePaare).slice(0, 3).map(p => ({ en: p.en, de: p.de }));
        const optionen = mische([{ en: ff.en, de: ff.klingtWie, falsch: true }, ...echt]);
        return { art: "paare", ffId: ff.id, frage: "Welche Übersetzung ist falsch, obwohl sie richtig klingt?",
          optionen: optionen.map(o => `${o.en} – ${o.de}`), loesung: `${ff.en} – ${ff.klingtWie}`, ff };
      });
    }
    if (modus === "satzbau") {
      const passt = w => { const n = satzTeile(w.beispiel).woerter.length; return n >= SATZ_MIN && n <= SATZ_MAX; };
      let pool = woerter.filter(passt);
      if (pool.length < FRAGEN_PRO_RUNDE) pool = inhalte.vokabeln().filter(passt);
      return gewichteteAuswahl(pool, sus.wortStat, FRAGEN_PRO_RUNDE).map(w => {
        const { woerter: t, zeichen } = satzTeile(w.beispiel);
        // Großbuchstabe am Satzanfang würde das erste Wort verraten (außer „I“ und Wörtern wie „TV“)
        const klein = t.map((x, i) => i === 0 && x !== "I" && /^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x);
        let optionen = mische(klein);
        for (let i = 0; i < 5 && optionen.join(" ") === klein.join(" "); i++) optionen = mische(klein);
        return { art: "satzbau", wortId: w.id, frage: erste(w.de), info: `${t.length} Wörter`,
          optionen, zeichen, loesung: t.join(" ") + zeichen, wort: w };
      });
    }
    if (modus === "bedeutung") {
      const alle = inhalte.vokabeln();
      return gewichteteAuswahl(woerter, sus.wortStat, FRAGEN_PRO_RUNDE).map(w => {
        const richtig = erste(w.de);
        const kandidaten = mische(alle.filter(x => x.id !== w.id && (!w.wortart || x.wortart === w.wortart)))
          .map(x => erste(x.de)).filter(x => x.toLowerCase() !== richtig.toLowerCase());
        const optionen = mische([richtig, ...[...new Set(kandidaten)].slice(0, 3)]);
        return { art: "auswahl", wortId: w.id, frage: erste(w.en), info: w.wortart, optionen, loesung: richtig, wort: w };
      });
    }
    if (modus === "grammatik") {
      const thema = inhalte.grammatik.themen.find(t => t.id === opt.thema) || null;
      const aufgaben = thema ? thema.aufgaben.map(a => ({ ...a, thema })) : inhalte.grammatik.themen.flatMap(t => t.aufgaben.map(a => ({ ...a, thema: t })));
      return mische(aufgaben).slice(0, FRAGEN_PRO_RUNDE).map(a => ({ art: "auswahl", frage: a.satz, info: a.thema.titel,
        optionen: mische(a.optionen), loesung: a.loesung, erklaerungText: a.erklaerung }));
    }
    return [];
  }

  // Was der Browser von einer Frage sehen darf (ohne Lösung)
  const oeffentlich = (f, i, n) => ({ nr: i + 1, von: n, art: f.art, frage: f.frage, info: f.info || "", hilfe: f.hilfe || "",
    optionen: f.optionen || null, richtung: f.richtung || "", vorsatz: f.vorsatz || "", zeichen: f.zeichen || "" });

  function starte(sus, modus, opt = {}) {
    // Einsatz-Runde für einen Sektor: Übersetzung im Wortfeld des Sektors
    if (opt.einsatz) {
      const p = haken.einsatzPruefen ? haken.einsatzPruefen(sus, opt.einsatz) : { ok: false, fehler: "Sektoren sind aus." };
      if (!p.ok) return { ok: false, fehler: p.fehler };
      modus = "uebersetzung"; opt = { einsatz: p.sektor.id, thema: p.sektor.thema, richtung: "mix" };
    } else opt = { thema: opt.thema, richtung: opt.richtung };
    if (!MODI.includes(modus)) return { ok: false, fehler: "Unbekannter Modus" };
    const fragen = fragenFuer(modus, sus, opt);
    if (!fragen.length) return { ok: false, fehler: "Für diese Auswahl gibt es noch keine Aufgaben." };
    // Alte, offene Runden derselben Person verwerfen
    for (const [id, r] of runden) if (r.susId === sus.id) runden.delete(id);
    const id = crypto.randomBytes(12).toString("hex");
    runden.set(id, { id, susId: sus.id, modus, fragen, i: 0, combo: 0, punkte: 0, richtig: 0, fehler: 0, start: Date.now(), opt });
    return { ok: true, runde: id, modus, einsatz: opt.einsatz || null, frage: oeffentlich(fragen[0], 0, fragen.length) };
  }

  function beantworte(sus, rundeId, antwort) {
    const r = runden.get(rundeId);
    if (!r || r.susId !== sus.id) return { ok: false, fehler: "Runde abgelaufen – bitte neu starten." };
    const f = r.fragen[r.i];
    if (!f) return { ok: false, fehler: "Runde ist schon vorbei." };

    const ergebnis = pruefeFrage(f, antwort);

    let basis = 0;
    if (ergebnis === "richtig") basis = spiel.PUNKTE[r.modus];
    if (ergebnis === "fast") basis = spiel.PUNKTE.uebersetzungFast;
    if (basis) { r.combo++; r.richtig++; } else { r.combo = 0; r.fehler++; }
    // Combo: ab 3 richtigen in Folge +10 % je weitere 3, höchstens +50 %
    const faktor = 1 + Math.min(0.5, Math.floor(r.combo / 3) * 0.1);
    const punkte = Math.round(basis * faktor);
    r.punkte += punkte;

    statistik(sus, r.modus, f, !!basis);
    spiel.gutschreiben(sus, punkte);
    const quests = ereignis(sus, "antwort", { modus: r.modus, ergebnis, combo: r.combo });

    const loesung = {
      ...loesungFuer(f, antwort), ergebnis, punkte, combo: r.combo, faktor, quests };

    r.i++;
    let ende = null, naechste = null;
    if (r.i < r.fragen.length) naechste = oeffentlich(r.fragen[r.i], r.i, r.fragen.length);
    else {
      const vorher = (sus.best && sus.best[r.modus]) || 0;
      const rekord = r.punkte > vorher;
      if (rekord) sus.best[r.modus] = r.punkte;
      sus.runden = (sus.runden || 0) + 1;
      if (r.fehler === 0) sus.perfektWoche = spiel.isoWoche();
      ende = { punkte: r.punkte, richtig: r.richtig, fehler: r.fehler, von: r.fragen.length, rekord, bisher: vorher,
        quests: ereignis(sus, "runde", { modus: r.modus, richtig: r.richtig, fehler: r.fehler }) };
      if (r.opt.einsatz && haken.einsatzAbschliessen) {
        ende.einsatz = haken.einsatzAbschliessen(sus, r.opt.einsatz, r.richtig, r.fehler);
        if (ende.einsatz.quests) ende.quests.push(...ende.einsatz.quests);
      }
      runden.delete(r.id);
    }
    return { ok: true, loesung, naechste, ende };
  }

  // Einzelne Aufgaben für den Live-Raid (raid.js): interne Frage mit Lösung – nie direkt an den Browser geben
  function aufgabe(modus, sus, opt = {}) { return fragenFuer(modus, sus, opt)[0] || null; }

  return { starte, beantworte, aufgabe, oeffentlich: f => oeffentlich(f, 0, 1), pruefeFrage, loesungFuer, statistik, MODI };
}

module.exports = { erstelleRunden, MODI, pruefeFrage };
