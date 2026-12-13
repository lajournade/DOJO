/**
 * Le catalogue tel qu'on y choisit un exercice : chaque exercice avec sa machine, ceux de la
 * salle du joueur seulement, et la recherche floue sur le nom comme sur la machine.
 *
 * Un exercice neuf se cree d'un nom et d'une machine. Son identifiant en derive
 * (`curl-biceps--preacher-curl-bench`) : deux telephones qui le creent hors ligne tombent sur
 * le meme, et la fusion partielle d'`exercise.upsert` les reunit.
 */
import { MACHINE_CATEGORIES, machinesOfGym } from '../../shared/machines.mjs';
import { MUSCLE_FAMILIES, MUSCLES, musclesOf } from '../../shared/muscles.mjs';
import type { Exercise, Machine, MachineCategory, Muscle, MuscleFamily, UserView } from '../types';
import { slug } from './programs';
import { fold, searchBy } from './search';
import { dispatch } from './state';

/** Un exercice du catalogue et la machine ou il se joue (`null` : d'avant les machines). */
export interface CatalogRow {
  exercise: Exercise;
  machine: Machine | null;
}

type Catalog = Pick<UserView, 'exercises' | 'machines'>;

/** La machine d'un exercice du catalogue, s'il en a une. */
export function machineOf(catalog: Catalog, exerciseId: string): Machine | null {
  const machineId = catalog.exercises.find((e) => e.id === exerciseId)?.machineId;
  return catalog.machines.find((m) => m.id === machineId) ?? null;
}

/** Les machines de la salle du joueur (toutes, sans salle). */
export const gymMachines = (view: Pick<UserView, 'machines' | 'gyms' | 'user'>) =>
  machinesOfGym(view.machines, view.gyms, view.user.gymId);

/**
 * Les exercices qu'on peut jouer dans la salle du joueur, par nom puis par machine. Un
 * exercice sans machine (d'avant les machines) reste proposable partout.
 */
export function catalogRows(view: Pick<UserView, 'exercises' | 'machines' | 'gyms' | 'user'>) {
  const here = new Set(gymMachines(view).map((m) => m.id));
  return view.exercises
    .map((exercise) => ({ exercise, machine: machineOf(view, exercise.id) }))
    .filter(({ machine }) => machine === null || here.has(machine.id))
    .toSorted(
      (a, b) =>
        a.exercise.name.localeCompare(b.exercise.name, 'fr') ||
        (a.machine?.name ?? '').localeCompare(b.machine?.name ?? '', 'fr'),
    );
}

const machineText = (machine: Machine | null) =>
  machine ? `${machine.name} ${machine.aka ?? ''}` : '';

/** Les exercices qui repondent a la saisie, par leur nom ou par leur machine. Vide : tous. */
export function searchCatalog(rows: CatalogRow[], query: string): CatalogRow[] {
  if (!fold(query).trim()) return rows;
  return searchBy(rows, query, (row) => `${row.exercise.name} ${machineText(row.machine)}`);
}

/** Les muscles dont on cherche les exercices : une case de la barre de l'arene, ou une famille. */
export interface MuscleFocus {
  label: string;
  muscles: Muscle[];
}

export const focusOnMuscle = (muscle: Muscle): MuscleFocus => ({
  label: MUSCLES[muscle].label,
  muscles: [muscle],
});

export const focusOnFamily = (family: MuscleFamily): MuscleFocus => ({
  label: MUSCLE_FAMILIES[family].label,
  muscles: musclesOf(family),
});

/**
 * La liste du catalogue, en sections : une seule sans filtre ; avec un filtre par muscle, les
 * exercices qui le travaillent en principal, puis ceux qui le travaillent en secondaire.
 */
export function catalogSections(rows: CatalogRow[], filter: MuscleFocus | null) {
  if (!filter) return [{ title: null, rows }];
  const works = (list: Muscle[] = []) => list.some((muscle) => filter.muscles.includes(muscle));
  const primary = rows.filter(({ exercise }) => works(exercise.primary));
  const secondary = rows.filter(
    ({ exercise }) => !works(exercise.primary) && works(exercise.secondary),
  );
  return [
    { title: 'en principal', rows: primary },
    { title: 'en secondaire', rows: secondary },
  ];
}

/** Les machines qui repondent a la saisie, rangees par famille dans l'ordre des familles. */
export function searchMachines(machines: Machine[], query: string) {
  const found = fold(query).trim() ? searchBy(machines, query, machineText) : machines;
  const categories = Object.keys(MACHINE_CATEGORIES).filter(
    (key): key is MachineCategory => key in MACHINE_CATEGORIES,
  );
  return categories
    .map((category) => ({
      category,
      label: MACHINE_CATEGORIES[category].label,
      machines: found.filter((m) => m.category === category),
    }))
    .filter((group) => group.machines.length > 0);
}

/** L'identifiant d'un exercice neuf : son nom, et sa machine qui le distingue d'un homonyme. */
export const exerciseIdFor = (name: string, machineId: string) => `${slug(name)}--${machineId}`;

/**
 * L'exercice de ce nom sur cette machine : celui du catalogue s'il existe, sinon un neuf, qui
 * entre au catalogue. Un homonyme sur une autre machine lui prete ses muscles et sa mesure —
 * un curl reste un curl, sur un banc ou a la poulie. Sans homonyme, il travaille en principal
 * les muscles d'ou on l'a cherche (`muscles`, la case touchee dans la barre de l'arene). Rend
 * son identifiant, `null` sans nom.
 */
export function ensureExercise(
  catalog: Catalog,
  name: string,
  machineId: string,
  muscles: readonly Muscle[] = [],
): string | null {
  const label = name.trim();
  if (!slug(label)) return null;
  const same = catalog.exercises.find(
    (e) => e.machineId === machineId && slug(e.name) === slug(label),
  );
  if (same) return same.id;
  const id = exerciseIdFor(label, machineId);
  const twin = catalog.exercises.find((e) => slug(e.name) === slug(label));
  const exercise: Exercise = { id, name: label, machineId };
  if (twin?.primary?.length) exercise.primary = twin.primary;
  else if (muscles.length > 0) exercise.primary = [...muscles];
  if (twin?.secondary) exercise.secondary = twin.secondary;
  if (twin?.tracking) exercise.tracking = twin.tracking;
  dispatch('exercise.upsert', { exercise });
  return id;
}
