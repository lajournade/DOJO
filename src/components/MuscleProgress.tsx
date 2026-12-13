/**
 * La barre des muscles de l'arene : une tuile par famille (pectoraux, dos, epaules, tronc,
 * bras, jambes). Chaque tuile porte un point par muscle, colore par son palier de la semaine
 * (sans couleur sous 6, jaune au maintien, vert en progression), et un segment par exercice
 * de la seance qui travaille la famille en principal. La famille de l'exercice en cours a un
 * cadre clair. Toucher une tuile ouvre ses muscles (`MuscleSheet`) : leurs compteurs, et de
 * la, le catalogue sur les exercices d'un muscle.
 */
import { useState } from 'react';
import { MUSCLE_FAMILIES, MUSCLES } from '../../shared/muscles.mjs';
import { effectiveSets } from '../format';
import type { MuscleFocus } from '../store/catalog';
import { muscleBar } from '../store/muscleBar';
import type { FamilyState } from '../store/muscleBar';
import { ZONE_SPOKEN } from '../store/volume';
import type { Volume } from '../store/volume';
import type { Exercise, LiveSession, MuscleFamily } from '../types';
import { MuscleIcon } from './MuscleIcon';
import { MuscleSheet } from './MuscleSheet';
import './MuscleProgress.css';

interface Props {
  live: LiveSession;
  exercises: Exercise[];
  /** Les series efficaces de la semaine, seance en cours comprise (`store/volume.ts`). */
  week: Volume;
  /** Un muscle ou une famille choisis dans le panneau : ouvrir le catalogue sur ses exercices. */
  onFocus: (focus: MuscleFocus) => void;
}

export function MuscleProgress({ live, exercises, week, onFocus }: Props) {
  const families = muscleBar(live, exercises, week);
  // La famille dont le panneau est ouvert.
  const [open, setOpen] = useState<MuscleFamily | null>(null);
  const opened = families.find((state) => state.family === open);

  // Toutes les familles restent affichees, seance programmee ou libre, meme vides : la barre
  // montre aussi ce qui n'a pas encore ete travaille.
  return (
    <>
      {/* `role="list"` : Safari retire la semantique de liste a un `<ul>` sans puces. */}
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus */}
      <ul role="list" aria-label="Progression par muscle" className="muscle-progress">
        {families.map((state) => (
          <FamilyTile key={state.family} state={state} onOpen={setOpen} />
        ))}
      </ul>
      {opened && (
        <MuscleSheet
          state={opened}
          onClose={() => setOpen(null)}
          onFocus={(focus) => {
            setOpen(null);
            onFocus(focus);
          }}
        />
      )}
    </>
  );
}

/** Ce que dit une tuile aux lecteurs d'ecran : chaque muscle, son compte et son palier. */
function spokenFamily({ family, muscles, segments, active }: FamilyState) {
  const done = segments.filter((segment) => segment.done).length;
  return [
    MUSCLE_FAMILIES[family].label,
    ...muscles.map(
      ({ muscle, sets, zone }) =>
        `${MUSCLES[muscle].label} ${effectiveSets(sets)} séries efficaces, ${ZONE_SPOKEN[zone]}`,
    ),
    segments.length > 0 && `${done} sur ${segments.length} exercices validés`,
    active && 'famille active',
    'voir les muscles',
  ]
    .filter((part) => typeof part === 'string')
    .join(', ');
}

function FamilyTile({
  state,
  onOpen,
}: {
  state: FamilyState;
  onOpen: (family: MuscleFamily) => void;
}) {
  const { family, muscles, segments, active, sets } = state;
  return (
    <li data-family={family} aria-current={active || undefined} className="muscle-progress-tile">
      <button
        type="button"
        aria-label={spokenFamily(state)}
        aria-haspopup="dialog"
        onClick={() => onOpen(family)}
        className="muscle-progress-button"
      >
        <span aria-hidden="true" className="muscle-progress-box">
          <MuscleIcon family={family} scale={2} />
          <span className="muscle-progress-label label-text">{MUSCLE_FAMILIES[family].short}</span>
          {/* Un point par muscle ; la cle rejoue l'eclat a chaque serie qui y compte. */}
          <span key={sets} className="muscle-progress-pips">
            {muscles.map(({ muscle, zone }) => (
              <span key={muscle} data-muscle={muscle} data-zone={zone} />
            ))}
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
