/*
 * VocabDrill – Datenhaltung
 * -------------------------
 * Alles liegt in einer Datei daten.json im Datenordner (Standard: Dokumente\VocabDrill). Schutz wie bei der
 * KundInnenkartei in PedalwErgonomie:
 *   - Speichern atomar (erst .tmp schreiben, dann umbenennen); die vorige Fassung bleibt als daten.json.bak.
 *   - Lässt sich daten.json nicht lesen, wird sie NIE überschrieben, sondern als daten-defekt-<zeit>.json beiseite
 *     gelegt; geladen wird dann die .bak.
 *   - Einmal am Tag eine Sicherung in sicherungen/ (die letzten 14 bleiben).
 *   - Format nur abwärtskompatibel erweitern: unbekannte Felder bleiben beim Speichern erhalten.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const leer = () => ({
  version: 1,
  sus: {},            // id → SchülerIn (siehe spiel.js: neueSuS)
  gruppen: {},        // id → { id, name, team, mitglieder: [], rollen: { susId: "tank"|"healer"|"dps" }, erstellt }
  geraete: {},        // Geräte-Zeichen (Cookie) → SuS-id
  raum: {},           // Klassen-PIN: { pin, seit, gen, ohneGnade, zugaenge: { zeichen: gen } }
  eigeneVokabeln: [], // von der Lehrkraft importiert (z. B. Wortliste aus Access 5)
  karte: {},          // Sektoren (server/karte.js)
  raid: {},           // Raid-Boss der Woche (server/raid.js)
  teams: {},          // die 3 Teams (server/saison.js)
  saison: {},         // laufende Saison = Schulhalbjahr (server/saison.js)
  saisonArchiv: []    // vergangene Saisons mit Auszeichnungen
});

function heute(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function erstelleSpeicher(ordner) {
  fs.mkdirSync(ordner, { recursive: true });
  const datei = path.join(ordner, "daten.json");
  const bak = datei + ".bak";
  const protokollDatei = path.join(ordner, "protokoll.txt");

  function protokoll(text) {
    const zeile = `${new Date().toISOString()}  ${text}\n`;
    try { fs.appendFileSync(protokollDatei, zeile); } catch { /* egal */ }
    if (process.env.VD_LEISE !== "1") process.stdout.write(zeile);
  }

  function lies(d) {
    const j = JSON.parse(fs.readFileSync(d, "utf8"));
    if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("kein Objekt");
    const basis = leer();
    for (const k of Object.keys(basis)) if (j[k] === undefined || typeof j[k] !== typeof basis[k]) j[k] = basis[k];
    return j;
  }

  function lade() {
    if (fs.existsSync(datei)) {
      try { const d = lies(datei); protokoll(`Daten geladen: ${Object.keys(d.sus).length} SuS, ${Object.keys(d.gruppen).length} Gruppen (${datei})`); return d; }
      catch (e) {
        const defekt = path.join(ordner, `daten-defekt-${Date.now()}.json`);
        try { fs.copyFileSync(datei, defekt); } catch { /* weiter */ }
        protokoll(`ACHTUNG: daten.json nicht lesbar (${e.message}) – beiseitegelegt als ${path.basename(defekt)}`);
      }
    }
    if (fs.existsSync(bak)) {
      try { const d = lies(bak); protokoll("Daten aus daten.json.bak geladen"); return d; }
      catch (e) { protokoll(`daten.json.bak nicht lesbar: ${e.message}`); }
    }
    protokoll("Neue, leere Daten angelegt");
    return leer();
  }

  const daten = lade();
  let zeitgeber = null;

  function sichereTaeglich() {
    const ziel = path.join(ordner, "sicherungen");
    const name = `daten-${heute()}.json`;
    try {
      fs.mkdirSync(ziel, { recursive: true });
      if (!fs.existsSync(path.join(ziel, name)) && fs.existsSync(datei)) {
        fs.copyFileSync(datei, path.join(ziel, name));
        const alle = fs.readdirSync(ziel).filter(f => /^daten-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
        for (const alt of alle.slice(0, Math.max(0, alle.length - 14))) fs.unlinkSync(path.join(ziel, alt));
      }
    } catch (e) { protokoll(`Sicherung fehlgeschlagen: ${e.message}`); }
  }

  function jetztSpeichern() {
    clearTimeout(zeitgeber); zeitgeber = null;
    const tmp = datei + ".tmp";
    try {
      sichereTaeglich();
      const fd = fs.openSync(tmp, "w");
      fs.writeSync(fd, JSON.stringify(daten));
      fs.fsyncSync(fd); fs.closeSync(fd);
      if (fs.existsSync(datei)) fs.copyFileSync(datei, bak);
      fs.renameSync(tmp, datei);
    } catch (e) { protokoll(`Speichern fehlgeschlagen: ${e.message}`); }
  }
  // Viele Antworten kurz hintereinander → gebündelt speichern
  function speichern() { if (!zeitgeber) zeitgeber = setTimeout(jetztSpeichern, 800); }

  return { daten, speichern, jetztSpeichern, protokoll, ordner };
}

module.exports = { erstelleSpeicher, heute };
