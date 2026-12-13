import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createServer, request } from 'node:http';
import type { Server } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp, toCsv } from '../../server/app.mjs';
import { createStore } from '../../server/store.mjs';
import { etat, joueur, journal, serie } from '../support/fabrique';

let dossier: string;
let fichier: string;
let base: string;
let serveur: Server;

const P3 = new URL('../../scripts/p3-full-body.ops.json', import.meta.url);

describe('le serveur HTTP', () => {
  beforeAll(async () => {
    dossier = await mkdtemp(join(tmpdir(), 'dojo-app-'));
    fichier = join(dossier, 'sport.json');
    const logs = [
      journal({
        date: '2026-09-11',
        series: [
          serie('squat-barre', 1, 60, 8),
          serie('squat-barre', 2, 102.5, 8, 2),
          serie('dips', 1, null, null),
        ],
      }),
      journal({
        date: '2026-09-12',
        user: 'u-2',
        programCode: 'P1-B',
        series: [{ ...serie('traction', 1, 0, 10, 1), exerciseName: 'Traction; "lestée"' }],
      }),
    ];
    await writeFile(
      fichier,
      JSON.stringify(etat({ users: [joueur(), joueur({ id: 'u-2', name: 'Lisa' })], logs })),
    );
    const store = createStore({ file: fichier, log: () => {} });
    await store.load();
    const handler = createApp({ store, dist: join(dossier, 'dist') });
    serveur = createServer((req, res) => void handler(req, res));
    await new Promise<void>((ok) => {
      serveur.listen(0, '127.0.0.1', ok);
    });
    base = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((ok) => {
      serveur.close(() => ok());
    });
    await rm(dossier, { recursive: true, force: true });
  });

  /** Le statut de la reponse ; une connexion coupee par le serveur compte pour un 413. */
  async function statutOuCoupure(reponse: Promise<Response>) {
    try {
      return (await reponse).status;
    } catch {
      return 413;
    }
  }

  /** Une requete telle quelle, sans que `fetch` ne normalise le chemin. */
  function brut(url: string) {
    return new Promise<{ status: number | undefined; body: string }>((ok, ko) => {
      const req = request(url, (r) => {
        let body = '';
        r.on('data', (c: Buffer) => {
          body += c.toString();
        });
        r.on('end', () => ok({ status: r.statusCode, body }));
      });
      req.on('error', ko);
      req.end();
    });
  }

  const post = (chemin: string, corps: string) =>
    fetch(base + chemin, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: corps,
    });

  describe("l'API", () => {
    it("GET /api/state rend l'etat complet, sans cache", async () => {
      const res = await fetch(`${base}/api/state`);
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const state = await res.json();
      expect(state.users.map((u: { name: string }) => u.name)).toStrictEqual(['Ludo', 'Lisa']);
      expect(state.exercises).toContainEqual({
        id: 'squat-barre',
        name: 'Squat barre',
        primary: ['quadriceps', 'fessiers'],
        secondary: ['adducteurs', 'lombaires'],
      });
    });

    it('POST /api/ops applique une salve, la persiste, et ignore son rejeu', async () => {
      const ops = await readFile(P3, 'utf8');
      const avant = (await stat(fichier)).mtimeMs;
      const premiere = await (await post('/api/ops', ops)).json();
      expect(premiere).toStrictEqual({ rev: 4, applied: 4 });
      const disque = JSON.parse(await readFile(fichier, 'utf8'));
      expect(disque.programs.map((p: { code: string }) => p.code)).toStrictEqual(['P1', 'P3']);
      expect(disque.rev).toBe(4);
      expect(disque.exercises).toStrictEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'curl-biceps-a-la-poulie-basse',
            primary: ['biceps'],
          }),
          expect.objectContaining({
            id: 'souleve-de-terre-jambes-tendues',
            primary: ['ischios', 'fessiers'],
            secondary: ['lombaires'],
          }),
          expect.objectContaining({
            id: 'cable-triceps-pushdown',
            primary: ['triceps'],
          }),
        ]),
      );

      const apres = (await stat(fichier)).mtimeMs;
      expect(apres).toBeGreaterThanOrEqual(avant);
      const seconde = await (await post('/api/ops', ops)).json();
      expect(seconde).toStrictEqual({ rev: 4, applied: 0 });
      // Rien d'applique : rien de reecrit.
      expect((await stat(fichier)).mtimeMs).toBe(apres);
    });

    it("refuse ce qui n'est pas un tableau, et un JSON casse, en 400", async () => {
      const objet = await post('/api/ops', '{"opId":"x"}');
      expect(objet.status).toBe(400);
      expect(await objet.json()).toStrictEqual({ error: 'tableau attendu' });

      const casse = await post('/api/ops', '[oops');
      expect(casse.status).toBe(400);
      expect(await casse.json()).toStrictEqual({ error: 'json invalide' });
    });

    it('refuse en 422 une salve dont une operation echoue, sans rien en appliquer', async () => {
      const avant = await (await fetch(`${base}/api/state`)).json();
      const erreur = console.error;
      console.error = () => {};
      try {
        const res = await post(
          '/api/ops',
          JSON.stringify([
            {
              opId: 'ok-1',
              type: 'exercise.upsert',
              payload: { exercise: { id: 'x', name: 'X' } },
            },
            { opId: 'z', type: 'boum', payload: {} },
          ]),
        );
        expect(res.status).toBe(422);
        expect(await res.json()).toStrictEqual({
          error: 'operation boum refusee : operation inconnue : boum',
          opId: 'z',
        });
      } finally {
        console.error = erreur;
      }
      // Ni en memoire ni sur le disque : la premiere operation de la salve n'a pas compte.
      const apres = await (await fetch(`${base}/api/state`)).json();
      expect(apres).toStrictEqual(avant);
      expect(JSON.parse(await readFile(fichier, 'utf8')).appliedOps).not.toContain('ok-1');
    });

    it('coupe un corps trop volumineux en 413', async () => {
      const gros = `[${'"x",'.repeat(1_100_000)}"x"]`;
      // Selon le moment ou la connexion tombe, la requete echoue ou recoit le 413.
      expect(await statutOuCoupure(post('/api/ops', gros))).toBe(413);
    });

    it('refuse un chemin mal encode en 400', async () => {
      const res = await fetch(`${base}/%E0%A4%A`);
      expect(res.status).toBe(400);
      expect(await res.json()).toStrictEqual({ error: 'chemin invalide' });
    });

    it('exporte le journal en CSV au format du tableur, pour tous ou pour un joueur', async () => {
      const res = await fetch(`${base}/api/export.csv`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8');
      expect(res.headers.get('content-disposition')).toMatch(
        /^attachment; filename="dojo-\d{4}-\d{2}-\d{2}\.csv"$/u,
      );
      // `text()` avale le BOM : on le verifie sur les octets.
      const octets = Buffer.from(await res.arrayBuffer());
      expect([...octets.subarray(0, 3)]).toStrictEqual([0xef, 0xbb, 0xbf]);
      const lignes = octets.toString('utf8').slice(1).split('\r\n');
      expect(lignes[0]).toBe(
        'Utilisateur;Programme;Date;Exercice;Série;Répétitions;Durée (s);Charge (kg);RIR',
      );
      expect(lignes[1]).toBe('Ludo;P1-A;11/09/2026;Squat barre;1;8;;60;');
      expect(lignes[2]).toBe('Ludo;P1-A;11/09/2026;Squat barre;2;8;;102,5;2');
      expect(lignes[3]).toBe('Ludo;P1-A;11/09/2026;Dips;1;;;;');
      expect(lignes[4]).toBe('Lisa;P1-B;12/09/2026;"Traction; ""lestée""";1;10;;0;1');
      expect(lignes.at(-1)).toBe('');

      const lisa = await (await fetch(`${base}/api/export.csv?user=u-2`)).text();
      expect(lisa.split('\r\n').filter(Boolean)).toHaveLength(2);
    });

    it('nomme un joueur disparu par son identifiant', () => {
      const csv = toCsv(
        {
          users: [],
          exercises: [],
          logs: [journal({ date: '2026-01-02', user: 'u-x', series: [serie('dips', 1, 0, 5)] })],
        },
        null,
      );
      expect(csv).toContain('u-x;P1-A;02/01/2026;Dips;1;5;;0;');
    });

    it('exporte la duree des exercices chronometres, y compris celle des anciennes series', () => {
      const csv = toCsv(
        {
          users: [joueur()],
          exercises: [{ id: 'gainage', name: 'Gainage', tracking: 'duration' }],
          logs: [
            journal({
              date: '2026-01-02',
              series: [
                // Les anciennes series chronometrees rangeaient la duree dans `reps`.
                { ...serie('gainage', 1, null, 45), exerciseName: 'Gainage' },
                { ...serie('gainage', 2, null, null), exerciseName: 'Gainage', seconds: 60 },
              ],
            }),
          ],
        },
        null,
      );
      expect(csv).toContain('Ludo;P1-A;02/01/2026;Gainage;1;45;45;;');
      expect(csv).toContain('Ludo;P1-A;02/01/2026;Gainage;2;;60;;');
    });

    it("repond 404 aux routes inconnues de l'API et 405 aux methodes hors GET/HEAD", async () => {
      const inconnue = await fetch(`${base}/api/rien`);
      expect(inconnue.status).toBe(404);
      expect(await inconnue.json()).toStrictEqual({ error: 'route inconnue' });
      const suppression = await fetch(`${base}/history`, { method: 'DELETE' });
      expect(suppression.status).toBe(405);
    });

    it('GET /api/health repond ok avec la revision, sans cache, et HEAD aussi', async () => {
      const res = await fetch(`${base}/api/health`);
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      const corps = await res.json();
      expect(corps).toStrictEqual({
        status: 'ok',
        rev: expect.any(Number),
        uptime: expect.any(Number),
      });
      expect((await fetch(`${base}/api/health`, { method: 'HEAD' })).status).toBe(200);
    });
  });

  describe("l'application compilee", () => {
    it("dit de compiler tant que dist/ n'existe pas", async () => {
      const res = await fetch(`${base}/`);
      expect(res.status).toBe(404);
      expect(await res.text()).toContain('npm run build');
    });

    it('sert les fichiers, retombe sur index.html pour les routes, et fige les assets', async () => {
      const dist = join(dossier, 'dist');
      await mkdir(join(dist, 'assets'), { recursive: true });
      await writeFile(join(dist, 'index.html'), '<h1>dojo</h1>');
      await writeFile(join(dist, 'assets', 'app.js'), 'export {}');
      await writeFile(join(dist, 'icon.bin'), 'x');

      const index = await fetch(`${base}/`);
      expect(index.headers.get('content-type')).toBe('text/html; charset=utf-8');
      expect(index.headers.get('cache-control')).toBe('no-cache');
      expect(await index.text()).toBe('<h1>dojo</h1>');
      expect(await (await fetch(`${base}/history`)).text()).toBe('<h1>dojo</h1>');
      // Un asset absent n'est pas une route : 404, jamais l'index fige un an dans le cache.
      const absent = await fetch(`${base}/assets/absent.js`);
      expect(absent.status).toBe(404);
      expect(absent.headers.get('cache-control')).toBe('no-store');

      const asset = await fetch(`${base}/assets/app.js`);
      expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
      expect(asset.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
      expect((await fetch(`${base}/icon.bin`)).headers.get('content-type')).toBe(
        'application/octet-stream',
      );

      const head = await fetch(`${base}/`, { method: 'HEAD' });
      expect(head.status).toBe(200);
      expect(await head.text()).toBe('');
    });

    it('ne sort jamais de dist/', async () => {
      // Un chemin qui remonte est neutralise : il retombe sur l'index, jamais sur sport.json.
      const res = await brut(`${base}/..%2Fsport.json`);
      expect(res.status).toBe(200);
      expect(res.body).toBe('<h1>dojo</h1>');
    });
  });

  it('exclut du CSV les journaux encore ouverts', () => {
    const entry = serie('dips', 1, 20, 8);
    const state = etat({
      logs: [
        journal({ id: 'closed', date: '2026-09-01', series: [entry] }),
        journal({ id: 'open', date: '2026-09-02', series: [entry], endedAt: null }),
      ],
    });
    const csv = toCsv(state, 'u-1');
    expect(csv).toContain('01/09/2026');
    expect(csv).not.toContain('02/09/2026');
  });

  it("GET /api/health repond 503 tant que l'etat n'est pas charge", async () => {
    const dossierVide = await mkdtemp(join(tmpdir(), 'dojo-health-'));
    const nonCharge = createStore({ file: join(dossierVide, 'sport.json'), log: () => {} });
    const handler = createApp({ store: nonCharge, dist: join(dossierVide, 'dist') });
    const sonde = createServer((req, res) => void handler(req, res));
    await new Promise<void>((ok) => {
      sonde.listen(0, '127.0.0.1', ok);
    });
    try {
      const res = await fetch(
        `http://127.0.0.1:${(sonde.address() as AddressInfo).port}/api/health`,
      );
      expect(res.status).toBe(503);
      expect(await res.json()).toStrictEqual({ status: 'indisponible' });
    } finally {
      await new Promise<void>((ok) => {
        sonde.close(() => ok());
      });
      await rm(dossierVide, { recursive: true, force: true });
    }
  });
});

describe('une panne inattendue du magasin', () => {
  it("repond 500 avec le message, meme quand ce n'est pas une Error", async () => {
    // Un magasin qui leve une simple chaine : la reponse doit rester du JSON lisible.
    const enPanne = {
      get: () => {
        // oxlint-disable-next-line typescript/only-throw-error, eslint/no-throw-literal -- c'est le cas a tester
        throw 'disque absent';
      },
    } as unknown as Parameters<typeof createApp>[0]['store'];
    const handler = createApp({ store: enPanne, dist: '/nulle-part' });
    const sonde = createServer((req, res) => void handler(req, res));
    await new Promise<void>((ok) => {
      sonde.listen(0, '127.0.0.1', ok);
    });
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { port } = sonde.address() as AddressInfo;
      const res = await fetch(`http://127.0.0.1:${port}/api/state`);
      expect(res.status).toBe(500);
      expect(await res.json()).toStrictEqual({ error: 'disque absent' });
    } finally {
      erreur.mockRestore();
      await new Promise<void>((ok) => {
        sonde.close(() => ok());
      });
    }
  });
});
