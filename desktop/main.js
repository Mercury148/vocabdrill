/*
 * VocabDrill – Desktop-Programm für den Rechner der Lehrkraft (Electron)
 * ---------------------------------------------------------------------
 * Hauptplattform: macOS (MacBook). Windows und Linux gehen mit demselben Code.
 * Startet den Server im Klassen-WLAN (server/server.js) und öffnet die Lehrkraft-Ansicht (Master-Account).
 * Daten: Dokumente/VocabDrill (~/Documents/VocabDrill am Mac). Updates fassen diesen Ordner nie an; er darf nie im
 * Programmordner liegen.
 *
 * macOS:
 *   - Fenster schließen beendet das Programm nicht (Mac-üblich): Der Server läuft weiter, die SuS können weiterlernen.
 *     Klick aufs Dock-Symbol öffnet die Konsole wieder. Beenden mit ⌘Q bzw. Menü → Beenden.
 *   - Solange VocabDrill läuft, verhindert es den Ruhezustand des Mac (sonst wäre der Server weg). Zugeklappt schläft
 *     ein MacBook trotzdem – außer mit Netzteil und externem Bildschirm.
 *   - Bearbeiten-Menü ist Pflicht, sonst gehen ⌘C/⌘V/⌘A in Eingabefeldern nicht.
 */
"use strict";
const { app, BrowserWindow, Menu, shell, dialog, powerSaveBlocker } = require("electron");
const path = require("node:path");
const { erstelleSpeicher } = require("../server/speicher.js");
const { erstelleServer } = require("../server/server.js");

const PORT = 8418;   // PedalwErgonomie nutzt 8417 – beide können gleichzeitig laufen
const MAC = process.platform === "darwin";
let fenster = null, server = null, speicher = null, wachBleiben = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => zeigeFenster());

function datenordner() {
  const ordner = path.join(app.getPath("documents"), "VocabDrill");
  // Nie im Programmordner (Updates leeren diesen). Am Mac liegt das Programm im .app-Paket unter /Applications.
  const programm = MAC ? path.resolve(app.getPath("exe"), "../../..") : path.dirname(app.getPath("exe"));
  return path.resolve(ordner).startsWith(path.resolve(programm) + path.sep) ? path.join(app.getPath("documents"), "VocabDrill Daten") : ordner;
}

function menue() {
  const vocab = [
    { label: "Datenordner öffnen", click: () => shell.openPath(speicher.ordner) },
    { label: "SuS-Ansicht im Browser testen", click: () => shell.openExternal(`http://127.0.0.1:${PORT}/`) },
    { type: "separator" }, { role: "reload", label: "Neu laden" }, { role: "toggleDevTools", label: "Entwicklerwerkzeuge" }
  ];
  const bearbeiten = { label: "Bearbeiten", submenu: [
    { role: "undo", label: "Widerrufen" }, { role: "redo", label: "Wiederholen" }, { type: "separator" },
    { role: "cut", label: "Ausschneiden" }, { role: "copy", label: "Kopieren" }, { role: "paste", label: "Einsetzen" },
    { role: "selectAll", label: "Alles auswählen" }] };
  const vorlage = MAC
    ? [{ label: app.name, submenu: [{ role: "about", label: "Über VocabDrill" }, { type: "separator" }, ...vocab, { type: "separator" },
        { role: "hide", label: "VocabDrill ausblenden" }, { role: "hideOthers", label: "Andere ausblenden" }, { role: "unhide", label: "Alle einblenden" },
        { type: "separator" }, { role: "quit", label: "VocabDrill beenden (SuS werden getrennt)" }] },
      bearbeiten,
      { label: "Fenster", submenu: [{ role: "minimize", label: "Im Dock ablegen" }, { role: "zoom", label: "Zoomen" },
        { role: "togglefullscreen", label: "Vollbild" }, { role: "close", label: "Fenster schließen" }] }]
    : [{ label: "VocabDrill", submenu: [...vocab, { type: "separator" }, { role: "quit", label: "Beenden" }] }, bearbeiten];
  Menu.setApplicationMenu(Menu.buildFromTemplate(vorlage));
}

function zeigeFenster() {
  if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.show(); fenster.focus(); return; }
  fenster = new BrowserWindow({ width: 1280, height: 860, minWidth: 900, minHeight: 600, backgroundColor: "#161b17",
    title: "VocabDrill – Lehrkraft", icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: !MAC,
    webPreferences: { contextIsolation: true, sandbox: true } });
  // Links aus der Seite (z. B. Export) nicht im Programmfenster öffnen
  fenster.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(`http://127.0.0.1:${PORT}/`)) shell.openExternal(url); return { action: "deny" }; });
  fenster.on("closed", () => { fenster = null; });
  fenster.loadURL(server.lehrkraftUrl());
}

app.whenReady().then(async () => {
  speicher = erstelleSpeicher(datenordner());
  server = erstelleServer({ speicher, port: PORT, wurzel: path.join(__dirname, "..") });
  const ok = await server.starte();
  if (!ok) { dialog.showErrorBox("VocabDrill", `Der Server konnte nicht starten:\n${server.fehler()}`); app.quit(); return; }
  // Rechner nicht schlafen legen, solange die SuS darauf zugreifen (Bildschirm darf aus)
  wachBleiben = powerSaveBlocker.start("prevent-app-suspension");
  menue();
  zeigeFenster();
});

app.on("activate", () => { if (server) zeigeFenster(); });   // Klick aufs Dock-Symbol
app.on("window-all-closed", () => { if (!MAC) app.quit(); });
app.on("before-quit", () => {
  if (wachBleiben !== null && powerSaveBlocker.isStarted(wachBleiben)) powerSaveBlocker.stop(wachBleiben);
  if (server) server.stoppe();
});
