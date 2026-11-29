/**
 * L'API et le service des fichiers, sans le port : `createApp` rend le handler
 * que `index.mjs` branche sur node:http et que les tests branchent sur un port libre.
 *
 *   GET  /api/state       etat complet
 *   POST /api/ops         salve d'operations, idempotente ({ opId, type, payload })
 *   GET  /api/export.csv  journal au format de l'onglet Suivit 2
 *   GET  /api/health      sonde de supervision (healthcheck Docker, Vigie)
 *
 * Codes de `POST /api/ops`, que le client distingue (`src/store/sync.ts`) :
 *   200  salve appliquee et ecrite sur le disque — le telephone peut l'oublier
 *   400  corps illisible (JSON invalide, pas un tableau)
 *   413  corps trop volumineux
 *   422  une operation est refusee ({ error, opId }) : rien de la salve n'est applique
 *   500  echec d'ecriture : rien n'est applique, le telephone renverra
 *
 * @import { IncomingMessage, ServerResponse } from 'node:http'
 * @import { AppState, Op } from '../src/types'
 * @import { Store } from './store.mjs'
 */
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname, sep } from 'node:path';
import { RejectedOpError, applyBatch } from '../shared/ops.mjs';

const ROOT = dirname(import.meta.dirname);
const MAX_BODY = 4 * 1024 * 1024;

/** @type {Record<string, string>} */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

/** Une erreur de la requete elle-meme : elle part avec son code, sans trace au journal. */
class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message
   */
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/**
 * @param {ServerResponse} res
 * @param {number} code
 * @param {unknown} body
 */
const json = (res, code, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
};

/**
 * @param {IncomingMessage} req
 * @returns {Promise<string>}
 */
async function readBody(req) {
  /** @type {string} */
  const body = await new Promise((resolve, reject) => {
    let size = 0;
    /** @type {Buffer[]} */
    const chunks = [];
    req.on('data', (/** @type {Buffer} */ chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'corps trop volumineux'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
  return body;
}

/**
 * La salve d'operations d'une requete. Le contenu de chaque operation n'est pas
 * verifie ici : un handler qui le trouve mal forme leve, et la salve est refusee (422).
 * @param {IncomingMessage} req
 * @returns {Promise<Op[]>}
 */
async function readOps(req) {
  /** @type {unknown} */
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'json invalide');
  }
  if (!Array.isArray(body)) throw new HttpError(400, 'tableau attendu');
  // Chaque operation est verifiee par son handler, au moment de l'appliquer.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
  return /** @type {Op[]} */ (body);
}

/**
 * Une cellule du CSV : decimales a la francaise, guillemets quand il le faut.
 * @param {string | number | null | undefined} value
 */
function cell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).replaceAll('.', ',');
  return /[;"\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * `2026-09-11` → `11/09/2026`, la date du tableur d'origine.
 * @param {string} iso
 */
function frDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Journal au format de l'onglet d'origine : separateur ';' et date FR, pour un
 * retour direct au tableur. Sans `userId`, tout le monde y passe — la colonne
 * Utilisateur permet alors de trier au tableur.
 * @param {Pick<AppState, 'users' | 'exercises' | 'logs'>} state
 * @param {string | null} userId
 */
export function toCsv(state, userId) {
  const header = [
    'Utilisateur',
    'Programme',
    'Date',
    'Exercice',
    'Série',
    'Répétitions',
    'Durée (s)',
    'Charge (kg)',
    'RIR',
  ];
  /** @param {string} id */
  const nameOf = (id) => state.users.find((u) => u.id === id)?.name ?? id;
  const timed = new Set(state.exercises.filter((x) => x.tracking === 'duration').map((x) => x.id));
  const lines = [header.join(';')];
  for (const log of state.logs) {
    if (!log.endedAt || (userId && log.userId !== userId)) continue;
    for (const e of log.entries) {
      // Les anciennes series chronometrees rangeaient la duree dans `reps`.
      const seconds = e.seconds ?? (timed.has(e.exerciseId) ? e.reps : null);
      lines.push(
        [
          nameOf(log.userId),
          log.programCode,
          frDate(log.date),
          e.exerciseName,
          e.setIndex,
          e.reps,
          seconds,
          e.weight,
          e.rir,
        ]
          .map((value) => cell(value))
          .join(';'),
      );
    }
  }
  // BOM : sans lui, Excel et LibreOffice lisent l'UTF-8 de travers.
  return `﻿${lines.join('\r\n')}\r\n`;
}

/**
 * @param {object} options
 * @param {Store} options.store  charge au prealable
 * @param {string} [options.dist]  le dossier de l'application compilee
 */
export function createApp({ store, dist = join(ROOT, 'dist') }) {
  const assets = join(dist, 'assets') + sep;

  /**
   * @param {IncomingMessage} req
   * @param {ServerResponse} res
   * @param {string} pathname
   */
  async function serveStatic(req, res, pathname) {
    /** @type {string} */
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      throw new HttpError(400, 'chemin invalide');
    }
    // `normalize` resout les `..` d'un chemin absolu sans jamais remonter au-dessus de `/`.
    let file = join(dist, normalize(decoded));
    const found = await stat(file).catch(() => null);
    if (found?.isDirectory()) file = join(file, 'index.html');
    else if (!found) {
      // Un asset absent est une vraie erreur : lui servir l'index, cache un an, casserait
      // l'application jusqu'a la prochaine purge du navigateur.
      if (file.startsWith(assets)) return json(res, 404, { error: 'fichier introuvable' });
      // Routes de l'application : tout ce qui n'est pas un fichier retombe sur l'index.
      file = join(dist, 'index.html');
    }
    /** @type {Buffer} */
    let body;
    try {
      body = await readFile(file);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Application non compilee : lancez `npm run build`.\n');
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      // Les assets sont nommes par leur empreinte ; le reste se revalide a chaque fois.
      'cache-control': file.startsWith(assets) ? 'public, max-age=31536000, immutable' : 'no-cache',
      'content-length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  /**
   * @param {IncomingMessage} req
   * @param {ServerResponse} res
   */
  return async function handler(req, res) {
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost');
    try {
      if (pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
        // Repond 200 seulement si l'etat est charge : un serveur qui ecoute sans
        // store ne sait rien enregistrer, la sonde doit le dire (503).
        /** @type {number} */
        let rev;
        try {
          ({ rev } = store.get());
        } catch {
          return json(res, 503, { status: 'indisponible' });
        }
        return json(res, 200, { status: 'ok', rev, uptime: Math.round(process.uptime()) });
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        return json(res, 200, store.get());
      }

      if (pathname === '/api/ops' && req.method === 'POST') {
        const ops = await readOps(req);
        // Sur une copie, ecrite avant d'etre servie : la reponse 200 vaut accuse d'ecriture.
        const applied = await store.update((draft) => applyBatch(draft, ops));
        return json(res, 200, { rev: store.get().rev, applied });
      }

      if (pathname === '/api/export.csv' && req.method === 'GET') {
        const body = Buffer.from(toCsv(store.get(), searchParams.get('user')), 'utf8');
        res.writeHead(200, {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="dojo-${new Date().toISOString().slice(0, 10)}.csv"`,
          'content-length': body.length,
        });
        return res.end(body);
      }

      if (pathname.startsWith('/api/')) return json(res, 404, { error: 'route inconnue' });
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return json(res, 405, { error: 'methode refusee' });
      }
      return await serveStatic(req, res, pathname);
    } catch (err) {
      if (err instanceof HttpError) return json(res, err.status, { error: err.message });
      if (err instanceof RejectedOpError) {
        console.error('[dojo] salve refusee', err.opId, err.cause);
        return json(res, 422, { error: err.message, opId: err.opId });
      }
      console.error('[dojo]', err);
      return json(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  };
}
