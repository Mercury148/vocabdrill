/*
 * VocabDrill – Raid-Bosse (PvE): kurze Live-Kämpfe der Gruppe mit Tank, Healer und DPS
 * -----------------------------------------------------------------------------------
 * Jede Woche (Montag 0 Uhr) ein neuer Boss. JEDES TEAM hat seinen eigenen Boss mit einem riesigen Lebenspunkte-Pool
 * (HP_PRO_SUS je aktiver SchülerIn des Teams, mindestens HP_MIN, mal Anpassungsfaktor). Der Boss nimmt NUR in Kämpfen
 * Schaden – nicht durch normales Lernen. Er soll erst am Ende der Woche fallen: Es zählt der Gesamtschaden der Woche.
 *
 * Ein Kampf (Raid-Angriff):
 *   - Eine SchülerIn öffnet die Lobby ihrer Gruppe, die anderen treten bei, eine/r startet.
 *   - Start kostet jede TeilnehmerIn KOSTEN Energie (quests.js). Wer nicht genug hat, bleibt draußen.
 *   - Pro Gruppe höchstens PRO_TAG Angriffe am Tag und PRO_WOCHE in der Woche.
 *   - Ein Kampf dauert DAUER (3 Minuten – passt in eine 5-Minuten-Pause). Alle spielen gleichzeitig am eigenen Gerät.
 *   - Alle TAKT Sekunden schlägt der Boss zu, jeder WUT_ALLE. Schlag ist ein Wutschlag auf alle.
 *
 * Rollen im Kampf (Rolle wählen die SuS am Saisonanfang, saison.js):
 *   Tank    beantwortet schnelle Aufgaben (Bedeutung wählen). Eine richtige Antwort vor dem nächsten Schlag = Spott:
 *           der Schlag trifft den Tank (SCHLAG_TANK). Schafft der Tank das nicht, trifft der Schlag ALLE DPS
 *           (SCHLAG_DPS). Weitere richtige Antworten im selben Takt sind ein kleiner Gegenschlag.
 *   DPS     macht Schaden mit Aufgaben in der Schwäche des Bosses: DPS_SCHADEN je richtige Antwort, Combo bis ×2,
 *           „fast richtig“ halb. Reaktor-Sektor: +20 %. Bei 0 Leben k.o., bis die Gruppenheilung kommt.
 *   Healer  wählt vor jeder Aufgabe: EINZELHEILUNG (schnelle Auswahl-Aufgabe → Tank +HEIL_EINZEL) oder
 *           GRUPPENHEILUNG (Übersetzung tippen aus den Fehlerwörtern der Gruppe → alle DPS +HEIL_GRUPPE, weckt k.o. auf).
 *
 * Wer den letzten Treffer landet, holt für die Gruppe den „Finishing Touch“ (Titel „Gnadenstoß“). Das Team, das seinen
 * Boss als erstes besiegt, bekommt +25 % auf Sektor-Angriffe bis zum Ende der nächsten Woche (karte.js).
 * Am Wochenende: Rangliste der Gruppen nach Schaden, Healer-Rangliste, Finishing Touch je Team (verlauf).
 * Danach passt sich die Stärke des Bosses je Team an (zu früh besiegt → stärker, weit verfehlt → schwächer).
 *
 * Für die Saison-Auszeichnungen zählt je Rolle: DPS Schaden, Tank abgefangener Schaden, Healer Heilung.
 */
"use strict";
const crypto = require("node:crypto");
const spiel = require("./spiel.js");
const { heute } = require("./speicher.js");

const BOSSE = [
  { id: "falschfreund", name: "Der Falsche Freund", schwaeche: "falsefriend", text: "Spricht fließend Denglisch und flüstert dir „become = bekommen“ ins Ohr." },
  { id: "typotitan", name: "Typo-Titan", schwaeche: "rechtschreibung", text: "Ernährt sich von vertauschten Buchstaben. Jedes richtig geschriebene Wort tut ihm weh." },
  { id: "synonymonster", name: "Das Synonymonster", schwaeche: "synonym", text: "Hat tausend Gesichter, aber nur eine Bedeutung." },
  { id: "grammatron", name: "Grammatron 3000", schwaeche: "grammatik", text: "Ein Roboter aus dem Jahr 1987, der jedes „if I would“ sammelt." },
  { id: "kraken", name: "Der Übersetzungs-Kraken", schwaeche: "uebersetzung", text: "Acht Arme, acht Sprachen, null Ahnung. Übersetzt alles wörtlich." }
];
const HP_PRO_SUS = 8000, HP_MIN = 20000, FAKTOR_MIN = 0.4, FAKTOR_MAX = 3;
const KOSTEN = 20, PRO_TAG = 2, PRO_WOCHE = 10;
const DAUER = 180000, TAKT = 9000, WUT_ALLE = 5, LOBBY_ZEIT = 180000;
const LEBEN = { tank: 160, healer: 100, dps: 100 };
const SCHLAG_TANK = 14, SCHLAG_DPS = 26, WUT = 16;
const DPS_SCHADEN = 100, FAST = 0.5, COMBO_PLUS = 0.1, COMBO_MAX = 2, GEGENSCHLAG = 40;
const HEIL_EINZEL = 45, HEIL_GRUPPE = 22;
const ERSTBESIEGER_BONUS = 0.25;
const AUFGABE_MODUS = { spott: "bedeutung", einzel: "bedeutung", gruppe: "uebersetzung" };   // dps: Schwäche des Bosses

/**
 * o.saison, o.karte, o.runden, o.quests: die anderen Bausteine (siehe server.js)
 */
function erstelleRaid(speicher, o) {
  const { saison, karte, runden, quests } = o;
  const d = speicher.daten;
  const kaempfe = new Map();   // nur im Speicher: Lobbys und laufende Kämpfe

  const bossInfo = () => BOSSE.find(b => b.id === d.raid.boss) || BOSSE[0];
  const teamsMitSuS = () => Object.values(d.teams).filter(t => Object.values(d.sus).some(s => s.team === t.id));
  const aktiveIm = tid => { const g = Date.now() - 14 * 86400000; return Object.values(d.sus).filter(s => s.team === tid && (s.letzteAktivitaet || 0) >= g).length; };
  const faktor = tid => (d.raid.faktor || {})[tid] || 1;
  const hpFuer = tid => Math.round(Math.max(HP_MIN, HP_PRO_SUS * aktiveIm(tid)) * faktor(tid) / 100) * 100;
  const naechsteWoche = () => spiel.isoWoche(new Date(Date.now() + 7 * 86400000));

  /* ---------- Woche ---------- */
  function bilanz(R) {
    const gruppen = Object.entries(R.gruppen || {}).filter(([, g]) => g.schaden > 0)
      .map(([id, g]) => ({ id, name: g.name, team: g.team, schaden: g.schaden, angriffe: g.angriffe }))
      .sort((a, b) => b.schaden - a.schaden);
    const healer = Object.values(R.sus || {}).filter(x => x.heilung > 0).map(x => ({ name: x.name, team: x.team, heilung: x.heilung }))
      .sort((a, b) => b.heilung - a.heilung).slice(0, 10);
    const teams = Object.fromEntries(Object.entries(R.teams || {}).map(([tid, t]) => [tid, { ...t, name: (d.teams[tid] || {}).name || tid }]));
    return { woche: R.woche, boss: R.boss, teams, gruppen: gruppen.slice(0, 15), healer, ersterKill: R.ersterKill || null };
  }

  function neuerBoss() {
    const w = spiel.isoWoche();
    const alt = d.raid && d.raid.version === 3 ? d.raid : null;
    const faktoren = { ...((alt && alt.faktor) || {}) };
    if (alt) for (const [tid, t] of Object.entries(alt.teams)) {
      if (!t.schaden) continue;
      let f = faktoren[tid] || 1;
      // Zu früh besiegt (Mo–Do) → stärker; knapp → etwas stärker; weit verfehlt → schwächer
      if (t.besiegt) { const tag = new Date(t.besiegt).getDay(); f *= tag >= 1 && tag <= 4 ? 1.2 : 1.05; }
      else f *= t.schaden / t.max < 0.6 ? 0.85 : 0.95;
      faktoren[tid] = Math.round(100 * Math.min(FAKTOR_MAX, Math.max(FAKTOR_MIN, f))) / 100;
    }
    const boss = BOSSE[+w.slice(-2) % BOSSE.length];
    d.raid = { version: 3, woche: w, boss: boss.id, teams: {}, gruppen: {}, sus: {}, ersterKill: null,
      bonus: (alt && alt.bonus) || {}, faktor: faktoren,
      verlauf: [...(alt ? [bilanz(alt)] : []), ...((alt && alt.verlauf) || [])].slice(0, 10) };
    for (const kid of [...kaempfe.keys()]) kaempfe.delete(kid);
    speicher.speichern();
    speicher.protokoll(`Raid: ${boss.name} erscheint`);
  }

  function bossTeam(tid) {
    const R = d.raid;
    if (!R.teams[tid]) R.teams[tid] = { max: hpFuer(tid), schaden: 0, besiegt: null, finisher: null, finisherName: "" };
    return R.teams[tid];
  }
  function pruefe() {
    if (!d.raid || d.raid.woche !== spiel.isoWoche() || d.raid.version !== 3) neuerBoss();
    // Werden in der Woche mehr SuS aktiv, wächst der Boss mit (er wird nie kleiner)
    for (const t of teamsMitSuS()) { const b = bossTeam(t.id); if (!b.besiegt) b.max = Math.max(b.max, hpFuer(t.id)); }
  }

  const gStand = g => { const R = d.raid; R.gruppen[g.id] = R.gruppen[g.id] || { name: g.name, team: g.team, angriffe: 0, tage: {}, schaden: 0 }; return R.gruppen[g.id]; };
  const sStand = s => { const R = d.raid; R.sus[s.id] = R.sus[s.id] || { name: s.name, team: s.team, schaden: 0, heilung: 0, abgefangen: 0, spott: 0, kaempfe: 0 }; return R.sus[s.id]; };
  function angriffe(g) {
    const st = gStand(g), h = st.tage[heute()] || 0;
    return { heute: h, woche: st.angriffe, frei: Math.max(0, Math.min(PRO_TAG - h, PRO_WOCHE - st.angriffe)) };
  }
  const angriffsBonus = tid => { const b = d.raid && d.raid.bonus && d.raid.bonus[tid]; return !!b && b >= spiel.isoWoche(); };

  /* ---------- Kampf ---------- */
  const laufend = gid => [...kaempfe.values()].find(K => K.gruppe === gid && K.status !== "ende") || null;
  const log = (K, text, art = "") => { K.log.push({ t: Date.now(), text, art }); if (K.log.length > 40) K.log.shift(); };
  const lebend = (K, rolle) => Object.entries(K.tn).filter(([, t]) => t.leben > 0 && (!rolle || t.rolle === rolle));

  function neueAufgabe(K, sid, typ) {
    const s = d.sus[sid], t = K.tn[sid];
    if (!s || !t) return;
    const modus = typ === "dps" ? bossInfo().schwaeche : AUFGABE_MODUS[typ];
    const opt = typ === "gruppe" ? { heilung: true, richtung: "de-en" } : modus === "uebersetzung" ? { richtung: "mix" } : {};
    const f = runden.aufgabe(modus, s, opt);
    t.aufgabe = f ? { nr: ++K.nr, typ, modus, f } : null;
  }
  const standardAufgabe = t => t.rolle === "tank" ? "spott" : t.rolle === "dps" ? "dps" : null;

  function treffe(K, sid, t, n) {
    if (t.leben <= 0) return;
    t.leben = Math.max(0, t.leben - n);
    if (!t.leben) { t.aufgabe = null; log(K, `${t.name} ist k.o.!`, "ko"); }
  }
  function schlag(K) {
    const k = ++K.schlaege;
    const tank = lebend(K, "tank")[0];
    if (tank && K.gesichert >= k) {
      const [sid, t] = tank;
      const geschuetzt = Math.max(1, lebend(K, "dps").length);
      treffe(K, sid, t, SCHLAG_TANK);
      t.abgefangen += SCHLAG_DPS * geschuetzt; t.spott++;
      const s = d.sus[sid];
      if (s) {
        const st = sStand(s); st.abgefangen += SCHLAG_DPS * geschuetzt; st.spott++;
        saison.statPlus(s, "tank", SCHLAG_DPS * geschuetzt);
        t.meldungen.push(...quests.ereignis(s, "rolle", { art: "spott", menge: 1 }));
      }
      log(K, `${t.name} zieht den Schlag auf sich (−${SCHLAG_TANK})`, "tank");
    } else {
      let ziele = lebend(K, "dps");
      if (!ziele.length) ziele = lebend(K, "healer");
      if (!ziele.length) ziele = lebend(K, "tank");
      for (const [sid, t] of ziele) treffe(K, sid, t, SCHLAG_DPS);
      if (ziele.length) log(K, `${tank ? "Spott verpasst!" : "Kein Tank!"} Der Boss trifft ${ziele.map(([, t]) => t.name).join(", ")} (−${SCHLAG_DPS})`, "treffer");
    }
    if (k % WUT_ALLE === 0) {
      const alle = lebend(K);
      for (const [sid, t] of alle) treffe(K, sid, t, WUT);
      if (alle.length) log(K, `Wutschlag! Alle −${WUT}`, "wut");
    }
  }
  function aufloesen(K, jetzt = Date.now()) {
    if (K.status !== "kampf") return;
    const bis = Math.min(jetzt, K.ende);
    while (K.status === "kampf" && K.start + (K.schlaege + 1) * TAKT <= bis) schlag(K);
    if (K.status !== "kampf") return;
    if (!lebend(K).length) beenden(K, "ko");
    else if (jetzt >= K.ende) beenden(K, "zeit");
  }
  function beenden(K, grund) {
    if (K.status === "ende") return;
    K.status = "ende"; K.grund = grund; K.endeZeit = Date.now();
    for (const t of Object.values(K.tn)) t.aufgabe = null;
    log(K, { zeit: "Die Zeit ist um!", ko: "Alle sind k.o. – Rückzug!", besiegt: "Der Boss ist besiegt!" }[grund] || "Kampf vorbei", "ende");
    speicher.speichern();
    speicher.protokoll(`Raid: ${(d.gruppen[K.gruppe] || {}).name || K.gruppe} – Kampf vorbei (${grund}), ${K.schaden} Schaden`);
  }
  function aufraeumen() {
    const jetzt = Date.now();
    for (const [id, K] of kaempfe) {
      if (K.status === "lobby" && jetzt - K.erstellt > LOBBY_ZEIT) kaempfe.delete(id);
      else if (K.status === "kampf") aufloesen(K, jetzt);
      else if (K.status === "ende" && jetzt - K.endeZeit > 15 * 60000) kaempfe.delete(id);
    }
  }

  function schaden(K, s, n) {
    const T = bossTeam(K.team);
    if (T.besiegt || n <= 0) return 0;
    n = Math.min(Math.round(n), T.max - T.schaden);
    const t = K.tn[s.id], g = d.gruppen[K.gruppe];
    T.schaden += n; K.schaden += n; t.schaden += n;
    if (g) gStand(g).schaden += n;
    sStand(s).schaden += n;
    if (t.rolle === "dps") saison.statPlus(s, "dps", n);
    t.meldungen.push(...quests.ereignis(s, "rolle", { art: "schaden", menge: n }));
    if (T.schaden >= T.max) besiegen(K);
    return n;
  }
  function besiegen(K) {
    const R = d.raid, T = bossTeam(K.team), g = d.gruppen[K.gruppe], b = bossInfo();
    T.besiegt = Date.now(); T.finisher = K.gruppe; T.finisherName = g ? g.name : "";
    if (d.teams[K.team]) d.teams[K.team].trophaeen = (d.teams[K.team].trophaeen || 0) + 1;
    if (!R.ersterKill) { R.ersterKill = K.team; R.bonus = R.bonus || {}; R.bonus[K.team] = naechsteWoche(); }
    // Finishing Touch: die ganze Gruppe bekommt den Titel „Gnadenstoß“ (Kosmetik)
    for (const sid of g ? g.mitglieder : Object.keys(K.tn)) {
      const s = d.sus[sid]; if (!s) continue;
      s.erfolge = s.erfolge || [];
      const e = { id: `${R.woche}-${K.team}-finish`, saison: d.saison.id, saisonTitel: d.saison.titel, rolle: null, platz: 0,
        titel: "Gnadenstoß", text: `Finishing Touch gegen ${b.name} · ${R.woche}` };
      if (!s.erfolge.some(x => x.id === e.id)) s.erfolge.push(e);
    }
    log(K, `FINISHING TOUCH! ${g ? g.name : "Eure Gruppe"} besiegt ${b.name}!`, "sieg");
    speicher.protokoll(`Raid: ${b.name} von Team ${(d.teams[K.team] || {}).name} besiegt – Finishing Touch: ${T.finisherName}${R.ersterKill === K.team ? " (erstes Team!)" : ""}`);
    for (const K2 of kaempfe.values()) if (K2.team === K.team && K2.status === "kampf") beenden(K2, "besiegt");
    speicher.speichern();
  }

  /* ---------- Aktionen der SuS ---------- */
  const fehlerAus = text => ({ ok: false, fehler: text });
  function beitreten(sus) {
    pruefe(); aufraeumen();
    const g = d.gruppen[sus.gruppe];
    if (!g) return fehlerAus("Du bist noch keiner Gruppe zugeteilt.");
    if (bossTeam(g.team).besiegt) return fehlerAus("Euer Boss ist diese Woche schon besiegt. Am Montag kommt ein neuer.");
    let K = laufend(g.id);
    if (K && K.status === "kampf") return K.tn[sus.id] ? { ok: true, kampf: K.id } : fehlerAus("Deine Gruppe kämpft gerade ohne dich. Warte bis zum nächsten Angriff.");
    if (angriffe(g).frei <= 0) return fehlerAus(`Eure Gruppe hat keine Raid-Angriffe mehr frei (höchstens ${PRO_TAG} am Tag, ${PRO_WOCHE} in der Woche).`);
    if (!K) { K = { id: crypto.randomBytes(8).toString("hex"), gruppe: g.id, team: g.team, status: "lobby", erstellt: Date.now(), tn: {}, log: [], schlaege: 0, gesichert: 0, schaden: 0, nr: 0 }; kaempfe.set(K.id, K); }
    if (!K.tn[sus.id]) K.tn[sus.id] = { name: sus.name, rolle: saison.rolleVon(sus) || "dps", meldungen: [] };
    K.erstellt = Date.now();
    return { ok: true, kampf: K.id };
  }
  function verlassen(sus, kid) {
    const K = kaempfe.get(kid);
    if (!K || K.status !== "lobby") return { ok: true };
    delete K.tn[sus.id];
    if (!Object.keys(K.tn).length) kaempfe.delete(kid);
    return { ok: true };
  }
  function starten(sus, kid) {
    pruefe();
    const K = kaempfe.get(kid);
    if (!K || !K.tn[sus.id]) return fehlerAus("Diese Lobby gibt es nicht mehr.");
    if (K.status !== "lobby") return { ok: true, kampf: K.id };
    const g = d.gruppen[K.gruppe];
    if (!g) return fehlerAus("Gruppe nicht gefunden.");
    if (bossTeam(K.team).besiegt) { kaempfe.delete(kid); return fehlerAus("Euer Boss ist schon besiegt."); }
    if (angriffe(g).frei <= 0) return fehlerAus("Keine Raid-Angriffe mehr frei.");
    const draussen = [];
    for (const [sid, t] of Object.entries(K.tn)) {
      const s = d.sus[sid];
      if (!s || !quests.ausgeben(s, KOSTEN)) { draussen.push(t.name); delete K.tn[sid]; }
    }
    if (!Object.keys(K.tn).length) { kaempfe.delete(kid); return fehlerAus(`Niemand hat genug Energie (${KOSTEN} je Person). Energie gibt es für Quests.`); }
    K.status = "kampf"; K.start = Date.now(); K.ende = K.start + DAUER;
    const st = gStand(g); st.angriffe++; st.tage[heute()] = (st.tage[heute()] || 0) + 1;
    for (const [sid, t] of Object.entries(K.tn)) {
      Object.assign(t, { leben: LEBEN[t.rolle], max: LEBEN[t.rolle], combo: 0, schaden: 0, heilung: 0, abgefangen: 0, spott: 0, richtig: 0, falsch: 0 });
      const s = d.sus[sid];
      sStand(s).kaempfe++;
      t.meldungen.push(...quests.ereignis(s, "raid", {}));
      const typ = standardAufgabe(t);
      if (typ) neueAufgabe(K, sid, typ); else t.aufgabe = null;
    }
    log(K, `Der Kampf beginnt! ${Object.keys(K.tn).length} gegen ${bossInfo().name}.${draussen.length ? ` Ohne Energie draußen: ${draussen.join(", ")}.` : ""}`, "start");
    speicher.speichern();
    speicher.protokoll(`Raid: ${g.name} greift an (${Object.values(K.tn).map(t => t.name).join(", ")})`);
    return { ok: true, kampf: K.id, draussen };
  }

  // Healer: Heilart wählen → passende Aufgabe
  function heilungWaehlen(sus, kid, art) {
    const K = kaempfe.get(kid), t = K && K.tn[sus.id];
    if (!t) return fehlerAus("Kampf nicht gefunden.");
    aufloesen(K);
    if (K.status !== "kampf") return { ok: true, zustand: zustand(sus, K) };
    if (t.rolle !== "healer") return fehlerAus("Nur Healer wählen eine Heilung.");
    if (t.leben <= 0) return fehlerAus("Du bist k.o.");
    if (!["einzel", "gruppe"].includes(art)) return fehlerAus("Unbekannte Heilung.");
    neueAufgabe(K, sus.id, art);
    return { ok: true, zustand: zustand(sus, K) };
  }

  function heilen(K, heiler, ziele, menge) {
    let summe = 0;
    for (const [sid, t] of ziele) {
      const n = Math.min(menge, t.max - t.leben);
      if (n <= 0) continue;
      const warKo = t.leben <= 0;
      t.leben += n; summe += n;
      if (warKo) { log(K, `${t.name} ist wieder auf den Beinen!`, "heilung"); const typ = standardAufgabe(t); if (typ) neueAufgabe(K, sid, typ); }
    }
    if (summe) {
      const h = K.tn[heiler.id];
      h.heilung += summe; sStand(heiler).heilung += summe;
      saison.statPlus(heiler, "healer", summe);
      h.meldungen.push(...quests.ereignis(heiler, "rolle", { art: "heilung", menge: summe }));
    }
    return summe;
  }

  function antwort(sus, kid, eingabe) {
    const K = kaempfe.get(kid), t = K && K.tn[sus.id];
    if (!t) return fehlerAus("Kampf nicht gefunden.");
    aufloesen(K);
    if (K.status !== "kampf") return { ok: true, zustand: zustand(sus, K) };
    if (t.leben <= 0) return { ok: true, zustand: zustand(sus, K) };
    const a = t.aufgabe;
    if (!a) return fehlerAus("Gerade keine Aufgabe.");
    const ergebnis = runden.pruefeFrage(a.f, eingabe), gut = ergebnis !== "falsch";
    runden.statistik(sus, a.modus, a.f, gut);
    spiel.gutschreiben(sus, gut ? (ergebnis === "fast" ? spiel.PUNKTE.uebersetzungFast : spiel.PUNKTE[a.modus] || 5) : 0);
    if (gut) { t.combo++; t.richtig++; } else { t.combo = 0; t.falsch++; }
    t.meldungen.push(...quests.ereignis(sus, "antwort", { modus: a.modus, ergebnis, combo: t.combo }));

    let wirkung = "";
    if (a.typ === "dps") {
      if (gut) {
        const combo = Math.min(COMBO_MAX, 1 + COMBO_PLUS * (t.combo - 1));
        const n = schaden(K, sus, DPS_SCHADEN * (ergebnis === "fast" ? FAST : 1) * combo * (1 + karte.raidBonus(K.team)));
        wirkung = n ? `−${n} HP${combo > 1 ? ` · Combo ×${combo.toFixed(1)}` : ""}` : "";
      } else wirkung = "Kein Schaden – Combo weg";
      if (K.status === "kampf") neueAufgabe(K, sus.id, "dps");
    } else if (a.typ === "spott") {
      const fenster = Math.floor((Date.now() - K.start) / TAKT) + 1;
      if (gut && K.gesichert < fenster) { K.gesichert = fenster; wirkung = "Spott! Der nächste Schlag trifft dich."; }
      else if (gut) { const n = schaden(K, sus, GEGENSCHLAG); wirkung = `Boss fixiert dich schon · Gegenschlag −${n} HP`; }
      else wirkung = "Daneben – schnell die nächste, bevor der Boss zuschlägt!";
      if (K.status === "kampf") neueAufgabe(K, sus.id, "spott");
    } else if (a.typ === "einzel") {
      if (gut) {
        let ziel = Object.entries(K.tn).filter(([, x]) => x.rolle === "tank");
        if (!ziel.length) ziel = Object.entries(K.tn).filter(([, x]) => x.leben > 0).sort((p, q) => p[1].leben / p[1].max - q[1].leben / q[1].max).slice(0, 1);
        const n = heilen(K, sus, ziel, HEIL_EINZEL);
        wirkung = n ? `+${n} Leben für ${ziel[0][1].name}` : `${ziel.length ? ziel[0][1].name : "Niemand"} braucht gerade keine Heilung`;
      } else wirkung = "Heilung fehlgeschlagen";
      t.aufgabe = null;
    } else if (a.typ === "gruppe") {
      if (gut) {
        const ziele = Object.entries(K.tn).filter(([, x]) => x.rolle === "dps");
        const n = heilen(K, sus, ziele, HEIL_GRUPPE * (ergebnis === "fast" ? FAST : 1));
        wirkung = n ? `+${n} Leben für die DPS` : "Die DPS sind gerade alle fit";
      } else wirkung = "Gruppenheilung fehlgeschlagen";
      t.aufgabe = null;
    }
    speicher.speichern();
    return { ok: true, rueck: { ...runden.loesungFuer(a.f, eingabe), ergebnis, wirkung }, zustand: zustand(sus, K) };
  }

  /* ---------- Ansichten ---------- */
  function zustand(sus, K) {
    if (!K) return null;
    aufloesen(K);
    const T = bossTeam(K.team), ich = sus ? K.tn[sus.id] : null, g = d.gruppen[K.gruppe];
    return { id: K.id, status: K.status, grund: K.grund || null, gruppe: g ? g.name : "", jetzt: Date.now(),
      start: K.start || null, ende: K.ende || null, lobbyBis: K.erstellt + LOBBY_ZEIT, kosten: KOSTEN, takt: TAKT, dauer: DAUER,
      heil: { einzel: HEIL_EINZEL, gruppe: HEIL_GRUPPE },
      boss: bossInfo(), bossHp: { max: T.max, rest: Math.max(0, T.max - T.schaden), besiegt: !!T.besiegt, finisher: T.finisherName || "" },
      naechsterSchlag: K.start ? K.start + (K.schlaege + 1) * TAKT : null, wutIn: WUT_ALLE - (K.schlaege % WUT_ALLE),
      gesichert: K.status === "kampf" && K.gesichert >= K.schlaege + 1,
      tn: Object.entries(K.tn).map(([sid, t]) => ({ name: t.name, rolle: t.rolle, ich: sus && sid === sus.id, leben: t.leben ?? LEBEN[t.rolle], max: t.max || LEBEN[t.rolle],
        schaden: t.schaden || 0, heilung: t.heilung || 0, abgefangen: t.abgefangen || 0, deko: saison.deko(d.sus[sid]) })),
      ich: ich ? { rolle: ich.rolle, leben: ich.leben ?? LEBEN[ich.rolle], combo: ich.combo || 0, energie: sus.energie,
        aufgabe: ich.aufgabe ? { ...runden.oeffentlich(ich.aufgabe.f), nr: ich.aufgabe.nr, typ: ich.aufgabe.typ, modus: ich.aufgabe.modus } : null,
        meldungen: ich.meldungen.splice(0) } : null,
      log: K.log.slice(-7).reverse(), schaden: K.schaden };
  }
  function kampfZustand(sus, kid) {
    const K = kaempfe.get(kid);
    if (!K) return fehlerAus("Diesen Kampf gibt es nicht mehr.");
    if (sus && !K.tn[sus.id] && K.gruppe !== sus.gruppe) return fehlerAus("Das ist nicht der Kampf deiner Gruppe.");
    return { ok: true, zustand: zustand(sus, K) };
  }

  // Übersicht für die Raid-Seite (sus) bzw. die Lehrkraft (null)
  function ansicht(sus) {
    pruefe(); aufraeumen();
    const R = d.raid, b = bossInfo();
    const teams = teamsMitSuS().map(t => { const x = bossTeam(t.id); return { id: t.id, name: t.name, farbe: t.farbe, max: x.max, schaden: x.schaden,
      rest: Math.max(0, x.max - x.schaden), besiegt: x.besiegt, finisher: x.finisherName || "", ich: !!sus && sus.team === t.id, faktor: faktor(t.id) }; });
    const g = sus && d.gruppen[sus.gruppe];
    const K = g ? laufend(g.id) : null;
    const gruppen = Object.entries(R.gruppen).filter(([, x]) => x.schaden > 0 || x.angriffe > 0)
      .map(([id, x]) => ({ id, name: x.name, team: (d.teams[x.team] || {}).name || "", farbe: (d.teams[x.team] || {}).farbe, schaden: x.schaden, angriffe: x.angriffe, ich: !!g && g.id === id }))
      .sort((a, c) => c.schaden - a.schaden);
    // Ranglisten je Rolle: nur SuS, die diese Rolle spielen (ohne Rolle zählt als DPS)
    const top = (feld, rolle, n = 10) => Object.entries(R.sus).filter(([sid, x]) => x[feld] > 0 && d.sus[sid] && (saison.rolleVon(d.sus[sid]) || "dps") === rolle).map(([sid, x]) => ({ name: x.name, team: (d.teams[x.team] || {}).name || "",
      wert: x[feld], deko: saison.deko(d.sus[sid]), ich: !!sus && sid === sus.id })).sort((a, c) => c.wert - a.wert).slice(0, n);
    const ersterKill = R.ersterKill ? { team: R.ersterKill, name: (d.teams[R.ersterKill] || {}).name } : null;
    const bonusTeams = Object.entries(R.bonus || {}).filter(([, w]) => w >= spiel.isoWoche()).map(([tid, w]) => ({ team: (d.teams[tid] || {}).name || tid, bis: w }));
    return { woche: R.woche, boss: b, teams, ersterKill, bonusTeams,
      meinTeam: sus ? teams.find(t => t.ich) || null : null, meineRolle: sus ? saison.rolleVon(sus) : null,
      energie: sus ? sus.energie || 0 : null, kosten: KOSTEN,
      gruppe: g ? { name: g.name, ...angriffe(g), proTag: PRO_TAG, proWoche: PRO_WOCHE,
        kampf: K ? { id: K.id, status: K.status, tn: Object.values(K.tn).map(t => ({ name: t.name, rolle: t.rolle })), ichDabei: !!K.tn[sus.id] } : null } : null,
      reaktor: sus && sus.team ? karte.raidBonus(sus.team) : 0, angriffsBonus: sus ? angriffsBonus(sus.team) : false,
      rangliste: { gruppen, healer: top("heilung", "healer"), dps: top("schaden", "dps"), tank: top("abgefangen", "tank") },
      laufend: sus ? null : [...kaempfe.values()].filter(x => x.status !== "ende").map(x => ({ gruppe: (d.gruppen[x.gruppe] || {}).name, status: x.status, tn: Object.keys(x.tn).length })),
      letzteWoche: (R.verlauf || [])[0] ? { ...R.verlauf[0], bossName: (BOSSE.find(x => x.id === R.verlauf[0].boss) || {}).name } : null,
      verlauf: (R.verlauf || []).slice(0, 6).map(v => ({ woche: v.woche, name: (BOSSE.find(x => x.id === v.boss) || {}).name,
        teams: Object.values(v.teams || {}).map(t => ({ name: t.name, besiegt: !!t.besiegt, finisher: t.finisherName })) })),
      werte: { hpProSuS: HP_PRO_SUS, hpMin: HP_MIN, dauer: DAUER, takt: TAKT, leben: LEBEN, schlagTank: SCHLAG_TANK, schlagDps: SCHLAG_DPS, wut: WUT, wutAlle: WUT_ALLE,
        heilEinzel: HEIL_EINZEL, heilGruppe: HEIL_GRUPPE, dpsSchaden: DPS_SCHADEN, comboMax: COMBO_MAX, proTag: PRO_TAG, proWoche: PRO_WOCHE, bonus: ERSTBESIEGER_BONUS } };
  }

  pruefe();
  setInterval(aufraeumen, 3000).unref();

  return { ansicht, pruefe, beitreten, verlassen, starten, heilungWaehlen, antwort, kampfZustand, angriffsBonus,
    _intern: { kaempfe, aufloesen, schlag } };
}

module.exports = { erstelleRaid, BOSSE, KOSTEN, PRO_TAG, PRO_WOCHE, DAUER, TAKT };
