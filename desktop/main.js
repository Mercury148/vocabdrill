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
 *
 * Updates (wie bei PedalwErgonomie): 3 Sekunden nach dem Start wird im GitHub-Release dieses Repos nach einer neueren
 * Version gesucht. Windows (Installer): wird im Hintergrund geladen und beim Beenden installiert, „Jetzt neu starten“
 * in der Fußleiste installiert sofort. macOS (ohne Apple-Signatur) und die portable .exe können sich nicht selbst
 * ersetzen → Hinweis mit Download-Seite. Menü „Nach Updates suchen“ und Button in der Fußleiste der Konsole.
 * Der Datenordner (Dokumente/VocabDrill) bleibt bei Updates unberührt.
 */
"use strict";
const { app, BrowserWindow, Menu, shell, dialog, powerSaveBlocker, ipcMain, net } = require("electron");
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

/* ---------- Updates ---------- */
const REPO = "Mercury148/vocabdrill";   // öffentlich: Update-Suche und Download gehen ohne Anmeldung
const RELEASES = `https://github.com/${REPO}/releases/latest`;
const PORTABEL = !!process.env.PORTABLE_EXECUTABLE_DIR;
// macOS: ohne Apple-Signatur kann sich das Programm nicht selbst ersetzen → wie portabel nur Hinweis mit Download-Seite
const NUR_HINWEIS = PORTABEL || MAC;
let updater = null, bereit = null, letzterStatus = null, sofortInstallieren = false;

ipcMain.on("vd-info", e => { e.returnValue = { version: app.getVersion(), portabel: PORTABEL, mac: MAC }; });
// Status für die Fußleiste: suche | aktuell | laedt (prozent) | bereit | verfuegbar | installiert | fehler | offline | nurInstalliert
function meldeStatus(d) {
  letzterStatus = d;
  if (fenster && !fenster.isDestroyed()) fenster.webContents.send("vd-update", d);
}
ipcMain.on("vd-update-installieren", () => { if (bereit && updater) updater.quitAndInstall(false, true); });
ipcMain.on("vd-update-seite", () => shell.openExternal(RELEASES));
// Fußleiste „Nach Update suchen“: ein gefundenes Update wird geladen und sofort installiert (Neustart)
ipcMain.on("vd-update-suchen", () => sucheUndInstalliere());
async function sucheUndInstalliere() {
  if (!app.isPackaged) return meldeStatus({ status: "nurInstalliert" });
  if (NUR_HINWEIS) return pruefeHinweis(true);
  if (bereit) return installiereJetzt();
  sofortInstallieren = true;
  meldeStatus({ status: "suche" });
  try {
    const r = await updater.checkForUpdates();
    if (!(r && r.isUpdateAvailable)) { sofortInstallieren = false; meldeStatus({ status: "aktuell" }); }
  } catch { sofortInstallieren = false; meldeStatus({ status: "offline", manuell: true }); }
}
function installiereJetzt() {
  meldeStatus({ status: "installiert", version: bereit && bereit.version });
  setTimeout(() => updater.quitAndInstall(false, true), 800);   // kurz zeigen, dann beenden und installieren
}
// Versionsvergleich: 0.3.1 > 0.3.0
function neuer(a, b) {
  const teile = v => (/^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v).trim()) || []).slice(1).map(x => +x || 0);
  const x = teile(a), y = teile(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
async function neuesteVersion() {
  const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`GitHub antwortet mit ${r.status}`);
  return (await r.json()).tag_name.replace(/^v/, "");
}
// Mac und portable Version: nur Hinweis mit Link zur Download-Seite
async function pruefeHinweis(manuell) {
  meldeStatus({ status: "suche" });
  try {
    const v = await neuesteVersion();
    if (neuer(v, app.getVersion())) {
      meldeStatus({ status: "verfuegbar", version: v });
      const { response } = await dialog.showMessageBox(fenster, {
        type: "info", title: "Update verfügbar", buttons: ["Download-Seite öffnen", "Später"], defaultId: 0, cancelId: 1,
        message: `VocabDrill ${v} ist verfügbar (installiert: ${app.getVersion()}).`,
        detail: MAC
          ? "Unter macOS aktualisiert sich das Programm nicht selbst. Lade die neue .dmg-Datei herunter und ziehe VocabDrill erneut in „Programme“. Die Daten im Ordner „Dokumente/VocabDrill“ bleiben erhalten."
          : "Die portable Version aktualisiert sich nicht selbst. Lade die neue Datei herunter und ersetze die alte. Die Daten im Ordner „Dokumente\\VocabDrill“ bleiben erhalten."
      });
      if (response === 0) shell.openExternal(RELEASES);
    } else { meldeStatus({ status: "aktuell" }); if (manuell) keinUpdate(); }
  } catch (e) { meldeStatus({ status: "offline", manuell }); if (manuell) updateFehler(e); }
}
function keinUpdate() {
  dialog.showMessageBox(fenster, { type: "info", title: "Keine Updates", message: `VocabDrill ${app.getVersion()} ist aktuell.` });
}
function updateFehler(e) {
  dialog.showMessageBox(fenster, { type: "warning", title: "Update-Suche", message: "Es konnte nicht nach Updates gesucht werden.",
    detail: "Besteht eine Internetverbindung? (Im Schul-WLAN ist GitHub manchmal gesperrt – die SuS-Verbindung betrifft das nicht.)\n\n" + (e && e.message || e) });
}
function richteUpdaterEin() {
  if (!app.isPackaged || NUR_HINWEIS) return;
  ({ autoUpdater: updater } = require("electron-updater"));
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  let neueVersion = null;
  updater.on("checking-for-update", () => meldeStatus({ status: "suche" }));
  updater.on("update-not-available", () => meldeStatus({ status: "aktuell" }));
  updater.on("update-available", info => { neueVersion = info.version; meldeStatus({ status: "laedt", version: info.version, prozent: 0 }); });
  updater.on("download-progress", p => {
    if (fenster) fenster.setProgressBar(p.percent / 100);
    meldeStatus({ status: "laedt", version: neueVersion, prozent: p.percent, geladen: p.transferred, gesamt: p.total });
  });
  updater.on("update-downloaded", info => {
    bereit = info; if (fenster) fenster.setProgressBar(-1);
    if (sofortInstallieren) return installiereJetzt();
    meldeStatus({ status: "bereit", version: info.version });
    frageNeustart();
  });
  updater.on("error", () => {
    if (fenster) fenster.setProgressBar(-1);
    const manuell = sofortInstallieren; sofortInstallieren = false;
    meldeStatus({ status: letzterStatus && letzterStatus.status === "laedt" ? "fehler" : "offline", manuell });
  });
}
async function frageNeustart() {
  const { response } = await dialog.showMessageBox(fenster, {
    type: "info", title: "Update bereit", buttons: ["Jetzt neu starten", "Später"], defaultId: 0, cancelId: 1,
    message: `VocabDrill ${bereit.version} wurde heruntergeladen.`,
    detail: "Beim Neustart sind die SuS kurz getrennt (ihre Daten bleiben). Bei „Später“ wird das Update beim nächsten Beenden installiert."
  });
  if (response === 0) setImmediate(() => updater.quitAndInstall(false, true));
}
async function sucheUpdates(manuell = false) {
  if (!app.isPackaged) { if (manuell) dialog.showMessageBox(fenster, { type: "info", title: "Updates", message: "Updates gibt es nur in der installierten Version." }); return; }
  if (NUR_HINWEIS) return pruefeHinweis(manuell);
  if (bereit) { if (manuell) frageNeustart(); return; }
  try {
    const r = await updater.checkForUpdates();
    if (manuell && !(r && r.isUpdateAvailable)) keinUpdate();
    else if (manuell) dialog.showMessageBox(fenster, { type: "info", title: "Update", message: `Version ${r.updateInfo.version} wird im Hintergrund heruntergeladen.` });
  } catch (e) { if (manuell) updateFehler(e); }   // offline beim Start: still ignorieren
}

function menue() {
  const vocab = [
    { label: "Datenordner öffnen", click: () => shell.openPath(speicher.ordner) },
    { label: "SuS-Ansicht im Browser testen", click: () => shell.openExternal(`http://127.0.0.1:${PORT}/`) },
    { type: "separator" },
    { label: "Nach Updates suchen", click: () => sucheUpdates(true) },
    { label: "Alle Versionen ansehen", click: () => shell.openExternal(`https://github.com/${REPO}/releases`) },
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
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") } });
  // nach Neuladen den letzten Update-Stand wieder in die Fußleiste geben
  fenster.webContents.on("did-finish-load", () => { if (letzterStatus) fenster.webContents.send("vd-update", letzterStatus); });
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
  richteUpdaterEin();
  zeigeFenster();
  fenster.webContents.once("did-finish-load", () => setTimeout(() => sucheUpdates(false), 3000));
});

app.on("activate", () => { if (server) zeigeFenster(); });   // Klick aufs Dock-Symbol
app.on("window-all-closed", () => { if (!MAC) app.quit(); });
app.on("before-quit", () => {
  if (wachBleiben !== null && powerSaveBlocker.isStarted(wachBleiben)) powerSaveBlocker.stop(wachBleiben);
  if (server) server.stoppe();
});
