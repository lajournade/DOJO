/**
 * Les seize muscles ranges par famille, sur deux rangees de huit colonnes : pectoraux, dos,
 * epaules et tronc, puis bras et jambes. Chaque famille porte son en-tete (pictogramme et
 * nom) au-dessus de ses muscles, sur la largeur de ses colonnes : les colonnes des deux
 * rangees restent alignees. La barre de l'arene et les jauges de la semaine la partagent ;
 * chacune dessine l'en-tete et les muscles de chaque famille.
 */
import type { ReactNode } from 'react';
import { musclesOf } from '../../shared/muscles.mjs';
import type { MuscleFamily } from '../types';
import './MuscleGrid.css';

/** La grille : une famille (`MuscleFamilyGroup`) par element, dans l'ordre de `FAMILY_ORDER`. */
export function MuscleGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    // `role="list"` n'est pas redondant ici : Safari retire la semantique de liste a un
    // `<ul>` sans puces (`list-style-type: none`), et VoiceOver ne l'annoncerait plus.
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus
    <ul role="list" aria-label={label} className="muscle-grid">
      {children}
    </ul>
  );
}

/** Une famille, sur autant de colonnes qu'elle a de muscles : son en-tete, puis sa liste. */
export function MuscleFamilyGroup({
  family,
  children,
}: {
  family: MuscleFamily;
  children: ReactNode;
}) {
  return (
    <li
      data-family={family}
      data-single={musclesOf(family).length === 1 || undefined}
      className="muscle-family"
      style={{ '--family-span': musclesOf(family).length }}
    >
      {children}
    </li>
  );
}

/** Les muscles d'une famille : des `<li>`, un par colonne. */
export function MuscleFamilyList({ children }: { children: ReactNode }) {
  return (
    // `role="list"` : Safari retire la semantique de liste a un `<ul>` sans puces.
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus
    <ul role="list" className="muscle-family-list">
      {children}
    </ul>
  );
}
