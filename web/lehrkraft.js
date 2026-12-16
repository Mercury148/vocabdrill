/* VocabDrill – Lehrkraft-Konsole (nur am Rechner, auf dem VocabDrill läuft) */
"use strict";
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const zahl = n => Number(n || 0).toLocaleString("de-DE");
  const MODI = { rechtschreibung: "Rechtschreibung", uebersetzung: "Übersetzung", synonym: "Synonyme", falsefriend: "False Friends", grammatik: "Grammatik", satzbau: "Satzbau" };
  let status = null, sortierung = "name";
  const ROLLEN = { tank: "Tank", healer: "Healer", dps: "DPS" };


  async function api(pfad, daten) {
    const r = await fetch(pfad, daten === undefined ? { cache: "no-store" } : { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten) });
    if (r.status === 403) { document.body.innerHTML = '<p class="meldung fehler" style="margin:40px">Sitzung abgelaufen – bitte VocabDrill neu öffnen.</p>'; throw new Error("403"); }
    return r.json();
  }
  function frage(titel, html, ja = "OK", nein = "Abbrechen") {
    return new Promise(ok => {
      const s = document.createElement("div"); s.className = "schleier";
      s.innerHTML = `<div class="konsole dialog" role="dialog" aria-modal="true" style="width:min(760px,100%)"><h2>${titel}</h2><div>${html}</div>
        <div class="knopf-reihe">${nein ? `<button class="knopf" data-a="0">${nein}</button>` : ""}${ja ? `<button class="knopf primaer" data-a="1">${ja}</button>` : ""}</div></div>`;
      s.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (a || e.target === s) { s.remove(); ok(a && a.dataset.a === "1"); } });
      document.body.appendChild(s);
      return s;
    });
  }
  const vor = ms => { if (!ms) return "nie"; const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`; };

  /* ---------- PIN & Zugang ---------- */
  function zeichnePin() {
    if (!status) return;
    const rest = Math.max(0, status.wechsel - Date.now());
    const h = Math.floor(rest / 3600000), m = Math.floor(rest % 3600000 / 60000);
    $("#pin-panel").innerHTML = `<span class="etikett">Klassen-PIN · wechselt automatisch alle 24 h</span>
      <div class="lk-pin" style="margin:14px 0 10px">${esc(status.pin)}</div>
      <p class="leise">Nächster Wechsel in <b class="mono">${h} h ${String(m).padStart(2, "0")} min</b> (${new Date(status.wechsel).toLocaleString("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" })}).
        Angemeldete Geräte bleiben danach noch 90 Minuten drin.</p>
      <button class="knopf gefahr klein" id="neue-pin">Neue PIN jetzt (meldet alle Geräte ab)</button>`;
    $("#neue-pin").onclick = async () => { if (await frage("Neue PIN?", "<p>Alle Geräte müssen sich mit der neuen PIN wieder verbinden. Die Konten der SuS bleiben erhalten.</p>", "Neue PIN")) { status = await api("/api/lk/neue-pin", {}); zeichnePin(); } };
  }
  function zeichneZugang() {
    $("#zugang-panel").innerHTML = `<span class="etikett">So kommen die SuS rein</span>
      <p style="margin-top:10px">1. Im selben WLAN wie dieser Rechner im Browser öffnen:</p>
      ${status.adressen.length ? status.adressen.map(a => `<div class="lk-adresse">${esc(a)}</div>`).join("") : '<p class="meldung fehler">Keine Netzwerkverbindung gefunden.</p>'}
      ${status.bonjour && status.adressen.length ? `<p class="leise" style="margin:6px 0 0">oder (iPad, iPhone, Mac, Windows): <span class="mono" style="color:var(--oliv)">${esc(status.bonjour)}</span></p>` : ""}
      <p style="margin-top:10px">2. Klassen-PIN eingeben · 3. Tier wählen (oder mit Tier + Code anmelden).</p>
      <p class="leise">${status.sus} SuS · ${status.gruppen} ${status.gruppen === 1 ? "Gruppe" : "Gruppen"} · ${status.geraeteHeute} ${status.geraeteHeute === 1 ? "Gerät" : "Geräte"} mit aktueller PIN · Woche ${esc(status.woche)}<br>
      ${status.plattform === "darwin"
        ? "Fragt macOS „Eingehende Netzwerkverbindungen erlauben?“: <b>Erlauben</b>. Bei eingeschalteter Firewall VocabDrill unter Systemeinstellungen → Netzwerk → Firewall → Optionen zulassen. Das MacBook nicht zuklappen (sonst schläft es und die SuS sind getrennt)."
        : "Fragt Windows nach der Firewall: Zugriff für <b>private Netzwerke</b> erlauben."}
      Gäste-WLANs trennen Geräte oft voneinander – dann klappt es nicht.<br>
      Daten: <span class="mono">${esc(status.datenordner)}</span></p>`;
  }

  /* ---------- SuS ---------- */
  async function zeichneSuS() {
    const r = await api("/api/lk/sus");
    const sortiert = r.sus.slice().sort({
      name: (a, b) => a.name.localeCompare(b.name), xp: (a, b) => b.xp - a.xp, woche: (a, b) => b.wocheXp - a.wocheXp,
      quote: (a, b) => (a.quote ?? 101) - (b.quote ?? 101), aktiv: (a, b) => b.letzteAktivitaet - a.letzteAktivitaet
    }[sortierung]);
    const th = (k, t, zahlig) => `<th class="${zahlig ? "zahl" : ""}" style="cursor:pointer" data-s="${k}">${t}${sortierung === k ? " ▾" : ""}</th>`;
    $("#sus-tabelle").innerHTML = r.sus.length ? `<table class="tabelle"><thead><tr>${th("name", "Tier")}<th>Code</th><th class="zahl">Lvl</th>${th("xp", "XP", 1)}${th("woche", "Woche XP", 1)}<th class="zahl">KP</th><th class="zahl">Energie</th><th class="zahl">Streak</th><th>Gruppe</th>${th("quote", "Quote", 1)}<th class="zahl">Runden</th>${th("aktiv", "Zuletzt")}</tr></thead><tbody>
      ${sortiert.map(s => `<tr class="klickbar" data-id="${s.id}"><td><b>${esc(s.name)}</b></td><td class="mono">${esc(s.code)}</td><td class="zahl">${s.level}</td><td class="zahl">${zahl(s.xp)}</td>
        <td class="zahl">${zahl(s.wocheXp)}</td><td class="zahl">${s.kampfpunkte}</td><td class="zahl">${s.energie}</td><td class="zahl">${s.streak}</td><td>${esc(s.gruppe) || '<span class="leise">–</span>'}<div class="leise" style="font-size:.8rem">${esc(s.team)}${s.rolle ? " · " + ROLLEN[s.rolle] : " · keine Rolle"}</div></td>
        <td class="zahl" style="color:${s.quote == null ? "inherit" : s.quote < 60 ? "var(--rost)" : s.quote < 80 ? "var(--oliv)" : "var(--mint)"}">${s.quote == null ? "–" : s.quote + " %"}</td><td class="zahl">${s.runden}</td><td class="leise">${vor(s.letzteAktivitaet)}</td></tr>`).join("")}
      </tbody></table>` : '<p class="leise">Noch keine SuS angemeldet.</p>';
    $("#sus-tabelle").querySelectorAll("[data-s]").forEach(t => t.onclick = () => { sortierung = t.dataset.s; zeichneSuS(); });
    $("#sus-tabelle").querySelectorAll("[data-id]").forEach(t => t.onclick = () => zeigeDetail(t.dataset.id));

    $("#gruppen-tabelle").innerHTML = r.gruppen.length ? `<table class="tabelle"><thead><tr><th>Gruppe</th><th>Mitglieder</th><th class="zahl">Ø KP</th><th class="zahl">Summe KP</th></tr></thead><tbody>
      ${r.gruppen.map(g => `<tr><td><b>${esc(g.name)}</b>${g.gewertet ? "" : ' <span class="leise">(nicht gewertet)</span>'}</td><td>${g.mitglieder.map(esc).join(", ")} <span class="leise">(${g.anzahl}/5)</span></td>
        <td class="zahl">${g.wert}</td><td class="zahl">${g.summe}</td></tr>`).join("")}</tbody></table>`
      : '<p class="leise">Noch keine Gruppen.</p>';
  }

  /* ---------- Saison, Teams, Rollen ---------- */
  async function zeichneSaison() {
    const r = await api("/api/lk/saison");
    $("#saison-panel").innerHTML = `<span class="etikett">Saison ${esc(r.saison.titel)} · endet am ${new Date(r.saison.ende + "T12:00").toLocaleDateString("de-DE")}</span>
      <p class="leise" style="margin-top:6px">Saison = Schulhalbjahr. Zu Beginn jeder Saison teilt das Programm alle SuS ausgeglichen nach Lernstand in 3 Teams und darin in Gruppen mit höchstens 5 ein; die SuS wählen danach ihre Rolle (1 Tank, 1 Healer, Rest DPS). Neue SuS kommen ins kleinste Team. Verschieben: SchülerIn in der Tabelle oben anklicken.</p>
      <div class="zweispaltig drei">${r.teams.map(t => `<div><h3 style="color:${t.farbe}">Team ${esc(t.name)}</h3>${t.gruppen.map(g => `<div class="konsole" style="padding:10px 12px;margin-bottom:8px"><b>${esc(g.name)}</b>
        <div class="leise" style="font-size:.88rem">${g.mitglieder.map(m => `${esc(m.name)} <span style="color:var(--oliv)">${m.rolle ? ROLLEN[m.rolle] : "–"}</span>`).join("<br>")}</div></div>`).join("") || '<p class="leise">leer</p>'}</div>`).join("")}</div>
      <span class="etikett" style="display:block;margin-top:14px">Saisonwertung je Rolle (Platz 1–3 bekommen am Ende Titel und Namensrahmen)</span>
      <div class="zweispaltig drei">${Object.entries(r.rollen).map(([id, l]) => `<div><b>${ROLLEN[id]}</b><br><span class="leise">${l.map((x, i) => `${i + 1}. ${esc(x.name)} (${x.wert})`).join("<br>") || "noch niemand"}</span></div>`).join("")}</div>
      ${r.archiv.length ? `<p class="leise" style="margin-top:14px">Frühere Saisons: ${r.archiv.map(a => `${esc(a.titel)}${a.sieger ? " (Sektoren: " + esc(a.sieger) + ")" : ""}`).join(" · ")}</p>` : ""}
      <button class="knopf gefahr klein" id="einteilen" style="margin-top:14px">Jetzt neu einteilen</button>
      <p class="leise" style="margin-top:6px">Nur für Notfälle (z. B. viele neue SuS): Alle Gruppen werden neu gebildet, alle Rollen zurückgesetzt. Punkte, Karte und Auszeichnungen bleiben.</p>`;
    $("#einteilen").onclick = async () => { if (await frage("Neu einteilen?", "<p>Alle Gruppen werden neu gebildet und alle Rollen zurückgesetzt. Die SuS müssen ihre Rollen neu wählen.</p>", "Neu einteilen")) { await api("/api/lk/einteilen", {}); zeichneSaison(); zeichneSuS(); } };
  }

  async function zeigeDetail(id) {
    const s = await api("/api/lk/sus/" + id);
    const maxW = Math.max(1, ...s.wochen.map(w => w.xp));
    const modi = Object.entries(MODI).map(([k, n]) => { const [r, f] = s.modusStat[k] || [0, 0]; return `<tr><td>${n}</td><td class="zahl">${r + f}</td><td class="zahl">${r + f ? Math.round(100 * r / (r + f)) + " %" : "–"}</td><td class="zahl">${s.best[k] || "–"}</td></tr>`; }).join("");
    const html = `<div class="zweispaltig">
      <div><span class="etikett">Überblick</span><p class="mono" style="margin-top:8px">Code ${esc(s.code)} · Level ${s.level} · ${zahl(s.xp)} XP · Streak ${s.streak}<br>Gruppe: ${esc(s.gruppe) || "–"} · zuletzt ${vor(s.letzteAktivitaet)}</p>
        <span class="etikett">XP pro Woche</span>
        <div class="mini-balken">${s.wochen.map(w => `<div style="height:${Math.max(2, 100 * w.xp / maxW)}%" title="${w.woche}: ${w.xp} XP / ${w.kampfpunkte} KP"><span>${w.woche.slice(-3)}</span></div>`).join("") || '<p class="leise">noch nichts</p>'}</div>
        <table class="tabelle" style="margin-top:28px"><thead><tr><th>Modus</th><th class="zahl">Antworten</th><th class="zahl">Quote</th><th class="zahl">Rekord</th></tr></thead><tbody>${modi}</tbody></table></div>
      <div><span class="etikett">Schwierige Wörter</span>
        ${s.schwer.length ? `<table class="tabelle"><thead><tr><th>Englisch</th><th>Deutsch</th><th class="zahl">✓</th><th class="zahl">✗</th></tr></thead><tbody>
        ${s.schwer.map(w => `<tr><td>${esc(w.en)}</td><td class="leise">${esc(w.de)}</td><td class="zahl">${w.richtig}</td><td class="zahl" style="color:var(--rost)">${w.falsch}</td></tr>`).join("")}</tbody></table>` : '<p class="leise">Noch keine Fehler.</p>'}</div></div>
      <div style="margin-top:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="etikett">Gruppe</span>
        <select id="d-gruppe" style="width:auto">${s.gruppenAuswahl.map(g => `<option value="${g.id}" ${g.id === s.gruppeId ? "selected" : ""}>${esc(g.name)} (${g.anzahl}/5)</option>`).join("")}</select>
        <button class="knopf klein" id="d-verschieben">Verschieben</button>
        <span class="leise">Saison: Tank ${s.saisonStat.tank || 0} · Healer ${s.saisonStat.healer || 0} · DPS ${s.saisonStat.dps || 0}${s.erfolgeListe.length ? " · " + s.erfolgeListe.length + " Auszeichnungen" : ""}</span></div>
      <div class="schalter-reihe" style="margin-top:18px">
        <button class="knopf klein" data-x="code-neu">Neuen Code vergeben</button>
        <button class="knopf klein" data-x="abmelden">Auf allen Geräten abmelden</button>
        ${s.rolle ? `<button class="knopf klein" data-x="rolle-zuruecksetzen">Rolle ${ROLLEN[s.rolle]} zurücksetzen</button>` : ""}
        <button class="knopf gefahr klein" data-x="loeschen">Konto löschen</button></div>`;
    frage(esc(s.name), html, "", "Schließen");
    $("#d-verschieben").onclick = async () => {
      const r = await api(`/api/lk/sus/${id}/gruppe`, { gruppe: $("#d-gruppe").value });
      if (!r.ok) return alert(r.fehler);
      document.querySelector(".schleier").remove(); zeichneSuS(); zeichneSaison(); zeigeDetail(id);
    };
    document.querySelectorAll(".schleier [data-x]").forEach(b => b.onclick = async () => {
      const x = b.dataset.x;
      if (x === "loeschen" && !confirm(`Konto ${s.name} wirklich löschen? Alle Punkte gehen verloren, der Name wird wieder frei.`)) return;
      const r = await api(`/api/lk/sus/${id}/${x}`, {});
      document.querySelector(".schleier").remove();
      if (x === "code-neu") alert(`Neuer Code für ${s.name}: ${r.code}`);
      zeichneSuS();
      if (x !== "loeschen") zeigeDetail(id);
    });
  }

  /* ---------- Vokabeln ---------- */
  async function zeichneVokabeln() {
    const v = await api("/api/lk/vokabeln");
    const themen = Object.entries(v.eigene);
    $("#vok-panel").innerHTML = `<h2>Wortschatz</h2>
      <p>${v.aktiv} Wörter sind gerade aktiv.</p>
      <span class="etikett">Importiert</span>
      ${themen.length ? `<table class="tabelle"><tbody>${themen.map(([t, n]) => `<tr><td>${esc(t)}</td><td class="zahl">${n}</td><td style="text-align:right"><button class="knopf gefahr klein" data-t="${esc(t)}">Löschen</button></td></tr>`).join("")}</tbody></table>`
        : '<p class="leise">Noch nichts importiert. Bis dahin üben die SuS mit dem Startwortschatz.</p>'}
      <span class="etikett" style="display:block;margin-top:16px">Startwortschatz</span>
      <p class="leise">${v.start} Wörter (B1+, Klasse 9) in 6 Wortfeldern – ein Platzhalter, nicht die Originalliste aus Access 5.</p>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="mit-start" ${v.ohneStart ? "" : "checked"}> Startwortschatz mitbenutzen${themen.length ? "" : " (ohne Import immer an)"}</label>`;
    $("#vok-panel").querySelectorAll("[data-t]").forEach(b => b.onclick = async () => { if (await frage("Unit löschen?", `<p>Alle importierten Wörter von <b>${esc(b.dataset.t)}</b> entfernen?</p>`, "Löschen")) { await api("/api/lk/vokabeln/thema-loeschen", { thema: b.dataset.t }); zeichneVokabeln(); } });
    $("#mit-start").onchange = async e => { await api("/api/lk/vokabeln/startwortschatz", { an: e.target.checked }); zeichneVokabeln(); };
  }
  $("#imp-los").onclick = async () => {
    const r = await api("/api/lk/vokabeln/import", { text: $("#imp-text").value, thema: $("#imp-thema").value, ersetzen: $("#imp-ersetzen").checked });
    $("#imp-meldung").innerHTML = `<div class="meldung ${r.neu ? "gut" : "fehler"}">${r.neu} Wörter importiert${r.uebersprungen ? `, ${r.uebersprungen} Zeilen übersprungen (Format?)` : ""}.</div>`;
    if (r.neu) $("#imp-text").value = "";
    zeichneVokabeln();
  };

  /* ---------- Sektoren und Raid ---------- */
  async function zeichneKampf() {
    const [a, r] = await Promise.all([api("/api/lk/karte"), api("/api/lk/raid")]);
    const gr = Object.fromEntries(a.teams.map(g => [g.id, g]));
    $("#karte-panel").innerHTML = `<span class="etikett">Sektoren · ${esc(a.saison)} · Woche ${esc(a.woche)}</span>
      <div id="lk-karte" style="margin-top:8px">${VDKarte.svg(a, { lehrkraft: true })}</div>
      <p class="leise">⚡ = eingesetzte Energie aller Teams diese Woche (nur hier sichtbar) · ✺ Reaktor · ▣ Bollwerk · ≋ Störsender · ⌁ gestört. Auswertung jeden Montag 0 Uhr.</p>
      <div class="legende">${a.teams.map(g => `<div class="zeile"><span class="punkt" style="background:${g.farbe}"></span><span class="name">${esc(g.name)}</span><span class="mono">${g.sektoren} ${g.sektoren === 1 ? "Sektor" : "Sektoren"}</span><span class="leise">Netz ${g.netz}</span><span class="leise">${g.trophaeen} ${g.trophaeen === 1 ? "Trophäe" : "Trophäen"}</span></div>`).join("") || '<p class="leise">Noch keine Gruppen.</p>'}</div>
      <p class="leise" style="margin-top:8px">Die Karte startet mit jeder Saison (Schulhalbjahr) neu. Das Team mit den meisten Sektoren bekommt am Saisonende eine Auszeichnung.</p>`;
    VDKarte.binde($("#lk-karte"), id => {
      const s = a.sektoren.find(x => x.id === id);
      const e = Object.entries(s.energie || {}).map(([gid, n]) => `${esc(gr[gid] ? gr[gid].name : "?")}: ${n}`).join("<br>") || "keine Energie diese Woche";
      frage(`Sektor ${esc(id.slice(1))} · ${esc(s.thema)}`, `<p>${s.basis ? "Basis von " + esc(gr[s.basis].name) : s.besitzer ? "Besitz: " + esc(gr[s.besitzer].name) : "neutral"}${s.schild ? " · Schild" : ""}</p><p>${e}</p>`, "", "Schließen");
    });
    const lw = r.letzteWoche;
    $("#raid-panel").innerHTML = `<span class="etikett">Raid-Boss der Woche · ${esc(r.woche)}</span><h2 style="margin:6px 0">${esc(r.boss.name)}</h2>
      <p class="leise">Schwäche: ${esc(MODI[r.boss.schwaeche])} · ein Boss je Team (${zahl(r.werte.hpProSuS)} HP je aktiver SchülerIn, mindestens ${zahl(r.werte.hpMin)}, angepasst an die Vorwoche) · Kampf 3 Minuten, je Gruppe ${r.werte.proTag} pro Tag / ${r.werte.proWoche} pro Woche, ${r.kosten} Energie je Person.</p>
      ${r.teams.map(t => `<div style="margin-top:8px"><b style="color:${t.farbe}">${esc(t.name)}</b> <span class="leise">· Stärke ×${t.faktor.toLocaleString("de-DE")}${t.besiegt ? " · Finishing Touch: " + esc(t.finisher) : ""}</span>
        <div class="hp-balken"><i style="width:${100 * t.rest / t.max}%"></i><span>${t.besiegt ? "BESIEGT" : `${zahl(t.rest)} / ${zahl(t.max)} HP`}</span></div></div>`).join("")}
      ${r.ersterKill ? `<p class="meldung gut">Zuerst besiegt: Team ${esc(r.ersterKill.name)} (+25 % auf Sektor-Angriffe bis Ende nächster Woche)</p>` : ""}
      ${r.laufend.length ? `<p>Gerade: ${r.laufend.map(k => `${esc(k.gruppe)} (${k.status === "lobby" ? "Lobby" : "Kampf"}, ${k.tn})`).join(" · ")}</p>` : ""}
      <div class="zweispaltig" style="margin-top:10px">
        <div><span class="etikett">Gruppen · Schaden</span>${r.rangliste.gruppen.length ? `<table class="tabelle"><tbody>${r.rangliste.gruppen.map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.name)}<div class="leise" style="font-size:.8rem">${g.angriffe} ${g.angriffe === 1 ? "Angriff" : "Angriffe"}</div></td><td class="zahl">${zahl(g.schaden)}</td></tr>`).join("")}</tbody></table>` : '<p class="leise">Noch keine Angriffe.</p>'}</div>
        <div><span class="etikett">Healer · Heilung</span>${r.rangliste.healer.length ? `<table class="tabelle"><tbody>${r.rangliste.healer.map((h, i) => `<tr><td>${i + 1}</td><td>${esc(h.name)}</td><td class="zahl">${zahl(h.wert)}</td></tr>`).join("")}</tbody></table>` : '<p class="leise">–</p>'}</div></div>
      ${lw ? `<p class="leise" style="margin-top:12px">Letzte Woche (${esc(lw.woche)}, ${esc(lw.bossName || "")}): ${Object.values(lw.teams).map(t => `${esc(t.name)} ${t.besiegt ? "besiegt, Finishing Touch " + esc(t.finisherName) : "entkommen"}`).join(" · ")}${lw.gruppen[0] ? ` · meisten Schaden: ${esc(lw.gruppen[0].name)} (${zahl(lw.gruppen[0].schaden)})` : ""}</p>` : ""}`;
  }

  async function aktualisiere() {
    try { status = await api("/api/lk/status"); zeichnePin(); zeichneZugang(); if (!document.querySelector(".schleier")) { await zeichneSuS(); await zeichneKampf(); await zeichneSaison(); } } catch { /* nächster Versuch */ }
  }
  /* ---------- Fußleiste: Version und Updates (nur im Desktop-Programm, wie bei PedalwErgonomie) ---------- */
  function verbindeFussleiste() {
    const upd = window.vdUpdate;
    if (!upd || typeof upd.beobachte !== "function") return;
    const fuss = $("#fuss"), box = $("#fuss-upd"), info = upd.info || {};
    fuss.hidden = false; document.body.classList.add("mit-fuss");
    $("#fuss-ver").textContent = `VocabDrill ${info.version || ""}${info.portabel ? " · portabel" : ""}`;
    const mb = b => (b / 1048576).toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    let ausblenden = null, entfernen = null;
    // Meldung ausblenden und danach entfernen; der Button „Nach Update suchen“ bleibt
    const blendeAus = ms => { clearTimeout(ausblenden); clearTimeout(entfernen); ausblenden = setTimeout(() => {
      box.classList.add("weg");
      entfernen = setTimeout(() => { box.querySelectorAll(":scope > :not(.fuss-suchen)").forEach(e => e.remove()); box.classList.remove("weg"); }, 650);
    }, ms); };
    const zeige = (d, neu) => {
      if (neu) { clearTimeout(ausblenden); clearTimeout(entfernen); box.classList.remove("weg"); }
      const v = d.version ? " " + esc(d.version) : "";
      if (d.status === "suche") box.innerHTML = `<span>Suche nach Updates …</span><span class="fuss-bar unbestimmt"><i></i></span>`;
      else if (d.status === "laedt") {
        const pct = Math.max(0, Math.min(100, d.prozent || 0));
        const menge = d.gesamt ? ` · ${mb(d.geladen || 0)} von ${mb(d.gesamt)} MB` : "";
        box.innerHTML = `<span>Update${v} wird heruntergeladen${menge}</span><span class="fuss-bar"><i style="width:${pct.toFixed(1)}%"></i></span><span class="fuss-pct">${Math.floor(pct)} %</span>`;
      } else if (d.status === "bereit") {
        box.innerHTML = `<span>Update${v} ist bereit und wird beim Beenden installiert.</span><button type="button" class="knopf primaer klein">Jetzt neu starten</button>`;
        box.querySelector("button").onclick = () => upd.installieren();
      } else if (d.status === "verfuegbar") {
        box.innerHTML = `<span>Version${v} ist verfügbar.</span><button type="button" class="knopf primaer klein">Herunterladen</button>`;
        box.querySelector("button").onclick = () => upd.downloadSeite();
      } else if (d.status === "installiert") box.innerHTML = `<span>Update${v} wird installiert, VocabDrill startet neu …</span><span class="fuss-bar unbestimmt"><i></i></span>`;
      else if (d.status === "fehler") box.innerHTML = `<span>Update konnte nicht geladen werden. Nächster Versuch beim nächsten Start.</span>`;
      else if (d.status === "offline" && d.manuell) box.innerHTML = `<span>Keine Verbindung zum Update-Server.</span>`;
      else if (d.status === "nurInstalliert") box.innerHTML = `<span>Updates gibt es nur in der installierten Version.</span>`;
      else {
        box.innerHTML = d.status === "aktuell" ? `<span>VocabDrill ist aktuell</span>` : "";
        if (neu && box.innerHTML) blendeAus(4000);
      }
      // „Nach Update suchen“ bleibt stehen, solange gerade nichts gesucht, geladen oder installiert wird
      if (!["suche", "laedt", "bereit", "verfuegbar", "installiert"].includes(d.status)) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "knopf klein fuss-suchen"; b.textContent = "Nach Update suchen";
        b.onclick = () => { zeige({ status: "suche" }, true); upd.suchen(); };
        box.appendChild(b);
      }
      if (["offline", "fehler", "nurInstalliert"].includes(d.status) && neu && box.querySelector("span")) blendeAus(8000);
    };
    zeige({ status: "" }, false);
    upd.beobachte(d => zeige(d, true));
  }
  verbindeFussleiste();

  aktualisiere(); zeichneVokabeln();
  setInterval(aktualisiere, 10000);
  setInterval(zeichnePin, 30000);
})();
