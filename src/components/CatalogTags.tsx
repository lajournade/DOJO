/**
 * Ce qui distingue deux exercices du meme nom, et ce qu'ils travaillent : l'etiquette de la
 * machine, et une pastille par muscle — pleine pour les muscles principaux, cerclee pour les
 * secondaires. Chaque famille de muscles garde sa couleur partout ou elle s'affiche ainsi.
 */
import { MUSCLES } from '../../shared/muscles.mjs';
import type { Exercise, Machine, MuscleFamily } from '../types';
import './CatalogTags.css';

/**
 * Une couleur par famille de muscles, fixe (le theme du joueur ne la change pas) : seize
 * couleurs ne se distingueraient plus, le nom du muscle suit la pastille. Le jaune et le vert
 * de la barre de l'arene y disent un palier ; ici, ils ne nomment qu'une famille.
 */
const COLORS: Record<MuscleFamily, string> = {
  pecs: '#ff3b2f',
  dos: '#29b6d8',
  epaules: '#ff8a00',
  tronc: '#f5f0e6',
  bras: '#d84fa0',
  jambes: '#21c07a',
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

/** Les muscles d'un exercice : les principaux d'abord, puis les secondaires. */
export function MuscleTags({ exercise }: { exercise: Exercise }) {
  const { primary = [], secondary = [] } = exercise;
  const rows = [
    ...primary.map((id) => ({ id, role: 'primary' as const })),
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
          style={{ '--muscle-color': COLORS[MUSCLES[id].family] }}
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
