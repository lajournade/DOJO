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
 * Une serie compte pour une sur chacun des muscles principaux de l'exercice et pour une demie
 * sur chacun de ses muscles secondaires (`shared/muscles.mjs`). Trois paliers par muscle et par
 * semaine : sous 6 series efficaces, le volume ne suffit pas a progresser ; de 6 a 12, il
 * maintient ; a partir de 12, il fait progresser — jusqu'a 20, au-dela le surplus ne rapporte
 * plus guere. Rien n'est jamais rouge : moins de series, c'est un choix possible, pas un
 * retard.
 */
import { isDone } from '../../shared/entries.mjs';
import type { Exercise, Muscle, ProgramSession, SessionLog, SetEntry } from '../types';
import { LIGHT_RIR } from './progression';
import { weekLogs, weekLogsBefore } from './selectors';

/**
 * Les paliers de la semaine, en series efficaces par muscle : le maintien a partir de 6, la
 * progression a partir de 12, et 20 au-dela duquel le surplus ne rapporte plus guere.
 */
export const WEEK_SETS = { maintain: 6, growth: 12, max: 20 } as const;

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

/** Ajoute `sets` series sur chaque muscle principal de l'exercice, et sa part sur les secondaires. */
function credit(volume: Map<Muscle, number>, exercise: Exercise | undefined, sets: number) {
  if (!exercise || sets <= 0) return;
  for (const muscle of exercise.primary ?? []) {
    volume.set(muscle, (volume.get(muscle) ?? 0) + sets);
  }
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
 * Le volume de la semaine avant une seance : ses seances terminees du lundi jusqu'a elle,
 * elle exclue. L'arene y ajoute la seance en cours, serie apres serie.
 */
export function weekVolumeBefore(
  logs: SessionLog[],
  exercises: Exercise[],
  live: SessionLog,
): Volume {
  const done = weekLogsBefore(logs, live).filter((log) => Boolean(log.endedAt));
  return volumeOf(done, exercises);
}

/** La somme de deux volumes, muscle par muscle. */
export function addVolumes(a: Volume, b: Volume): Volume {
  const sum = new Map(a);
  for (const [muscle, sets] of b) sum.set(muscle, (sum.get(muscle) ?? 0) + sets);
  return sum;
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

/**
 * Ou en est un muscle dans la semaine : volume insuffisant (sans couleur), maintien (jaune)
 * ou progression (vert). Au-dela de 20, il reste en progression : rien ne se perd.
 */
export type Zone = 'low' | 'maintain' | 'growth';

export function zoneOf(sets: number): Zone {
  if (sets < WEEK_SETS.maintain) return 'low';
  return sets < WEEK_SETS.growth ? 'maintain' : 'growth';
}

/** Ce que dit chaque palier, pour les lecteurs d'ecran. */
export const ZONE_SPOKEN: Record<Zone, string> = {
  low: `insuffisant pour progresser, maintien dès ${WEEK_SETS.maintain}`,
  maintain: `maintien, progression dès ${WEEK_SETS.growth}`,
  growth: 'en progression',
};
