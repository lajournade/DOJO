/**
 * Application des operations. Le client mute d'abord son etat local puis envoie
 * l'operation ; le serveur rejoue exactement la meme transformation.
 * Chaque operation porte un opId : rejouer une operation deja appliquee ne fait rien,
 * ce qui rend la file d'attente du client sure meme si le VPN coupe en plein envoi.
 *
 * Toutes les operations de seance portent un `userId` — `dispatch` l'ajoute — et ne
 * touchent que le sous-arbre de ce joueur : deux seances peuvent se mener en
 * parallele sans jamais se marcher dessus.
 *
 * Le contrat de chaque operation (`OpPayloads`) est dans `src/types.ts`.
 *
 * @import { AppState, LiveSession, Op, OpPayloads, OpType } from '../src/types'
 * @typedef {(state: AppState, payload: Op['payload']) => void} AnyHandler
 */
import { isAbandoned, isDone } from './entries.mjs';
import { withExerciseFamily } from './exercise-families.mjs';
import { compareLogs, currentSession, latestTodayLog } from './journal.mjs';
import { endCursor, groupCursor, resumeCursor } from './plan.mjs';
import { withoutGoal } from './programs.mjs';

/**
 * Nombre d'identifiants d'operations retenus pour l'idempotence. Un telephone qui
 * renvoie sa file apres une coupure doit retrouver ses operations ici : 5 000, c'est
 * plusieurs mois de seances pour un dojo familial, pour une centaine de Ko au plus.
 */
export const APPLIED_HISTORY = 5000;

/**
 * En seance libre, rien n'est prevu : le nombre de series d'un exercice est celui
 * qu'il a reellement joue.
 * @param {LiveSession} live
 * @param {string | undefined} itemId
 */
function recountFreeSets(live, itemId) {
  if (live.mode !== 'free') return;
  const step = live.plan.find((candidate) => candidate.id === itemId);
  if (step) {
    step.sets = live.entries.filter((entry) => entry.itemId === step.id && isDone(entry)).length;
  }
}

/** @type {{ [T in OpType]: (state: AppState, payload: OpPayloads[T]) => void }} */
const handlers = {
  /** Rouvre le dernier journal du jour, a la premiere serie encore a jouer. */
  'session.resume': (s, { userId, logId, date, resumedAt }) => {
    const log = latestTodayLog(s.logs, userId, date);
    if (currentSession(s, userId) || log?.id !== logId) return;
    const { plan } = log;
    if (!plan?.length) return;
    /** @type {LiveSession} */
    const live = Object.assign(log, { plan, cursor: endCursor(plan), endedAt: null, resumedAt });
    if (live.mode === 'free') {
      const planIndex = plan.findLastIndex((step) => !isAbandoned(live.entries, step));
      live.cursor = (planIndex === -1 ? null : groupCursor(live, planIndex)) ?? endCursor(plan);
      return;
    }
    // Parcours des groupes en rondes, y compris les supersets de tailles inégales.
    live.cursor = resumeCursor(live, 0);
  },

  /** Demarre une seance : le client envoie l'instantane complet (plan fige au demarrage). */
  'session.start': (s, { userId, session }) => {
    if (
      currentSession(s, userId) ||
      s.logs.some((log) => log.id === session.id && log.userId === userId)
    ) {
      return;
    }
    s.logs.push({ ...session, userId, endedAt: null });
  },

  /** Deplace le curseur exercice/serie (saut d'exercice, retour en arriere). */
  'session.cursor': (s, { userId, cursor }) => {
    const live = currentSession(s, userId);
    if (live) live.cursor = cursor;
  },

  /** Ajuste un exercice de la seance en cours (serie supplementaire, par exemple). */
  'session.plan': (s, { userId, planIndex, patch }) => {
    const step = currentSession(s, userId)?.plan[planIndex];
    if (step) Object.assign(step, patch);
  },

  /**
   * Un exercice de plus en fin de plan, pour cette seance seulement — le programme n'en
   * sait rien. Le curseur voyage dans la meme operation : l'arene y va tout de suite.
   */
  'session.append': (s, { userId, step, cursor }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    live.plan.push(step);
    if (cursor) live.cursor = cursor;
  },

  /**
   * Reordonne le plan de la seance en cours. `order` est une permutation des index du
   * plan ; le curseur voyage dans la meme operation, pour ne jamais pointer un plan
   * qu'il ne decrit plus. Plus rien ne l'emet — l'arene ne reporte plus d'exercice, on
   * saute vers un autre par la carte — mais une file d'attente d'avant peut encore en
   * porter un, et une operation inconnue ferait echouer toute la salve.
   */
  'session.reorder': (s, { userId, order, cursor }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    live.plan = order.map((i) => live.plan[i]);
    if (cursor) live.cursor = cursor;
  },

  /** Enregistre une serie realisee. */
  'set.log': (s, { userId, entry, cursor }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    live.entries.push(entry);
    recountFreeSets(live, entry.itemId);
    if (cursor) live.cursor = cursor;
  },

  /** Corrige une serie de la seance en cours. */
  'set.edit': (s, { userId, index, patch }) => {
    const entry = currentSession(s, userId)?.entries[index];
    if (entry) Object.assign(entry, patch);
  },

  'set.remove': (s, { userId, index }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    const [entry] = live.entries.splice(index, 1);
    if (entry) recountFreeSets(live, entry.itemId);
  },

  /** Clôture en place ; une séance vide ne reste pas dans le journal. */
  'session.finish': (s, { userId, endedAt }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    if (live.entries.length === 0) {
      s.logs = s.logs.filter((log) => log !== live);
      return;
    }
    live.endedAt = endedAt;
    s.logs.sort(compareLogs);
  },

  'session.abort': (s, { userId, endedAt }) => {
    const live = currentSession(s, userId);
    if (!live) return;
    // Une reprise travaille dans le journal : conserver les séries déjà enregistrées.
    if (live.resumedAt) live.endedAt = endedAt ?? live.resumedAt;
    else s.logs = s.logs.filter((log) => log !== live);
  },

  /**
   * L'editeur envoie le programme entier : plus simple et sans risque de divergence. Une
   * file d'avant peut encore porter la famille du programme (`goal`) : elle s'efface.
   */
  'program.save': (s, { program: sent }) => {
    const program = withoutGoal(sent);
    const i = s.programs.findIndex((p) => p.id === program.id);
    if (i === -1) s.programs.push(program);
    else s.programs[i] = program;
  },

  /** Le programme disparait de la bibliotheque, et de la main de ceux qui le suivaient. */
  'program.remove': (s, { programId }) => {
    s.programs = s.programs.filter((p) => p.id !== programId);
    for (const user of s.users) {
      if (user.activeProgramId === programId) user.activeProgramId = null;
    }
  },

  'exercise.upsert': (s, { exercise }) => {
    const i = s.exercises.findIndex((e) => e.id === exercise.id);
    if (i === -1) s.exercises.push(withExerciseFamily({ name: exercise.id, ...exercise }));
    else s.exercises[i] = withExerciseFamily({ ...s.exercises[i], ...exercise });
  },

  /** Fusion partielle : cree un joueur, le renomme, ou lui change de programme en cours. */
  'user.upsert': (s, { user }) => {
    const i = s.users.findIndex((u) => u.id === user.id);
    if (i === -1) s.users.push({ name: user.id, activeProgramId: null, palette: 0, ...user });
    else s.users[i] = { ...s.users[i], ...user };
  },

  /** Le joueur s'en va avec tout ce qui lui appartient : son journal et sa seance en cours. */
  'user.remove': (s, { userId }) => {
    s.users = s.users.filter((u) => u.id !== userId);
    s.logs = s.logs.filter((l) => l.userId !== userId);
  },

  /** Correction d'une seance passee depuis l'historique. */
  'log.edit': (s, { logId, patch }) => {
    const log = s.logs.find((l) => l.id === logId);
    if (log) Object.assign(log, patch);
  },

  'log.remove': (s, { logId }) => {
    s.logs = s.logs.filter((l) => l.id !== logId);
  },
};

/**
 * Applique une operation. Leve une erreur sur un type inconnu ; un `payload` mal forme
 * peut aussi lever — le serveur applique donc ses salves sur une copie (`store.update`).
 * @param {AppState} state
 * @param {Op} op
 */
export function applyOp(state, op) {
  if (!Object.hasOwn(handlers, op.type)) throw new Error(`operation inconnue : ${op.type}`);
  // Le type et son contenu vont ensemble (`Op` est une union discriminee), mais TypeScript
  // ne sait pas correler l'index et l'argument : d'ou cet elargissement local.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- correlation type/payload
  const handler = /** @type {AnyHandler} */ (handlers[op.type]);
  // Une salve venue du reseau peut omettre le contenu : les handlers recoivent alors `{}`,
  // et chacun s'arrete sans rien toucher faute de joueur ou de cible.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- contenu du reseau, voir ci-dessus
  handler(state, op.payload ?? /** @type {Op['payload']} */ ({}));
}

/**
 * Une operation que le handler n'a pas pu appliquer : type inconnu (un telephone plus
 * recent que le serveur) ou contenu mal forme. Elle porte son `opId`, pour que le
 * client la retire de sa file au lieu de la renvoyer indefiniment.
 */
export class RejectedOpError extends Error {
  /**
   * @param {Pick<Op, 'opId' | 'type'>} op
   * @param {unknown} cause
   */
  constructor(op, cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`operation ${op.type} refusee : ${reason}`, { cause });
    this.name = 'RejectedOpError';
    this.opId = op.opId;
  }
}

/**
 * Applique une salve d'operations. Renvoie le nombre reellement applique
 * (les doublons — deja vus, ou repetes dans la salve — sont ignores). La premiere
 * operation qui echoue interrompt la salve par une `RejectedOpError` : appliquee a une
 * copie (`store.update`), la salve entiere est alors abandonnee.
 * @param {AppState} state
 * @param {Op[]} ops
 */
export function applyBatch(state, ops) {
  const seen = new Set(state.appliedOps);
  let applied = 0;
  for (const op of ops) {
    // La salve vient du reseau : une entree nulle ou sans identifiant est ignoree.
    if (!op?.opId || seen.has(op.opId)) continue;
    try {
      applyOp(state, op);
    } catch (err) {
      throw new RejectedOpError(op, err);
    }
    seen.add(op.opId);
    state.appliedOps.push(op.opId);
    state.rev += 1;
    applied += 1;
  }
  if (state.appliedOps.length > APPLIED_HISTORY) {
    state.appliedOps = state.appliedOps.slice(-APPLIED_HISTORY);
  }
  return applied;
}
