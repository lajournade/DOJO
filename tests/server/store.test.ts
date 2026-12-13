import { currentSession } from '../../shared/journal.mjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../../server/store.mjs';
import { MUSCLES } from '../../shared/muscles.mjs';

const FIXTURES = new URL('../fixtures/', import.meta.url);
const jour = () => new Date().toISOString().slice(0, 10);

let dossier: string;
let fichier: string;

describe('le fichier d’état', () => {
  beforeEach(async () => {
    dossier = await mkdtemp(join(tmpdir(), 'dojo-store-'));
    fichier = join(dossier, 'sport.json');
  });

  afterEach(() => rm(dossier, { recursive: true, force: true }));

  const lire = async () => JSON.parse(await readFile(fichier, 'utf8'));

  /** Une fixture d'avant, sans salle ni machine mais marquee comme equipee : la migration des machines l'ignore. */
  async function equiper(fixture: string) {
    const etat = JSON.parse(await readFile(new URL(fixture, FIXTURES), 'utf8'));
    await writeFile(fichier, JSON.stringify({ ...etat, gyms: [], machines: [] }));
  }

  describe('le premier demarrage', () => {
    it("part du seed du depot, le convertit aux profils et l'ecrit", async () => {
      const messages: string[] = [];
      const store = createStore({ file: fichier, log: (m) => messages.push(m) });
      const state = await store.load();
      expect(state.users).toStrictEqual([
        { id: 'u-1', name: 'Joueur 1', activeProgramId: 'prog-p2', palette: 0, gymId: 'basic-fit' },
      ]);
      for (const program of state.programs) {
        expect(program).not.toHaveProperty('goal');
        expect(program).not.toHaveProperty('active');
      }
      expect(state.logs.every((l: { userId?: string }) => l.userId === 'u-1')).toBe(true);
      expect(state.logs.filter((l: { endedAt: string | null }) => !l.endedAt)).toStrictEqual([]);
      expect('liveSession' in state).toBe(false);
      // Les vingt exercices du classeur, dont deux developpes militaires fondus en un.
      expect(state.exercises).toHaveLength(19);
      const machines = new Set(state.machines.map((m: { id: string }) => m.id));
      for (const exercise of state.exercises) {
        expect(exercise.primary?.length).toBeGreaterThan(0);
        expect(Object.keys(MUSCLES)).toStrictEqual(expect.arrayContaining(exercise.primary!));
        expect(machines).toContain(exercise.machineId);
      }
      expect(await lire()).toStrictEqual(state);
      expect(messages[0]).toMatch(/etat initialise depuis .*seed\.json/u);
      // Le seed n'est pas un fichier d'avant : rien a archiver.
      expect(existsSync(join(dossier, 'backups'))).toBe(false);
    });

    it("part de zero quand il n'y a pas de seed", async () => {
      const store = createStore({
        file: fichier,
        seed: join(dossier, 'absent.json'),
        log: () => {},
      });
      expect(await store.load()).toMatchObject({ rev: 0, users: [], programs: [], logs: [] });
      expect(existsSync(fichier)).toBe(true);
    });

    it("refuse de servir avant le chargement, et ne charge qu'une fois", async () => {
      const store = createStore({ file: fichier, log: () => {} });
      expect(() => store.get()).toThrow('store non charge');
      const a = await store.load();
      expect(await store.load()).toBe(a);
      expect(store.get()).toBe(a);
    });
  });

  describe("la migration d'un fichier d'avant les profils", () => {
    it("archive le fichier d'origine puis convertit tout au premier joueur", async () => {
      await cp(new URL('sport-v1.json', FIXTURES), fichier);
      const store = createStore({ file: fichier, log: () => {} });
      const state = await store.load();
      expect(state.users[0]).toMatchObject({ id: 'u-1', activeProgramId: 'prog-p1' });
      expect(state.programs[0]).not.toHaveProperty('goal');
      expect(state.programs[0]).not.toHaveProperty('active');
      expect(state.logs[0].userId).toBe('u-1');
      expect(currentSession(state, 'u-1')).toMatchObject({ id: 'log-2026-08-31-a', userId: 'u-1' });
      expect(state).not.toHaveProperty('liveSession');

      const archive = join(dossier, 'backups', `sport-v1-${jour()}.json`);
      expect(JSON.parse(await readFile(archive, 'utf8')).liveSession).toBeDefined();
      expect(await lire()).toStrictEqual(state);
    });

    it('classe un catalogue existant, retire les familles, une seule fois', async () => {
      // Deja equipe de machines : seules les migrations du journal et des muscles s'appliquent.
      await equiper('sport-v2.json');
      // La migration retire `liveSessions` (la cle disparait, elle ne vaut pas `undefined`).
      const { liveSessions, ...avant } = await lire();
      expect(liveSessions).toBeDefined();
      expect(avant.programs[0].goal).toBe('hypertrophie');
      const state = await createStore({ file: fichier, log: () => {} }).load();
      expect(state).toStrictEqual({
        ...avant,
        exercises: [
          {
            id: 'squat-barre',
            name: 'Squat barre',
            primary: ['quadriceps', 'fessiers'],
            secondary: ['adducteurs', 'lombaires'],
          },
        ],
        programs: [{ id: 'prog-p1', code: 'P1', name: 'Programme', sessions: [] }],
      });
      expect(await lire()).toStrictEqual(state);

      const apres = `${await readFile(fichier, 'utf8')}\n`;
      await writeFile(fichier, apres);
      expect(await createStore({ file: fichier, log: () => {} }).load()).toStrictEqual(state);
      expect(await readFile(fichier, 'utf8')).toBe(apres);
      expect(existsSync(join(dossier, 'backups', 'sport-before-unified-journal.json'))).toBe(true);
    });

    it('remplace les familles de mouvements par les muscles, puis ne reecrit plus', async () => {
      await equiper('sport-familles.json');
      const state = await createStore({ file: fichier, log: () => {} }).load();
      expect(state.exercises).toStrictEqual([
        {
          id: 'squat-barre',
          name: 'Squat barre',
          primary: ['quadriceps', 'fessiers'],
          secondary: ['adducteurs', 'lombaires'],
        },
        {
          id: 'rowing-barre',
          name: 'Rowing barre',
          primary: ['dorsaux', 'trapezes'],
          secondary: [],
        },
        { id: 'curl-libre', name: 'Curl libre' },
        { id: 'inconnu', name: 'Inconnu' },
      ]);
      expect(await lire()).toStrictEqual(state);

      const apres = `${await readFile(fichier, 'utf8')}\n`;
      await writeFile(fichier, apres);
      await createStore({ file: fichier, log: () => {} }).load();
      expect(await readFile(fichier, 'utf8')).toBe(apres);
    });

    it("n'archive pas deux fois le meme jour", async () => {
      await cp(new URL('sport-v1.json', FIXTURES), fichier);
      await createStore({ file: fichier, log: () => {} }).load();
      await writeFile(fichier, JSON.stringify({ rev: 0, programs: [], logs: [] }));
      await createStore({ file: fichier, log: () => {} }).load();
      const archive = JSON.parse(
        await readFile(join(dossier, 'backups', `sport-v1-${jour()}.json`), 'utf8'),
      );
      expect(archive.rev).toBe(3);
    });
  });

  describe('update', () => {
    it("ecrit la copie modifiee puis la sert, sans fichier temporaire, une mise a jour apres l'autre", async () => {
      const store = createStore({ file: fichier, seed: 'nulle-part', log: () => {} });
      const avant = await store.load();
      const a = store.update((draft) => {
        draft.rev = 1;
        return true;
      });
      const b = store.update((draft) => {
        // La seconde voit la premiere : elles ne se marchent pas dessus.
        draft.rev += 1;
        return true;
      });
      expect(await Promise.all([a, b])).toStrictEqual([true, true]);
      expect(store.get().rev).toBe(2);
      expect((await lire()).rev).toBe(2);
      // L'etat d'avant n'a jamais ete modifie en place.
      expect(avant.rev).toBe(0);
      expect((await readdir(dossier)).filter((f) => f.endsWith('.tmp'))).toStrictEqual([]);
    });

    it("n'ecrit rien quand la mutation ne change rien", async () => {
      const store = createStore({ file: fichier, seed: 'nulle-part', log: () => {} });
      await store.load();
      const ecrit = (await stat(fichier)).mtimeMs;
      expect(await store.update(() => 0)).toBe(0);
      expect((await stat(fichier)).mtimeMs).toBe(ecrit);
    });

    it("laisse l'etat intact quand la mutation leve, et continue ensuite", async () => {
      const store = createStore({ file: fichier, seed: 'nulle-part', log: () => {} });
      await store.load();
      await expect(
        store.update((draft) => {
          draft.rev = 99;
          throw new Error('boum');
        }),
      ).rejects.toThrow('boum');
      expect(store.get().rev).toBe(0);
      expect(await store.update((draft) => (draft.rev = 1))).toBe(1);
      expect((await lire()).rev).toBe(1);
    });

    it("rejette une ecriture ratee sans servir l'etat non ecrit, puis repart au retour du disque", async () => {
      const store = createStore({ file: fichier, seed: 'nulle-part', log: () => {} });
      await store.load();
      await rm(dossier, { recursive: true, force: true });
      await expect(store.update((draft) => (draft.rev = 5))).rejects.toThrow(/ENOENT/u);
      // Rien n'a ete confirme : l'etat servi est celui d'avant, le client renverra.
      expect(store.get().rev).toBe(0);
      await mkdir(dossier, { recursive: true });
      expect(await store.update((draft) => (draft.rev = 5))).toBe(5);
      expect((await lire()).rev).toBe(5);
      await store.idle();
    });
  });

  describe('backup', () => {
    it('copie une fois par jour et garde les `keep` plus recentes', async () => {
      const store = createStore({ file: fichier, seed: 'nulle-part', keep: 3, log: () => {} });
      await store.load();
      const backups = join(dossier, 'backups');
      await store.backup();
      await store.backup();
      expect(await readdir(backups)).toStrictEqual([`sport-${jour()}.json`]);

      // Des sauvegardes anciennes, plus une archive v1 qui ne compte pas dans la rotation.
      for (const d of ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04']) {
        await writeFile(join(backups, `sport-${d}.json`), '{}');
      }
      await writeFile(join(backups, 'sport-v1-2020-01-01.json'), '{}');
      await rm(join(backups, `sport-${jour()}.json`));
      await store.backup();
      expect((await readdir(backups)).toSorted()).toStrictEqual([
        'sport-2020-01-03.json',
        'sport-2020-01-04.json',
        `sport-${jour()}.json`,
        'sport-v1-2020-01-01.json',
      ]);
    });

    it("ne fait rien sans fichier d'etat", async () => {
      const store = createStore({ file: fichier, log: () => {} });
      await store.backup();
      expect(existsSync(join(dossier, 'backups'))).toBe(false);
    });
  });

  describe('le passage aux machines', () => {
    it('archive, equipe la salle, oublie ce qui n’a jamais ete joue, renomme et fond le reste', async () => {
      await cp(new URL('sport-avant-machines.json', FIXTURES), fichier);
      const avant = await lire();
      const state = await createStore({ file: fichier, log: () => {} }).load();
      const archive = join(dossier, 'backups', 'sport-before-machines.json');
      expect(JSON.parse(await readFile(archive, 'utf8'))).toStrictEqual(avant);
      // Le reclassement sur les muscles fins archive aussi l'etat d'origine, une seule fois.
      const muscles = join(dossier, 'backups', 'sport-before-muscles.json');
      expect(JSON.parse(await readFile(muscles, 'utf8'))).toStrictEqual(avant);

      expect(state.gyms).toStrictEqual([
        { id: 'basic-fit', name: 'Basic-Fit', brands: ['Technogym'] },
      ]);
      expect(state.machines.find((m: { id: string }) => m.id === 'lat-pulldown')).toStrictEqual({
        id: 'lat-pulldown',
        name: 'Lat Pulldown',
        aka: 'Lat Machine',
        brand: 'Technogym',
        category: 'selectorized',
      });
      // Les joueurs deja la vont a la salle connue.
      expect(state.users.map((u: { gymId?: string | null }) => u.gymId)).toStrictEqual([
        'basic-fit',
        'basic-fit',
      ]);

      // Jamais joues : pendulum, curl incline, et la faute de frappe sans historique.
      expect(state.exercises).toStrictEqual([
        {
          id: 'lat-machine',
          name: 'Tirage vertical',
          primary: ['dorsaux'],
          secondary: ['biceps', 'trapezes'],
          machineId: 'lat-pulldown',
        },
        {
          id: 'curl-halteres',
          name: 'Curl biceps',
          primary: ['biceps'],
          secondary: ['avant-bras'],
          machineId: 'dumbbells',
        },
        {
          id: 'barbell-bench-press',
          name: 'Développé couché',
          primary: ['pecs'],
          secondary: ['triceps', 'deltoide-anterieur'],
          machineId: 'flat-bench-press',
        },
        // Inconnu de la table : garde son nom, sans machine ; son ancien muscle se traduit.
        { id: 'rowing-perso', name: 'Rowing perso', primary: ['dorsaux'], secondary: [] },
      ]);

      // Les series fondues changent d'exercice et de nom ; le plan fige suit.
      const [libre, lisa] = state.logs;
      expect(libre.entries.map((e: { exerciseId: string }) => e.exerciseId)).toStrictEqual([
        'lat-machine',
        'barbell-bench-press',
        'rowing-perso',
      ]);
      expect(libre.entries.map((e: { exerciseName: string }) => e.exerciseName)).toStrictEqual([
        'Tirage vertical',
        'Développé couché',
        'Rowing perso',
      ]);
      expect(libre.plan?.map((p: { exerciseId: string }) => p.exerciseId)).toStrictEqual([
        'lat-machine',
        'barbell-bench-press',
        'rowing-perso',
      ]);
      expect(lisa.entries[1]).toMatchObject({
        exerciseId: 'curl-halteres',
        exerciseName: 'Curl biceps',
      });

      // Le programme perd ses lignes jamais jouees, et le superset devenu solitaire sa lettre.
      const [{ items }] = state.programs[0].sessions;
      expect(
        items.map((i: { exerciseId: string; supersetGroup?: string | null }) => [
          i.exerciseId,
          i.supersetGroup,
        ]),
      ).toStrictEqual([
        ['barbell-bench-press', null],
        ['curl-halteres', null],
        ['lat-machine', null],
      ]);
      expect(await lire()).toStrictEqual(state);

      // Une seule fois : un etat equipe se relit sans etre reecrit.
      const apres = `${await readFile(fichier, 'utf8')}\n`;
      await writeFile(fichier, apres);
      await createStore({ file: fichier, log: () => {} }).load();
      expect(await readFile(fichier, 'utf8')).toBe(apres);
    });
  });

  describe('le journal unifié', () => {
    it('migre les deux joueurs, privilégie la reprise, archive puis ne migre plus', async () => {
      const { etat, etape, item, journal, seanceEnCours, serie } =
        await import('../support/fabrique');
      const plan = [etape(item('squat-barre'))];
      const a = {
        ...seanceEnCours({ plan, entries: [serie('squat-barre', 1, 60, 8)] }),
        resumedAt: '2026-09-18T10:00:00Z',
      };
      const b = { ...seanceEnCours({ plan, user: 'u-2' }), id: 'live-b' };
      const ancien = {
        ...etat({
          logs: [
            journal({ id: a.id, date: a.date, series: [] }),
            journal({ date: '2026-09-01', series: [], endedAt: null }),
          ],
        }),
        liveSessions: { 'u-1': a, 'u-2': b },
      };
      await writeFile(fichier, JSON.stringify(ancien));
      const state = await createStore({ file: fichier, log: () => {} }).load();
      expect(state).not.toHaveProperty('liveSessions');
      expect(state.logs).toHaveLength(3);
      expect(currentSession(state, 'u-1')).toStrictEqual(a);
      expect(currentSession(state, 'u-2')).toStrictEqual(b);
      expect(state.logs.find((l) => l.date === '2026-09-01')?.endedAt).toBe('2026-09-01');
      const archive = join(dossier, 'backups', 'sport-before-unified-journal.json');
      expect(JSON.parse(await readFile(archive, 'utf8'))).toStrictEqual(ancien);
      expect(await createStore({ file: fichier, log: () => {} }).load()).toStrictEqual(state);
      expect(JSON.parse(await readFile(archive, 'utf8'))).toStrictEqual(ancien);
    });

    it("n'ecrase pas l'archive d'avant le journal unifie si elle existe deja", async () => {
      const { etat } = await import('../support/fabrique');
      const ancien = { ...etat(), liveSessions: {} };
      await writeFile(fichier, JSON.stringify(ancien));
      await mkdir(join(dossier, 'backups'), { recursive: true });
      const archive = join(dossier, 'backups', 'sport-before-unified-journal.json');
      await writeFile(archive, '{"premiere":"archive"}');
      await createStore({ file: fichier, log: () => {} }).load();
      expect(JSON.parse(await readFile(archive, 'utf8'))).toStrictEqual({ premiere: 'archive' });
    });
  });
});
