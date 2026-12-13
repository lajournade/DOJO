/**
 * Persistance de l'etat : un seul fichier JSON, ecrit de facon atomique.
 * Quelques joueurs, quelques milliers de series par an — un fichier suffit,
 * il se sauvegarde avec un `cp` et se lit avec n'importe quel editeur.
 *
 * Toute modification passe par `update` : elle s'applique a une copie, la copie est
 * ecrite sur le disque, et seulement alors elle devient l'etat servi. Un handler qui
 * leve ou un disque plein laissent donc l'etat tel qu'il etait — jamais une operation
 * confirmee au telephone sans etre ecrite, jamais un etat a moitie modifie.
 *
 * `createStore` rend le fichier, le seed et la rotation parametrables : le serveur
 * n'en cree qu'un, les tests en ouvrent autant qu'ils ont de dossiers temporaires.
 *
 * @import { AppState, LiveSession, Program, User } from '../src/types'
 */
import { readFile, writeFile, rename, mkdir, readdir, unlink, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { migrateJournal } from '../shared/journal.mjs';
import { migrateMachines } from '../shared/machines.mjs';
import { withExerciseMuscles } from '../shared/muscles.mjs';
import { withoutGoal } from '../shared/programs.mjs';

const ROOT = dirname(import.meta.dirname);

/** Le joueur qu'on invente en reprenant un etat d'avant les profils. */
const FIRST_USER = 'u-1';

/**
 * Un fichier tel qu'on peut le trouver sur le disque : l'etat courant, ou un etat
 * d'avant les profils (programme en cours marque sur le programme, une seule seance
 * en cours) ou d'avant le journal unifie (`liveSessions`).
 * @typedef {Omit<AppState, 'users' | 'programs' | 'gyms' | 'machines'> & {
 *   users?: User[],
 *   gyms?: AppState['gyms'],
 *   machines?: AppState['machines'],
 *   programs: (Program & { active?: boolean })[],
 *   liveSession?: LiveSession,
 *   liveSessions?: Record<string, LiveSession>,
 * }} StoredState
 * @typedef {Omit<AppState, 'gyms' | 'machines'> & Partial<Pick<AppState, 'gyms' | 'machines'>> & {
 *   liveSessions?: Record<string, LiveSession>,
 * }} MigratedState
 */

/** @returns {AppState} */
const emptyState = () => ({
  rev: 0,
  appliedOps: [],
  exercises: [],
  gyms: [],
  machines: [],
  programs: [],
  users: [],
  logs: [],
});

/**
 * Lit un fichier d'etat, quelle que soit sa version, en garantissant les tableaux
 * que toutes les versions partagent.
 * @param {string} path
 * @returns {Promise<StoredState>}
 */
async function readState(path) {
  // Le fichier est le notre (ou une sauvegarde) : sa forme est celle de `StoredState`,
  // que les migrations ci-dessous amenent a la version courante.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
  const stored = /** @type {StoredState} */ (JSON.parse(await readFile(path, 'utf8')));
  stored.logs ??= [];
  stored.programs ??= [];
  stored.exercises ??= [];
  return stored;
}

/**
 * Une promesse qui se resout quand `promise` se termine, quelle qu'en soit l'issue : la file
 * des ecritures ne doit pas s'arreter sur un echec, que le demandeur recoit de son cote.
 * @param {Promise<unknown>} promise
 */
async function settled(promise) {
  try {
    await promise;
  } catch {
    // L'erreur appartient a qui a demande la mise a jour.
  }
}

/**
 * Passage de l'etat mono-joueur a l'etat multi-joueurs.
 *
 * L'etat d'origine n'avait ni `users` ni `liveSessions`, et le programme en cours
 * etait marque sur le programme lui-meme. Tout ce qui existait appartient au
 * premier joueur. Renvoie vrai si quelque chose a bouge.
 * @param {StoredState} s
 */
function migrate(s) {
  if (Array.isArray(s.users)) return false;

  const active = s.programs.find((p) => p.active);
  s.users = [
    {
      id: FIRST_USER,
      name: 'Joueur 1',
      activeProgramId: active?.id ?? s.programs[0]?.id ?? null,
      palette: 0,
    },
  ];

  for (const log of s.logs) log.userId ||= FIRST_USER;

  s.liveSessions = {};
  if (s.liveSession) {
    s.liveSession.userId = FIRST_USER;
    s.liveSessions[FIRST_USER] = s.liveSession;
  }
  delete s.liveSession;

  for (const program of s.programs) delete program.active;

  return true;
}

/**
 * Pose sur chaque exercice ses muscles sous la forme courante (`withExerciseMuscles`) :
 * plusieurs principaux, des secondaires, les seize muscles fins. Renvoie vrai si un exercice
 * a change.
 * @param {AppState['exercises']} exercises
 */
function classifyExercises(exercises) {
  let changed = false;
  for (const [index, exercise] of exercises.entries()) {
    const classified = withExerciseMuscles(exercise);
    if (classified === exercise) continue;
    exercises[index] = classified;
    changed = true;
  }
  return changed;
}

/**
 * @param {object} [options]
 * @param {string} [options.file]  le fichier d'etat (`DOJO_DATA` cote serveur)
 * @param {string} [options.seed]  l'etat initial si le fichier n'existe pas
 * @param {number} [options.keep]  nombre de sauvegardes datees conservees
 * @param {(message: string) => void} [options.log]
 */
export function createStore({
  file = join(ROOT, 'data', 'sport.json'),
  seed = join(ROOT, 'scripts', 'seed.json'),
  keep = 14,
  log = console.log,
} = {}) {
  const backupDir = join(dirname(file), 'backups');

  /** @type {AppState | null} */
  let state = null;
  /** Les ecritures s'enchainent sur cette promesse : jamais deux ecritures concurrentes. */
  /** @type {Promise<void>} */
  let writeChain = Promise.resolve();

  /** Le fichier d'avant la conversion, garde de cote : la sauvegarde du jour arrive trop tard. */
  async function archiveV1() {
    await mkdir(backupDir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    const target = join(backupDir, `sport-v1-${day}.json`);
    if (existsSync(target)) return;
    await copyFile(file, target);
    log(`[dojo] etat mono-joueur archive dans ${target}`);
  }

  /**
   * Le fichier tel qu'il est sur le disque, mis de cote avant une migration : la sauvegarde
   * du jour arrive trop tard. Une archive deja la n'est jamais ecrasee.
   * @param {string} name
   */
  async function archiveOnce(name) {
    await mkdir(backupDir, { recursive: true });
    const archive = join(backupDir, name);
    if (!existsSync(archive)) await copyFile(file, archive);
  }

  /** Charge le fichier (ou le seed), le migre, et l'ecrit s'il a fallu le convertir. */
  async function load() {
    if (state) return state;
    await mkdir(dirname(file), { recursive: true });

    const fresh = !existsSync(file);
    /** @type {StoredState} */
    let stored;
    if (fresh) {
      // Premier demarrage : on part de l'historique importe du classeur.
      const fromSeed = existsSync(seed);
      stored = fromSeed ? await readState(seed) : emptyState();
      log(`[dojo] etat initialise depuis ${fromSeed ? seed : 'zero'}`);
    } else {
      stored = await readState(file);
    }

    const converted = migrate(stored);
    if (converted && !fresh) await archiveV1();
    // `migrate` a pose les joueurs et retire `active` : l'etat a desormais la forme courante.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
    const current = /** @type {MigratedState} */ (stored);
    const unified = migrateJournal(current);
    if (unified && !fresh && !converted) await archiveOnce('sport-before-unified-journal.json');

    // Avant les machines : l'etat d'origine est archive, puis le catalogue s'y range.
    const equipped = migrateMachines(current);
    if (equipped && !fresh) await archiveOnce('sport-before-machines.json');

    const classified = classifyExercises(current.exercises);
    // Avant les muscles fins (ou les muscles tout court) : l'etat d'origine est archive.
    if (classified && !fresh) await archiveOnce('sport-before-muscles.json');
    // La famille des programmes (`goal`) a disparu : un fichier qui en porte encore est reecrit.
    const programs = current.programs.map((program) => withoutGoal(program));
    const ungrouped = programs.some((program, index) => program !== current.programs[index]);
    current.programs = programs;
    // `migrateMachines` a pose les salles et les machines : l'etat a la forme courante.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
    const migrated = /** @type {AppState} */ (current);
    if (converted || unified || fresh || classified || ungrouped || equipped) {
      await persist(migrated);
    }

    state = migrated;
    return state;
  }

  /** L'etat servi. Ne le modifiez pas en place : passez par `update`. */
  function get() {
    if (!state) throw new Error('store non charge');
    return state;
  }

  /**
   * Ecriture atomique : fichier temporaire puis rename (jamais de JSON tronque).
   * @param {AppState} snapshot
   */
  async function persist(snapshot) {
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(snapshot, null, 2), 'utf8');
    await rename(tmp, file);
  }

  /**
   * Modifie l'etat de facon transactionnelle. `mutate` recoit une copie ; s'il rend une
   * valeur vraie (un nombre d'operations appliquees, par exemple), la copie est ecrite
   * puis devient l'etat servi. S'il leve, ou si l'ecriture echoue, la promesse est
   * rejetee et l'etat reste celui d'avant. Les mises a jour s'executent une par une.
   * @template T
   * @param {(draft: AppState) => T} mutate
   * @returns {Promise<T>}
   */
  async function update(mutate) {
    const previous = writeChain;
    const run = (async () => {
      await previous;
      const draft = structuredClone(get());
      const result = mutate(draft);
      if (result) {
        await persist(draft);
        state = draft;
      }
      return result;
    })();
    // La chaine survit a un echec : la mise a jour suivante repart de l'etat intact.
    writeChain = settled(run);
    const result = await run;
    return result;
  }

  /** Attend la fin des ecritures en cours (arret du serveur). */
  async function idle() {
    await writeChain;
  }

  /** Une copie datee par jour, les `keep` dernieres conservees. */
  async function backup() {
    if (!existsSync(file)) return;
    await mkdir(backupDir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    const target = join(backupDir, `sport-${day}.json`);
    if (existsSync(target)) return;
    await copyFile(file, target);
    const files = await readdir(backupDir);
    const old = files.filter((f) => f.startsWith('sport-20')).toSorted();
    await Promise.all(
      old.slice(0, -keep).map(async (f) => {
        await unlink(join(backupDir, f));
      }),
    );
  }

  return { file, backupDir, load, get, update, idle, backup };
}

/** @typedef {ReturnType<typeof createStore>} Store */
