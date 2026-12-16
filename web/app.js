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

  // Erfüllte Quests melden (kommen vom Server bei Antworten, Rundenende, Raid und Sektor-Einsätzen)
  function questMeldung(liste) {
    (liste || []).forEach((q, i) => setTimeout(() => hinweis(`✓ ${q.art === "weekly" ? "Weekly" : "Daily"} Quest: ${q.text} · +${q.energie} Energie${q.verfallen ? ` (${q.verfallen} über dem Limit verfallen)` : ""}`), i * 1600));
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
    abzeichen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 21l5-3 5 3-1.5-7"/></svg>',
    satzbau: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="7" height="5" rx="1.5"/><rect x="12" y="5" width="9" height="5" rx="1.5"/><rect x="3" y="14" width="10" height="5" rx="1.5"/><path d="M16 16.5h5M19 14l2 2.5-2 2.5"/></svg>',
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
    grammatik: { titel: "Grammatik", text: "If-clauses, passive, tenses: Lücken füllen.", punkte: 8, prototyp: true },
    satzbau: { titel: "Satzbau", text: "Englische Sätze aus gemischten Wörtern bauen.", punkte: 10 }
  };

  /* ---------- Kopf ---------- */
  function zeigeIch() {
    $("#ich").innerHTML = profil ? `<div class="ich-chip"><span class="name">${nameHtml(profil.name, { rahmen: profil.deko && profil.deko.rahmen })}</span><span class="lvl">LVL ${profil.level}</span>${profil.quests ? `<span class="lvl energie-chip" title="Energie">⚡ ${profil.quests.energie}</span>` : ""}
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
          profil = r.profil; ladebildschirm(profil); zeigeHome();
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
          <div class="code-anzeige" style="text-align:center;margin:18px 0">${esc(r.code)}</div>
          <p class="leise">Team und Gruppe teilt dir das Programm zu: <b>${r.profil.team ? esc(r.profil.team.name) + " · " + esc(r.profil.gruppeName) : "–"}</b>.</p>`, "Notiert – los geht's", "");
        ladebildschirm(profil); zeigeHome();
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
    const q = p.quests, mt = raid && raid.meinTeam;
    const questZeile = x => `<div class="quest ${x.fertig ? "fertig" : ""}"><span class="chip">${x.fertig ? "✓" : "◇"}</span>
      <div class="quest-text">${esc(x.text)}<div class="balken klein"><i style="width:${100 * x.stand / x.ziel}%"></i></div></div>
      <span class="mono quest-stand">${x.fertig ? "erledigt" : `${zahl(x.stand)}/${zahl(x.ziel)}`}<small>+${x.energie} ⚡</small></span></div>`;
    ansicht.innerHTML = `
      ${raid && mt ? `<div class="konsole boss-banner" id="boss-banner" role="button" tabindex="0">${bossBild(raid.boss, mt.besiegt)}
        <div style="flex:1"><span class="etikett">Raid-Boss von Team ${esc(mt.name)}${mt.besiegt ? " · besiegt" : ""}</span><div style="font-weight:600;font-size:1.15rem">${esc(raid.boss.name)}</div>
        <div class="hp-balken"><i style="width:${100 * mt.rest / mt.max}%"></i></div></div>
        <div class="leise" style="text-align:right">${zahl(mt.rest)} HP übrig<br>Schwäche: <b style="color:var(--text)">${esc(MODI[raid.boss.schwaeche].titel)}</b></div></div>` : ""}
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
      ${q ? `<div class="abschnitt-titel"><span class="etikett">Quests · Energie für Raid-Angriffe und Sektoren</span></div>
      <div class="quest-raster">
        <div class="konsole"><span class="etikett">Daily Quests · heute</span>${q.daily.map(questZeile).join("")}
          <p class="leise" style="margin:8px 0 0">Jeden Tag 3 neue für die ganze Klasse.</p></div>
        <div class="konsole"><span class="etikett">Weekly Quest · diese Woche</span>${questZeile(q.weekly)}
          <div class="energie-gross"><span class="etikett">Deine Energie</span><div class="wert-gross">⚡ ${zahl(q.energie)} <small>/ ${q.max}</small></div>
          <p class="leise" style="margin:4px 0 0">Raid-Angriff ${raid ? raid.kosten : 20} · Sektor-Einsatz 10.${q.matrix && q.matrix.faktor > 1 ? ` Energiematrix eures Teams: Netz aus ${q.matrix.netz} Sektoren → Belohnung ×${q.matrix.faktor.toLocaleString("de-DE")}.` : " Verbundene Sektoren eures Teams erhöhen die Belohnung (Energiematrix)."}</p></div></div>
      </div>` : ""}
      <div class="abschnitt-titel"><span class="etikett">Trainingsmodule</span></div>
      <div class="kacheln">
        ${Object.entries(MODI).map(([id, m]) => `<button class="kachel ${m.prototyp ? "prototyp" : ""}" data-modus="${id}">
          <span class="symbol">${SYM[id]}</span><h3>${m.titel}</h3><p>${m.text}</p>
          <span class="rekord">${p.best[id] ? `Rekord ${p.best[id]} P.` : `${m.punkte} P. pro Treffer`}</span></button>`).join("")}
        <button class="kachel" data-ziel="woerterbuch"><span class="symbol">${SYM.woerterbuch}</span><h3>Wörterbuch</h3><p>Wörter übersetzen und auf Englisch erklären lassen – in beide Richtungen.</p></button>
      </div>
      <div class="abschnitt-titel"><span class="etikett">Team, Kampf &amp; Rangliste · ${esc(p.saison.titel)}</span></div>
      <div class="kacheln">
        <button class="kachel" data-ziel="gruppe"><span class="symbol">${SYM.gruppe}</span><h3>Team &amp; Gruppe</h3><p>${p.team ? `Team <b style="color:${p.team.farbe}">${esc(p.team.name)}</b> · ${esc(p.gruppeName)}` : "Noch nicht zugeteilt"}</p>
          <span class="rekord">${p.rolle ? "Rolle: " + ROLLE[p.rolle].name : "Rolle noch wählen!"}</span></button>
        <button class="kachel" data-ziel="sektoren"><span class="symbol">${SYM.sektoren}</span><h3>Sektoren</h3><p>PvP: Erobert mit Energie Sektoren auf der Karte. Jeder Sektor ist ein Wortfeld, verbundene Sektoren bringen mehr Energie.</p></button>
        <button class="kachel" data-ziel="raid"><span class="symbol">${SYM.raid}</span><h3>Raid-Boss</h3><p>PvE: 3-Minuten-Kämpfe mit deiner Gruppe – Tank, Healer und DPS. Euer Team-Boss soll bis Freitag fallen.</p></button>
        <button class="kachel" data-ziel="abzeichen"><span class="symbol">${SYM.abzeichen}</span><h3>Abzeichen</h3><p>Titel und Namensrahmen für die Besten jeder Rolle einer Saison.</p>${p.erfolgeAnzahl ? `<span class="rekord">${p.erfolgeAnzahl} Auszeichnung${p.erfolgeAnzahl === 1 ? "" : "en"}</span>` : ""}</button>
        <button class="kachel" data-ziel="bestenliste"><span class="symbol">${SYM.bestenliste}</span><h3>Highscores</h3><p>Gruppen, Woche, Gesamt-XP, Streaks und Rekorde je Modus.</p></button>
      </div>
      <div class="abschnitt-titel"><span class="etikett">Powerups dieser Woche</span></div>
      <div class="powerups">${p.powerups.map(u => `<div class="powerup ${u.frei && !u.benutzt ? "frei" : ""}" title="${esc(u.wirkung)}"><span class="chip">${u.benutzt ? "●" : u.frei ? "✓" : "–"}</span><div>${esc(u.name)}<small>${u.benutzt ? "diese Woche eingesetzt" : esc(u.text)}</small></div></div>`).join("")}</div>
      <p class="leise" style="margin-top:10px">Powerups setzt du in den Sektoren ein – jedes einmal pro Woche.</p>`;
    ansicht.querySelectorAll("[data-modus]").forEach(b => b.onclick = () => zeigeAuswahl(b.dataset.modus));
    ansicht.querySelectorAll("[data-ziel]").forEach(b => b.onclick = () => ({ woerterbuch: zeigeWoerterbuch, gruppe: zeigeGruppe, bestenliste: zeigeBestenlisten, sektoren: () => zeigeSektoren(), raid: zeigeRaid, abzeichen: zeigeAbzeichen })[b.dataset.ziel]());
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
    if (f.art === "satzbau") return zeigeSatzbau(z, f, balken);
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
    $("#abbruch").onclick = async () => { if (await frage("Runde abbrechen?", `<p>Bisher verdiente Punkte bleiben dir.${z.einsatz ? " Der Einsatz verfällt – Energie kostet er dann nicht." : ""}</p>`, "Abbrechen", "Weiter üben")) z.einsatz ? zeigeSektoren(z.einsatz) : zeigeHome(); };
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
  // Satzbau: Wörter antippen → sie wandern in die Satzzeile; dort antippen → zurück
  function zeigeSatzbau(z, f, balken) {
    const pool = f.optionen.map((w, i) => ({ w, i })), gelegt = [];
    ansicht.innerHTML = `<div class="drill">
      <div class="drill-kopf"><button class="knopf flach klein" id="abbruch" title="Runde abbrechen">✕</button>
        <div class="fortschritt">${balken}</div><div><div class="punkte-anzeige">${z.punkte} P.</div><div class="combo" id="combo"></div></div></div>
      <div class="konsole frage-karte" id="karte">
        <span class="etikett">Satzbau · ${f.nr}/${f.von} · Bring die Wörter in die richtige Reihenfolge</span>
        <div class="frage-info" style="margin-top:6px">${esc(f.info)} · ein Wort darin bedeutet:</div>
        <div class="frage-text" style="font-size:1.5rem">${esc(f.frage)}</div>
        <div class="satz-zeile" id="satz-zeile" aria-label="Dein Satz"></div>
        <div class="satz-pool" id="satz-pool"></div>
        <div class="weiter-zeile" id="satz-knoepfe"><button class="knopf flach" id="satz-zurueck">↶ Zurück</button><button class="knopf primaer" id="satz-pruefen" disabled>Prüfen</button></div>
        <div id="rueck"></div>
      </div></div>`;
    $("#abbruch").onclick = async () => { if (await frage("Runde abbrechen?", "<p>Bisher verdiente Punkte bleiben dir.</p>", "Abbrechen", "Weiter üben")) zeigeHome(); };
    let fertig = false;
    const zeichne = () => {
      $("#satz-zeile").innerHTML = gelegt.length ? gelegt.map((x, k) => `<button class="satz-wort gelegt" data-k="${k}">${esc(x.w)}</button>`).join("") + `<span class="satz-zeichen">${esc(f.zeichen)}</span>`
        : '<span class="leise">Tippe die Wörter unten in der richtigen Reihenfolge an.</span>';
      $("#satz-pool").innerHTML = pool.map(x => `<button class="satz-wort" data-i="${x.i}">${esc(x.w)}</button>`).join("");
      $("#satz-pruefen").disabled = pool.length > 0 || fertig;
    };
    const legen = i => { if (fertig) return; const k = pool.findIndex(x => x.i === i); if (k >= 0) gelegt.push(pool.splice(k, 1)[0]); zeichne(); if (!pool.length) $("#satz-pruefen").focus(); };
    const zuruecklegen = k => { if (fertig || k < 0 || k >= gelegt.length) return; pool.push(...gelegt.splice(k, gelegt.length - k)); pool.sort((a, b) => a.i - b.i); zeichne(); };
    $("#satz-pool").onclick = e => { const b = e.target.closest("[data-i]"); if (b) legen(+b.dataset.i); };
    $("#satz-zeile").onclick = e => { const b = e.target.closest("[data-k]"); if (b) zuruecklegen(+b.dataset.k); };
    $("#satz-zurueck").onclick = () => zuruecklegen(gelegt.length - 1);
    const pruefen = async () => {
      if (fertig || pool.length) return; fertig = true; tasten = null; zeichne();
      let r;
      try { r = await api("/api/antwort", { runde: z.runde, antwort: gelegt.map(x => x.w).join(" ") }); } catch (e) { fertig = false; zeichne(); return fehler(e); }
      if (!r.ok) { hinweis(r.fehler, true); return zeigeHome(); }
      if (r.profil) { profil = r.profil; zeigeIch(); }
      $("#satz-knoepfe").remove();
      $("#satz-zeile").classList.add(r.loesung.ergebnis);
      zeigeRueckmeldung(z, f, r);
    };
    $("#satz-pruefen").onclick = pruefen;
    tasten = e => { if (e.key === "Backspace") zuruecklegen(gelegt.length - 1); else if (e.key === "Enter") pruefen(); };
    zeichne();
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
    questMeldung(l.quests);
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
    const html = `<div class="urteil">${urteil}${l.punkte ? ` · +${l.punkte} P.` : ""}</div>` + loesungDetails(z.modus, f, l);
    const rueck = $("#rueck");
    rueck.innerHTML = `<div class="rueckmeldung ${l.ergebnis}">${html}</div>
      <div class="weiter-zeile"><button class="knopf primaer" id="weiter">${r.ende ? "Auswertung" : "Weiter"} →</button></div>`;
    const weiter = $("#weiter");
    weiter.focus();
    weiter.onclick = () => r.ende ? zeigeEnde(z, r.ende) : zeigeFrage(z, r.naechste);
  }

  // Lösung, Erklärung, Beispiel nach einer Antwort (Drill und Raid)
  function loesungDetails(modus, f, l) {
    let html = "";
    if (f.art === "eingabe") {
      if (l.ergebnis !== "richtig") html += `<div class="loesung">${esc(l.richtig)}</div>`;
      if (modus === "rechtschreibung" && l.ergebnis === "falsch" && l.eingabe.trim()) {
        const soll = l.richtig.replace(/^(to|the|a|an) /i, "").replace(/\s*\([^)]*\)/g, "");
        // Buchstabenvergleich nur, wenn das Wort ähnlich war – sonst ist er unlesbar
        const d = diff(l.eingabe.trim(), soll);
        if (d.gleich >= Math.ceil(soll.length * 0.6)) html += `<div class="detail diff">Dein Wort: ${d.html}</div>`;
        else html += `<div class="detail">Deine Antwort: <b>${esc(l.eingabe.trim())}</b></div>`;
      }
      if (l.alleRichtigen.includes(";")) html += `<div class="detail">Auch richtig: <b>${esc(l.alleRichtigen.split(";").slice(1).map(s => s.trim()).join(", "))}</b></div>`;
    }
    if (f.art === "satzbau") {
      if (l.ergebnis !== "richtig") html += `<div class="loesung">${esc(l.satz)}</div><div class="detail">Dein Satz: <b>${esc(l.eingabe)}</b></div>`;
      if (l.wort) html += `<div class="detail"><b>${esc(l.wort.en)}</b> = ${esc(l.wort.de)}</div>`;
      if (l.wort && l.wort.erklaerung) html += `<div class="detail">${esc(l.wort.erklaerung)}</div>`;
      return html;
    }
    if (l.wort) {
      html += `<div class="detail"><b>${esc(l.wort.en)}</b> = ${esc(l.wort.de)}</div>`;
      if (l.wort.erklaerung) html += `<div class="detail">${esc(l.wort.erklaerung)}</div>`;
      if (l.wort.beispiel) html += `<div class="detail" style="font-style:italic">„${esc(l.wort.beispiel)}“</div>`;
      if (modus === "synonym" && l.wort.synonyme.length) html += `<div class="tags">${l.wort.synonyme.map(s => `<span class="tag mint">${esc(s)}</span>`).join("")}</div>`;
    }
    if (l.ff) html += `<div class="detail"><b>${esc(l.ff.en)}</b> heißt <b>${esc(l.ff.richtig)}</b> – nicht „${esc(l.ff.klingtWie)}“.</div><div class="detail">${esc(l.ff.erklaerung)}</div>`;
    if (l.erklaerung) html += `<div class="detail">${esc(l.erklaerung)}</div>`;
    return html;
  }

  function zeigeEnde(z, e) {
    const m = MODI[z.modus];
    questMeldung(e.quests);
    ansicht.innerHTML = `<div class="konsole drill ergebnis"><span class="etikett">${esc(m.titel)} · Auswertung</span>
      <div class="wert-gross">${e.punkte} <small>P.</small></div>
      ${e.rekord ? `<div class="rekord-band">NEUER REKORD${e.bisher ? ` · vorher ${e.bisher}` : ""}</div>` : ""}
      <p>${e.richtig} von ${e.von} richtig${e.fehler === 0 ? " – fehlerfrei! Powerup „Präzision“ freigeschaltet." : "."}</p>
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

  /* ---------- Rollen, Namen mit Kosmetik ---------- */
  const ROLLE = {
    tank: { name: "Tank", farbe: "#7fa3ad", sym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>' },
    healer: { name: "Healer", farbe: "#9ccbb4", sym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8"/></svg>' },
    dps: { name: "DPS", farbe: "#c4826d", sym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5M14 5h5v5M5 14l5 5M4 20l2-2"/></svg>' }
  };
  const rolleChip = r => r ? `<span class="rolle-chip" style="--rf:${ROLLE[r].farbe}">${ROLLE[r].sym}${ROLLE[r].name}</span>` : '<span class="rolle-chip offen">keine Rolle</span>';
  // Name mit Namensrahmen (Gold/Silber/Bronze aus Saison-Auszeichnungen) und gewähltem Titel
  const nameHtml = (name, deko) => `<span class="sus-name ${deko && deko.rahmen ? "rahmen-" + deko.rahmen : ""}">${esc(name)}</span>${deko && deko.titel ? `<span class="titel-chip">${esc(deko.titel)}</span>` : ""}`;

  /* ---------- Ladebildschirm: Fakt zum eigenen Tier ---------- */
  function ladebildschirm(p) {
    return new Promise(ok => {
      const t = p.tier || {};
      const el = document.createElement("div");
      el.className = "ladeschirm";
      el.setAttribute("role", "dialog");
      el.innerHTML = `<div class="lade-innen">
        <div class="marke"><span class="marke-vocab">VOCAB</span><span class="marke-drill">DRILL</span></div>
        <div class="lade-tier ${p.deko && p.deko.rahmen ? "rahmen-" + p.deko.rahmen : ""}">${esc(t.name || p.name)}</div>
        ${p.deko && p.deko.titel ? `<div class="titel-chip gross">${esc(p.deko.titel)}</div>` : ""}
        <div class="lade-team leise">${p.team ? `Team <b style="color:${p.team.farbe}">${esc(p.team.name)}</b> · ${esc(p.gruppeName)}` : ""}${p.rolle ? " · " + ROLLE[p.rolle].name : ""}</div>
        ${t.fakt ? `<div class="konsole lade-fakt"><span class="etikett">${t.ausgestorben ? `Not-so-fun fact · ausgestorben ${t.ausgestorben}` : "Fun fact"}</span><p lang="en">${esc(t.fakt)}</p></div>` : ""}
        ${t.stat ? `<div class="lade-stat ${t.stat.gefaehrdet ? "gefaehrdet" : ""}"><span class="etikett">Steckbrief · ${esc(t.stat.name)}</span><b lang="en">${esc(t.stat.wert)}</b></div>` : ""}
        <div class="lade-balken"><i></i></div>
        <div class="lade-tipp leise">Lade Daten …</div></div>`;
      document.body.appendChild(el);
      let fertig = false;
      const zu = () => { if (!fertig) return; el.classList.add("weg"); setTimeout(() => el.remove(), 300); document.removeEventListener("keydown", taste); ok(); };
      const taste = e => { if (e.key === "Enter" || e.key === " ") zu(); };
      // Mindestens 3 Sekunden, damit man den Fakt lesen kann – danach antippen
      setTimeout(() => { fertig = true; $(".lade-tipp", el).textContent = "Antippen zum Starten"; el.classList.add("bereit"); }, 3000);
      el.addEventListener("click", zu);
      document.addEventListener("keydown", taste);
    });
  }

  /* ---------- Team & Gruppe (zugeteilt), Rollenwahl ---------- */
  async function zeigeGruppe() {
    let r; try { r = await api("/api/gruppe"); } catch (e) { return fehler(e); }
    if (!r.gruppe) { ansicht.innerHTML = `${zurueckKnopf}<p class="meldung">Du bist noch keiner Gruppe zugeteilt.</p>`; return zurueckBinden(); }
    const g = r.gruppe, t = r.team;
    const wahl = !r.meineRolle ? `<div class="konsole" style="margin-top:16px"><span class="etikett">Wähle deine Rolle für diese Saison</span>
        <p class="leise">Pro Gruppe gibt es 1 Tank, 1 Healer und ${g.plaetze.dps.max} DPS. Wer zuerst wählt, bekommt die Rolle. Sie gilt bis zum Ende der Saison (${esc(r.saison.titel)}).</p>
        <div class="rollen-wahl">${Object.entries(r.rollen).map(([id, x]) => { const pl = g.plaetze[id];
          return `<button class="rolle-karte" data-rolle="${id}" style="--rf:${ROLLE[id].farbe}" ${pl.frei > 0 ? "" : "disabled"}>
            <span class="rolle-sym">${ROLLE[id].sym}</span><b>${x.name}</b><span class="leise">${esc(x.text)}</span>
            <span class="mono plaetze">${pl.frei > 0 ? `${pl.frei} von ${pl.max} frei` : "besetzt"}</span></button>`; }).join("")}</div></div>` : "";
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole">
      <div class="gruppen-kopf"><div><span class="etikett">Team <span style="color:${t.farbe}">${esc(t.name)}</span> · ${esc(r.saison.titel)}</span><h1 style="margin:0">${esc(g.name)}</h1></div>
        <div style="text-align:right">${t.trophaeen ? `<span class="leise">Team-Trophäen: <b class="mono">${t.trophaeen}</b></span><br>` : ""}<span class="leise">Platz in der Wochenwertung: <b class="mono">${g.wertung && g.wertung.gewertet ? (g.platz || "–") : "–"}</b></span></div></div>
      <p class="leise" style="margin-top:8px">Gruppen und Teams teilt das Programm zu Beginn jeder Saison (Schulhalbjahr) neu ein – möglichst ausgeglichen.</p>
      <div class="mitglieder">${g.mitglieder.map(m => `<div class="mitglied"><span class="name">${nameHtml(m.name, m.deko)}${m.ich ? " (du)" : ""}</span>
        ${rolleChip(m.rolle)}<span class="leise">${FLAMME}${m.streak}</span><span class="mono">${m.kampfpunkte} KP</span></div>`).join("")}</div>
      <span class="etikett" style="display:block;margin-top:16px">Gruppen in Team ${esc(t.name)}</span>
      <div class="tags">${t.gruppen.map(x => `<span class="tag ${x.ich ? "mint" : ""}">${esc(x.name)} · ${x.anzahl}</span>`).join("")}</div></div>
      ${wahl}`;
    zurueckBinden();
    ansicht.querySelectorAll("[data-rolle]").forEach(b => b.onclick = async () => {
      const id = b.dataset.rolle;
      if (!(await frage(`${ROLLE[id].name} werden?`, `<p>${esc(r.rollen[id].text)}</p><p class="leise">Die Rolle gilt die ganze Saison. Nur die Lehrkraft kann sie zurücksetzen.</p>`, `Ja, ${ROLLE[id].name}`))) return;
      try { const x = await api("/api/rolle", { rolle: id }); hinweis(x.ok ? `Du bist jetzt ${ROLLE[id].name}!` : x.fehler, !x.ok); zeigeGruppe(); } catch (e) { fehler(e); }
    });
  }

  /* ---------- Sektoren (PvP, Teams) ---------- */
  const SPEZ_SYM = { reaktor: "✺", bollwerk: "▣", stoersender: "≋" };
  async function zeigeSektoren(auswahl = null) {
    let a; try { a = await api("/api/karte"); } catch (e) { return fehler(e); }
    if (!auswahl) auswahl = (a.sektoren.find(s => s.ziel && s.besitzer !== a.ich) || {}).id || null;
    const tm = Object.fromEntries(a.teams.map(t => [t.id, t]));
    const s = a.sektoren.find(x => x.id === auswahl);
    const R = a.regeln;
    let seite = "";
    if (!a.ich) seite = `<p class="meldung">Du bist noch keinem Team zugeteilt.</p>`;
    else {
      seite = `<span class="etikett">Deine Energie · Team <span style="color:${tm[a.ich].farbe}">${esc(tm[a.ich].name)}</span> · Woche ${esc(a.woche.slice(-3))}</span>
        <div class="energie-anzeige">⚡ ${a.energie} <small class="leise">· Einsatz kostet ${R.kosten}</small></div>
        <p class="leise">Eine Einsatz-Runde (10 Aufgaben im Wortfeld des Sektors) mit mindestens ${R.minRichtig}/10 richtig kostet ${R.kosten} Energie und bringt ${R.einsatz} Sektor-Energie (fehlerfrei ${R.einsatzPerfekt}). Darunter kostet sie nichts. Energie gibt es für Daily und Weekly Quests.</p>
        <p class="leise">Energiematrix: Euer größtes Netz verbundener Sektoren hat <b class="mono">${a.matrix.netz}</b> Sektoren → Quest-Energie <b class="mono">×${a.matrix.faktor.toLocaleString("de-DE")}</b> (+${R.matrixJe * 100} % je Sektor, höchstens +${R.matrixMax * 100} %).</p>
        ${a.angriffsBonus ? `<p class="meldung gut" style="margin:8px 0">Erstbesieger-Bonus: Euer Team hat seinen Raid-Boss als erstes besiegt – +${a.angriffsBonus * 100} % auf Angriffe.</p>` : ""}
        ${a.stoerLadungen ? `<p class="meldung" style="margin:8px 0">Störsender bereit: ${a.stoerLadungen}× einen fremden Sektor stören (wähle ihn auf der Karte).</p>` : ""}`;
      if (s) {
        const besitz = s.basis ? `Basis von Team ${esc(tm[s.basis].name)}` : s.besitzer ? `gehört Team ${esc(tm[s.besitzer].name)}` : "neutral";
        const energie = s.energie ? Object.entries(s.energie).map(([tid, n]) => `${esc(tm[tid] ? tm[tid].name : "?")}: ${n}`).join(" · ") || "niemand" : null;
        const pus = (a.powerups || []).filter(p => p.frei && !p.benutzt);
        const sp = s.spezial ? a.spezialInfo[s.spezial] : null;
        const stoerbar = a.stoerLadungen > 0 && s.besitzer && s.besitzer !== a.ich && !s.basis && !s.gestoert;
        seite += `<div class="konsole" style="margin-top:14px;padding:16px"><span class="etikett">Sektor ${esc(s.id.slice(1))}${sp ? ` · Spezialfeld ${esc(sp.name)}` : ""}</span>
          <h2 style="margin:4px 0">${esc(s.thema)}</h2><p class="leise" style="margin:0">${besitz}${s.schild ? " · Schild aktiv" : ""}${s.gestoert ? " · gestört (keine Verteidigung)" : ""}</p>
          ${sp ? `<p class="spezial-info"><b>${SPEZ_SYM[s.spezial]} ${esc(sp.name)}:</b> ${esc(sp.text)}</p>` : ""}
          ${s.eigeneEnergie ? `<p style="margin:8px 0 0">Energie eures Teams hier: <b class="mono">${s.eigeneEnergie}</b></p>` : ""}
          ${energie ? `<p class="leise" style="margin:6px 0 0">Sichtbar (Scanner/Störsender): ${energie}</p>` : ""}
          ${s.ziel ? `<button class="knopf primaer" id="einsatz" style="margin-top:12px;width:100%" ${a.energie >= R.kosten ? "" : "disabled"}>${s.besitzer === a.ich ? "Verstärken" : "Angreifen"} · Einsatz-Runde (${R.kosten} Energie)</button>
              ${a.energie >= R.kosten ? "" : `<p class="leise" style="margin:6px 0 0">Zu wenig Energie – erfüll erst eine Quest.</p>`}`
            : s.basis ? "" : `<p class="leise" style="margin-top:10px">Nicht erreichbar – grenzt nicht an euer Gebiet.</p>`}
          ${stoerbar ? `<button class="knopf" id="stoeren" style="margin-top:8px;width:100%">≋ Stören · Verteidigung ausschalten</button>` : ""}
          ${pus.length && !s.basis ? `<div class="etikett" style="margin-top:14px">Powerup einsetzen</div><div class="powerup-knoepfe">${pus.map(p => `<button class="knopf klein" data-pu="${p.id}" title="${esc(p.wirkung)}">${esc(p.name)}</button>`).join("")}</div>` : ""}</div>`;
      }
    }
    seite += `<div class="etikett" style="margin-top:18px">Teams · Sektoren · Netz</div><div class="legende">${a.teams.map(t => `<div class="zeile ${t.id === a.ich ? "ich" : ""}"><span class="punkt" style="background:${t.farbe}"></span><span class="name">${esc(t.name)}</span><span class="leise">${t.mitglieder} SuS</span><span class="mono" title="Sektoren">${t.sektoren}</span><span class="leise" title="größtes verbundenes Netz">Netz ${t.netz}</span>${t.trophaeen ? `<span class="leise" title="Raid-Trophäen">🏆${t.trophaeen}</span>` : ""}</div>`).join("")}</div>`;
    seite += `<div class="etikett" style="margin-top:18px">Spezialfelder</div><ul class="verlauf-liste">${Object.entries(a.spezialInfo).map(([id, x]) => `<li><b style="color:var(--bernstein)">${SPEZ_SYM[id]} ${esc(x.name)}</b> – ${esc(x.kurz)}</li>`).join("")}</ul>`;
    if (a.verlauf.length && a.verlauf[0].meldungen.length) seite += `<div class="etikett" style="margin-top:18px">Letzte Auswertung (${esc(a.verlauf[0].woche.slice(-3))})</div><ul class="verlauf-liste">${a.verlauf[0].meldungen.slice(0, 8).map(m => `<li>${esc(m.an)} erobert ${esc(m.sektor.slice(1))} (${esc(m.thema)})${m.von ? ` von ${esc(m.von)}` : ""}</li>`).join("")}</ul>`;
    ansicht.innerHTML = `${zurueckKnopf}<div class="karte-raster"><div class="konsole"><span class="etikett">Sektoren · ${esc(a.saison)} · Auswertung Montag 0 Uhr</span>
      <div id="karte">${VDKarte.svg({ ...a, gruppen: a.teams }, { auswahl })}</div>
      <p class="leise" style="margin:8px 0 0">◆ Basis · gestrichelt = erreichbar · +n = Energie eures Teams diese Woche · ⛨ Schild · ✺ ▣ ≋ Spezialfelder · ⌁ gestört</p></div>
      <div class="konsole">${seite}</div></div>`;
    zurueckBinden();
    VDKarte.binde($("#karte"), id => zeigeSektoren(id));
    const ein = $("#einsatz"); if (ein) ein.onclick = () => starteRunde({ einsatz: s.id });
    const st = $("#stoeren"); if (st) st.onclick = async () => {
      if (!(await frage("Sektor stören?", `<p>Sektor <b>${esc(s.id.slice(1))}</b> (${esc(s.thema)}) verliert bei der nächsten Auswertung Verteidigungsbonus und Grundwache, und ihr seht die Energie darin. Euer Team hat ${a.stoerLadungen} Störimpuls${a.stoerLadungen === 1 ? "" : "e"} diese Woche.</p>`, "Stören"))) return;
      try { const r = await api("/api/karte/stoeren", { sektor: s.id }); hinweis(r.ok ? r.text : r.fehler, !r.ok); zeigeSektoren(s.id); } catch (e) { fehler(e); }
    };
    ansicht.querySelectorAll("[data-pu]").forEach(k => k.onclick = async () => {
      const p = a.powerups.find(x => x.id === k.dataset.pu);
      if (!(await frage(`${esc(p.name)} einsetzen?`, `<p>${esc(p.wirkung)} – auf Sektor <b>${esc(s.id.slice(1))}</b> (${esc(s.thema)}). Geht nur einmal pro Woche.</p>`, "Einsetzen"))) return;
      try { const r = await api("/api/karte/powerup", { sektor: s.id, powerup: p.id }); hinweis(r.ok ? r.text : r.fehler, !r.ok); zeigeSektoren(s.id); } catch (e) { fehler(e); }
    });
  }

  /* ---------- Raid-Boss (PvE): Übersicht ---------- */
  const zeit = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  async function zeigeRaid() {
    let r; try { r = await api("/api/raid"); } catch (e) { return fehler(e); }
    const g = r.gruppe, mt = r.meinTeam, w = r.werte;
    if (g && g.kampf && g.kampf.ichDabei) return zeigeKampf(g.kampf.id);
    const schwach = MODI[r.boss.schwaeche];
    const teamBalken = r.teams.map(t => `<div class="team-boss ${t.ich ? "ich" : ""}"><span style="color:${t.farbe};font-weight:600">${esc(t.name)}</span>
      <div class="hp-balken"><i style="width:${100 * t.rest / t.max}%"></i><span>${t.besiegt ? `BESIEGT · Finishing Touch: ${esc(t.finisher)}` : `${zahl(t.rest)} / ${zahl(t.max)} HP`}</span></div></div>`).join("");
    let angriff = "";
    if (!g) angriff = '<p class="meldung">Du bist noch keiner Gruppe zugeteilt.</p>';
    else if (mt && mt.besiegt) angriff = `<p class="meldung gut">Euer Boss ist besiegt – Finishing Touch: ${esc(mt.finisher)}. Am Montag kommt ein neuer.</p>`;
    else {
      const lobby = g.kampf && g.kampf.status === "lobby" ? g.kampf : null;
      const laeuft = g.kampf && g.kampf.status === "kampf";
      angriff = `<div class="raid-zahlen"><div><span class="etikett">Deine Energie</span><b class="mono">⚡ ${r.energie}</b></div>
          <div><span class="etikett">Kosten je Person</span><b class="mono">${r.kosten}</b></div>
          <div><span class="etikett">Angriffe heute</span><b class="mono">${g.heute}/${g.proTag}</b></div>
          <div><span class="etikett">Angriffe Woche</span><b class="mono">${g.woche}/${g.proWoche}</b></div></div>
        ${laeuft ? `<p class="meldung">Deine Gruppe kämpft gerade (${g.kampf.tn.map(t => esc(t.name)).join(", ")}). Warte bis zum nächsten Angriff.</p>`
          : g.frei <= 0 ? `<p class="meldung">Eure Gruppe hat ${g.heute >= g.proTag ? "heute" : "diese Woche"} keine Angriffe mehr frei.</p>`
          : `${lobby ? `<p>In der Lobby: ${lobby.tn.map(t => `${esc(t.name)} ${rolleChip(t.rolle)}`).join(" ")}</p>` : ""}
            <button class="knopf primaer" id="lobby" ${r.energie >= r.kosten ? "" : "disabled"}>${lobby ? "Lobby beitreten" : "Raid-Angriff vorbereiten"}</button>
            ${r.energie >= r.kosten ? "" : `<p class="leise" style="margin-top:6px">Du brauchst ${r.kosten} Energie – erfüll Quests auf der Startseite.</p>`}`}`;
    }
    const rl = r.rangliste, platz = i => `<span class="platz ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span>`;
    const tab = (zeilen, einheit, f = x => nameHtml(x.name, x.deko)) => zeilen.length ? `<table class="tabelle"><tbody>${zeilen.map((x, i) => `<tr class="${x.ich ? "ich" : ""}"><td>${platz(i)}</td><td>${f(x)}<div class="leise" style="font-size:.78rem">${esc(x.team)}</div></td><td class="zahl">${zahl(x.wert ?? x.schaden)}</td></tr>`).join("")}</tbody></table><p class="leise" style="font-size:.78rem;margin:4px 0 0">${einheit}</p>` : '<p class="leise">noch niemand</p>';
    const lw = r.letzteWoche;
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><div class="raid-kopf">${bossBild(r.boss, mt && mt.besiegt)}
      <div><span class="etikett">Raid-Boss · Woche ${esc(r.woche.slice(-3))} · Schwäche ${esc(schwach.titel)}</span><h1 style="margin:4px 0">${esc(r.boss.name)}</h1>
        <p class="leise">${esc(r.boss.text)}</p>
        <p class="leise">Jedes Team hat seinen eigenen Boss mit riesigen Lebenspunkten – er fällt nur, wenn ihr die ganze Woche angreift. Das Team, das zuerst fertig ist, bekommt +${w.bonus * 100} % auf Sektor-Angriffe.${r.ersterKill ? ` <b style="color:var(--bernstein)">Diese Woche zuerst: Team ${esc(r.ersterKill.name)}!</b>` : ""}</p>
        ${teamBalken}
      </div></div></div>
      <div class="zweispaltig" style="margin-top:16px">
        <div class="konsole"><span class="etikett">Raid-Angriff deiner Gruppe${g ? " · " + esc(g.name) : ""}</span>${angriff}</div>
        <div class="konsole"><span class="etikett">So läuft ein Kampf · ${w.dauer / 60000} Minuten</span>
          <p style="margin:8px 0 4px">${rolleChip(r.meineRolle || "dps")} ${!r.meineRolle ? '<span class="leise">(ohne Rolle kämpfst du als DPS – <a href="#" id="zur-rolle">Rolle wählen</a>)</span>' : ""}</p>
          <ul class="verlauf-liste" style="color:var(--text)">
            <li>Alle ${w.takt / 1000} Sekunden schlägt der Boss zu, jeder ${w.wutAlle}. Schlag trifft alle (−${w.wut}).</li>
            <li><b>Tank</b>: Vor jedem Schlag eine schnelle Aufgabe richtig → der Schlag trifft dich (−${w.schlagTank}). Sonst trifft er alle DPS (−${w.schlagDps}).</li>
            <li><b>DPS</b>: Aufgaben in der Schwäche des Bosses (${esc(schwach.titel)}). ${w.dpsSchaden} Schaden je richtige Antwort, Combo bis ×${w.comboMax}${r.reaktor ? `, Reaktor +${r.reaktor * 100} %` : ""}.</li>
            <li><b>Healer</b>: Vor jeder Aufgabe wählen: Einzelheilung für den Tank (+${w.heilEinzel}) oder Gruppenheilung für alle DPS (+${w.heilGruppe}, weckt k.o. auf).</li>
          </ul></div></div>
      <div class="konsole" style="margin-top:16px"><span class="etikett">Rangliste dieser Woche</span><div class="zweispaltig drei" style="margin-top:8px">
        <div><h3>Gruppen · Schaden</h3>${tab(rl.gruppen, "Gesamtschaden der Woche", x => `<b>${esc(x.name)}</b>`)}</div>
        <div><h3>${rolleChip("healer")}</h3>${tab(rl.healer, "Heilung")}</div>
        <div><h3>${rolleChip("dps")}</h3>${tab(rl.dps.slice(0, 5), "Schaden")}<h3 style="margin-top:14px">${rolleChip("tank")}</h3>${tab(rl.tank.slice(0, 5), "abgefangener Schaden")}</div></div></div>
      ${lw ? `<div class="konsole" style="margin-top:16px"><span class="etikett">Ergebnis letzte Woche · ${esc(lw.woche.slice(-3))} · ${esc(lw.bossName || "")}</span>
        <div class="zweispaltig drei" style="margin-top:8px">
          <div><h3>Finishing Touch</h3>${Object.values(lw.teams).map(t => `<p>${esc(t.name)}: ${t.besiegt ? `<b style="color:var(--bernstein)">${esc(t.finisherName)}</b>` : '<span class="leise">entkommen</span>'}${lw.ersterKill && lw.teams[lw.ersterKill] === t ? " · als erstes!" : ""}</p>`).join("")}</div>
          <div><h3>Meisten Schaden</h3>${lw.gruppen.slice(0, 5).map((x, i) => `<p>${i + 1}. <b>${esc(x.name)}</b> <span class="mono">${zahl(x.schaden)}</span></p>`).join("") || '<p class="leise">–</p>'}</div>
          <div><h3>Beste Healer</h3>${lw.healer.slice(0, 5).map((x, i) => `<p>${i + 1}. ${esc(x.name)} <span class="mono">${zahl(x.heilung)}</span></p>`).join("") || '<p class="leise">–</p>'}</div></div></div>` : ""}`;
    zurueckBinden();
    const lb = $("#lobby"); if (lb) lb.onclick = async () => {
      try { const x = await api("/api/raid/beitreten", {}); if (!x.ok) return hinweis(x.fehler, true); zeigeKampf(x.kampf); } catch (e) { fehler(e); }
    };
    const zr = $("#zur-rolle"); if (zr) zr.onclick = e => { e.preventDefault(); zeigeGruppe(); };
  }

  /* ---------- Raid-Kampf (live, alle Geräte der Gruppe gleichzeitig) ---------- */
  const TYP = { dps: "Angriff", spott: "Spott – vor dem nächsten Schlag!", einzel: "Einzelheilung · Tank", gruppe: "Gruppenheilung · alle DPS" };
  function zeigeKampf(kid) {
    let z = null, versatz = 0, schluessel = "", sendet = false, rueck = "";
    ansicht.innerHTML = `<div id="kampf" class="kampf">
      <div class="konsole kampf-kopf" id="k-kopf"></div>
      <div class="kampf-raster"><div class="konsole" id="k-aufgabe"></div><div class="konsole" id="k-gruppe"></div></div></div>`;
    const da = () => document.getElementById("kampf") && $("#kampf").dataset.id === kid;
    $("#kampf").dataset.id = kid;
    const jetzt = () => Date.now() + versatz;

    function kopf() {
      if (!z) return;
      const hp = z.bossHp, t = jetzt();
      const rest = z.status === "kampf" ? z.ende - t : z.status === "lobby" ? z.lobbyBis - t : 0;
      const schlag = z.status === "kampf" ? Math.max(0, z.naechsterSchlag - t) : 0;
      $("#k-kopf").innerHTML = `<div class="kampf-boss">${bossBild(z.boss, hp.besiegt)}<div style="flex:1">
        <span class="etikett">${esc(z.gruppe)} · ${z.status === "lobby" ? "Lobby" : z.status === "kampf" ? "Kampf läuft" : "Kampf vorbei"}</span>
        <div style="font-weight:600;font-size:1.1rem">${esc(z.boss.name)}</div>
        <div class="hp-balken"><i style="width:${100 * hp.rest / hp.max}%"></i><span>${hp.besiegt ? "BESIEGT" : `${zahl(hp.rest)} / ${zahl(hp.max)} HP`}</span></div></div>
        <div class="kampf-uhr"><span class="etikett">${z.status === "lobby" ? "Lobby schließt in" : "Restzeit"}</span><b class="mono">${zeit(rest)}</b></div></div>
        ${z.status === "kampf" ? `<div class="schlag-leiste ${z.gesichert ? "gesichert" : ""}"><span>${z.gesichert ? "✓ Tank hat den Boss im Griff" : "⚠ Nächster Schlag trifft die DPS"}</span>
          <div class="schlag-balken"><i style="width:${100 * (1 - schlag / z.takt)}%"></i></div><span class="mono">${(schlag / 1000).toFixed(1)} s${z.wutIn === 1 ? " · WUTSCHLAG" : ""}</span></div>` : ""}`;
    }
    function gruppe() {
      const leben = t => `<div class="balken leben klein ${t.leben <= 0 ? "ko" : t.leben / t.max < 0.35 ? "kritisch" : ""}"><i style="width:${100 * t.leben / t.max}%"></i></div>`;
      $("#k-gruppe").innerHTML = `<span class="etikett">Gruppe${z.status !== "lobby" ? ` · ${zahl(z.schaden)} Schaden in diesem Kampf` : ""}</span>
        <div class="kampf-tn">${z.tn.map(t => `<div class="tn ${t.ich ? "ich" : ""} ${t.leben <= 0 ? "ko" : ""}"><div class="tn-kopf">${nameHtml(t.name, t.deko)} ${rolleChip(t.rolle)}<span class="mono">${t.leben <= 0 ? "K.O." : `${t.leben}/${t.max}`}</span></div>
          ${z.status !== "lobby" ? leben(t) : ""}${z.status !== "lobby" && (t.schaden || t.heilung || t.abgefangen) ? `<div class="leise tn-werte">${t.schaden ? `${zahl(t.schaden)} Schaden ` : ""}${t.heilung ? `${zahl(t.heilung)} geheilt ` : ""}${t.abgefangen ? `${zahl(t.abgefangen)} abgefangen` : ""}</div>` : ""}</div>`).join("")}</div>
        ${z.log.length ? `<ul class="kampf-log">${z.log.map(l => `<li class="${esc(l.art)}">${esc(l.text)}</li>`).join("")}</ul>` : ""}`;
    }
    function aufgabe() {
      const ich = z.ich, el = $("#k-aufgabe");
      const neu = z.status + "|" + (ich ? `${ich.leben > 0}|${ich.aufgabe ? ich.aufgabe.nr : "-"}` : "x");
      if (neu === schluessel) return;
      schluessel = neu; tasten = null;
      const rueckHtml = rueck ? `<div class="kampf-rueck">${rueck}</div>` : "";
      if (z.status === "lobby") {
        el.innerHTML = `<span class="etikett">Lobby</span><h2 style="margin:6px 0">Bereit machen!</h2>
          <p>Alle aus deiner Gruppe können jetzt beitreten (Raid-Boss → Lobby beitreten). Der Start kostet jede Person <b>${z.kosten} Energie</b>. Wer zu wenig hat, bleibt draußen.</p>
          <p class="leise">Der Kampf dauert ${z.dauer / 60000} Minuten. Alle ${z.takt / 1000} Sekunden schlägt der Boss zu.</p>
          <div class="schalter-reihe"><button class="knopf primaer" id="k-start">Kampf starten</button><button class="knopf" id="k-raus">Lobby verlassen</button></div>`;
        $("#k-start").onclick = async () => { try { const r = await api("/api/raid/starten", { kampf: kid }); if (!r.ok) return hinweis(r.fehler, true); if (r.draussen && r.draussen.length) hinweis(`Ohne Energie draußen: ${r.draussen.join(", ")}`, true); hole(); } catch (e) { fehler(e); } };
        $("#k-raus").onclick = async () => { try { await api("/api/raid/verlassen", { kampf: kid }); zeigeRaid(); } catch (e) { fehler(e); } };
        return;
      }
      if (z.status === "ende") {
        const ichT = z.tn.find(t => t.ich);
        el.innerHTML = `<span class="etikett">Kampf vorbei</span><h2 style="margin:6px 0">${z.grund === "besiegt" ? "BOSS BESIEGT!" : z.grund === "ko" ? "Alle k.o." : "Zeit um"}</h2>
          <div class="wert-gross">${zahl(z.schaden)} <small>Schaden für eure Gruppe</small></div>
          ${ichT ? `<p>Du: ${[ichT.schaden ? `<b>${zahl(ichT.schaden)}</b> Schaden` : "", ichT.heilung ? `<b>${zahl(ichT.heilung)}</b> geheilt` : "", ichT.abgefangen ? `<b>${zahl(ichT.abgefangen)}</b> abgefangen` : ""].filter(Boolean).join(" · ") || "diesmal ohne Treffer"}</p>` : ""}
          ${z.bossHp.besiegt ? `<p class="meldung gut">Finishing Touch: ${esc(z.bossHp.finisher)}</p>` : `<p class="leise">Dem Boss eures Teams bleiben ${zahl(z.bossHp.rest)} HP.</p>`}
          <button class="knopf primaer" id="k-zurueck">Zum Raid</button>`;
        $("#k-zurueck").onclick = zeigeRaid;
        return;
      }
      if (!ich) { el.innerHTML = '<p class="leise">Du schaust nur zu.</p>'; return; }
      if (ich.leben <= 0) { el.innerHTML = `${rueckHtml}<h2 style="color:var(--rost)">K.O.</h2><p>${ich.rolle === "dps" ? "Warte auf die Gruppenheilung deines Healers." : ich.rolle === "tank" ? "Warte auf die Einzelheilung deines Healers." : "Ohne Healer wird es schwer – haltet durch!"}</p>`; return; }
      if (ich.rolle === "healer" && !ich.aufgabe) {
        el.innerHTML = `${rueckHtml}<span class="etikett">Healer · wähle deine Heilung</span>
          <div class="heil-wahl"><button class="rolle-karte" data-heil="einzel" style="--rf:${ROLLE.healer.farbe}"><b>Einzelheilung</b><span>Tank +${z.heil.einzel} Leben</span><span class="leise">schnell: Bedeutung wählen</span></button>
          <button class="rolle-karte" data-heil="gruppe" style="--rf:${ROLLE.healer.farbe}"><b>Gruppenheilung</b><span>alle DPS +${z.heil.gruppe}, weckt k.o. auf</span><span class="leise">Übersetzung tippen (Fehlerwörter der Gruppe)</span></button></div>`;
        el.querySelectorAll("[data-heil]").forEach(b => b.onclick = async () => { try { const r = await api("/api/raid/heilung", { kampf: kid, art: b.dataset.heil }); if (!r.ok) return hinweis(r.fehler, true); rueck = ""; neuerZustand(r.zustand); } catch (e) { fehler(e); } });
        tasten = e => { if (e.key === "1" || e.key === "2") el.querySelectorAll("[data-heil]")[+e.key - 1].click(); };
        return;
      }
      const a = ich.aufgabe;
      if (!a) { el.innerHTML = rueckHtml + '<p class="leise">Einen Moment …</p>'; return; }
      el.innerHTML = `${rueckHtml}<span class="etikett">${esc(TYP[a.typ])}${a.typ === "dps" && ich.combo >= 2 ? ` · Combo ${ich.combo}` : ""}${a.richtung ? " · " + (a.richtung === "de-en" ? "Deutsch → Englisch" : "Englisch → Deutsch") : ""}</span>
        <div class="frage-text ${a.art === "paare" || a.modus === "grammatik" ? "satz" : ""}">${esc(a.art === "eingabe" ? a.frage.replace(/\s*;\s*/g, " / ") : a.frage).replace("___", '<span style="color:var(--mint)">_____</span>')}</div>
        ${a.info ? `<div class="frage-info">${esc(a.info)}</div>` : ""}
        ${a.art === "eingabe" ? `<form id="k-form"><div class="eingabe-zeile">${a.vorsatz ? `<span class="vorsatz">${esc(a.vorsatz)}</span>` : ""}
          <input id="k-antwort" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${a.richtung === "en-de" ? "auf Deutsch …" : "auf Englisch …"}"><button class="knopf primaer">Los</button></div></form>`
          : `<div class="optionen">${a.optionen.map((o, i) => `<button class="option" data-o="${esc(o)}"><span class="taste">${i + 1}</span>${esc(o)}</button>`).join("")}</div>`}`;
      if (a.art === "eingabe") { const inp = $("#k-antwort"); inp.focus(); $("#k-form").onsubmit = e => { e.preventDefault(); if (inp.value.trim()) senden(inp.value); }; }
      else {
        el.querySelectorAll(".option").forEach(b => b.onclick = () => senden(b.dataset.o));
        tasten = e => { const n = +e.key, o = el.querySelectorAll(".option"); if (n >= 1 && n <= o.length) o[n - 1].click(); };
      }
    }
    async function senden(antwort) {
      if (sendet) return; sendet = true;
      try {
        const r = await api("/api/raid/antwort", { kampf: kid, antwort });
        if (!r.ok) hinweis(r.fehler, true);
        if (r.rueck) {
          const l = r.rueck;
          rueck = `<b class="${l.ergebnis}">${l.ergebnis === "richtig" ? "✓" : l.ergebnis === "fast" ? "≈" : "✗"} ${esc(l.wirkung || "")}</b>${l.ergebnis !== "richtig" ? `<div class="leise">Richtig: <b>${esc(l.richtig)}</b>${l.wort ? ` – ${esc(l.wort.en)} = ${esc(l.wort.de)}` : ""}</div>` : ""}`;
        }
        if (r.zustand) neuerZustand(r.zustand);
      } catch (e) { fehler(e); } finally { sendet = false; }
    }
    function neuerZustand(neu) {
      z = neu; versatz = z.jetzt - Date.now();
      if (z.ich && z.ich.meldungen.length) questMeldung(z.ich.meldungen);
      if (z.ich && profil && profil.quests && profil.quests.energie !== z.ich.energie) { profil.quests.energie = z.ich.energie; zeigeIch(); }
      kopf(); gruppe(); aufgabe();
    }
    async function hole() {
      if (!da()) return;
      try { const r = await api("/api/raid/kampf?id=" + encodeURIComponent(kid)); if (!da()) return; if (!r.ok) { hinweis(r.fehler, true); return zeigeRaid(); } neuerZustand(r.zustand); } catch (e) { fehler(e); }
    }
    const uhr = setInterval(() => { if (!da()) return clearInterval(uhr); kopf(); }, 200);
    const abfrage = setInterval(() => { if (!da()) return clearInterval(abfrage); if (!z || z.status !== "ende") hole(); }, 1000);
    hole();
  }

  /* ---------- Abzeichen & Kosmetik ---------- */
  async function zeigeAbzeichen() {
    let r; try { r = await api("/api/erfolge"); } catch (e) { return fehler(e); }
    const stufe = ["", "gold", "silber", "bronze"];
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><span class="etikett">Abzeichen · ${esc(r.saison.titel)}</span><h1>Ruhmeshalle</h1>
      <p class="leise">Die Besten jeder Rolle bekommen am Ende jeder Saison (Schulhalbjahr) Auszeichnungen: Platz 1–3 einen Titel und einen Namensrahmen in Gold, Silber oder Bronze. Beides sehen alle in den Ranglisten. Wer im Raid den Finishing Touch landet, holt für die ganze Gruppe den Titel „Gnadenstoß“.</p>
      <div class="vorschau">So sehen dich die anderen: ${nameHtml(profil.name, r.deko)}</div>
      ${r.rolle ? `<p>Deine Saison als ${rolleChip(r.rolle)}: <b class="mono">${r.wert}</b> ${r.rolle === "dps" ? "Schaden" : r.rolle === "tank" ? "abgefangener Schaden" : "Heilung"} – ${r.platz ? `Platz <b>${r.platz}</b> aller ${ROLLE[r.rolle].name}s` : "noch nicht in der Wertung"}.</p>` : '<p class="leise">Wähle in deiner Gruppe eine Rolle, um in die Saisonwertung zu kommen.</p>'}
      <span class="etikett" style="display:block;margin-top:16px">Deine Auszeichnungen</span>
      ${r.erfolge.length ? `<div class="erfolge">${r.erfolge.map(e => `<div class="erfolg ${stufe[e.platz] || "team"}">
          <div class="medaille">${e.platz ? e.platz : "◆"}</div><div style="flex:1"><b>${esc(e.titel)}</b><div class="leise">${esc(e.text)}</div></div>
          <button class="knopf klein ${r.titel === e.id ? "primaer" : ""}" data-titel="${esc(e.id)}">${r.titel === e.id ? "Angezeigt" : "Als Titel zeigen"}</button></div>`).join("")}</div>
        <div class="schalter-reihe" style="margin-top:12px"><button class="knopf klein" data-titel="">Keinen Titel zeigen</button>
          <button class="knopf klein" id="rahmen">${r.rahmenAus ? "Namensrahmen anzeigen" : "Namensrahmen ausblenden"}</button></div>`
        : '<p class="leise">Noch keine. Werde in deiner Rolle eine der drei Besten dieser Saison!</p>'}
      ${r.archiv.length ? `<span class="etikett" style="display:block;margin-top:18px">Frühere Saisons</span>${r.archiv.map(a => `<p class="leise"><b>${esc(a.titel)}</b>${a.sieger ? ` · Sektoren: Team ${esc(a.sieger)}` : ""}<br>${a.vergeben.filter(v => v.platz === 1).map(v => `${ROLLE[v.rolle].name}: ${esc(v.name)} („${esc(v.titel)}“)`).join(" · ")}</p>`).join("")}` : ""}</div>`;
    zurueckBinden();
    ansicht.querySelectorAll("[data-titel]").forEach(b => b.onclick = async () => { try { await api("/api/titel", { erfolg: b.dataset.titel || null }); zeigeAbzeichen(); } catch (e) { fehler(e); } });
    const ra = $("#rahmen"); if (ra) ra.onclick = async () => { try { await api("/api/titel", { rahmenAus: !r.rahmenAus }); zeigeAbzeichen(); } catch (e) { fehler(e); } };
  }

  /* ---------- Bestenlisten ---------- */
  async function zeigeBestenlisten(reiter = "gruppen") {
    let r; try { r = await api("/api/bestenlisten"); } catch (e) { return fehler(e); }
    const platz = i => `<span class="platz ${i < 3 ? "p" + (i + 1) : ""}">${i + 1}</span>`;
    const liste = (zeilen, einheit) => zeilen.length ? `<div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>#</th><th>Name</th><th class="zahl">${einheit}</th></tr></thead><tbody>
      ${zeilen.map((z, i) => `<tr class="${z.name === r.ich ? "ich" : ""}"><td>${platz(i)}</td><td>${nameHtml(z.name, z.deko)}</td><td class="zahl">${zahl(z.wert)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="leise">Noch keine Einträge.</p>';
    const inhalt = {
      gruppen: () => r.gruppen.length ? `<p class="leise">Wertung: Durchschnitt der Kampfpunkte pro Mitglied (${esc(r.woche)}).</p>
        <div class="tabelle-huelle"><table class="tabelle"><thead><tr><th>#</th><th>Gruppe</th><th>Crew</th><th class="zahl">Ø KP</th><th class="zahl">Summe</th></tr></thead><tbody>
        ${r.gruppen.map((g, i) => `<tr class="${g.mitglieder.includes(r.ich) ? "ich" : ""}"><td>${g.gewertet ? platz(i) : "–"}</td><td><b>${esc(g.name)}</b></td><td class="leise">${g.mitglieder.map(esc).join(", ")}</td><td class="zahl">${g.wert}</td><td class="zahl">${g.summe}</td></tr>`).join("")}
        </tbody></table></div>` : '<p class="leise">Noch keine Gruppen.</p>',
      rollen: () => `<p class="leise">Saisonwertung ${esc(r.saison.titel)}: Die drei Besten jeder Rolle bekommen am Saisonende Titel und Namensrahmen.</p>
        <div class="zweispaltig drei">${["tank", "healer", "dps"].map(id => `<div><h3>${rolleChip(id)}</h3>${liste(r.rollen[id], id === "dps" ? "Schaden" : id === "tank" ? "Abgefangen" : "Heilung")}</div>`).join("")}</div>`,
      woche: () => `<p class="leise">Kampfpunkte dieser Woche (mit Wochenlimit).</p>` + liste(r.wocheSuS, "KP"),
      gesamt: () => liste(r.gesamt, "XP"),
      streak: () => liste(r.streak, "Tage"),
      rekorde: () => `<div class="zweispaltig">${Object.entries(r.modi).map(([mod, z]) => `<div><h3>${esc(MODI[mod].titel)}</h3>${liste(z, "Punkte")}</div>`).join("")}</div>`
    };
    const namen = { gruppen: "Gruppen", rollen: "Rollen · Saison", woche: "Diese Woche", gesamt: "Gesamt-XP", streak: "Streaks", rekorde: "Rekorde" };
    ansicht.innerHTML = `${zurueckKnopf}<div class="konsole"><span class="etikett">Highscores</span><h1>Rangliste</h1>
      <div class="reiter">${Object.entries(namen).map(([k, n]) => `<button class="schalter ${k === reiter ? "an" : ""}" data-r="${k}">${n}</button>`).join("")}</div>
      ${inhalt[reiter]()}</div>`;
    zurueckBinden();
    ansicht.querySelectorAll("[data-r]").forEach(b => b.onclick = () => zeigeBestenlisten(b.dataset.r));
  }

  /* ---------- Los ---------- */
  api("/api/ich").then(r => { if (r.angemeldet) { profil = r.profil; ladebildschirm(profil); zeigeHome(); } else zeigeStart(); }).catch(fehler);
})();
