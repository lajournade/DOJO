import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppState } from '../../src/types';
import { etat } from '../support/fabrique';

/**
 * Le processus tel que systemd ou Docker le lance : `node server/index.mjs`, configure
 * par l'environnement. Ce que les tests de routes ne voient pas — le port, le fichier,
 * la sauvegarde du demarrage, l'arret propre sur SIGTERM — se verifie ici, de bout en bout.
 */
const INDEX = fileURLToPath(new URL('../../server/index.mjs', import.meta.url));

/** Un port libre, le temps de le rendre au systeme. */
const portLibre = () =>
  new Promise<number>((ok, ko) => {
    const sonde = createServer();
    sonde.on('error', ko);
    sonde.listen(0, '127.0.0.1', () => {
      const adresse = sonde.address();
      const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
      sonde.close(() => ok(port));
    });
  });

/** Lance le serveur et attend qu'il annonce etre pret. */
function lancer(
  env: Record<string, string>,
): Promise<{ processus: ChildProcess; sortie: string[] }> {
  const processus = spawn(process.execPath, [INDEX], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const sortie: string[] = [];
  return new Promise((ok, ko) => {
    const delai = setTimeout(() => ko(new Error(`pas pret : ${sortie.join('')}`)), 10_000);
    processus.stderr?.on('data', (morceau: Buffer) => sortie.push(morceau.toString()));
    processus.stdout?.on('data', (morceau: Buffer) => {
      sortie.push(morceau.toString());
      if (sortie.join('').includes('pret sur')) {
        clearTimeout(delai);
        ok({ processus, sortie });
      }
    });
    processus.on('exit', (code) => {
      clearTimeout(delai);
      ko(new Error(`sorti (${code}) : ${sortie.join('')}`));
    });
  });
}

const arreter = (processus: ChildProcess) =>
  new Promise<number | null>((ok) => {
    processus.once('exit', (code) => ok(code));
    processus.kill('SIGTERM');
  });

describe('node server/index.mjs', () => {
  let dossier: string;
  let fichier: string;
  let base: string;
  let serveur: ChildProcess;

  beforeAll(async () => {
    dossier = await mkdtemp(join(tmpdir(), 'dojo-index-'));
    fichier = join(dossier, 'sport.json');
    await writeFile(fichier, JSON.stringify(etat()));
    const port = await portLibre();
    base = `http://127.0.0.1:${port}`;
    ({ processus: serveur } = await lancer({
      PORT: String(port),
      HOST: '127.0.0.1',
      DOJO_DATA: fichier,
    }));
  });

  afterAll(async () => {
    if (serveur.exitCode === null) await arreter(serveur);
    await rm(dossier, { recursive: true, force: true });
  });

  it("ecoute sur le port et l'interface demandes, et se dit en bonne sante", async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'ok', rev: 0 });
  });

  it('sauvegarde le fichier du jour des le demarrage', () => {
    const jour = new Date().toISOString().slice(0, 10);
    expect(existsSync(join(dossier, 'backups', `sport-${jour}.json`))).toBe(true);
  });

  it('ecrit chaque salve dans DOJO_DATA avant de la confirmer', async () => {
    const res = await fetch(`${base}/api/ops`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify([
        {
          opId: 'demarrage-1',
          type: 'exercise.upsert',
          payload: { exercise: { id: 'pompes', name: 'Pompes' } },
        },
      ]),
    });
    expect(await res.json()).toStrictEqual({ rev: 1, applied: 1 });
    const disque = JSON.parse(await readFile(fichier, 'utf8')) as AppState;
    expect(disque.appliedOps).toStrictEqual(['demarrage-1']);
  });

  it("s'arrete proprement sur SIGTERM, comme docker stop ou systemctl stop", async () => {
    expect(await arreter(serveur)).toBe(0);
    const disque = JSON.parse(await readFile(fichier, 'utf8')) as AppState;
    expect(disque.rev).toBe(1);
  });

  it('part du seed du depot quand le fichier n’existe pas encore', async () => {
    const vide = join(dossier, 'neuf', 'sport.json');
    const port = await portLibre();
    const { processus } = await lancer({ PORT: String(port), HOST: '127.0.0.1', DOJO_DATA: vide });
    try {
      const state = (await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()) as AppState;
      const seed = JSON.parse(
        await readFile(new URL('../../scripts/seed.json', import.meta.url), 'utf8'),
      ) as { programs: unknown[] };
      expect(state.programs).toHaveLength(seed.programs.length);
      expect(state.users.length).toBeGreaterThan(0);
      expect(existsSync(vide)).toBe(true);
    } finally {
      expect(await arreter(processus)).toBe(0);
    }
  });
});
