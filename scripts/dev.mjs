/**
 * `npm run dev` : l'API et l'interface ensemble, dans un seul terminal.
 *
 *   api  node --watch server/index.mjs   redemarre a chaque modification de server/ ou shared/
 *   web  vite                            rechargement a chaud, proxy /api -> api
 *
 * Zero dependance (pas de concurrently) : deux processus, sorties prefixees, et si
 * l'un tombe l'autre est arrete — un dev a moitie lance ment plus qu'il n'aide.
 * Ctrl-C arrete les deux ; l'API termine l'ecriture en cours sur SIGTERM avant de sortir.
 * Le `.env` de la racine est lu par l'API (server/index.mjs) et par Vite (vite.config.ts).
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const ROOT = dirname(import.meta.dirname);
const require = createRequire(import.meta.url);
const VITE = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
const tasks = [
  { name: 'api', color: 36, args: ['--watch', '--watch-preserve-output', 'server/index.mjs'] },
  { name: 'web', color: 35, args: [VITE] },
];

const tty = process.stdout.isTTY;
/** @param {{ name: string, color: number }} t */
const tag = (t) => (tty ? `\u001B[${t.color}m[${t.name}]\u001B[0m ` : `[${t.name}] `);

/**
 * Recopie un flux ligne a ligne, chaque ligne prefixee par le nom du processus.
 * @param {import('node:stream').Readable} stream
 * @param {NodeJS.WriteStream} out
 * @param {string} prefix
 */
function pipe(stream, out, prefix) {
  let rest = '';
  stream.on('data', (/** @type {Buffer} */ chunk) => {
    const lines = (rest + chunk.toString()).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) out.write(`${prefix + line}\n`);
  });
  stream.on('end', () => {
    if (rest) out.write(`${prefix + rest}\n`);
  });
}

let stopping = false;
const children = tasks.map((task) => {
  const child = spawn(process.execPath, task.args, {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    // Groupe de processus a part : Ctrl-C n'atteint que ce script, qui envoie un seul
    // SIGTERM a chacun (un double signal fait planter l'observateur de `node --watch`).
    detached: true,
    env: { ...process.env, FORCE_COLOR: tty ? '1' : '0' },
  });
  pipe(child.stdout, process.stdout, tag(task));
  pipe(child.stderr, process.stderr, tag(task));
  child.on('exit', (code, signal) => {
    if (!stopping) {
      process.stderr.write(`${tag(task)}arrete (${signal ?? code}) : arret de l'autre processus\n`);
      // Meme un code 0 est un echec ici : l'autre moitie ne sert plus a rien.
      stop(code === null || code === 0 ? 1 : code);
    }
  });
  return child;
});

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  const alive = children.filter((c) => c.exitCode === null && c.signalCode === null);
  void exitAfter(alive, code);
  // Filet de securite : un processus qui ne repond plus ne bloque pas le terminal.
  setTimeout(() => process.exit(code), 5000).unref();
}

/**
 * Envoie un seul SIGTERM a chaque processus encore vivant, et sort quand tous sont partis.
 * @param {import('node:child_process').ChildProcess[]} alive
 * @param {number} code
 */
async function exitAfter(alive, code) {
  await Promise.all(
    alive.map(async (child) => {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill('SIGTERM');
      });
    }),
  );
  process.exit(code);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
