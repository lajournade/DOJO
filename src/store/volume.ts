/**
 * Le volume de la semaine : combien de series efficaces chaque muscle a recues.
 *
 * C'est le stimulus d'hypertrophie, la seule reference du dojo. Entre 6 et 30 repetitions,
 * une serie menee pres de l'echec produit a peu pres la meme hypertrophie, lourde ou
 * legere : elle compte pour une. Les series tres lourdes (1 a 5 repetitions) semblent un
 * peu moins rentables, il en faut plus a resultat egal ; au-dela de 30, ou trop loin de
 * l'echec, une serie ne fait presque plus rien. Les poids ci-dessous traduisent cette
 * tendance des etudes : une heuristique a ajuster, pas un coefficient scientifique.
 *
 * Une serie compte pour une sur le muscle principal de l'exercice et pour une demie sur
 * chacun de ses muscles secondaires (`shared/muscles.mjs`). La cible est de 10 a 20 series
 * efficaces par muscle et par semaine ; en dessous, le muscle se construit encore, au-dela
 * le surplus ne rapporte plus guere. Rien n'est jamais rouge : moins de series, c'est un
 * choix possible, pas un retard.
 */
import { isDone } from '../../shared/entries.mjs';
import type { Exercise, Muscle, ProgramSession, SessionLog, SetEntry } from '../types';
import { LIGHT_RIR } from './progression';
import { weekLogs } from './selectors';

/** Les series efficaces visees par muscle et par semaine, bornes comprises. */
export const WEEK_TARGET = { min: 10, max: 20 } as const;

/** Ce que compte une serie sur un muscle secondaire de l'exercice. */
export const SECONDARY_SHARE = 0.5;

/** La part d'hypertrophie d'une serie selon ses repetitions, pres de l'echec. */
export function repsWeight(reps: number): number {
  if (reps <= 0) return 0;
  if (reps <= 5) return 0.75;
  if (reps <= 30) return 1;
  return 0.5;
}

/**
 * Ce que vaut une serie jouee, de 0 a 1.
 *
 * Un RIR de 4 ou plus la met trop loin de l'echec : elle ne compte pas, c'est le cas de
 * l'echauffement. Les journaux d'avant ne portent le RIR que sur la derniere serie : une
 * serie sans RIR compte comme pres de l'echec, sauf si elle est plus legere que la charge
 * de travail de l'exercice dans la seance (`workWeight`) — c'etait l'echauffement. Une
 * serie chronometree compte pour une.
 */
export function setWeight(entry: SetEntry, timed: boolean, workWeight: number): number {
  if (!isDone(entry)) return 0;
  if (timed) return 1;
  if (entry.rir === null) {
    if ((entry.weight ?? 0) < workWeight) return 0;
  } else if (entry.rir >= LIGHT_RIR) return 0;
  return repsWeight(entry.reps ?? 0);
}

export type Volume = ReadonlyMap<Muscle, number>;

/** Ajoute `sets` series sur le muscle principal de l'exercice, et sa part sur les secondaires. */
function credit(volume: Map<Muscle, number>, exercise: Exercise | undefined, sets: number) {
  if (!exercise?.muscle || sets <= 0) return;
  volume.set(exercise.muscle, (volume.get(exercise.muscle) ?? 0) + sets);
  for (const muscle of exercise.secondary ?? []) {
    volume.set(muscle, (volume.get(muscle) ?? 0) + sets * SECONDARY_SHARE);
  }
}

/** Les series efficaces d'une liste de journaux, par muscle. */
export function volumeOf(logs: SessionLog[], exercises: Exercise[]): Volume {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const volume = new Map<Muscle, number>();
  for (const { entries } of logs) {
    // La charge de travail de chaque exercice dans la seance : sa serie la plus lourde.
    const work = new Map<string, number>();
    for (const entry of entries) {
      if (!isDone(entry)) continue;
      work.set(entry.exerciseId, Math.max(work.get(entry.exerciseId) ?? 0, entry.weight ?? 0));
    }
    for (const entry of entries) {
      const exercise = byId.get(entry.exerciseId);
      const timed = exercise?.tracking === 'duration';
      credit(volume, exercise, setWeight(entry, timed, work.get(entry.exerciseId) ?? 0));
    }
  }
  return volume;
}

/**
 * Le volume de la semaine du joueur, du lundi jusqu'a `date` comprise. Seules les seances
 * terminees comptent : une seance ouverte n'a pas encore dit ce qu'elle vaut.
 */
export function weekVolume(
  logs: SessionLog[],
  exercises: Exercise[],
  userId: string,
  date: string,
): Volume {
  const done = weekLogs(logs, userId, date).filter((log) => Boolean(log.endedAt));
  return volumeOf(done, exercises);
}

/**
 * Ce qu'une seance du programme ajoutera, si elle est jouee comme prevu : chaque exercice
 * compte ses series au poids de sa fourchette (son bas), la cible de RIR supposee tenue.
 * Une cible de 4 ou plus ne vise pas l'echec : elle n'ajoute rien.
 */
export function plannedVolume(session: ProgramSession, exercises: Exercise[]): Volume {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const volume = new Map<Muscle, number>();
  for (const item of session.items) {
    const exercise = byId.get(item.exerciseId);
    const light = item.targetRirMin !== null && item.targetRirMin >= LIGHT_RIR;
    const weight = exercise?.tracking === 'duration' ? 1 : light ? 0 : repsWeight(item.repMin ?? 8);
    credit(volume, exercise, item.sets * weight);
  }
  return volume;
}

/** Ou en est un muscle : en construction, dans la cible, ou au-dela. */
export type Zone = 'build' | 'target' | 'beyond';

export function zoneOf(sets: number): Zone {
  if (sets < WEEK_TARGET.min) return 'build';
  return sets <= WEEK_TARGET.max ? 'target' : 'beyond';
}
