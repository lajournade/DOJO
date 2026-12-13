/**
 * Ce que montre la barre des muscles de l'arene, calcule hors du composant : pour chaque
 * famille, ses muscles et leur palier de la semaine, et les exercices de la seance qui la
 * travaillent en principal (un segment chacun, fini, en cours ou a venir).
 */
import { FAMILY_ORDER, MUSCLES, musclesOf } from '../../shared/muscles.mjs';
import type { Exercise, LiveSession, Muscle, MuscleFamily } from '../types';
import { muscleIndex } from './selectors';
import { doneSets, stepStatus } from './session';
import { zoneOf } from './volume';
import type { Volume, Zone } from './volume';

/** Un exercice de la seance, sous un muscle ou une famille qu'il travaille en principal. */
export interface Segment {
  id: string;
  /** Son rang dans le plan : les segments d'une famille suivent l'ordre de la seance. */
  index: number;
  active: boolean;
  done: boolean;
}

/** Un muscle : ses series efficaces de la semaine, son palier, et ses exercices du jour. */
export interface MuscleState {
  muscle: Muscle;
  sets: number;
  zone: Zone;
  segments: Segment[];
  /** L'exercice en cours le travaille en principal. */
  active: boolean;
}

/** Une famille : ses muscles, et les exercices du jour qui en travaillent au moins un. */
export interface FamilyState {
  family: MuscleFamily;
  muscles: MuscleState[];
  segments: Segment[];
  active: boolean;
  /** La somme des series de ses muscles : elle change a chaque serie qui y compte. */
  sets: number;
}

/** Les segments de la seance : un par exercice, sous chacun de ses muscles principaux. */
function segmentsByMuscle(live: LiveSession, exercises: Exercise[]) {
  const free = live.mode === 'free';
  const primaryOf = muscleIndex(exercises);
  const byMuscle = new Map<Muscle, Segment[]>();
  for (const [index, step] of live.plan.entries()) {
    const segment = {
      id: step.id,
      index,
      active: index === live.cursor.planIndex,
      done: free ? doneSets(live, index) > 0 : stepStatus(live, index) === 'done',
    };
    for (const muscle of primaryOf.get(step.exerciseId) ?? []) {
      if (!Object.hasOwn(MUSCLES, muscle)) continue;
      byMuscle.set(muscle, [...(byMuscle.get(muscle) ?? []), segment]);
    }
  }
  return byMuscle;
}

/** La barre entiere, famille par famille, dans l'ordre de `FAMILY_ORDER`. */
export function muscleBar(live: LiveSession, exercises: Exercise[], week: Volume): FamilyState[] {
  const byMuscle = segmentsByMuscle(live, exercises);
  return FAMILY_ORDER.map((family) => {
    const muscles = musclesOf(family).map((muscle) => {
      const segments = byMuscle.get(muscle) ?? [];
      const sets = week.get(muscle) ?? 0;
      return {
        muscle,
        sets,
        zone: zoneOf(sets),
        segments,
        active: segments.some((segment) => segment.active),
      };
    });
    // Un exercice qui travaille deux muscles de la famille n'y compte qu'une fois.
    const segments = [
      ...new Map(muscles.flatMap((m) => m.segments).map((s) => [s.id, s])).values(),
    ].toSorted((a, b) => a.index - b.index);
    return {
      family,
      muscles,
      segments,
      active: muscles.some((m) => m.active),
      sets: muscles.reduce((sum, m) => sum + m.sets, 0),
    };
  });
}
