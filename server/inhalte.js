/*
 * VocabDrill – Lerninhalte einlesen und Antworten prüfen
 * ------------------------------------------------------
 * Quellen (Ordner inhalte/): vokabeln.txt, falsefriends.txt, tiere.txt, grammatik.json.
 * Dazu kommen die Vokabeln, die die Lehrkraft importiert hat (daten.eigeneVokabeln, z. B. aus Access 5 Hessen).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const zeilen = datei => fs.readFileSync(datei, "utf8").split(/\r?\n/).map(z => z.trim());
const teile = z => z.split("|").map(t => t.trim());
const liste = t => (t || "").split(",").map(x => x.trim()).filter(Boolean);

function ladeVokabeln(datei) {
  const woerter = []; let thema = "Allgemein"; let nr = 0;
  for (const z of zeilen(datei)) {
    if (!z) continue;
    if (z.startsWith("## ")) { thema = z.slice(3).trim(); continue; }
    if (z.startsWith("#")) continue;
    const [en, de, wortart, erklaerung, beispiel, syn] = teile(z);
    if (!en || !de) continue;
    woerter.push({ id: "v" + String(++nr).padStart(3, "0"), en, de, wortart: wortart || "", erklaerung: erklaerung || "",
      beispiel: beispiel || "", synonyme: liste(syn), thema, quelle: "start" });
  }
  return woerter;
}

function ladeFalseFriends(datei) {
  const falsch = [], echt = []; let teil = "falsch";
  for (const z of zeilen(datei)) {
    if (!z) continue;
    if (z === "## falsch" || z === "## echt") { teil = z.slice(3); continue; }
    if (z.startsWith("#")) continue;
    const t = teile(z);
    if (teil === "falsch" && t.length >= 4) falsch.push({ id: "ff" + (falsch.length + 1), en: t[0], klingtWie: t[1], richtig: t[2], erklaerung: t[3], stattDessen: t[4] || "" });
    if (teil === "echt" && t.length >= 2) echt.push({ en: t[0], de: t[1] });
  }
  return { falsch, echt };
}

// Fakten zu den Tieren für den Ladebildschirm: Name | Fakt (englisch, B1)
function ladeFakten(datei) {
  const fakten = new Map();
  if (!fs.existsSync(datei)) return fakten;
  for (const z of zeilen(datei)) {
    if (!z || z.startsWith("#")) continue;
    const i = z.indexOf("|"); if (i < 0) continue;
    fakten.set(z.slice(0, i).trim().toLowerCase(), z.slice(i + 1).trim());
  }
  return fakten;
}

// Steckbriefe: Name | schlüssel: wert | … (echte Werte, englisch) – für den Ladebildschirm wird zufällig einer gezogen
const STAT_NAMEN = { size: "Size", weight: "Weight", home: "Lives in", food: "Eats", enemies: "Enemies", population: "Population",
  status: "Red List status", life: "Lifespan", speed: "Top speed", dives: "Dives", quills: "Quills", nest: "Nest", produces: "Makes" };
const ROTE_LISTE = { LC: "Least Concern", NT: "Near Threatened", VU: "Vulnerable", EN: "Endangered", CR: "Critically Endangered",
  EW: "Extinct in the Wild", EX: "Extinct", DD: "Data Deficient" };
function ladeStats(datei) {
  const stats = new Map();
  if (!fs.existsSync(datei)) return stats;
  for (const z of zeilen(datei)) {
    if (!z || z.startsWith("#")) continue;
    const [name, ...rest] = teile(z);
    const liste = rest.map(x => { const i = x.indexOf(":"); return i > 0 ? { id: x.slice(0, i).trim(), wert: x.slice(i + 1).trim() } : null; })
      .filter(x => x && x.wert)
      .map(x => x.id === "status" && /^domestic/.test(x.wert) ? { id: "status", name: "Status", wert: "domestic animal – kept and bred by people", gefaehrdet: false }
        : ({ id: x.id, name: STAT_NAMEN[x.id] || x.id, wert: x.id === "status" ? x.wert.replace(/\b(LC|NT|VU|EN|CR|EW|EX|DD)\b/g, c => ROTE_LISTE[c]) : x.wert,
        gefaehrdet: x.id === "status" && /\b(VU|EN|CR|EW)\b/.test(x.wert) }));
    if (name && liste.length) stats.set(name.toLowerCase(), liste);
  }
  return stats;
}

function ladeTiere(datei) {
  const tiere = [];
  for (const z of zeilen(datei)) {
    if (!z || z.startsWith("#")) continue;
    const [name, jahr] = teile(z);
    tiere.push(jahr ? { name, ausgestorben: +jahr } : { name });
  }
  return tiere;
}

/* ---------- Antworten vergleichen ---------- */

// Kleinbuchstaben, Satzzeichen weg, Leerzeichen vereinheitlichen
const glatt = s => String(s || "").toLowerCase().normalize("NFC").replace(/[’`´]/g, "'")
  .replace(/[.,!?;:"“”„()]/g, " ").replace(/\s+/g, " ").trim();

// Alle akzeptierten Schreibweisen eines Eintrags: Alternativen mit ";" getrennt, Teile in Klammern freiwillig,
// "to" vor Verben und Artikel (the, a, der/die/das) freiwillig, "(in)" als weibliche Form.
function varianten(eintrag, sprache) {
  const out = new Set();
  for (const roh of String(eintrag).split(";").map(s => s.trim()).filter(Boolean)) {
    const formen = new Set([roh]);
    // Klammern: einmal ohne den Teil, einmal mit (ohne Klammerzeichen), bei "(in)" direkt angehängt
    if (/\(/.test(roh)) {
      formen.add(roh.replace(/\s*\([^)]*\)/g, ""));
      formen.add(roh.replace(/\(([^)]*)\)/g, "$1"));
    }
    for (let f of formen) {
      f = glatt(f.replace(/\bder\/die\b/gi, "").replace(/\bdie\/der\b/gi, ""));
      if (!f) continue;
      out.add(f);
      if (sprache === "en") {
        const ohne = f.replace(/^(to|the|a|an) /, "");
        out.add(ohne);
        if (/^to /.test(f)) out.add(ohne);
      } else {
        out.add(f.replace(/^(der|die|das|ein|eine|sich) /, ""));
      }
    }
  }
  return [...out].filter(Boolean);
}

function vergleichsform(antwort, sprache) {
  let a = glatt(antwort);
  a = sprache === "en" ? a.replace(/^(to|the|a|an) /, "") : a.replace(/^(der|die|das|ein|eine|sich) /, "");
  return a;
}

function abstand(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  // Damerau-Levenshtein (vertauschte Nachbarbuchstaben zählen als ein Fehler)
  const t = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) t[i][j] = Math.min(t[i][j], t[i - 2][j - 2] + 1);
  }
  return t[m][n];
}

/**
 * Prüft eine Eingabe gegen einen Eintrag.
 * streng: nur exakte Schreibweise (Groß-/Kleinschreibung egal). Sonst sind kleine Tippfehler „fast richtig“.
 * → "richtig" | "fast" | "falsch"
 */
function pruefe(antwort, eintrag, sprache, streng) {
  const a = vergleichsform(antwort, sprache);
  if (!a) return "falsch";
  const v = varianten(eintrag, sprache);
  if (v.some(x => x === a || vergleichsform(x, sprache) === a)) return "richtig";
  if (streng) return "falsch";
  const erlaubt = a.length <= 4 ? 0 : a.length <= 8 ? 1 : 2;
  return v.some(x => abstand(vergleichsform(x, sprache), a) <= erlaubt) ? "fast" : "falsch";
}

function erstelleInhalte(ordner, speicher) {
  const start = ladeVokabeln(path.join(ordner, "vokabeln.txt"));
  const ff = ladeFalseFriends(path.join(ordner, "falsefriends.txt"));
  const tiere = ladeTiere(path.join(ordner, "tiere.txt"));
  const fakten = ladeFakten(path.join(ordner, "tierfakten.txt"));
  const fakt = name => fakten.get(String(name).toLowerCase()) || "";
  const stats = ladeStats(path.join(ordner, "tierstats.txt"));
  const zufallsStat = name => { const l = stats.get(String(name).toLowerCase()); return l ? l[Math.floor(Math.random() * l.length)] : null; };
  const grammatik = JSON.parse(fs.readFileSync(path.join(ordner, "grammatik.json"), "utf8"));
  // Importierte Vokabeln der Lehrkraft (Access 5) zuerst, dann der Startwortschatz – außer die Lehrkraft hat ihn abgeschaltet
  const vokabeln = () => {
    const eigene = speicher.daten.eigeneVokabeln || [];
    return speicher.daten.ohneStartwortschatz && eigene.length ? eigene : [...eigene, ...start];
  };
  const themen = () => [...new Set(vokabeln().map(w => w.thema))];
  return { vokabeln, themen, falseFriends: ff.falsch, echtePaare: ff.echt, tiere, grammatik, startAnzahl: start.length, fakt, fakten, stats, zufallsStat };
}

module.exports = { erstelleInhalte, pruefe, varianten, glatt, abstand };
