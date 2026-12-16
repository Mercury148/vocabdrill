/* VocabDrill – Sektorenkarte zeichnen (SVG, Sechsecke). Gemeinsam für SuS-App und Lehrkraft-Konsole. */
"use strict";
window.VDKarte = (function () {
  const GROESSE = 40, W3 = Math.sqrt(3);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SPEZIAL_SYM = { reaktor: "✺", bollwerk: "▣", stoersender: "≋" };
  const SPEZIAL_NAME = { reaktor: "Reaktor", bollwerk: "Bollwerk", stoersender: "Störsender" };
  const mitte = s => ({ x: GROESSE * W3 * (s.q + s.r / 2), y: GROESSE * 1.5 * s.r });
  const ecken = (x, y, g) => Array.from({ length: 6 }, (_, i) => { const w = Math.PI / 180 * (60 * i - 30); return `${(x + g * Math.cos(w)).toFixed(1)},${(y + g * Math.sin(w)).toFixed(1)}`; }).join(" ");
  // Kurzform eines Wortfelds für die Karte: „Media & technology“ → „MEDIA“, „Access 5 – Unit 2“ → „UNIT 2“
  const kurz = t => {
    const u = /unit\s*(\d+)/i.exec(t); if (u) return "UNIT " + u[1];
    const w = String(t).split(/[\s&–-]+/)[0].toUpperCase();
    return w.length > 8 ? w.slice(0, 7) + "." : w;
  };

  /**
   * a: Antwort von /api/karte bzw. /api/lk/karte
   * opt.auswahl: ausgewählte Sektor-id · opt.lehrkraft: alles zeigen
   */
  function svg(a, opt = {}) {
    const farbe = Object.fromEntries((a.teams || a.gruppen).map(g => [g.id, g.farbe]));
    const punkte = a.sektoren.map(mitte);
    const minX = Math.min(...punkte.map(p => p.x)) - GROESSE, maxX = Math.max(...punkte.map(p => p.x)) + GROESSE;
    const minY = Math.min(...punkte.map(p => p.y)) - GROESSE, maxY = Math.max(...punkte.map(p => p.y)) + GROESSE;
    const teile = a.sektoren.map((s, i) => {
      const { x, y } = punkte[i];
      const f = s.besitzer ? farbe[s.besitzer] : null;
      const gewaehlt = opt.auswahl === s.id;
      const eigene = s.eigeneEnergie || 0;
      const summe = s.energie ? Object.values(s.energie).reduce((p, n) => p + n, 0) : 0;
      return `<g class="sektor${s.ziel ? " ziel" : ""}${gewaehlt ? " gewaehlt" : ""}" data-sektor="${s.id}" tabindex="0" role="button" aria-label="Sektor ${s.id}, ${esc(s.thema)}${s.spezial ? ", " + SPEZIAL_NAME[s.spezial] : ""}">
        <polygon points="${ecken(x, y, GROESSE - 2)}" fill="${f || "#1d251e"}" fill-opacity="${f ? (s.basis ? 0.75 : 0.38) : 1}"
          stroke="${gewaehlt ? "#bfe0cf" : s.ziel ? "#9ccbb4" : f || "#354236"}" stroke-width="${gewaehlt ? 3.5 : s.ziel ? 2 : 1.4}" ${s.ziel && !gewaehlt ? 'stroke-dasharray="5 4"' : ""}/>
        ${s.basis ? `<polygon points="${ecken(x, y, GROESSE - 9)}" fill="none" stroke="#141914" stroke-opacity=".6" stroke-width="2"/>
          <text x="${x}" y="${y + 5}" class="k-basis">◆</text>`
          : `<text x="${x}" y="${y - 9}" class="k-id">${s.id.slice(1)}</text><text x="${x}" y="${y + 6}" class="k-thema">${esc(kurz(s.thema))}</text>`}
        ${s.schild ? `<text x="${x + 17}" y="${y - 12}" class="k-schild">⛨</text>` : ""}
        ${s.spezial ? `<text x="${x - 17}" y="${y - 11}" class="k-spezial"><title>${esc(SPEZIAL_NAME[s.spezial] || "")}</title>${SPEZIAL_SYM[s.spezial] || "★"}</text>` : ""}
        ${s.gestoert ? `<text x="${x + 18}" y="${y + 14}" class="k-gestoert">⌁</text>` : ""}
        ${eigene && !opt.lehrkraft ? `<text x="${x}" y="${y + 22}" class="k-energie">+${eigene}</text>` : ""}
        ${opt.lehrkraft && summe ? `<text x="${x}" y="${y + 22}" class="k-energie">⚡${summe}</text>` : ""}
      </g>`;
    }).join("");
    return `<svg class="karte-svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" xmlns="http://www.w3.org/2000/svg">
      <defs><pattern id="k-raster" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#aaa96b" opacity=".12"/></pattern></defs>
      <rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="url(#k-raster)"/>${teile}</svg>`;
  }

  // Klick und Tastatur auf Sektoren
  function binde(el, beiWahl) {
    el.onclick = e => { const g = e.target.closest("[data-sektor]"); if (g) beiWahl(g.dataset.sektor); };
    el.onkeydown = e => { if (e.key !== "Enter" && e.key !== " ") return; const g = e.target.closest("[data-sektor]"); if (g) { e.preventDefault(); beiWahl(g.dataset.sektor); } };
  }

  return { svg, binde, kurz };
})();
