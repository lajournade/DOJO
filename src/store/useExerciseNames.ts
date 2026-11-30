import { useMemo } from 'react';
import type { Exercise } from '../types';

/**
 * Les noms du catalogue, proposes en completion. Calcules une fois par catalogue : la
 * liste passe en prop a la saisie, qui ne doit pas se re-rendre a chaque appui du compteur.
 */
export function useExerciseNames(exercises: Exercise[]): string[] {
  return useMemo(() => exercises.map((e) => e.name), [exercises]);
}
