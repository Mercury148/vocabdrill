/*
 * VocabDrill – Server im Schul-/Klassen-WLAN
 * ------------------------------------------
 * Aufbau wie der Tablet-Zugang von PedalwErgonomie: Der Rechner der Lehrkraft stellt die App im lokalen Netz bereit,
 * die SuS öffnen die angezeigte Adresse im Browser (Tablet, Handy, Laptop). Die Daten verlassen den Rechner nicht.
 *
 * Zugang in zwei Stufen:
 *   1. Klassen-PIN (6 Ziffern). Wechselt alle 24 Stunden von selbst (und auf Knopfdruck). Nach richtiger PIN bekommt
 *      das Gerät ein Raum-Zeichen (Cookie). Es gilt bis zum nächsten PIN-Wechsel und – damit niemand mitten in der
 *      Stunde rausfliegt – noch 90 Minuten danach. „Neue PIN jetzt“ meldet sofort alle Geräte ab.
 *      Nach 5 falschen Versuchen ist die Anmeldung für diese Adresse 1 Minute gesperrt.
 *   2. SuS-Konto: Tiername aus der Liste (jeder nur einmal) + 4-stelliger Code, den das Programm vergibt.
 *      Das Gerät merkt sich das Konto (Cookie, 1 Jahr); an einem anderen Gerät: Tiername + Code.
 *
 * Lehrkraft: nur am Rechner selbst (127.0.0.1) mit dem Schlüssel, den das Programm beim Start erzeugt.
 */
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const spiel = require("./spiel.js");
const { erstelleInhalte, glatt } = require("./inhalte.js");
const { erstelleRunden } = require("./runden.js");
const { erstelleKarte } = require("./karte.js");
const { erstelleRaid } = require("./raid.js");
const { erstelleSaison, ROLLEN } = require("./saison.js");
const { erstelleQuests } = require("./quests.js");

const PIN_DAUER = 24 * 3600000;
const PIN_GNADE = 90 * 60000;

const TYPEN = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml",
  ".csv": "text/csv; charset=utf-8", ".webmanifest": "application/manifest+json" };
const FREI = [/^stil\.css$/, /^fonts\/[\w.-]+\.woff2$/, /^icon\.svg$/, /^karte\.js$/];   // ohne Anmeldung (enthalten keine Daten)

const zufallsZiffern = n => Array.from({ length: n }, () => crypto.randomInt(10)).join("");
const zeichen = () => crypto.randomBytes(24).toString("hex");

/**
 * @param {object} o
 *   speicher   aus speicher.js
 *   port       Port (Standard 8418)
 *   wurzel     Programmordner (web/, inhalte/)
 */
function erstelleServer(o) {
  const { speicher } = o;
  const d = speicher.daten;
  const web = path.join(o.wurzel, "web");
  const inhalte = erstelleInhalte(path.join(o.wurzel, "inhalte"), speicher);
  const saisonHaken = {};
  const saison = erstelleSaison(speicher, saisonHaken);
  const karteHaken = {};
  const karte = erstelleKarte(speicher, inhalte, karteHaken);
  saisonHaken.neueSaison = () => karte.neueSaison();
  saisonHaken.siegerTeam = () => karte.siegerTeam();
  saison.pruefe();
  setInterval(() => saison.pruefe(), 60000).unref();
  // Energie und Quests: Energie gibt es nur für Quests; die Energiematrix der Karte erhöht die Belohnung
  const quests = erstelleQuests(speicher, { matrix: karte.matrix, rolleVon: saison.rolleVon });
  karteHaken.energie = quests;
  // Fehlerwörter der ganzen Gruppe (mehr falsch als richtig) für die Gruppenheilung im Raid
  const heilWoerter = s => {
    const g = d.gruppen[s.gruppe]; if (!g) return [];
    const zaehl = {};
    for (const id of g.mitglieder) for (const [w, [r, f]] of Object.entries((d.sus[id] || {}).wortStat || {})) if (f > r) zaehl[w] = (zaehl[w] || 0) + f - r;
    return Object.entries(zaehl).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  };
  const runden = erstelleRunden(inhalte, { ereignis: quests.ereignis, heilWoerter, einsatzPruefen: karte.einsatzPruefen, einsatzAbschliessen: karte.einsatzAbschliessen });
  const raid = erstelleRaid(speicher, { saison, karte, runden, quests });
  karteHaken.angriffsBonus = raid.angriffsBonus;
  const lehrkraftSchluessel = zeichen();   // nur im Speicher, neu bei jedem Start
  const lehrkraftSitzungen = new Set();
  const fehlversuche = new Map();          // "pin:ip" bzw. "code:ip" → { n, bis }
  let server = null, fehler = null;

  /* ---------- Klassen-PIN ---------- */
  function neuePin(sofort) {
    const alt = d.raum.pin;
    let pin; do pin = zufallsZiffern(6); while (pin === alt);
    d.raum = { ...d.raum, pin, seit: Date.now(), gen: (d.raum.gen || 0) + 1, ohneGnade: !!sofort, zugaenge: d.raum.zugaenge || {} };
    // Nur Zugänge der aktuellen und der vorigen PIN behalten
    for (const [z, g] of Object.entries(d.raum.zugaenge)) if (g < d.raum.gen - 1 || (sofort && g < d.raum.gen)) delete d.raum.zugaenge[z];
    speicher.speichern();
    speicher.protokoll(sofort ? "Neue Klassen-PIN auf Wunsch der Lehrkraft – alle Geräte abgemeldet" : "Klassen-PIN nach 24 Stunden gewechselt");
  }
  function pruefePin() { if (!d.raum.pin || Date.now() - (d.raum.seit || 0) >= PIN_DAUER) neuePin(false); }
  pruefePin();
  setInterval(pruefePin, 30000).unref();

  const cookie = (req, name) => { const m = new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]{48})`).exec(req.headers.cookie || ""); return m ? m[1] : null; };
  function raumOk(req) {
    const z = cookie(req, "vd_raum"); if (!z) return false;
    const g = d.raum.zugaenge[z];
    if (g === d.raum.gen) return true;
    return g === d.raum.gen - 1 && !d.raum.ohneGnade && Date.now() - d.raum.seit < PIN_GNADE;
  }
  const lehrkraft = req => istLokal(req) && lehrkraftSitzungen.has(cookie(req, "vd_lk"));
  const ip = req => String(req.socket.remoteAddress || "").replace(/^::ffff:/, "");
  const istLokal = req => ["127.0.0.1", "::1"].includes(ip(req));
  const susVon = req => { const z = cookie(req, "vd_sus"); const id = z && d.geraete[z]; return id ? d.sus[id] || null : null; };

  function gesperrt(art, req) { const f = fehlversuche.get(art + ":" + ip(req)); return f && f.bis > Date.now(); }
  function fehlversuch(art, req) {
    const k = art + ":" + ip(req), f = fehlversuche.get(k);
    const n = (f && f.bis && f.bis <= Date.now() ? 0 : (f ? f.n : 0)) + 1;
    fehlversuche.set(k, { n, bis: n >= 5 ? Date.now() + 60000 : 0 });
  }

  /* ---------- Antworten ---------- */
  const sende = (res, code, typ, inhalt, kopf = {}) => {
    res.writeHead(code, { "Content-Type": typ, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", ...kopf });
    res.end(inhalt);
  };
  const json = (res, code, obj, kopf) => sende(res, code, TYPEN[".json"], JSON.stringify(obj), kopf);
  const leseKoerper = (req, max = 2 * 1048576) => new Promise((ok, nein) => {
    const teile = []; let n = 0;
    req.on("data", c => { n += c.length; if (n > max) { nein(new Error("zu groß")); req.destroy(); } else teile.push(c); });
    req.on("end", () => ok(Buffer.concat(teile).toString("utf8")));
    req.on("error", nein);
  });
  const leseJson = async req => { try { return JSON.parse(await leseKoerper(req)) || {}; } catch { return {}; } };
  const keks = (name, wert, sek) => `${name}=${wert}; Max-Age=${sek}; Path=/; HttpOnly; SameSite=Strict`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const kopfHtml = titel => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${titel}</title>
<meta name="color-scheme" content="dark"><meta name="theme-color" content="#161b17"><link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/stil.css"></head>`;

  const pinSeite = (hinweis = "") => `${kopfHtml("VocabDrill – Anmeldung")}<body class="pin-seite"><main class="konsole pin-karte">
<div class="marke"><span class="marke-vocab">VOCAB</span><span class="marke-drill">DRILL</span></div>
<p class="unterzeile">ENGLISH · KLASSE 9 · B1+</p>
<form method="post" action="/anmelden" class="pin-form">
<label for="pin">Klassen-PIN eingeben</label>
<input id="pin" name="pin" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" autofocus required aria-label="Klassen-PIN, 6 Ziffern">
${hinweis ? `<p class="meldung fehler">${esc(hinweis)}</p>` : ""}
<button type="submit" class="knopf primaer">Verbinden</button>
<p class="leise">Die PIN zeigt deine Lehrkraft. Sie ändert sich jeden Tag.</p></form></main></body></html>`;

  async function anmelden(req, res) {
    if (gesperrt("pin", req)) return sende(res, 429, TYPEN[".html"], pinSeite("Zu viele Versuche – bitte eine Minute warten."));
    let pin = "";
    try { pin = new URLSearchParams(await leseKoerper(req, 4096)).get("pin") || ""; } catch { /* leer */ }
    pruefePin();
    const soll = Buffer.from(String(d.raum.pin)), ist = Buffer.from(pin.trim());
    if (soll.length !== ist.length || !crypto.timingSafeEqual(soll, ist)) {
      fehlversuch("pin", req);
      speicher.protokoll(`Falsche Klassen-PIN von ${ip(req)}`);
      return sende(res, 401, TYPEN[".html"], pinSeite("Die PIN stimmt nicht."));
    }
    fehlversuche.delete("pin:" + ip(req));
    const z = zeichen();
    d.raum.zugaenge[z] = d.raum.gen;
    speicher.speichern();
    sende(res, 303, "text/plain", "", { Location: "/", "Set-Cookie": keks("vd_raum", z, 7 * 86400) });
  }

  /* ---------- SuS-Konten ---------- */
  // Profil mit Team, Gruppe, Rolle, Kosmetik und Tier-Fakt (für den Ladebildschirm)
  function profil(s) {
    const g = d.gruppen[s.gruppe], t = d.teams[s.team];
    const tier = inhalte.tiere.find(x => x.name === s.name) || { name: s.name };
    return { ...spiel.profil(s), team: t ? { name: t.name, farbe: t.farbe } : null, gruppeName: g ? g.name : "",
      rolle: saison.rolleVon(s), deko: saison.deko(s), erfolgeAnzahl: (s.erfolge || []).length,
      tier: { name: tier.name, ausgestorben: tier.ausgestorben || null, fakt: inhalte.fakt(tier.name), stat: inhalte.zufallsStat(tier.name) },
      saison: { titel: d.saison.titel, ende: d.saison.ende }, quests: quests.ansicht(s) };
  }
  const mitDeko = liste => liste.map(e => { const s = Object.values(d.sus).find(x => x.name === e.name); return { ...e, deko: saison.deko(s) }; });
  const vergebeneNamen = () => new Set(Object.values(d.sus).map(s => s.name.toLowerCase()));

  function registrieren(res, body) {
    const name = String(body.name || "").trim();
    const tier = inhalte.tiere.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (!tier) return json(res, 400, { ok: false, fehler: "Bitte einen Namen aus der Liste wählen." });
    if (vergebeneNamen().has(tier.name.toLowerCase())) return json(res, 409, { ok: false, fehler: `„${tier.name}“ ist gerade vergeben worden. Wähle ein anderes Tier.` });
    const id = "s" + crypto.randomBytes(6).toString("hex");
    const code = zufallsZiffern(4);
    d.sus[id] = spiel.neueSuS(id, tier.name, code);
    saison.zuteilen(d.sus[id]);
    const z = zeichen(); d.geraete[z] = id;
    speicher.speichern();
    speicher.protokoll(`Neues Konto: ${tier.name}`);
    json(res, 200, { ok: true, code, profil: profil(d.sus[id]) }, { "Set-Cookie": keks("vd_sus", z, 365 * 86400) });
  }

  function einloggen(req, res, body) {
    if (gesperrt("code", req)) return json(res, 429, { ok: false, fehler: "Zu viele Versuche – bitte eine Minute warten." });
    const name = String(body.name || "").trim().toLowerCase(), code = String(body.code || "").trim();
    const s = Object.values(d.sus).find(x => x.name.toLowerCase() === name);
    if (!s || s.code !== code) { fehlversuch("code", req); return json(res, 401, { ok: false, fehler: "Tiername oder Code stimmt nicht." }); }
    fehlversuche.delete("code:" + ip(req));
    const z = zeichen(); d.geraete[z] = s.id;
    speicher.speichern();
    json(res, 200, { ok: true, profil: profil(s) }, { "Set-Cookie": keks("vd_sus", z, 365 * 86400) });
  }

  /* ---------- Team, Gruppe, Rolle (zugeteilt, siehe saison.js) ---------- */
  const gruppeVon = s => (s.gruppe && d.gruppen[s.gruppe]) || null;
  function gruppenInfo(s) {
    const g = gruppeVon(s), t = d.teams[s.team];
    const wertung = spiel.gruppenWertung(d);
    return {
      saison: d.saison, rollen: ROLLEN, meineRolle: saison.rolleVon(s), max: saison.GRUPPE_MAX,
      team: t ? { id: t.id, name: t.name, farbe: t.farbe, trophaeen: t.trophaeen || 0,
        gruppen: Object.values(d.gruppen).filter(x => x.team === t.id).map(x => ({ name: x.name, anzahl: x.mitglieder.length, ich: x.id === s.gruppe })) } : null,
      gruppe: g ? { name: g.name, plaetze: saison.plaetze(g),
        mitglieder: g.mitglieder.map(id => d.sus[id]).filter(Boolean).map(m => ({ name: m.name, ich: m.id === s.id, rolle: g.rollen[m.id] || null,
          deko: saison.deko(m), kampfpunkte: spiel.kampfpunkte(spiel.wocheXp(m)), streak: spiel.streakAktuell(m) })),
        platz: wertung.filter(w => w.gewertet).findIndex(w => w.id === g.id) + 1 || null,
        wertung: wertung.find(w => w.id === g.id) } : null
    };
  }
  function erfolgeInfo(s) {
    const w = saison.rollenWertung(d.saison.id, 50);
    const rolle = saison.rolleVon(s);
    const platz = rolle ? (w[rolle].findIndex(x => x.s.id === s.id) + 1 || null) : null;
    return { erfolge: (s.erfolge || []).slice().reverse(), titel: s.titel || null, rahmenAus: !!s.rahmenAus, deko: saison.deko(s),
      saison: d.saison, rolle, platz, wert: ((s.saisonStat || {})[d.saison.id] || {})[rolle] || 0,
      archiv: (d.saisonArchiv || []).slice(0, 4) };
  }

  /* ---------- Wörterbuch ---------- */
  function woerterbuch(q) {
    const such = glatt(q).replace(/^(to|the|a|an|der|die|das) /, "");
    const alle = inhalte.vokabeln();
    if (!such) return alle.slice().sort((a, b) => a.en.replace(/^(to|the) /, "").localeCompare(b.en.replace(/^(to|the) /, ""))).slice(0, 40);
    const treffer = [];
    for (const w of alle) {
      const en = glatt(w.en), de = glatt(w.de);
      const rang = en.replace(/^(to|the) /, "") === such || de.split(";").some(x => x.trim().replace(/^(der|die|das|sich) /, "") === such) ? 0
        : en.includes(such) || de.includes(such) ? 1
        : w.synonyme.some(x => glatt(x).includes(such)) || glatt(w.erklaerung).includes(such) ? 2 : -1;
      if (rang >= 0) treffer.push({ w, rang });
    }
    const ff = inhalte.falseFriends.filter(f => glatt(f.en).includes(such) || glatt(f.klingtWie).includes(such));
    return { woerter: treffer.sort((a, b) => a.rang - b.rang).slice(0, 40).map(t => t.w), falseFriends: ff };
  }

  /* ---------- Lehrkraft ---------- */
  function adressen() {
    const ips = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === "IPv4" && !a.internal)
      .map(a => `http://${a.address}:${o.port}`);
    return ips;
  }
  // Am Mac zusätzlich der Bonjour-Name (z. B. http://macbook-von-jan.local:8418): bleibt gleich, auch wenn der Router
  // eine neue IP vergibt. Klappt auf iPad, iPhone, Mac und Windows; manche Android-Geräte kennen .local nicht.
  function bonjour() {
    if (process.platform !== "darwin") return "";
    const name = os.hostname().replace(/\.local$/i, "");
    return /^[a-z0-9-]+$/i.test(name) ? `http://${name.toLowerCase()}.local:${o.port}` : "";
  }
  function lkStatus() {
    pruefePin();
    const zugaengeAktiv = Object.values(d.raum.zugaenge).filter(g => g === d.raum.gen).length;
    return { pin: d.raum.pin, seit: d.raum.seit, wechsel: d.raum.seit + PIN_DAUER, adressen: adressen(), bonjour: bonjour(),
      plattform: process.platform, port: o.port,
      sus: Object.keys(d.sus).length, gruppen: Object.keys(d.gruppen).length, geraeteHeute: zugaengeAktiv,
      woche: spiel.isoWoche(), datenordner: speicher.ordner, fehler, saison: d.saison };
  }
  function lkSusListe() {
    const w = spiel.isoWoche();
    return Object.values(d.sus).map(s => {
      const g = gruppeVon(s);
      const r = Object.values(s.modusStat || {}).reduce((a, x) => a + x[0], 0), f = Object.values(s.modusStat || {}).reduce((a, x) => a + x[1], 0);
      return { id: s.id, name: s.name, code: s.code, xp: s.xp, level: spiel.level(s.xp).level, wocheXp: spiel.wocheXp(s, w),
        kampfpunkte: spiel.kampfpunkte(spiel.wocheXp(s, w)), streak: spiel.streakAktuell(s), gruppe: g ? g.name : "", gruppeId: g ? g.id : "",
        team: d.teams[s.team] ? d.teams[s.team].name : "", rolle: saison.rolleVon(s), erfolge: (s.erfolge || []).length,
        quote: r + f ? Math.round(100 * r / (r + f)) : null, antworten: r + f, runden: s.runden || 0,
        energie: s.energie || 0, letzteAktivitaet: s.letzteAktivitaet || 0, modusStat: s.modusStat || {}, best: s.best || {} };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }
  function lkSusDetail(id) {
    const s = d.sus[id]; if (!s) return null;
    const woerter = new Map(inhalte.vokabeln().map(w => [w.id, w]));
    const schwer = Object.entries(s.wortStat || {}).filter(([wid, [, f]]) => f > 0 && woerter.has(wid))
      .map(([wid, [r, f]]) => ({ en: woerter.get(wid).en, de: woerter.get(wid).de, richtig: r, falsch: f }))
      .sort((a, b) => (b.falsch - b.richtig) - (a.falsch - a.richtig)).slice(0, 25);
    const wochen = Object.entries(s.wochen || {}).sort().slice(-10).map(([woche, xp]) => ({ woche, xp, kampfpunkte: spiel.kampfpunkte(xp) }));
    const tage = Object.entries(s.tage || {}).sort().slice(-21).map(([tag, xp]) => ({ tag, xp }));
    return { ...lkSusListe().find(x => x.id === id), schwer, wochen, tage, powerups: spiel.powerups(s),
      gruppenAuswahl: Object.values(d.gruppen).map(g => ({ id: g.id, name: g.name, anzahl: g.mitglieder.length })).sort((a, b) => a.name.localeCompare(b.name)),
      saisonStat: ((s.saisonStat || {})[d.saison.id]) || {}, erfolgeListe: s.erfolge || [] };
  }
  function importiere(body) {
    const text = String(body.text || ""); let thema = String(body.thema || "").trim() || "Access 5";
    const neu = []; let uebersprungen = 0;
    for (const zeile of text.split(/\r?\n/)) {
      const z = zeile.trim(); if (!z) continue;
      if (z.startsWith("## ")) { thema = z.slice(3).trim() || thema; continue; }
      if (z.startsWith("#")) continue;
      let t = z.includes("\t") ? z.split("\t") : z.includes("|") ? z.split("|") : z.includes("=") ? [z.slice(0, z.indexOf("=")), z.slice(z.indexOf("=") + 1)] : null;
      if (!t) { uebersprungen++; continue; }
      t = t.map(x => x.trim());
      const [en, de, erklaerung = "", beispiel = "", syn = "", wortart = ""] = t;
      if (!en || !de) { uebersprungen++; continue; }
      neu.push({ id: "e" + crypto.randomBytes(5).toString("hex"), en, de, wortart, erklaerung, beispiel,
        synonyme: syn.split(",").map(x => x.trim()).filter(Boolean), thema, quelle: "import" });
    }
    if (body.ersetzen) d.eigeneVokabeln = d.eigeneVokabeln.filter(w => w.thema !== thema);
    d.eigeneVokabeln.push(...neu);
    speicher.speichern(); speicher.protokoll(`Vokabeln importiert: ${neu.length} (Thema ${thema})`);
    return { ok: true, neu: neu.length, uebersprungen };
  }
  function exportCsv() {
    const kopf = ["Tiername", "Code", "XP gesamt", "Level", "XP diese Woche", "Kampfpunkte", "Energie", "Streak", "Team", "Gruppe", "Rolle", "Antworten", "Quote %", "Runden", "Zuletzt aktiv"];
    const zeilen = lkSusListe().map(s => [s.name, s.code, s.xp, s.level, s.wocheXp, s.kampfpunkte, s.energie, s.streak, s.team, s.gruppe, s.rolle ? ROLLEN[s.rolle].name : "", s.antworten,
      s.quote ?? "", s.runden, s.letzteAktivitaet ? new Date(s.letzteAktivitaet).toLocaleString("de-DE") : ""]);
    return "﻿" + [kopf, ...zeilen].map(z => z.map(x => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  }

  async function lehrkraftApi(req, res, p) {
    const post = req.method === "POST";
    if (p === "/api/lk/status") return json(res, 200, lkStatus());
    if (p === "/api/lk/neue-pin" && post) { neuePin(true); return json(res, 200, lkStatus()); }
    if (p === "/api/lk/sus") return json(res, 200, { sus: lkSusListe(), gruppen: spiel.gruppenWertung(d) });
    if (p === "/api/lk/export.csv") return sende(res, 200, TYPEN[".csv"], exportCsv(), { "Content-Disposition": `attachment; filename="vocabdrill-${spiel.isoWoche()}.csv"` });
    if (p === "/api/lk/bestenlisten") return json(res, 200, spiel.bestenlisten(d));
    if (p === "/api/lk/karte") return json(res, 200, karte.ansicht(null));
    if (p === "/api/lk/raid") return json(res, 200, raid.ansicht(null));
    let m = /^\/api\/lk\/sus\/(s[a-f0-9]+)(?:\/([\w-]+))?$/.exec(p);
    if (m) {
      const s = d.sus[m[1]]; if (!s) return json(res, 404, { ok: false, fehler: "nicht gefunden" });
      if (!m[2]) return json(res, 200, lkSusDetail(s.id));
      if (m[2] === "code-neu" && post) { s.code = zufallsZiffern(4); speicher.speichern(); return json(res, 200, { ok: true, code: s.code }); }
      if (m[2] === "abmelden" && post) { for (const [z, id] of Object.entries(d.geraete)) if (id === s.id) delete d.geraete[z]; speicher.speichern(); return json(res, 200, { ok: true }); }
      if (m[2] === "gruppe" && post) { const b = await leseJson(req); return json(res, 200, saison.verschieben(s, String(b.gruppe || ""))); }
      if (m[2] === "rolle-zuruecksetzen" && post) { saison.rolleZuruecksetzen(s); return json(res, 200, { ok: true }); }
      if (m[2] === "loeschen" && post) {
        saison.entfernen(s);
        for (const [z, id] of Object.entries(d.geraete)) if (id === s.id) delete d.geraete[z];
        delete d.sus[s.id];
        speicher.speichern(); speicher.protokoll(`Konto gelöscht: ${s.name} (Name wieder frei)`);
        return json(res, 200, { ok: true });
      }
    }
    if (p === "/api/lk/einteilen" && post) { saison.einteilen("auf Wunsch der Lehrkraft"); return json(res, 200, { ok: true }); }
    if (p === "/api/lk/saison") {
      const w = saison.rollenWertung(d.saison.id, 3);
      return json(res, 200, { saison: d.saison, archiv: d.saisonArchiv || [],
        rollen: Object.fromEntries(Object.entries(w).map(([r, l]) => [r, l.map(x => ({ name: x.s.name, wert: x.wert }))])),
        teams: Object.values(d.teams).map(t => ({ ...t, gruppen: Object.values(d.gruppen).filter(g => g.team === t.id).map(g => ({ id: g.id, name: g.name,
          mitglieder: g.mitglieder.map(id => d.sus[id]).filter(Boolean).map(m => ({ id: m.id, name: m.name, rolle: g.rollen[m.id] || null })) })) })) });
    }
    if (p === "/api/lk/vokabeln") {
      const zaehle = {}; for (const w of d.eigeneVokabeln) zaehle[w.thema] = (zaehle[w.thema] || 0) + 1;
      return json(res, 200, { eigene: zaehle, start: inhalte.startAnzahl, ohneStart: !!d.ohneStartwortschatz, aktiv: inhalte.vokabeln().length });
    }
    if (p === "/api/lk/vokabeln/import" && post) return json(res, 200, importiere(await leseJson(req)));
    if (p === "/api/lk/vokabeln/thema-loeschen" && post) {
      const b = await leseJson(req); const vorher = d.eigeneVokabeln.length;
      d.eigeneVokabeln = d.eigeneVokabeln.filter(w => w.thema !== b.thema); speicher.speichern();
      return json(res, 200, { ok: true, geloescht: vorher - d.eigeneVokabeln.length });
    }
    if (p === "/api/lk/vokabeln/startwortschatz" && post) { const b = await leseJson(req); d.ohneStartwortschatz = !b.an; speicher.speichern(); return json(res, 200, { ok: true }); }
    return json(res, 404, { ok: false, fehler: "unbekannt" });
  }

  /* ---------- SuS-API ---------- */
  async function susApi(req, res, p, url) {
    const post = req.method === "POST";
    const s = susVon(req);
    if (p === "/api/ich") return json(res, 200, s ? { angemeldet: true, profil: profil(s) } : { angemeldet: false });
    if (p === "/api/tiere") {
      const weg = vergebeneNamen();
      return json(res, 200, { tiere: inhalte.tiere.filter(t => !weg.has(t.name.toLowerCase())), vergeben: weg.size, gesamt: inhalte.tiere.length });
    }
    if (p === "/api/registrieren" && post) { if (s) return json(res, 400, { ok: false, fehler: "Auf diesem Gerät ist schon jemand angemeldet." }); return registrieren(res, await leseJson(req)); }
    if (p === "/api/einloggen" && post) return einloggen(req, res, await leseJson(req));
    if (!s) return json(res, 401, { ok: false, fehler: "Bitte zuerst einen Tiernamen wählen.", konto: false });
    s.letzterBesuch = Date.now();

    if (p === "/api/abmelden" && post) { const z = cookie(req, "vd_sus"); delete d.geraete[z]; speicher.speichern(); return json(res, 200, { ok: true }, { "Set-Cookie": keks("vd_sus", "0".repeat(48), 0) }); }
    if (p === "/api/auswahl") return json(res, 200, { themen: inhalte.themen(), grammatik: inhalte.grammatik.themen.map(t => ({ id: t.id, titel: t.titel, erklaerung: t.erklaerung })) });
    if (p === "/api/runde" && post) { const b = await leseJson(req); return json(res, 200, runden.starte(s, String(b.modus || ""), { thema: b.thema, richtung: b.richtung, einsatz: b.einsatz ? String(b.einsatz) : null })); }
    if (p === "/api/karte") return json(res, 200, karte.ansicht(s));
    if (p === "/api/karte/powerup" && post) { const b = await leseJson(req); return json(res, 200, karte.powerupEinsetzen(s, String(b.sektor || ""), String(b.powerup || ""))); }
    if (p === "/api/karte/stoeren" && post) { const b = await leseJson(req); return json(res, 200, karte.stoeren(s, String(b.sektor || ""))); }
    if (p === "/api/quests") return json(res, 200, quests.ansicht(s));
    if (p === "/api/raid") return json(res, 200, raid.ansicht(s));
    if (p === "/api/raid/kampf") return json(res, 200, raid.kampfZustand(s, String(url.searchParams.get("id") || "")));
    if (p.startsWith("/api/raid/") && post) {
      const b = await leseJson(req), kid = String(b.kampf || "");
      if (p === "/api/raid/beitreten") return json(res, 200, raid.beitreten(s));
      if (p === "/api/raid/verlassen") return json(res, 200, raid.verlassen(s, kid));
      if (p === "/api/raid/starten") return json(res, 200, raid.starten(s, kid));
      if (p === "/api/raid/heilung") return json(res, 200, raid.heilungWaehlen(s, kid, String(b.art || "")));
      if (p === "/api/raid/antwort") return json(res, 200, raid.antwort(s, kid, String(b.antwort ?? "").slice(0, 200)));
    }
    if (p === "/api/antwort" && post) {
      const b = await leseJson(req);
      const r = runden.beantworte(s, String(b.runde || ""), String(b.antwort ?? "").slice(0, 400));
      if (r.ok) { speicher.speichern(); r.profil = profil(s); }
      return json(res, 200, r);
    }
    if (p === "/api/woerterbuch") { const r = woerterbuch(url.searchParams.get("q") || ""); return json(res, 200, Array.isArray(r) ? { woerter: r, falseFriends: [] } : r); }
    if (p === "/api/bestenlisten") {
      const b = spiel.bestenlisten(d);
      const rw = saison.rollenWertung(d.saison.id, 10);
      return json(res, 200, { ...b, ich: s.name, saison: d.saison,
        wocheSuS: mitDeko(b.wocheSuS), gesamt: mitDeko(b.gesamt), streak: mitDeko(b.streak),
        modi: Object.fromEntries(Object.entries(b.modi).map(([k, v]) => [k, mitDeko(v)])),
        gruppen: b.gruppen.map(g => ({ ...g, team: (d.teams[(d.gruppen[g.id] || {}).team] || {}).name || "" })),
        rollen: Object.fromEntries(Object.entries(rw).map(([r, l]) => [r, l.map(x => ({ name: x.s.name, wert: x.wert, deko: saison.deko(x.s) }))])) });
    }
    if (p === "/api/gruppe") return json(res, 200, gruppenInfo(s));
    if (p === "/api/rolle" && post) { const b = await leseJson(req); const r = saison.rolleWaehlen(s, String(b.rolle || "")); return json(res, 200, { ...r, ...gruppenInfo(s) }); }
    if (p === "/api/erfolge") return json(res, 200, erfolgeInfo(s));
    if (p === "/api/titel" && post) {
      const b = await leseJson(req);
      if (b.rahmenAus !== undefined) { s.rahmenAus = !!b.rahmenAus; speicher.speichern(); return json(res, 200, { ok: true, ...erfolgeInfo(s) }); }
      return json(res, 200, { ...saison.titelWaehlen(s, b.erfolg ? String(b.erfolg) : null), ...erfolgeInfo(s) });
    }
    return json(res, 404, { ok: false, fehler: "unbekannt" });
  }

  /* ---------- Verteiler ---------- */
  function datei(res, rel, maxAlter = 0) {
    try {
      const inhalt = fs.readFileSync(path.join(web, rel));
      return sende(res, 200, TYPEN[path.extname(rel)] || "application/octet-stream", inhalt, maxAlter ? { "Cache-Control": `max-age=${maxAlter}` } : {});
    } catch { return sende(res, 404, "text/plain; charset=utf-8", "nicht gefunden"); }
  }

  async function verarbeite(req, res) {
    const url = new URL(req.url, "http://vocabdrill");
    let p; try { p = decodeURIComponent(url.pathname); } catch { return sende(res, 400, "text/plain", "ungültig"); }
    const rel = p.replace(/^\/+/, "");
    if (FREI.some(re => re.test(rel))) return datei(res, rel, rel.startsWith("fonts/") ? 86400 : 0);

    // Lehrkraft: Schlüssel aus dem Programm → Sitzung (nur am Rechner selbst)
    if (p === "/lehrkraft") {
      if (!istLokal(req)) return sende(res, 403, "text/plain; charset=utf-8", "Die Lehrkraft-Ansicht gibt es nur am Rechner, auf dem VocabDrill läuft.");
      const s = url.searchParams.get("schluessel");
      if (s) {
        const a = Buffer.from(s), b = Buffer.from(lehrkraftSchluessel);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const z = zeichen(); lehrkraftSitzungen.add(z);
          return sende(res, 303, "text/plain", "", { Location: "/lehrkraft", "Set-Cookie": keks("vd_lk", z, 12 * 3600) });
        }
      }
      if (!lehrkraft(req)) return sende(res, 403, "text/plain; charset=utf-8", "Bitte die Lehrkraft-Ansicht über das Programm VocabDrill öffnen.");
      return datei(res, "lehrkraft.html");
    }
    if (p === "/lehrkraft.js" && lehrkraft(req)) return datei(res, "lehrkraft.js");
    if (p.startsWith("/api/lk/")) return lehrkraft(req) ? lehrkraftApi(req, res, p) : json(res, 403, { ok: false, fehler: "nur Lehrkraft" });

    if (p === "/anmelden" && req.method === "POST") return anmelden(req, res);
    pruefePin();
    if (!raumOk(req) && !lehrkraft(req)) {
      if (p.startsWith("/api/")) return json(res, 401, { ok: false, fehler: "Klassen-PIN abgelaufen", raum: false });
      return sende(res, 200, TYPEN[".html"], pinSeite());
    }
    if (p === "/" || p === "/index.html") return datei(res, "app.html");
    if (p === "/app.js") return datei(res, "app.js");
    if (p.startsWith("/api/")) return susApi(req, res, p, url);
    sende(res, 404, "text/plain; charset=utf-8", "nicht gefunden");
  }

  function starte() {
    return new Promise(ok => {
      server = http.createServer((req, res) => {
        verarbeite(req, res).catch(err => { speicher.protokoll(`Fehler: ${err.stack || err}`); try { json(res, 500, { ok: false, fehler: "Serverfehler" }); } catch { /* schon gesendet */ } });
      });
      server.on("error", err => { fehler = err.code === "EADDRINUSE" ? `Port ${o.port} ist schon belegt – läuft VocabDrill schon?` : err.message; speicher.protokoll(`Server-Fehler: ${fehler}`); ok(false); });
      server.listen(o.port, "0.0.0.0", () => { speicher.protokoll(`VocabDrill läuft auf Port ${o.port}`); ok(true); });
    });
  }
  function stoppe() { if (server) { server.close(); server.closeAllConnections && server.closeAllConnections(); server = null; } speicher.jetztSpeichern(); }

  return { starte, stoppe, adressen, lehrkraftUrl: () => `http://127.0.0.1:${o.port}/lehrkraft?schluessel=${lehrkraftSchluessel}`, fehler: () => fehler };
}

module.exports = { erstelleServer };
