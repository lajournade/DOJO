import { FAMILY_ORDER, MUSCLE_FAMILIES, MUSCLES, musclesOf } from '../../shared/muscles.mjs';
import { effectiveSets } from '../format';
import { focusOnFamily, focusOnMuscle } from '../store/catalog';
import type { MuscleFocus } from '../store/catalog';
import { muscleIndex } from '../store/selectors';
import { doneSets, stepStatus } from '../store/session';
import { ZONE_SPOKEN, zoneOf } from '../store/volume';
import type { Volume } from '../store/volume';
import type { Exercise, LiveSession, Muscle } from '../types';
import { MuscleFamilyGroup, MuscleFamilyList, MuscleGrid } from './MuscleGrid';
import { MuscleIcon } from './MuscleIcon';
import './MuscleProgress.css';

interface Segment {
  id: string;
  active: boolean;
  done: boolean;
}

/** Un muscle qu'aucun exercice de la seance n'a pour principal. */
const NO_SEGMENTS: Segment[] = [];

interface Props {
  live: LiveSession;
  exercises: Exercise[];
  /** Les series efficaces de la semaine, seance en cours comprise (`store/volume.ts`). */
  week: Volume;
  /** Un muscle ou une famille touche : ouvrir le catalogue sur ses exercices. */
  onFocus: (focus: MuscleFocus) => void;
}

/**
 * La barre des muscles de l'arene, rangee par famille (`MuscleGrid`) : sur chaque muscle, le
 * compteur de series efficaces de la semaine, qui monte a chaque serie validee et colore le
 * muscle (jaune au maintien, vert en progression), et un segment par exercice de la seance
 * qui l'a pour principal. Toucher un muscle, ou l'en-tete d'une famille, ouvre le catalogue
 * sur les exercices qui le travaillent.
 */
export function MuscleProgress({ live, exercises, week, onFocus }: Props) {
  const free = live.mode === 'free';
  const primaryOf = muscleIndex(exercises);
  const segmentsByMuscle = new Map<Muscle, Segment[]>();

  for (const [index, step] of live.plan.entries()) {
    const segment = {
      id: step.id,
      active: index === live.cursor.planIndex,
      done: free ? doneSets(live, index) > 0 : stepStatus(live, index) === 'done',
    };
    for (const muscle of primaryOf.get(step.exerciseId) ?? []) {
      if (!Object.hasOwn(MUSCLES, muscle)) continue;
      segmentsByMuscle.set(muscle, [...(segmentsByMuscle.get(muscle) ?? []), segment]);
    }
  }

  // Tous les muscles restent affiches, seance programmee ou libre, meme vides : la barre
  // montre aussi ce qui n'a pas encore ete travaille. La couleur d'un muscle ne dit que son
  // palier de la semaine ; le muscle en cours se reconnait a son cadre clair, sans couleur.
  return (
    <div className="muscle-progress">
      <MuscleGrid label="Progression par muscle">
        {FAMILY_ORDER.map((family) => (
          <MuscleFamilyGroup key={family} family={family}>
            <button
              type="button"
              aria-label={`${MUSCLE_FAMILIES[family].label} : voir les exercices`}
              onClick={() => onFocus(focusOnFamily(family))}
              className="muscle-family-caption label-text"
            >
              <MuscleIcon family={family} />
              <span className="muscle-family-name">{MUSCLE_FAMILIES[family].short}</span>
            </button>
            <MuscleFamilyList>
              {musclesOf(family).map((muscle) => (
                <MuscleTile
                  key={muscle}
                  muscle={muscle}
                  segments={segmentsByMuscle.get(muscle) ?? NO_SEGMENTS}
                  sets={week.get(muscle) ?? 0}
                  onFocus={onFocus}
                />
              ))}
            </MuscleFamilyList>
          </MuscleFamilyGroup>
        ))}
      </MuscleGrid>
    </div>
  );
}

/**
 * Un muscle : son nom, son compteur de la semaine colore par palier, et un segment par
 * exercice de la seance qui l'a pour principal. Le toucher ouvre le catalogue sur lui.
 */
function MuscleTile({
  muscle,
  segments,
  sets,
  onFocus,
}: {
  muscle: Muscle;
  segments: Segment[];
  sets: number;
  onFocus: Props['onFocus'];
}) {
  const done = segments.filter((segment) => segment.done).length;
  const active = segments.some((segment) => segment.active);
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
      data-muscle={muscle}
      data-zone={zone}
      aria-current={active || undefined}
      className="muscle-progress-tile"
    >
      <button
        type="button"
        aria-label={label}
        onClick={() => onFocus(focusOnMuscle(muscle))}
        className="muscle-progress-button"
      >
        <span aria-hidden="true" className="muscle-progress-box">
          <span className="muscle-progress-label label-text">{MUSCLES[muscle].abbr}</span>
          {/* La cle rejoue l'animation a chaque serie qui fait monter le compteur. */}
          <span key={sets} data-count className="muscle-progress-count label-text">
            {effectiveSets(sets)}
          </span>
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
      </button>
    </li>
  );
}
