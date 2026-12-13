/**
 * Ce qui distingue deux exercices du meme nom, et ce qu'ils travaillent : l'etiquette de la
 * machine, et une pastille par muscle — pleine pour le muscle principal, cerclee pour les
 * secondaires. Chaque muscle garde sa couleur partout ou il s'affiche ainsi.
 */
import { MUSCLES } from '../../shared/muscles.mjs';
import type { Exercise, Machine, Muscle } from '../types';
import './CatalogTags.css';

/**
 * Une couleur par muscle, fixe (le theme du joueur ne la change pas). Le jaune et le vert de
 * la barre de l'arene y disent un palier ; ici, ils ne nomment qu'un muscle.
 */
const COLORS: Record<Muscle, string> = {
  pecs: '#ff3b2f',
  dos: '#29b6d8',
  epaules: '#ff8a00',
  biceps: '#ffd400',
  triceps: '#d84fa0',
  quadriceps: '#21c07a',
  'ischios-fessiers': '#a77bff',
  abdos: '#f5f0e6',
};

/** La machine, sous le nom qu'on lit dessus. Rien pour un exercice d'avant les machines. */
export function MachineTag({ machine }: { machine: Machine | null }) {
  if (!machine) return null;
  return (
    <span data-machine={machine.id} className="catalog-machine label-text">
      {machine.name}
    </span>
  );
}

/** Les muscles d'un exercice : le principal d'abord, puis les secondaires. */
export function MuscleTags({ exercise }: { exercise: Exercise }) {
  const { muscle, secondary = [] } = exercise;
  if (!muscle) return null;
  const rows = [
    { id: muscle, role: 'primary' as const },
    ...secondary.map((id) => ({ id, role: 'secondary' as const })),
  ];
  return (
    <>
      {rows.map(({ id, role }) => (
        <span
          key={id}
          data-muscle-tag={id}
          data-role={role}
          aria-label={`${MUSCLES[id].label}, ${role === 'primary' ? 'principal' : 'secondaire'}`}
          className="catalog-muscle label-text"
          style={{ '--muscle-color': COLORS[id] }}
        >
          <span aria-hidden="true" className="catalog-dot" />
          <span aria-hidden="true">{MUSCLES[id].short}</span>
        </span>
      ))}
    </>
  );
}

/** La legende des pastilles, en tete d'une liste qui en porte. */
export function MuscleLegend() {
  return (
    <p className="catalog-legend label-text">
      <span className="catalog-muscle" data-role="primary">
        <span aria-hidden="true" className="catalog-dot" />
        principal
      </span>
      <span className="catalog-muscle" data-role="secondary">
        <span aria-hidden="true" className="catalog-dot" />
        secondaire
      </span>
    </p>
  );
}
