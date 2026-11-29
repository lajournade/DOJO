/**
 * Serveur DOJO : sert l'application compilee et expose une petite API JSON.
 * Zero dependance — node:http suffit, et l'application survivra sans maintenance.
 * Les routes sont dans `app.mjs` ; ici, seulement le port, le fichier et les signaux.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { createStore } from './store.mjs';
import { createApp } from './app.mjs';

// `.env` a la racine du depot (dev, systemd), s'il existe : il ne remplace jamais une
// variable deja posee par l'environnement (Docker, ligne de commande).
const ENV_FILE = new URL('../.env', import.meta.url);
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.PORT ?? 5180);
const HOST = process.env.HOST ?? '0.0.0.0';
const BACKUP_EVERY_MS = 6 * 60 * 60 * 1000;

const store = createStore({ file: process.env.DOJO_DATA });
await store.load();
await store.backup();
// Une sauvegarde datee par jour tant que le serveur tourne.
/** La sauvegarde du jour ; un echec se journalise, il n'arrete pas le serveur. */
async function dailyBackup() {
  try {
    await store.backup();
  } catch (err) {
    console.error('[dojo] echec de la sauvegarde quotidienne', err);
  }
}
setInterval(() => void dailyBackup(), BACKUP_EVERY_MS).unref();

const handler = createApp({ store });
// Le handler rattrape lui-meme toutes ses erreurs : sa promesse n'a rien a signaler.
const server = createServer((req, res) => void handler(req, res));
server.listen(PORT, HOST, () => {
  console.log(`[dojo] pret sur http://${HOST}:${PORT}`);
});

// Chaque salve est ecrite avant d'etre confirmee : a l'arret, il suffit de laisser
// finir l'ecriture en cours et les requetes engagees.
let stopping = false;

/** Ferme le port, laisse finir l'ecriture en cours, puis sort. */
function stop() {
  if (stopping) return;
  stopping = true;
  server.close(() => void exitWhenIdle());
  server.closeIdleConnections();
  // Filet : une connexion qui ne se termine pas ne retient pas l'arret (Compose tue a 15 s).
  setTimeout(() => {
    console.error('[dojo] arret force : des requetes ne se terminaient pas');
    process.exit(1);
  }, 10_000).unref();
}

async function exitWhenIdle() {
  await store.idle();
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
