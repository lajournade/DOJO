/**
 * L'ecran Statistiques : pour chaque exercice joue sur une periode, la meilleure valeur
 * de la premiere seance et celle de la derniere — charge maximale, ou duree pour un
 * exercice chronometre. Ce qui progresse d'abord, puis ce qui recule, puis le reste.
 */
import { secondsOf } from '../../shared/entries.mjs';
import { compareLogs } from '../../shared/journal.mjs';
import type { Exercise, SessionLog, SetEntry, Tracking, UserView } from '../types';

export interface ExerciseProgress {
  exerciseId: string;
  name: string;
  tracking: Tracking;
  first: number | null;
  last: number | null;
  delta: number | null;
  sessions: number;
}

/** La meilleure valeur d'un exercice dans une seance du journal. */
interface SessionBest {
  log: SessionLog;
  value: number | null;
}

/** La valeur comparee d'une serie : sa charge, ou sa duree ; `null` si elle n'en dit rien. */
function valueOf(entry: SetEntry, timed: boolean): number | null {
  const value = timed ? secondsOf(entry) : entry.weight;
  return value !== null && Number.isFinite(value) ? value : null;
}

/** Les progressions d'abord, puis les reculs, puis ce qui ne dit rien (stable ou trop peu). */
const rank = ({ delta }: ExerciseProgress) => {
  if (delta === null || delta === 0) return 2;
  return delta > 0 ? 0 : 1;
};

function byInterest(a: ExerciseProgress, b: ExerciseProgress) {
  const order = rank(a) - rank(b);
  if (order) return order;
  if (a.delta !== null && b.delta !== null && a.delta !== b.delta) return b.delta - a.delta;
  return a.name.localeCompare(b.name, 'fr');
}

/** Le nom affiche : celui du catalogue, a defaut celui fige dans la serie. */
const nameOf = (exercises: Exercise[], entry: SetEntry) =>
  exercises.find((exercise) => exercise.id === entry.exerciseId)?.name ?? entry.exerciseName;

/** Progression entre la premiere et la derniere seance de la periode, inclusivement. */
export function exerciseProgress(state: UserView, start: string, end: string): ExerciseProgress[] {
  if (start > end) return [];

  const timed = new Set(state.exercises.filter((e) => e.tracking === 'duration').map((e) => e.id));
  const byExercise = new Map<string, { name: string; sessions: SessionBest[] }>();

  for (const log of state.logs) {
    if (log.date < start || log.date > end) continue;
    const best = new Map<string, { name: string; value: number | null }>();
    for (const entry of log.entries) {
      if (entry.reps === 0) continue;
      const value = valueOf(entry, timed.has(entry.exerciseId));
      const current = best.get(entry.exerciseId);
      if (!current || (value !== null && (current.value === null || value > current.value))) {
        best.set(entry.exerciseId, { value, name: nameOf(state.exercises, entry) });
      }
    }
    for (const [exerciseId, { name, value }] of best) {
      const group = byExercise.get(exerciseId) ?? { name, sessions: [] };
      group.sessions.push({ log, value });
      byExercise.set(exerciseId, group);
    }
  }

  return [...byExercise]
    .map(([exerciseId, { name, sessions }]): ExerciseProgress => {
      const ordered = sessions.toSorted(
        (a, b) => compareLogs(a.log, b.log) || a.log.id.localeCompare(b.log.id),
      );
      const first = ordered[0]?.value ?? null;
      const last = ordered.at(-1)?.value ?? null;
      return {
        exerciseId,
        name,
        tracking: timed.has(exerciseId) ? 'duration' : 'reps',
        first,
        last,
        delta: ordered.length < 2 || first === null || last === null ? null : last - first,
        sessions: ordered.length,
      };
    })
    .toSorted(byInterest);
}
