/*
 * VocabDrill ohne Desktop-Programm starten (Entwicklung, Test, oder ein Rechner ohne Electron):
 *   node server/start.js [--daten <ordner>] [--port <port>]
 * Gibt die Adressen für die SuS, die aktuelle Klassen-PIN und den Link zur Lehrkraft-Ansicht aus.
 */
"use strict";
const path = require("node:path");
const os = require("node:os");
const { erstelleSpeicher } = require("./speicher.js");
const { erstelleServer } = require("./server.js");

const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const ordner = arg("--daten") || process.env.VD_DATEN || path.join(os.homedir(), "Documents", "VocabDrill");
const port = +(arg("--port") || process.env.VD_PORT || 8418);

const speicher = erstelleSpeicher(ordner);
const server = erstelleServer({ speicher, port, wurzel: path.join(__dirname, "..") });
server.starte().then(ok => {
  if (!ok) { console.error(server.fehler()); process.exit(1); }
  console.log(`\nVocabDrill läuft.\n  SuS öffnen:   ${server.adressen().join("  ") || "(keine Netzwerkverbindung)"}`);
  console.log(`  Klassen-PIN:  ${speicher.daten.raum.pin}  (wechselt alle 24 Stunden)`);
  console.log(`  Lehrkraft:    ${server.lehrkraftUrl()}\n  Daten:        ${ordner}\n`);
});
const ende = () => { server.stoppe(); process.exit(0); };
process.on("SIGINT", ende); process.on("SIGTERM", ende);
