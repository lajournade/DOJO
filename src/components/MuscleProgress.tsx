import { MUSCLES } from '../../shared/muscles.mjs';
import { effectiveSets } from '../format';
import { muscleIndex } from '../store/selectors';
import { doneSets, stepStatus } from '../store/session';
import { ZONE_SPOKEN, zoneOf } from '../store/volume';
import type { Volume } from '../store/volume';
import type { Exercise, LiveSession, Muscle } from '../types';
import { MuscleIcon } from './MuscleIcon';
import './MuscleProgress.css';

// `MUSCLES` est la liste des muscles : ses cles en sont l'ordre d'affichage.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
const muscleOrder = Object.keys(MUSCLES) as Muscle[];

interface Segment {
  id: string;
  active: boolean;
  done: boolean;
}

interface Props {
  live: LiveSession;
  exercises: Exercise[];
  /** Les series efficaces de la semaine, seance en cours comprise (`store/volume.ts`). */
  week: Volume;
}

/**
 * La barre des muscles de l'arene : le compteur de series efficaces de la semaine, qui monte
 * a chaque serie validee et colore le muscle (jaune au maintien, vert en progression), et un
 * segment par exercice de la seance, sous son muscle principal.
 */
export function MuscleProgress({ live, exercises, week }: Props) {
  const free = live.mode === 'free';
  const muscleOf = muscleIndex(exercises);
  const segmentsByMuscle = new Map<Muscle, Segment[]>();

  for (const [index, step] of live.plan.entries()) {
    const muscle = muscleOf.get(step.exerciseId);
    if (!muscle || !Object.hasOwn(MUSCLES, muscle)) continue;
    const segments = segmentsByMuscle.get(muscle) ?? [];
    segments.push({
      id: step.id,
      active: index === live.cursor.planIndex,
      done: free ? doneSets(live, index) > 0 : stepStatus(live, index) === 'done',
    });
    segmentsByMuscle.set(muscle, segments);
  }

  // Tous les muscles restent affiches, seance programmee ou libre, meme vides : la barre
  // montre aussi ce qui n'a pas encore ete travaille. La couleur d'un muscle ne dit que son
  // palier de la semaine ; le muscle en cours se reconnait a son cadre clair, sans couleur.
  return (
    // `role="list"` n'est pas redondant ici : Safari retire la semantique de liste a un
    // `<ul>` sans puces (`list-style-type: none`), et VoiceOver ne l'annoncerait plus.
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus
    <ul role="list" aria-label="Progression par muscle" className="muscle-progress">
      {muscleOrder.map((muscle) => {
        const segments = segmentsByMuscle.get(muscle) ?? [];
        const done = segments.filter((segment) => segment.done).length;
        const active = segments.some((segment) => segment.active);
        const sets = week.get(muscle) ?? 0;
        const zone = zoneOf(sets);
        const label = [
          MUSCLES[muscle].label,
          `${effectiveSets(sets)} séries efficaces cette semaine`,
          ZONE_SPOKEN[zone],
          segments.length > 0 && `${done} sur ${segments.length} exercices validés`,
          active && 'muscle actif',
        ]
          .filter((part) => typeof part === 'string')
          .join(', ');
        return (
          <li
            key={muscle}
            data-muscle={muscle}
            data-zone={zone}
            aria-current={active || undefined}
            aria-label={label}
            className="muscle-progress-tile"
          >
            <span aria-hidden="true" className="muscle-progress-icon">
              <MuscleIcon muscle={muscle} />
              {/* La cle rejoue l'animation a chaque serie qui fait monter le compteur. */}
              <span key={sets} data-count className="muscle-progress-count label-text">
                {effectiveSets(sets)}
              </span>
            </span>
            <span aria-hidden="true" className="muscle-progress-label label-text">
              {MUSCLES[muscle].short}
            </span>
            <span
              aria-hidden="true"
              className="muscle-progress-segments"
              style={{ '--segment-count': Math.max(1, segments.length) }}
            >
              {segments.map((segment) => (
                <span
                  key={segment.id}
                  data-status={segment.done ? 'done' : segment.active ? 'active' : 'pending'}
                />
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
