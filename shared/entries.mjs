/**
 * Lectures d'une serie du journal, communes au client et au serveur.
 * `reps === 0` marque l'abandon d'une occurrence d'exercice.
 *
 * @import { PlanStep, SetEntry } from '../src/types'
 */

/**
 * Identite d'une occurrence ; les anciens journaux ne portent que l'exercice.
 * @param {SetEntry} entry
 * @param {Pick<PlanStep, 'id' | 'exerciseId'>} step
 */
export const entryMatchesStep = (entry, step) =>
  entry.itemId ? entry.itemId === step.id : entry.exerciseId === step.exerciseId;

/**
 * L'exercice a ete abandonne : une serie a zero repetition le dit.
 * @param {SetEntry[]} entries
 * @param {Pick<PlanStep, 'id' | 'exerciseId'>} step
 */
export const isAbandoned = (entries, step) =>
  entries.some((entry) => entry.reps === 0 && entryMatchesStep(entry, step));

/**
 * Une serie reellement jouee : des repetitions ou une duree.
 * @param {SetEntry} entry
 */
export const isDone = (entry) => (entry.reps ?? 0) > 0 || (entry.seconds ?? 0) > 0;

/**
 * Nombre d'occurrences d'exercice abandonnees dans une seance.
 * @param {SetEntry[]} entries
 */
export const abandonedCount = (entries) =>
  new Set(
    entries
      .filter((entry) => entry.reps === 0)
      .map((entry) => (entry.itemId ? `item:${entry.itemId}` : `exercise:${entry.exerciseId}`)),
  ).size;

/**
 * La duree d'une serie chronometree. Les anciennes series rangeaient la duree dans
 * `reps` : on la lit la, faute de `seconds`.
 * @param {SetEntry} entry
 */
export const secondsOf = (entry) => entry.seconds ?? entry.reps;
