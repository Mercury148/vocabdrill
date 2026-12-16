// VocabDrill – Brücke zwischen Programm und Lehrkraft-Konsole: Version und Update-Stand für die Fußleiste.
// (Nur im Desktop-Programm vorhanden; im Browser fehlt window.vdUpdate und die Fußleiste bleibt aus.)
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vdUpdate", {
  info: ipcRenderer.sendSync("vd-info"),   // { version, portabel, mac }
  // cb({ status: "suche"|"aktuell"|"laedt"|"bereit"|"verfuegbar"|"installiert"|"fehler"|"offline"|"nurInstalliert", version?, prozent?, geladen?, gesamt? })
  beobachte: cb => { ipcRenderer.on("vd-update", (_, d) => cb(d)); },
  installieren: () => ipcRenderer.send("vd-update-installieren"),
  // Button „Nach Update suchen“: suchen und ein gefundenes Update gleich laden und installieren
  suchen: () => ipcRenderer.send("vd-update-suchen"),
  downloadSeite: () => ipcRenderer.send("vd-update-seite")
});
