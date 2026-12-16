/* VocabDrill – App für die SuS (läuft im Browser, alle Daten kommen vom Rechner der Lehrkraft) */
"use strict";
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const ansicht = $("#ansicht");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const zahl = n => Number(n || 0).toLocaleString("de-DE");
  let profil = null;

  /* ---------- Verbindung zum Rechner ---------- */
  async function api(pfad, daten) {
    const opt = daten === undefined ? { cache: "no-store" } : { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten) };
    let r;
    try { r = await fetch(pfad, opt); } catch { throw new Error("Keine Verbindung zum Rechner der Lehrkraft. Bist du im richtigen WLAN?"); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && j.raum === false) { location.reload(); throw new Error("Klassen-PIN abgelaufen"); }
    if (r.status === 401 && j.konto === false) { profil = null; zeigeStart(); throw new Error("abgemeldet"); }
    return j;
  }
  function fehler(e) { if (e && e.message !== "abgemeldet") hinweis(e.message, true); }
  function hinweis(text, schlecht) {
    const m = document.createElement("div");
    m.className = "meldung " + (schlecht ? "fehler" : "gut");
    m.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:400;max-width:90vw;box-shadow:0 10px 30px rgba(0,0,0,.4)";
    m.textContent = text; document.body.appendChild(m);
    setTimeout(() => m.remove(), 3800);
  }

  /* ---------- Symbole ---------- */
  const SYM = {
    rechtschreibung: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M7 15l5-11 5 11M8.8 11h6.4"/></svg>',
    uebersetzung: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11l-3-3M20 17H9l3 3"/></svg>',
    synonym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/></svg>',
    falsefriend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>',
    woerterbuch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/></svg>',
    grammatik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h7"/><path d="M17 15l3 3-3 3"/></svg>',
    gruppe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5M11 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5"/></svg>',
    sektoren: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8 3l4 2.3v4.6L8 12.2 4 9.9V5.3zM16 7.6l4 2.3v4.6l-4 2.3-4-2.3V9.9zM8 12.2l4 2.3v4.6L8 21.4l-4-2.3v-4.6z"/></svg>',
    raid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 4v6c0 4-3 7-7 8-4-1-7-4-7-8V7z"/><path d="M9 11l2 2 4-4"/></svg>',
    bestenliste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V11M12 20V5M19 20v-6"/></svg>'
  };
  const FLAMME = '<svg class="streak-flamme" viewBox="0 0 22 26"><path d="M11 1c1 5 7 7 7 14a7 7 0 01-14 0c0-4 2-6 3-8 0 3 1 4 2.5 4C9 8 10 5 11 1z" fill="#cdb173" opacity=".9"/><path d="M11 13c.5 2.5 3 3.5 3 6.5a3 3 0 01-6 0c0-2 1.5-3 3-6.5z" fill="#141914" opacity=".55"/></svg>';

  // Retro-Boss: Gehäuse mit Antennen, Auge und dem Zeichen seiner Schwäche
  function bossBild(boss, besiegt) {
    const zeichen = { falschfreund: "≠", typotitan: "Aa", synonymonster: "≈", grammatron: "if", kraken: "⇄" }[boss.id] || "?";
    const tentakel = boss.id === "kraken" ? '<path d="M40 128c-6 18 6 30-8 40M62 132c0 18 10 24 4 38M98 132c0 18-10 24-4 38M120 128c6 18-6 30 8 40" stroke="#7fa08a" stroke-width="6" fill="none" stroke-linecap="round"/>' : '<path d="M52 132l-8 30M108 132l8 30" stroke="#5d8c77" stroke-width="7" stroke-linecap="round"/>';
    return `<svg class="boss-bild${besiegt ? " besiegt" : ""}" viewBox="0 0 160 180" aria-hidden="true">
      <path d="M58 30L46 8M102 30l12-22" stroke="#aaa96b" stroke-width="4" stroke-linecap="round"/><circle cx="46" cy="8" r="5" fill="#cdb173"/><circle cx="114" cy="8" r="5" fill="#cdb173"/>
      ${tentakel}
      <rect x="24" y="28" width="112" height="108" rx="26" fill="#263027" stroke="#9ccbb4" stroke-width="3"/>
      <rect x="38" y="44" width="84" height="40" rx="12" fill="#141914" stroke="#354236" stroke-width="2"/>
      <circle cx="80" cy="64" r="13" fill="${besiegt ? "#66735f" : "#c4826d"}"/><circle cx="80" cy="64" r="5" fill="#141914"/>
      <text x="80" y="120" text-anchor="middle" font-family="Chakra, sans-serif" font-weight="700" font-size="26" fill="#aaa96b">${zeichen}</text></svg>`;
  }

  const MODI = {
    rechtschreibung: { titel: "Rechtschreib-Drill", text: "Deutsch → Englisch tippen. Jeder Buchstabe zählt.", punkte: 10 },
    uebersetzung: { titel: "Übersetz-Drill", text: "Beide Richtungen. Kleine Tippfehler sind okay.", punkte: 8 },
    synonym: { titel: "Synonym-Finder", text: "Welches Wort bedeutet fast dasselbe?", punkte: 6 },
    falsefriend: { titel: "False-Friend-Finder", text: "Eine Übersetzung klingt richtig – ist sie aber nicht.", punkte: 12 },
    grammatik: { titel: "Grammatik", text: "If-clauses, passive, tenses: Lücken füllen.", punkte: 8, prototyp: true }
  };

  /* ---------- Kopf ---------- */
  function zeigeIch() {
    $("#ich").innerHTML = profil ? `<div class="ich-chip"><span class="name">${esc(profil.name)}</span><span class="lvl">LVL ${profil.level}</span>
      <button class="knopf flach klein" id="abmelden" title="Auf diesem Gerät abmelden">Abmelden</button></div>` : "";
    const ab = $("#abmelden");
    if (ab) ab.onclick = () => frage("Abmelden?", `Merk dir deinen Code, damit du dich als <b>${esc(profil.name)}</b> wieder anmelden kannst.`, "Abmelden")
      .then(ja => ja && api("/api/abmelden", {}).then(() => { profil = null; zeigeStart(); }).catch(fehler));
  }
  $("#zur-start").onclick = () => profil ? zeigeHome() : zeigeStart();

  function frage(titel, html, ja = "OK", nein = "Abbrechen") {
    return new Promise(ok => {
      const s = document.createElement("div");
      s.className = "schleier";
      s.innerHTML = `<div class="konsole dialog" role="dialog" aria-modal="true"><h2>${titel}</h2><div>${html}</div>
        <div class="knopf-reihe">${nein ? `<button class="knopf" data-a="0">${nein}</button>` : ""}<button class="knopf primaer" data-a="1">${ja}</button></div></div>`;
      s.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (a || e.target === s) { s.remove(); ok(a && a.dataset.a === "1"); } });
      document.body.appendChild(s);
      $("[data-a='1']", s).focus();
    });
  }

  /* ---------- Start: Tier wählen oder anmelden ---------- */
  async function zeigeStart(reiter = "neu") {
    zeigeIch();
    ansicht.innerHTML = `<div class="konsole" style="max-width:820px;margin:20px auto">
      <span class="etikett">Willkommen an Bord</span>
      <h1>Wähle deinen Namen</h1>
      <p class="leise">In VocabDrill heißt du wie ein Tier. Jedes Tier gibt es nur einmal – wer zuerst kommt, bekommt es.</p>
      <div class="reiter"><button class="schalter ${reiter === "neu" ? "an" : ""}" data-r="neu">Neues Tier wählen</button>
      <button class="schalter ${reiter === "da" ? "an" : ""}" data-r="da">Ich habe schon ein Tier</button></div>
      <div id="start-inhalt"></div></div>`;
    ansicht.querySelectorAll("[data-r]").forEach(b => b.onclick = () => zeigeStart(b.dataset.r));
    const ziel = $("#start-inhalt");
    if (reiter === "da") {
      ziel.innerHTML = `<form id="login" class="auswahl-gitter" style="max-width:420px">
        <label><span class="etikett">Dein Tier</span><input id="l-name" autocomplete="off" required placeholder="z. B. Axolotl"></label>
        <label><span class="etikett">Dein Code (4 Ziffern)</span><input id="l-code" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required class="mono"></label>
        <button class="knopf primaer">Anmelden</button>
        <p class="leise">Code vergessen? Deine Lehrkraft kann ihn dir sagen.</p></form>`;
      $("#login").onsubmit = async e => {
        e.preventDefault();
        try {
          const r = await api("/api/einloggen", { name: $("#l-name").value, code: $("#l-code").value });
          if (!r.ok) return hinweis(r.fehler, true);
          profil = r.profil; zeigeHome();
        } catch (err) { fehler(err); }
      };
      return;
    }
    let tiere = [];
    try { const r = await api("/api/tiere"); tiere = r.tiere; } catch (e) { return fehler(e); }
    ziel.innerHTML = `<input type="search" id="suche" placeholder="Tier suchen … (${tiere.length} frei)" autocomplete="off">
      <div class="tier-gitter" id="tiere"></div>
      <p class="leise" style="margin-top:10px">Zur Wahl stehen Tiere der letzten 500 Jahre. Mit Jahreszahl: Arten, die seitdem ausgestorben sind.</p>`;
    const zeichne = () => {
      const q = $("#suche").value.trim().toLowerCase();
      $("#tiere").innerHTML = tiere.filter(t => !q || t.name.toLowerCase().includes(q)).map(t =>
        `<button class="tier" data-n="${esc(t.name)}">${esc(t.name)}${t.ausgestorben ? `<small>† ${t.ausgestorben}</small>` : ""}</button>`).join("") || '<p class="leise">Kein freies Tier gefunden.</p>';
    };
    $("#suche").oninput = zeichne; zeichne();
    $("#tiere").onclick = async e => {
      const b = e.target.closest("[data-n]"); if (!b) return;
      const name = b.dataset.n;
      if (!(await frage(`${esc(name)}?`, `<p>Willst du als <b>${esc(name)}</b> spielen? Der Name lässt sich später nicht ändern.</p>`, "Ja, das bin ich"))) return;
      try {
        const r = await api("/api/registrieren", { name });
        if (!r.ok) { hinweis(r.fehler, true); return zeigeStart(); }
        profil = r.profil;
        await frage("Dein Code", `<p>Damit meldest du dich an einem anderen Gerät als <b>${esc(name)}</b> an. Schreib ihn dir auf!</p>
          <div class="code-anzeige" style="text-align:center;margin:18px 0">${esc(r.code)}</div>`, "Notiert – los geht's", "");
        zeigeHome();
      } catch (err) { fehler(err); }
    };
  }

  /* ---------- Startseite ---------- */
  async function zeigeHome() {
    let raid = null;
    try { const r = await api("/api/ich"); if (!r.angemeldet) return zeigeStart(); profil = r.profil; raid = await api("/api/raid"); } catch (e) { return fehler(e); }
    zeigeIch();
    const p = profil;
    const lvlAnteil = Math.min(100, 100 * (p.xp - p.von) / Math.max(1, p.bis - p.von));
    const tagAnteil = Math.min(100, 100 * p.heuteXp / p.tagesziel);
    const kampfAnteil = Math.min(100, 100 * p.kampfpunkte / p.kampfMax);
    const stufe1 = 100 * 300 / p.kampfMax;
    ansicht.innerHTML = `
      ${raid ? `<div class="konsole boss-banner" id="boss-banner" role="button" tabindex="0">${bossBild(raid.boss, raid.besiegt)}
        <div style="flex:1"><span class="etikett">Raid-Boss der Woche${raid.besiegt ? " · besiegt" : ""}</span><div style="font-weight:600;font-size:1.15rem">${esc(raid.boss.name)}</div>
        <div class="hp-balken"><i style="width:${100 * raid.rest / raid.max}%"></i></div></div>
        <div class="leise" style="text-align:right">Schwäche:<br><b style="color:var(--text)">${esc(MODI[raid.boss.schwaeche].titel)}</b></div></div>` : ""}
      <div class="status-reihe">
        <div class="konsole"><span class="etikett">Level ${p.level} · ${esc(p.rang)}</span>
          <div class="wert-gross">${zahl(p.xp)} <small>XP</small></div>
          <div class="balken"><i style="width:${lvlAnteil}%"></i></div>
          <div class="leise" style="margin-top:6px">noch ${zahl(p.bis - p.xp)} XP bis Level ${p.level + 1}</div></div>
        <div class="konsole"><span class="etikett">Streak · Schultage in Folge</span>
          <div class="wert-gross">${FLAMME}${p.streak} <small>${p.streak === 1 ? "Tag" : "Tage"}</small></div>
          <div class="balken oliv"><i style="width:${tagAnteil}%"></i></div>
          <div class="leise" style="margin-top:6px">${p.heuteXp >= p.tagesziel ? "Tagesziel geschafft ✓" : `heute ${p.heuteXp} / ${p.tagesziel} XP für den Streak`}</div></div>
        <div class="konsole"><span class="etikett">Kampfpunkte diese Woche</span>
          <div class="wert-gross">${zahl(p.kampfpunkte)} <small>/ ${p.kampfMax}</small></div>
          <div class="balken"><i style="width:${kampfAnteil}%"></i><span class="marke-linie" style="left:${stufe1}%"></span></div>
          <div class="leise" style="margin-top:6px">${p.wocheXp < 300 ? `XP zählen voll – noch ${300 - p.wocheXp} bis zur Stufe` : p.wocheXp < 600 ? "XP zählen jetzt halb" : p.wocheXp < 1000 ? "XP zählen jetzt zu einem Viertel" : "Wochenlimit erreicht – XP fürs Level zählen weiter"}</div></div>
      </div>
      <div class="abschnitt-titel"><span class="etikett">Trainingsmodule</span></div>
      <div class="kacheln">
        ${Object.entries(MODI).map(([id, m]) => `<button class="kachel ${m.prototyp ? "prototyp" : ""}" data-modus="${id}">
          <span class="symbol">${SYM[id]}</span><h3>${m.titel}</h3><p>${m.text}</p>
          <span class="rekord">${p.best[id] ? `Rekord ${p.best[id]} P.` : `${m.punkte} P. pro Treffer`}</span></button>`).join("")}
        <button class="kachel" data-ziel="woerterbuch"><span class="symbol">${SYM.woerterbuch}</span><h3>Wörterbuch</h3><p>Wörter übersetzen und auf Englisch erklären lassen – in beide Richtungen.</p></button>
      </div>
      <div class="abschnitt-titel"><span class="etikett">Crew &amp; Rangliste</span></div>
      <div class="kacheln">
        <button class="kachel" data-ziel="gruppe"><span class="symbol">${SYM.gruppe}</span><h3>Meine Gruppe</h3><p>${p.gruppe ? "Deine Crew und ihr Platz in der Wochenwertung." : "Gründe eine Gruppe oder tritt einer bei (max. 5)."}</p></button>
        <button class="kachel" data-ziel="sektoren"><span class="symbol">${SYM.sektoren}</span><h3>Sektoren</h3><p>PvP: Erobert mit eurer Gruppe Sektoren auf der Karte. Jeder Sektor ist ein Wortfeld.</p></button>
        <button class="kachel" data-ziel="raid"><span class="symbol">${SYM.raid}</span><h3>Raid-Boss</h3><p>PvE: Nur mehrere Gruppen zusammen können den Boss der Woche besiegen.</p></button>
        <button class="kachel" data-ziel="bestenliste"><span class="symbol">${SYM.bestenliste}</span><h3>Highscores</h3><p>Gruppen, Woche, Gesamt-XP, Streaks und Rekorde je Modus.</p></button>
      </div>
      <div class="abschnitt-titel"><span class="etikett">Powerups dieser Woche</span></div>
      <div class="powerups">${p.powerups.map(u => `<div class="powerup ${u.frei && !u.benutzt ? "frei" : ""}" title="${esc(u.wirkung)}"><span class="chip">${u.benutzt ? "●" : u.frei ? "✓" : "–"}</span><div>${esc(u.name)}<small>${u.benutzt ? "diese Woche eingesetzt" : esc(u.text)}</small></div></div>`).join("")}</div>
      <p class="leise" style="margin-top:10px">Powerups setzt du in den Sektoren ein – jedes einmal pro Woche.</p>`;
    ansicht.querySelectorAll("[data-modus]").forEach(b => b.onclick = () => zeigeAuswahl(b.dataset.modus));
    ansicht.querySelectorAll("[data-ziel]").forEach(b => b.onclick = () => ({ woerterbuch: zeigeWoerterbuch, gruppe: zeigeGruppe, bestenliste: zeigeBestenlisten, sektoren: () => zeigeSektoren(), raid: zeigeRaid })[b.dataset.ziel]());
    const bb = $("#boss-banner"); if (bb) bb.onclick = zeigeRaid;
    window.scrollTo(0, 0);
  }
  const zurueckKnopf = '<button class="knopf flach klein zurueck" id="zurueck">← Zurück</button>';
  const zurueckBinden = (f = zeigeHome) => { const z = $("#zurueck"); if (z) z.onclick = () => f(); };

  /* ---------- Auswahl vor dem Drill ---------- */
  let auswahlCache = null;
  async function zeigeAuswahl(modus) {
    const m = MODI[modus];
    try { auswahlCache = auswahlCache || await api("/api/auswahl"); } catch (e) { return fehler(e); }
    const opt = { modus, thema: "", richtung: "mix" };
    const themen = modus === "grammatik" ? auswahlCache.grammatik.map(t => ({ id: t.id, titel: t.titel })) : auswahlCache.themen.map(t => ({ id: t, titel: t }));
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole drill"><span class="etikett">Modul</span><h1>${m.titel}</h1><p class="leise">${m.text}</p>
      <div class="auswahl-gitter">
        ${modus === "falsefriend" ? "" : `<div><span class="etikett">${modus === "grammatik" ? "Thema" : "Wortfeld"}</span>
          <div class="schalter-reihe" id="themen" style="margin-top:8px"><button class="schalter an" data-t="">Alle</button>
          ${themen.map(t => `<button class="schalter" data-t="${esc(t.id)}">${esc(t.titel)}</button>`).join("")}</div></div>`}
        ${modus === "uebersetzung" ? `<div><span class="etikett">Richtung</span><div class="schalter-reihe" id="richtung" style="margin-top:8px">
          <button class="schalter" data-r="de-en">Deutsch → Englisch</button><button class="schalter" data-r="en-de">Englisch → Deutsch</button>
          <button class="schalter an" data-r="mix">Gemischt</button></div></div>` : ""}
        <div><button class="knopf primaer" id="los">Runde starten · 10 Aufgaben</button></div>
      </div></div>`;
    zurueckBinden();
    const wahl = (id, feld) => { const el = $(id); if (el) el.onclick = e => { const b = e.target.closest("button"); if (!b) return; el.querySelectorAll("button").forEach(x => x.classList.toggle("an", x === b)); opt[feld] = b.dataset.t ?? b.dataset.r; }; };
    wahl("#themen", "thema"); wahl("#richtung", "richtung");
    $("#los").onclick = () => starteRunde(opt);
    $("#los").focus();
  }

  /* ---------- Drill ---------- */
  async function starteRunde(opt) {
    let r;
    try { r = await api("/api/runde", opt); } catch (e) { return fehler(e); }
    if (!r.ok) return hinweis(r.fehler, true);
    const zustand = { runde: r.runde, modus: r.modus, opt, punkte: 0, verlauf: [], einsatz: r.einsatz };
    zeigeFrage(zustand, r.frage);
  }

  function zeigeFrage(z, f) {
    const m = MODI[z.modus];
    const balken = Array.from({ length: f.von }, (_, i) => `<i class="${z.verlauf[i] || (i === f.nr - 1 ? "jetzt" : "")}"></i>`).join("");
    const satz = z.modus === "grammatik" || f.art === "paare";
    const richtungText = f.richtung === "de-en" ? "Deutsch → Englisch" : f.richtung === "en-de" ? "Englisch → Deutsch" : "";
    ansicht.innerHTML = `<div class="drill">
      <div class="drill-kopf"><button class="knopf flach klein" id="abbruch" title="Runde abbrechen">✕</button>
        <div class="fortschritt">${balken}</div><div><div class="punkte-anzeige">${z.punkte} P.</div><div class="combo" id="combo"></div></div></div>
      <div class="konsole frage-karte" id="karte">
        <span class="etikett">${z.einsatz ? `Einsatz Sektor ${esc(z.einsatz.slice(1))} · ab 7 richtig` : esc(m.titel)} · ${f.nr}/${f.von}${richtungText ? " · " + richtungText : ""}</span>
        ${f.art === "paare" ? `<div class="frage-text satz">${esc(f.frage)}</div>` : `<div class="frage-text ${satz ? "satz" : ""}">${esc(f.art === "eingabe" ? f.frage.replace(/\s*;\s*/g, " / ") : f.frage).replace("___", '<span style="color:var(--mint)">_____</span>')}</div>`}
        ${f.info ? `<div class="frage-info">${esc(f.info)}</div>` : ""}
        ${f.art === "eingabe" ? `<form id="antwort-form"><div class="eingabe-zeile">${f.vorsatz ? `<span class="vorsatz">${esc(f.vorsatz)}</span>` : ""}
            <input id="antwort" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Deine Antwort" placeholder="${f.richtung === "en-de" ? "auf Deutsch …" : "auf Englisch …"}">
            <button class="knopf primaer">Prüfen</button></div></form>
            ${f.hilfe ? `<button class="knopf flach klein" id="hilfe-knopf" style="margin-top:10px">Tipp zeigen</button><div class="hilfe versteckt" id="hilfe">${esc(f.hilfe)}</div>` : ""}`
          : `<div class="optionen">${f.optionen.map((o, i) => `<button class="option" data-o="${esc(o)}"><span class="taste">${i + 1}</span>${esc(o)}</button>`).join("")}</div>`}
        <div id="rueck"></div>
      </div></div>`;
    $("#abbruch").onclick = async () => { if (await frage("Runde abbrechen?", `<p>Bisher verdiente Punkte bleiben dir.${z.einsatz ? " Die Energie wird aber nicht eingesetzt." : ""}</p>`, "Abbrechen", "Weiter üben")) z.einsatz ? zeigeSektoren(z.einsatz) : zeigeHome(); };
    const hk = $("#hilfe-knopf"); if (hk) hk.onclick = () => { $("#hilfe").classList.remove("versteckt"); hk.remove(); $("#antwort").focus(); };
    let gesendet = false;
    const senden = async antwort => {
      if (gesendet) return; gesendet = true;
      let r;
      try { r = await api("/api/antwort", { runde: z.runde, antwort }); } catch (e) { gesendet = false; return fehler(e); }
      if (!r.ok) { hinweis(r.fehler, true); return zeigeHome(); }
      if (r.profil) { profil = r.profil; zeigeIch(); }
      zeigeRueckmeldung(z, f, r);
    };
    if (f.art === "eingabe") {
      const inp = $("#antwort"); inp.focus();
      $("#antwort-form").onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) { $("#karte").classList.remove("wackeln"); void $("#karte").offsetWidth; $("#karte").classList.add("wackeln"); return; } inp.readOnly = true; senden(inp.value); };
    } else {
      ansicht.querySelectorAll(".option").forEach(b => b.onclick = () => { ansicht.querySelectorAll(".option").forEach(x => x.disabled = true); b.classList.add("gewaehlt"); senden(b.dataset.o); });
      tasten = e => { const n = +e.key; const opts = ansicht.querySelectorAll(".option"); if (n >= 1 && n <= opts.length && !opts[n - 1].disabled) opts[n - 1].click(); };
    }
  }
  let tasten = null;
  document.addEventListener("keydown", e => { if (tasten && !e.target.matches("input,textarea")) tasten(e); });

  // Buchstabenvergleich für den Rechtschreib-Drill: was fehlte (grün), was zu viel war (rot)
  function diff(ist, soll) {
    const a = [...ist], b = [...soll], m = a.length, n = b.length;
    const t = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) t[i][j] = a[i].toLowerCase() === b[j].toLowerCase() ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    let i = 0, j = 0, out = "";
    while (i < m && j < n) {
      if (a[i].toLowerCase() === b[j].toLowerCase()) { out += esc(b[j]); i++; j++; }
      else if (t[i + 1][j] >= t[i][j + 1]) out += `<del>${esc(a[i++])}</del>`;
      else out += `<ins>${esc(b[j++])}</ins>`;
    }
    while (i < m) out += `<del>${esc(a[i++])}</del>`;
    while (j < n) out += `<ins>${esc(b[j++])}</ins>`;
    return { html: out, gleich: t[0][0] };
  }

  function zeigeRueckmeldung(z, f, r) {
    tasten = null;
    const l = r.loesung;
    z.verlauf[f.nr - 1] = l.ergebnis;
    z.punkte += l.punkte;
    $(".punkte-anzeige").textContent = z.punkte + " P.";
    $(".fortschritt").children[f.nr - 1].className = l.ergebnis;
    $("#combo").textContent = l.combo >= 3 ? `COMBO ×${l.faktor.toFixed(1)}` : "";
    if (l.punkte) { const fl = document.createElement("div"); fl.className = "punkt-flug"; fl.textContent = "+" + l.punkte; const k = $(".punkte-anzeige").getBoundingClientRect(); fl.style.left = k.left + "px"; fl.style.top = k.top + "px"; document.body.appendChild(fl); setTimeout(() => fl.remove(), 1000); }
    else { $("#karte").classList.add("wackeln"); }

    // Auswahl-Knöpfe einfärben
    ansicht.querySelectorAll(".option").forEach(b => { b.disabled = true; if (b.dataset.o === l.richtig) b.classList.add("richtig"); else if (b.classList.contains("gewaehlt")) b.classList.add("falsch"); });

    const urteil = { richtig: "Richtig", fast: "Fast richtig – auf die Schreibweise achten", falsch: f.art === "paare" ? "Daneben" : "Leider falsch" }[l.ergebnis];
    let html = `<div class="urteil">${urteil}${l.punkte ? ` · +${l.punkte} P.` : ""}${l.schaden ? `<span class="schaden-tag">−${l.schaden} HP Boss</span>` : ""}</div>`;
    if (f.art === "eingabe") {
      if (l.ergebnis !== "richtig") html += `<div class="loesung">${esc(l.richtig)}</div>`;
      if (z.modus === "rechtschreibung" && l.ergebnis === "falsch" && l.eingabe.trim()) {
        const soll = l.richtig.replace(/^(to|the|a|an) /i, "").replace(/\s*\([^)]*\)/g, "");
        // Buchstabenvergleich nur, wenn das Wort ähnlich war – sonst ist er unlesbar
        const d = diff(l.eingabe.trim(), soll);
        if (d.gleich >= Math.ceil(soll.length * 0.6)) html += `<div class="detail diff">Dein Wort: ${d.html}</div>`;
        else html += `<div class="detail">Deine Antwort: <b>${esc(l.eingabe.trim())}</b></div>`;
      }
      if (l.alleRichtigen.includes(";")) html += `<div class="detail">Auch richtig: <b>${esc(l.alleRichtigen.split(";").slice(1).map(s => s.trim()).join(", "))}</b></div>`;
    }
    if (l.wort) {
      html += `<div class="detail"><b>${esc(l.wort.en)}</b> = ${esc(l.wort.de)}</div>`;
      if (l.wort.erklaerung) html += `<div class="detail">${esc(l.wort.erklaerung)}</div>`;
      if (l.wort.beispiel) html += `<div class="detail" style="font-style:italic">„${esc(l.wort.beispiel)}“</div>`;
      if (z.modus === "synonym" && l.wort.synonyme.length) html += `<div class="tags">${l.wort.synonyme.map(s => `<span class="tag mint">${esc(s)}</span>`).join("")}</div>`;
    }
    if (l.ff) html += `<div class="detail"><b>${esc(l.ff.en)}</b> heißt <b>${esc(l.ff.richtig)}</b> – nicht „${esc(l.ff.klingtWie)}“.</div><div class="detail">${esc(l.ff.erklaerung)}</div>`;
    if (l.erklaerung) html += `<div class="detail">${esc(l.erklaerung)}</div>`;
    const rueck = $("#rueck");
    rueck.innerHTML = `<div class="rueckmeldung ${l.ergebnis}">${html}</div>
      <div class="weiter-zeile"><button class="knopf primaer" id="weiter">${r.ende ? "Auswertung" : "Weiter"} →</button></div>`;
    const weiter = $("#weiter");
    weiter.focus();
    weiter.onclick = () => r.ende ? zeigeEnde(z, r.ende) : zeigeFrage(z, r.naechste);
  }

  function zeigeEnde(z, e) {
    const m = MODI[z.modus];
    ansicht.innerHTML = `<div class="konsole drill ergebnis"><span class="etikett">${esc(m.titel)} · Auswertung</span>
      <div class="wert-gross">${e.punkte} <small>P.</small></div>
      ${e.rekord ? `<div class="rekord-band">NEUER REKORD${e.bisher ? ` · vorher ${e.bisher}` : ""}</div>` : ""}
      <p>${e.richtig} von ${e.von} richtig${e.fehler === 0 ? " – fehlerfrei! Powerup „Präzision“ freigeschaltet." : "."}</p>
      ${e.schaden ? `<p class="leise">Schaden am Raid-Boss: <b style="color:var(--rost)">${e.schaden}</b></p>` : ""}
      ${e.einsatz ? `<p class="meldung ${e.einsatz.ok ? "gut" : "fehler"}" style="max-width:520px;margin:0 auto 18px">${esc(e.einsatz.text)}</p>` : ""}
      <div class="balken" style="max-width:420px;margin:0 auto 22px"><i style="width:${100 * e.richtig / e.von}%"></i></div>
      <div class="schalter-reihe" style="justify-content:center"><button class="knopf primaer" id="nochmal">Noch eine Runde</button><button class="knopf" id="heim">Zur Übersicht</button></div></div>`;
    $("#nochmal").onclick = () => starteRunde(z.opt);
    $("#heim").onclick = zeigeHome;
    if (z.einsatz) { $("#heim").textContent = "Zur Karte"; $("#heim").onclick = () => zeigeSektoren(z.einsatz); $("#nochmal").textContent = "Noch ein Einsatz"; }
    $("#nochmal").focus();
  }

  /* ---------- Wörterbuch ---------- */
  async function zeigeWoerterbuch() {
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><span class="etikett">Wörterbuch · Englisch ⇄ Deutsch</span><h1>Übersetzen &amp; erklären</h1>
      <input type="search" id="wb-suche" placeholder="Wort auf Englisch oder Deutsch eingeben …" autocomplete="off" autofocus>
      <div class="wort-liste" id="wb-liste"></div></div>`;
    zurueckBinden();
    let laufend = 0;
    const suche = async () => {
      const nr = ++laufend, q = $("#wb-suche").value;
      let r; try { r = await api("/api/woerterbuch?q=" + encodeURIComponent(q)); } catch (e) { return fehler(e); }
      if (nr !== laufend) return;
      const ff = r.falseFriends.map(f => `<div class="konsole wort-karte ff-karte"><span class="warn">⚠ FALSE FRIEND</span>
        <div class="kopfzeile"><span class="en">${esc(f.en)}</span><span class="de">= ${esc(f.richtig)}</span></div>
        <p class="erkl">${esc(f.erklaerung)}</p>${f.stattDessen ? `<div class="tags"><span class="tag">„${esc(f.klingtWie)}“ → ${esc(f.stattDessen)}</span></div>` : ""}</div>`).join("");
      const w = r.woerter.map(x => `<div class="konsole wort-karte"><div class="kopfzeile"><span class="en">${esc(x.en)}</span><span class="de">${esc(x.de.split(";").join(", "))}</span><span class="art">${esc(x.wortart)}</span></div>
        ${x.erklaerung ? `<p class="erkl">${esc(x.erklaerung)}</p>` : ""}${x.beispiel ? `<p class="bsp">„${esc(x.beispiel)}“</p>` : ""}
        <div class="tags">${x.synonyme.map(s => `<span class="tag mint">≈ ${esc(s)}</span>`).join("")}<span class="tag">${esc(x.thema)}</span></div></div>`).join("");
      $("#wb-liste").innerHTML = ff + w || `<p class="leise">Nichts gefunden. Tipp: Grundform eingeben (z. B. „achieve“ statt „achieved“).</p>`;
    };
    let t; $("#wb-suche").oninput = () => { clearTimeout(t); t = setTimeout(suche, 180); };
    suche();
  }

  /* ---------- Gruppe ---------- */
  async function zeigeGruppe() {
    let r; try { r = await api("/api/gruppe"); } catch (e) { return fehler(e); }
    if (!r.gruppe) {
      ansicht.innerHTML = `${zurueckKnopf}<div class="zweispaltig">
        <div class="konsole"><span class="etikett">Beitreten</span><h2>Gruppen-Code eingeben</h2>
          <p class="leise">Den Code bekommst du von jemandem aus der Gruppe.</p>
          <form id="beitreten" class="eingabe-zeile"><input id="g-code" maxlength="5" class="mono" style="text-transform:uppercase;letter-spacing:.3em;text-align:center" required placeholder="XXXXX"><button class="knopf primaer">Beitreten</button></form></div>
        <div class="konsole"><span class="etikett">Gründen</span><h2>Neue Gruppe</h2>
          <p class="leise">Wählt einen Namen für eure Crew. Höchstens ${r.max} Personen pro Gruppe.</p>
          <div class="schalter-reihe" id="g-namen">${r.freieNamen.map(n => `<button class="schalter" data-n="${esc(n)}">${esc(n)}</button>`).join("")}</div></div></div>`;
      zurueckBinden();
      $("#beitreten").onsubmit = async e => { e.preventDefault(); try { const x = await api("/api/gruppe/beitreten", { code: $("#g-code").value }); if (!x.ok) return hinweis(x.fehler, true); zeigeGruppe(); } catch (err) { fehler(err); } };
      $("#g-namen").onclick = async e => {
        const b = e.target.closest("[data-n]"); if (!b) return;
        if (!(await frage(`Gruppe ${esc(b.dataset.n)} gründen?`, "<p>Danach bekommst du einen Code, den du an deine Crew weitergibst.</p>", "Gründen"))) return;
        try { const x = await api("/api/gruppe/gruenden", { name: b.dataset.n }); if (!x.ok) return hinweis(x.fehler, true); zeigeGruppe(); } catch (err) { fehler(err); }
      };
      return;
    }
    const g = r.gruppe;
    const frei = g.max - g.mitglieder.length;
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole">
      <div class="gruppen-kopf"><div><span class="etikett">Deine Crew</span><h1 style="margin:0">${esc(g.name)}</h1></div>
        <div style="text-align:right"><span class="etikett">Code zum Beitreten</span><div class="gruppen-code">${esc(g.code)}</div></div></div>
      <div class="status-reihe" style="margin-top:16px">
        <div><span class="etikett">Wochenwertung</span><div class="wert-gross">${g.wertung ? g.wertung.wert : 0} <small>Ø Kampfpunkte</small></div></div>
        <div><span class="etikett">Platz</span><div class="wert-gross">${g.wertung && g.wertung.gewertet ? (g.platz || "–") : "–"}</div>
          ${g.wertung && !g.wertung.gewertet ? '<div class="leise">Gewertet ab 2 Mitgliedern</div>' : ""}</div></div>
      <div class="mitglieder">${g.mitglieder.map(m => `<div class="mitglied"><span class="name">${esc(m.name)}${m.ich ? " (du)" : ""}</span>
        <span class="leise">${FLAMME}${m.streak}</span><span class="mono">${m.kampfpunkte} KP</span></div>`).join("")}
        ${Array.from({ length: frei }, () => '<div class="mitglied platz-frei"><span class="name">freier Platz</span></div>').join("")}</div>
      <div style="margin-top:18px"><button class="knopf gefahr klein" id="verlassen">Gruppe verlassen</button></div></div>`;
    zurueckBinden();
    $("#verlassen").onclick = async () => { if (!(await frage("Gruppe verlassen?", `<p>Du kannst später wieder mit dem Code <b>${esc(g.code)}</b> beitreten, wenn noch Platz ist.</p>`, "Verlassen"))) return; try { await api("/api/gruppe/verlassen", {}); zeigeGruppe(); } catch (e) { fehler(e); } };
  }

  /* ---------- Sektoren (PvP) ---------- */
  async function zeigeSektoren(auswahl = null) {
    let a; try { a = await api("/api/karte"); } catch (e) { return fehler(e); }
    if (!auswahl) auswahl = (a.sektoren.find(s => s.ziel && s.besitzer !== a.ich) || {}).id || null;
    const gr = Object.fromEntries(a.gruppen.map(g => [g.id, g]));
    const s = a.sektoren.find(x => x.id === auswahl);
    let seite = "";
    if (!a.ich) seite = `<p class="meldung">Für die Sektoren brauchst du eine Gruppe.</p><button class="knopf primaer" id="zur-gruppe" style="margin-top:12px">Gruppe finden</button>`;
    else {
      const b = a.budget;
      seite = `<span class="etikett">Energie eurer Gruppe · Woche ${esc(a.woche.slice(-3))}</span>
        <div class="energie-anzeige">${b.frei} <small class="leise">von ${b.gesamt} frei</small></div>
        <p class="leise">Energie kommt aus euren Kampfpunkten (Ø ${a.regeln.proKp} KP = 1 Energie, max. ${a.regeln.max}). Eine Einsatz-Runde mit mindestens ${a.regeln.minRichtig}/10 richtig setzt ${a.regeln.einsatz} Energie (fehlerfrei ${a.regeln.einsatzPerfekt}).</p>`;
      if (s) {
        const besitz = s.basis ? `Basis von ${esc(gr[s.basis].name)}` : s.besitzer ? `gehört ${esc(gr[s.besitzer].name)}` : "neutral";
        const energie = s.energie ? Object.entries(s.energie).map(([gid, n]) => `${esc(gr[gid] ? gr[gid].name : "?")}: ${n}`).join(" · ") || "niemand" : null;
        const pus = (a.powerups || []).filter(p => p.frei && !p.benutzt);
        seite += `<div class="konsole" style="margin-top:14px;padding:16px"><span class="etikett">Sektor ${esc(s.id.slice(1))}</span>
          <h2 style="margin:4px 0">${esc(s.thema)}</h2><p class="leise" style="margin:0">${besitz}${s.schild ? " · Schild aktiv" : ""}</p>
          ${s.eigeneEnergie ? `<p style="margin:8px 0 0">Eure Energie hier: <b class="mono">${s.eigeneEnergie}</b></p>` : ""}
          ${energie ? `<p class="leise" style="margin:6px 0 0">Scanner: ${energie}</p>` : ""}
          ${s.ziel ? `<button class="knopf primaer" id="einsatz" style="margin-top:12px;width:100%" ${b.frei ? "" : "disabled"}>${s.besitzer === a.ich ? "Verstärken" : "Angreifen"} · Einsatz-Runde</button>`
            : s.basis ? "" : `<p class="leise" style="margin-top:10px">Nicht erreichbar – grenzt nicht an euer Gebiet.</p>`}
          ${pus.length && !s.basis ? `<div class="etikett" style="margin-top:14px">Powerup einsetzen</div><div class="powerup-knoepfe">${pus.map(p => `<button class="knopf klein" data-pu="${p.id}" title="${esc(p.wirkung)}">${esc(p.name)}</button>`).join("")}</div>` : ""}</div>`;
      }
    }
    seite += `<div class="etikett" style="margin-top:18px">Gruppen · Sektoren</div><div class="legende">${a.gruppen.map(g => `<div class="zeile ${g.id === a.ich ? "ich" : ""}"><span class="punkt" style="background:${g.farbe}"></span><span class="name">${esc(g.name)}</span><span class="mono">${g.sektoren}</span>${g.trophaeen ? `<span class="leise" title="Raid-Trophäen">🏆${g.trophaeen}</span>` : ""}</div>`).join("") || '<p class="leise">Noch keine Gruppen.</p>'}</div>`;
    if (a.verlauf.length && a.verlauf[0].meldungen.length) seite += `<div class="etikett" style="margin-top:18px">Letzte Auswertung (${esc(a.verlauf[0].woche.slice(-3))})</div><ul class="verlauf-liste">${a.verlauf[0].meldungen.slice(0, 8).map(m => `<li>${esc(m.an)} erobert ${esc(m.sektor.slice(1))} (${esc(m.thema)})${m.von ? ` von ${esc(m.von)}` : ""}</li>`).join("")}</ul>`;
    ansicht.innerHTML = `${zurueckKnopf}<div class="karte-raster"><div class="konsole"><span class="etikett">Sektoren · Saison ${a.saison} · Auswertung Montag 0 Uhr</span>
      <div id="karte">${VDKarte.svg(a, { auswahl })}</div>
      <p class="leise" style="margin:8px 0 0">◆ Basis · gestrichelt = erreichbar · +n = eure Energie diese Woche · ⛨ Schild</p></div>
      <div class="konsole">${seite}</div></div>`;
    zurueckBinden();
    VDKarte.binde($("#karte"), id => zeigeSektoren(id));
    const zg = $("#zur-gruppe"); if (zg) zg.onclick = zeigeGruppe;
    const ein = $("#einsatz"); if (ein) ein.onclick = () => starteRunde({ einsatz: s.id });
    ansicht.querySelectorAll("[data-pu]").forEach(k => k.onclick = async () => {
      const p = a.powerups.find(x => x.id === k.dataset.pu);
      if (!(await frage(`${esc(p.name)} einsetzen?`, `<p>${esc(p.wirkung)} – auf Sektor <b>${esc(s.id.slice(1))}</b> (${esc(s.thema)}). Geht nur einmal pro Woche.</p>`, "Einsetzen"))) return;
      try { const r = await api("/api/karte/powerup", { sektor: s.id, powerup: p.id }); hinweis(r.ok ? r.text : r.fehler, !r.ok); zeigeSektoren(s.id); } catch (e) { fehler(e); }
    });
  }

  /* ---------- Raid-Boss (PvE) ---------- */
  async function zeigeRaid() {
    let r; try { r = await api("/api/raid"); } catch (e) { return fehler(e); }
    const schwach = MODI[r.boss.schwaeche];
    const kerneHtml = Array.from({ length: r.kerne.anzahl }, (_, i) => r.kerne.gebrochen[i]
      ? `<span class="kern gebrochen">Kern ${i + 1} · ${esc(r.kerne.gebrochen[i])}</span>` : `<span class="kern">Kern ${i + 1} intakt</span>`).join("");
    const schildHaelt = !r.besiegt && r.rest === 0;
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><div class="raid-kopf">${bossBild(r.boss, r.besiegt)}
      <div><span class="etikett">Raid-Boss · Woche ${esc(r.woche.slice(-3))}</span><h1 style="margin:4px 0">${esc(r.boss.name)}</h1>
        <p class="leise">${esc(r.boss.text)}</p>
        <div class="hp-balken"><i style="width:${100 * r.rest / r.max}%"></i><span>${r.besiegt ? "BESIEGT" : `${r.rest} / ${r.max} HP`}</span></div>
        <div class="kerne">${kerneHtml}</div>
        ${schildHaelt ? '<p class="meldung" style="margin-top:10px">Die Lebenspunkte sind weg – aber die Schildkerne halten! Weitere Gruppen müssen mitmachen.</p>' : ""}
      </div></div>
      <div class="zweispaltig" style="margin-top:18px">
        <div><span class="etikett">So geht's</span>
          <p style="margin-top:6px">Jede richtige Antwort in jedem Modus trifft den Boss. Schwäche: <b>${esc(schwach.titel)}</b> – dort zählt jeder Treffer doppelt.</p>
          <p class="leise">Der Boss hat ${r.kerne.anzahl} Schildkern${r.kerne.anzahl === 1 ? "" : "e"}. Eine Gruppe bricht einen Kern ab ${r.kernSchwelle} Schaden. Ohne gebrochene Kerne fällt der Boss nicht – ihr braucht also mehrere Gruppen.
          Belohnung für jede Gruppe ab ${r.belohnungSchwelle} Schaden: +${r.belohnungEnergie} Energie für die Sektoren und eine Trophäe.</p>
          <p>Dein Schaden diese Woche: <b class="mono" style="color:var(--rost)">${r.meinSchaden}</b></p>
          ${r.besiegt ? "" : `<button class="knopf primaer" id="angriff">Angreifen mit ${esc(schwach.titel)} (×2)</button>`}</div>
        <div><span class="etikett">Schaden der Gruppen</span>
          ${r.gruppen.length ? `<table class="tabelle"><tbody>${r.gruppen.map(g => `<tr class="${g.id === r.meineGruppe ? "ich" : ""}"><td><b>${esc(g.name)}</b>${g.kern ? ' <span class="tag mint">Kern</span>' : ""}${g.belohnung ? ' <span class="tag">Belohnung</span>' : ""}</td><td class="zahl">${g.schaden}</td></tr>`).join("")}</tbody></table>` : '<p class="leise">Noch kein Schaden.</p>'}
          ${r.top.length ? `<span class="etikett" style="display:block;margin-top:14px">Top-AngreiferInnen</span><table class="tabelle"><tbody>${r.top.map((t, i) => `<tr><td class="mono">${i + 1}</td><td>${esc(t.name)}</td><td class="zahl">${t.schaden}</td></tr>`).join("")}</tbody></table>` : ""}</div></div>
      ${r.verlauf.length ? `<span class="etikett" style="display:block;margin-top:18px">Frühere Bosse</span><ul class="verlauf-liste">${r.verlauf.map(v => `<li>${esc(v.woche.slice(-3))}: ${esc(v.name)} – ${v.besiegt ? "besiegt" : "entkommen"}</li>`).join("")}</ul>` : ""}</div>`;
    zurueckBinden();
    const an = $("#angriff"); if (an) an.onclick = () => zeigeAuswahl(r.boss.schwaeche);
  }

  /* ---------- Bestenlisten ---------- */
  async function zeigeBestenlisten(reiter = "gruppen") {
    let r; try { r = await api("/api/bestenlisten"); } catch (e) { return fehler(e); }
    const platz = i => `<span class="platz ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span>`;
    const liste = (zeilen, einheit) => zeilen.length ? `<div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>#</th><th>Name</th><th class="zahl">${einheit}</th></tr></thead><tbody>
      ${zeilen.map((z, i) => `<tr class="${z.name === r.ich ? "ich" : ""}"><td>${platz(i)}</td><td>${esc(z.name)}</td><td class="zahl">${zahl(z.wert)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="leise">Noch keine Einträge.</p>';
    const inhalt = {
      gruppen: () => r.gruppen.length ? `<p class="leise">Wertung: Durchschnitt der Kampfpunkte pro Mitglied (${esc(r.woche)}). Gewertet ab 2 Mitgliedern.</p>
        <div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>#</th><th>Gruppe</th><th>Crew</th><th class="zahl">Ø KP</th><th class="zahl">Summe</th></tr></thead><tbody>
        ${r.gruppen.map((g, i) => `<tr class="${g.mitglieder.includes(r.ich) ? "ich" : ""}"><td>${g.gewertet ? platz(i) : "–"}</td><td><b>${esc(g.name)}</b></td><td class="leise">${g.mitglieder.map(esc).join(", ")}</td><td class="zahl">${g.wert}</td><td class="zahl">${g.summe}</td></tr>`).join("")}
        </tbody></table></div>` : '<p class="leise">Noch keine Gruppen.</p>',
      woche: () => `<p class="leise">Kampfpunkte dieser Woche (mit Wochenlimit).</p>` + liste(r.wocheSuS, "KP"),
      gesamt: () => liste(r.gesamt, "XP"),
      streak: () => liste(r.streak, "Tage"),
      rekorde: () => `<div class="zweispaltig">${Object.entries(r.modi).map(([mod, z]) => `<div><h3>${esc(MODI[mod].titel)}</h3>${liste(z, "Punkte")}</div>`).join("")}</div>`
    };
    const namen = { gruppen: "Gruppen", woche: "Diese Woche", gesamt: "Gesamt-XP", streak: "Streaks", rekorde: "Rekorde" };
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><span class="etikett">Highscores</span><h1>Rangliste</h1>
      <div class="reiter">${Object.entries(namen).map(([k, n]) => `<button class="schalter ${k === reiter ? "an" : ""}" data-r="${k}">${n}</button>`).join("")}</div>
      ${inhalt[reiter]()}</div>`;
    zurueckBinden();
    ansicht.querySelectorAll("[data-r]").forEach(b => b.onclick = () => zeigeBestenlisten(b.dataset.r));
  }

  /* ---------- Los ---------- */
  api("/api/ich").then(r => { if (r.angemeldet) { profil = r.profil; zeigeHome(); } else zeigeStart(); }).catch(fehler);
})();
