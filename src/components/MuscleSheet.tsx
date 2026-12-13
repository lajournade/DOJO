/**
 * Le panneau d'une famille de muscles, ouvert depuis la barre de l'arene : il monte du bas de
 * l'ecran, sous le pouce. Chaque muscle y porte son compteur de series efficaces de la
 * semaine, colore par palier, et ses exercices du jour ; le toucher ouvre le catalogue sur les
 * exercices qui le travaillent. La derniere touche cherche sur toute la famille. Le fond, `✕`
 * ou Echap referment sans rien choisir.
 */
import { useEffect, useEffectEvent } from 'react';
import { motion } from 'motion/react';
import { MUSCLE_FAMILIES, MUSCLES } from '../../shared/muscles.mjs';
import { effectiveSets } from '../format';
import { focusOnFamily, focusOnMuscle } from '../store/catalog';
import type { MuscleFocus } from '../store/catalog';
import type { FamilyState, MuscleState } from '../store/muscleBar';
import { ZONE_SPOKEN } from '../store/volume';
import { MuscleIcon } from './MuscleIcon';
import './MuscleSheet.css';

interface Props {
  state: FamilyState;
  onFocus: (focus: MuscleFocus) => void;
  onClose: () => void;
}

export function MuscleSheet({ state, onFocus, onClose }: Props) {
  const { family, muscles } = state;
  const { label } = MUSCLE_FAMILIES[family];
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <div className="muscle-sheet-layer">
      <button
        type="button"
        aria-label="fermer les muscles"
        tabIndex={-1}
        onClick={onClose}
        className="muscle-sheet-backdrop"
      />
      {/* Ouvert par `open`, sans `showModal` : le fond et Echap sont geres ici. */}
      <motion.dialog
        open
        aria-modal="true"
        aria-label={label}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="muscle-sheet pad-x pad-bottom"
      >
        <header className="flex items-center gap-2 pb-2">
          <span className="text-impact">
            <MuscleIcon family={family} />
          </span>
          <h2 className="label-text min-w-0 flex-1 text-p2 uppercase text-bone">{label}</h2>
          <button
            type="button"
            aria-label="fermer"
            onClick={onClose}
            className="keycap h-11 w-11 shrink-0 bg-ink-2 text-p2 text-ash"
          >
            ✕
          </button>
        </header>
        <p className="label-text mb-2 text-p1 text-ash">
          séries efficaces de la semaine · toucher un muscle pour ses exercices
        </p>
        {/* `role="list"` : Safari retire la semantique de liste a un `<ul>` sans puces. */}
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus */}
        <ul role="list" className="grid gap-1.5">
          {muscles.map((muscle) => (
            <MuscleRow key={muscle.muscle} state={muscle} onFocus={onFocus} />
          ))}
        </ul>
        {muscles.length > 1 && (
          <button
            type="button"
            onClick={() => onFocus(focusOnFamily(family))}
            className="bevel-sm keycap label-text mt-3 w-full bg-ink-2 p-3 text-left text-p2 text-bone"
          >
            toute la famille →
          </button>
        )}
      </motion.dialog>
    </div>
  );
}

function MuscleRow({
  state: { muscle, sets, zone, segments, active },
  onFocus,
}: {
  state: MuscleState;
  onFocus: (focus: MuscleFocus) => void;
}) {
  const done = segments.filter((segment) => segment.done).length;
  const spoken = [
    MUSCLES[muscle].label,
    `${effectiveSets(sets)} séries efficaces cette semaine`,
    ZONE_SPOKEN[zone],
    segments.length > 0 && `${done} sur ${segments.length} exercices validés`,
    active && 'muscle actif',
    'voir ses exercices',
  ]
    .filter((part) => typeof part === 'string')
    .join(', ');
  return (
    <li data-muscle={muscle} data-zone={zone} aria-current={active || undefined}>
      <button
        type="button"
        aria-label={spoken}
        onClick={() => onFocus(focusOnMuscle(muscle))}
        className="muscle-sheet-row bevel-sm keycap"
      >
        <span aria-hidden="true" className="muscle-sheet-name label-text">
          {MUSCLES[muscle].label}
        </span>
        <span aria-hidden="true" data-count className="muscle-sheet-count label-text">
          {effectiveSets(sets)}
        </span>
        <span aria-hidden="true" className="muscle-sheet-zone label-text">
          {zone === 'growth' ? 'progression' : zone === 'maintain' ? 'maintien' : 'sous 6'}
        </span>
        <span aria-hidden="true" className="muscle-sheet-segments">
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
