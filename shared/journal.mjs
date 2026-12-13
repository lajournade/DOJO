/**
 * Le journal unifie : toutes les seances, terminees ou non, dans `state.logs`.
 * La seance en cours d'un joueur est son dernier journal sans `endedAt` — il n'y a
 * pas de table a part. Aucune de ces fonctions ne lit l'horloge : le rejeu d'une
 * operation reste deterministe, sur le telephone comme sur le serveur.
 *
 * @import { AppState, LiveSession, SessionLog } from '../src/types'
 */

/**
 * Ordre chronologique des journaux : la date de seance, puis l'heure de depart.
 * Les seances importees du classeur n'ont pas d'heure : elles passent en tete du jour.
 * @param {Pick<SessionLog, 'date' | 'startedAt'>} a
 * @param {Pick<SessionLog, 'date' | 'startedAt'>} b
 */
export const compareLogs = (a, b) =>
  a.date.localeCompare(b.date) || (a.startedAt ?? '').localeCompare(b.startedAt ?? '');

/**
 * La seance ouverte du joueur, independamment de l'ordre du tableau.
 * @param {Pick<AppState, 'logs'>} state
 * @param {string | null} userId
 * @returns {LiveSession | undefined}
 */
export function currentSession(state, userId) {
  const [open] = state.logs
    .filter((log) => log.userId === userId && !log.endedAt)
    .toSorted((a, b) => compareLogs(b, a));
  // Un journal ouvert porte toujours son plan et son curseur : `session.start` et
  // `session.resume` les posent, et rien ne les retire.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- invariant du journal, ci-dessus
  return /** @type {LiveSession | undefined} */ (open);
}

/**
 * Le dernier journal du joueur a cette date. La date locale est capturee par le client :
 * le rejeu hors ligne reste deterministe.
 * @param {SessionLog[]} logs
 * @param {string} userId
 * @param {string} date
 * @returns {SessionLog | undefined}
 */
export const latestTodayLog = (logs, userId, date) =>
  logs
    .filter((log) => log.userId === userId && log.date === date)
    .toSorted((a, b) => compareLogs(b, a))[0];

/**
 * Integre les anciens `liveSessions` au journal. Renvoie vrai si l'etat a change.
 * @param {Pick<AppState, 'logs'> & { liveSessions?: Record<string, LiveSession> }} state
 */
export function migrateJournal(state) {
  if (!Object.hasOwn(state, 'liveSessions')) return false;
  const live = Object.values(state.liveSessions ?? {});
  // Un journal déjà présent était terminé, même sans heure de fin connue.
  // Une date seule conserve la précision de l'import sans inventer une heure.
  for (const log of state.logs) {
    // `||=` et non `??=` : une chaine vide ne vaut pas mieux qu'une fin absente.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing -- voir ci-dessus
    log.endedAt ||= log.date;
  }
  for (const session of live) {
    state.logs = state.logs.filter((log) => log.id !== session.id || log.userId !== session.userId);
    state.logs.push({ ...session, endedAt: null });
  }
  delete state.liveSessions;
  return true;
}
