/*
 * VocabDrill – Desktop-Programm für den PC der Lehrkraft (Electron)
 * ----------------------------------------------------------------
 * Startet den Server im Klassen-WLAN (server/server.js) und öffnet die Lehrkraft-Ansicht (Master-Account).
 * Solange dieses Fenster offen ist, können die SuS lernen. Daten: Dokumente\VocabDrill (Installer und Updates
 * fassen diesen Ordner nie an; er darf nie im Programmordner liegen).
 */
"use strict";
const { app, BrowserWindow, Menu, shell, dialog } = require("electron");
const path = require("node:path");
const { erstelleSpeicher } = require("../server/speicher.js");
const { erstelleServer } = require("../server/server.js");

const PORT = 8418;   // PedalwErgonomie nutzt 8417 – beide können gleichzeitig laufen
let fenster = null, server = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });

function datenordner() {
  const ordner = path.join(app.getPath("documents"), "VocabDrill");
  // Nie im Programmordner (Updates leeren diesen)
  const programm = path.dirname(app.getPath("exe"));
  return path.resolve(ordner).startsWith(path.resolve(programm) + path.sep) ? path.join(app.getPath("documents"), "VocabDrill Daten") : ordner;
}

app.whenReady().then(async () => {
  const speicher = erstelleSpeicher(datenordner());
  server = erstelleServer({ speicher, port: PORT, wurzel: path.join(__dirname, "..") });
  const ok = await server.starte();
  if (!ok) { dialog.showErrorBox("VocabDrill", `Der Server konnte nicht starten:\n${server.fehler()}`); app.quit(); return; }

  fenster = new BrowserWindow({ width: 1280, height: 860, minWidth: 900, minHeight: 600, backgroundColor: "#161b17",
    title: "VocabDrill – Lehrkraft", icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true } });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "VocabDrill", submenu: [
      { label: "Datenordner öffnen", click: () => shell.openPath(speicher.ordner) },
      { label: "SuS-Ansicht im Browser testen", click: () => shell.openExternal(`http://127.0.0.1:${PORT}/`) },
      { type: "separator" }, { role: "reload", label: "Neu laden" }, { role: "toggleDevTools", label: "Entwicklerwerkzeuge" },
      { type: "separator" }, { role: "quit", label: "Beenden" }] }
  ]));
  // Links aus der Seite (z. B. Export) nicht im Programmfenster öffnen
  fenster.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(`http://127.0.0.1:${PORT}/`)) shell.openExternal(url); return { action: "deny" }; });
  fenster.loadURL(server.lehrkraftUrl());
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => { if (server) server.stoppe(); });
