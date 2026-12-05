/** Lectures derivees de l'etat : suggestions de charge, records, agregats d'historique. */
import { isDone } from '../../shared/entries.mjs';
import { compareLogs } from '../../shared/journal.mjs';
import { weekStart } from '../format';
import type { Exercise, Muscle, SessionLog, SetEntry, UserView } from '../types';

/** Le programme en cours du joueur : la bibliotheque est commune, le choix ne l'est pas. */
export const activeProgram = (s: UserView) =>
  s.programs.find((p) => p.id === s.user.activeProgramId) ?? s.programs[0] ?? null;

export const exerciseName = (s: UserView, id: string) =>
  s.exercises.find((e) => e.id === id)?.name ?? id;

/** Tonnage d'une liste de series : la somme des charge x repetitions. */
export const tonnage = (entries: SetEntry[]) =>
  entries.reduce((sum, e) => sum + (e.weight ?? 0) * (e.reps ?? 0), 0);

/** Les series reellement jouees : ni abandons, ni lignes vides. */
export const doneEntries = (entries: SetEntry[]) => entries.filter((entry) => isDone(entry));

/** Le muscle principal de chaque exercice du catalogue, par identifiant (absent s'il n'en a pas). */
export const muscleIndex = (exercises: Exercise[]) =>
  new Map(exercises.map(({ id, muscle }) => [id, muscle]));

/** Les journaux du joueur dans la semaine d'une date : du lundi jusqu'a ce jour, inclus. */
export const weekLogs = (logs: SessionLog[], userId: string, date: string) => {
  const monday = weekStart(date);
  return logs.filter((log) => log.userId === userId && log.date >= monday && log.date <= date);
};

/**
 * Les journaux du joueur dans la semaine de la seance, avant elle : du lundi jusqu'a la
 * seance, celle-ci exclue — elle est deja montree par la barre des muscles.
 */
const weekLogsBefore = (logs: SessionLog[], live: SessionLog) =>
  weekLogs(logs, live.userId, live.date).filter((log) => compareLogs(log, live) < 0);

/**
 * Les muscles deja travailles par le joueur dans la semaine de la seance : au moins une
 * serie jouee d'un exercice dont c'est le muscle principal, avant la seance. La seance
 * elle-meme n'y entre pas : la barre des muscles la montre deja.
 */
export function weekMuscles(
  logs: SessionLog[],
  exercises: Exercise[],
  live: SessionLog,
): ReadonlySet<Muscle> {
  const muscleOf = muscleIndex(exercises);
  return new Set(
    weekLogsBefore(logs, live)
      .flatMap((log) => doneEntries(log.entries))
      .flatMap((entry) => muscleOf.get(entry.exerciseId) ?? []),
  );
}

/** L'exercice se mesure en secondes (gainage…) plutot qu'en repetitions. */
export const isTimed = (exercises: Exercise[], exerciseId: string) =>
  exercises.find((e) => e.id === exerciseId)?.tracking === 'duration';

/** Les seances du journal, de la plus recente a la plus ancienne. */
export const recentLogs = (s: UserView) =>
  s.logs.filter((log) => Boolean(log.endedAt)).toSorted((a, b) => compareLogs(b, a));

/** Les series d'un exercice dans une seance du journal. */
export interface HistoryRow {
  log: SessionLog;
  entries: SetEntry[];
}

/** Toutes les series d'un exercice, seance par seance, de la plus recente a la plus ancienne. */
export function historyOf(s: UserView, exerciseId: string): HistoryRow[] {
  return recentLogs(s)
    .map((log) => ({ log, entries: log.entries.filter((e) => e.exerciseId === exerciseId) }))
    .filter((row) => row.entries.length > 0);
}

/**
 * Ce qui a ete fait sur cette meme serie la derniere fois.
 * C'est la valeur qui pre-remplit les compteurs : dans le cas nominal,
 * une serie se valide sans rien toucher.
 */
export function lastSet(s: UserView, exerciseId: string, setIndex: number): SetEntry | null {
  for (const { entries } of historyOf(s, exerciseId)) {
    const exact = entries.find((e) => e.setIndex === setIndex && e.weight !== null && e.reps !== 0);
    if (exact) return exact;
    // Moins de series la derniere fois : on retombe sur la derniere renseignee.
    const fallback = entries.findLast((e) => e.weight !== null && e.reps !== 0);
    if (fallback) return fallback;
  }
  return null;
}

/**
 * La derniere serie jouee d'un exercice : la plus recente seance ou il l'a ete, et sa
 * derniere serie non abandonnee. Le briefing et l'arene partent de la meme.
 */
export function lastPlayed(s: UserView, exerciseId: string): SetEntry | undefined {
  for (const { entries } of historyOf(s, exerciseId)) {
    const played = entries.findLast((e) => e.reps !== 0);
    if (played) return played;
  }
  return undefined;
}

/** Le nombre de series de la derniere seance ou l'exercice a ete joue, `null` s'il ne l'a jamais ete. */
export function knownSets(s: UserView, exerciseId: string): number | null {
  for (const { entries } of historyOf(s, exerciseId)) {
    const played = entries.filter((e) => e.reps !== 0);
    if (played.length > 0) return Math.max(...played.map((e) => e.setIndex));
  }
  return null;
}

/** Meilleure charge jamais soulevee sur un exercice (sert a doser l'impact). */
export function bestWeight(s: UserView, exerciseId: string): number {
  let best = 0;
  for (const log of s.logs) {
    if (!log.endedAt) continue;
    for (const e of log.entries) {
      if (e.reps !== 0 && e.exerciseId === exerciseId && (e.weight ?? 0) > best) {
        best = e.weight ?? 0;
      }
    }
  }
  return best;
}

/** Derniere fois qu'une seance du programme a ete jouee. */
export function lastRun(s: UserView, sessionId: string): SessionLog | null {
  return recentLogs(s).find((l) => l.sessionId === sessionId) ?? null;
}

/**
 * Duree mediane des seances deja jouees sur cette seance du programme, en minutes.
 * `startedAt` / `endedAt` ne sont poses que par l'application : les seances importees
 * du classeur n'en ont pas, et une seance oubliee ouverte une nuit entiere n'a rien a
 * dire d'une duree — les deux sont ecartees plutot que moyennees.
 */
/** Une seance chronometree plus courte ou plus longue ne dit rien de sa duree habituelle. */
const MIN_SESSION_MINUTES = 5;
const MAX_SESSION_MINUTES = 240;

export function typicalMinutes(s: UserView, sessionId: string): number | null {
  const durations = s.logs
    .flatMap(({ sessionId: id, startedAt, endedAt }) =>
      id === sessionId && startedAt && endedAt
        ? [(Date.parse(endedAt) - Date.parse(startedAt)) / 60_000]
        : [],
    )
    .filter((m) => m >= MIN_SESSION_MINUTES && m <= MAX_SESSION_MINUTES)
    .toSorted((a, b) => a - b);
  if (durations.length === 0) return null;

  const mid = Math.floor(durations.length / 2);
  const median = durations.length % 2 ? durations[mid] : (durations[mid - 1] + durations[mid]) / 2;
  return Math.round(median);
}
