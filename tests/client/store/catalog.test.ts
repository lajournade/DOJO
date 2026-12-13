/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  catalogRows,
  catalogSections,
  exerciseIdFor,
  focusOnFamily,
  focusOnMuscle,
  gymMachines,
  machineOf,
  searchCatalog,
  searchMachines,
} from '../../../src/store/catalog';
import type { CatalogRow } from '../../../src/store/catalog';
import type { AppState, Exercise } from '../../../src/types';
import { etat, joueur, vue } from '../../support/fabrique';

/**
 * Le catalogue tel qu'on y choisit un exercice : les exercices de la salle, leur machine, la
 * recherche par nom ou par machine, et la creation d'un exercice sur sa machine.
 */
const EXERCICES: Exercise[] = [
  { id: 'curl-halteres', name: 'Curl biceps', primary: ['biceps'], machineId: 'dumbbells' },
  { id: 'curl-poulie', name: 'Curl biceps', primary: ['biceps'], machineId: 'cable-tower' },
  { id: 'tirage', name: 'Tirage vertical', primary: ['dorsaux'], machineId: 'lat-pulldown' },
  { id: 'ancien', name: 'Ancien exercice' },
  // Une machine d'une marque que la salle n'a pas.
  { id: 'presse-ailleurs', name: 'Presse', machineId: 'presse-hammer' },
];

function catalogue(gymId: string | null = 'basic-fit'): AppState {
  const state = etat({ exercises: EXERCICES, users: [joueur({ gymId })] });
  state.machines.push({
    id: 'presse-hammer',
    name: 'Hammer Press',
    brand: 'Hammer',
    category: 'plate',
  });
  return state;
}

describe('le catalogue de la salle', () => {
  it("rend la machine d'un exercice, ou rien", () => {
    const view = vue(catalogue());
    expect(machineOf(view, 'tirage')?.name).toBe('Lat Pulldown');
    expect(machineOf(view, 'ancien')).toBeNull();
    expect(machineOf(view, 'absent')).toBeNull();
  });

  it('ne montre que les machines de la salle, et le materiel sans marque ; sans salle, tout', () => {
    const ici = gymMachines(vue(catalogue()));
    expect(ici.some((m) => m.id === 'presse-hammer')).toBe(false);
    expect(ici.some((m) => m.id === 'dumbbells')).toBe(true);
    expect(gymMachines(vue(catalogue(null))).some((m) => m.id === 'presse-hammer')).toBe(true);

    expect(catalogRows(vue(catalogue())).map((r) => r.exercise.id)).toStrictEqual([
      'ancien',
      // Deux homonymes : la machine les range (Cable Tower avant Dumbbells).
      'curl-poulie',
      'curl-halteres',
      'tirage',
    ]);
    expect(catalogRows(vue(catalogue(null))).map((r) => r.exercise.id)).toContain(
      'presse-ailleurs',
    );
  });

  it('cherche par nom, par machine ou par un autre nom de la machine ; vide, tout', () => {
    const rows = catalogRows(vue(catalogue()));
    expect(searchCatalog(rows, '  ')).toBe(rows);
    expect(searchCatalog(rows, 'curl').map((r) => r.exercise.id)).toStrictEqual([
      'curl-poulie',
      'curl-halteres',
    ]);
    expect(searchCatalog(rows, 'curl halteres').map((r) => r.exercise.id)).toStrictEqual([
      'curl-halteres',
    ]);
    expect(searchCatalog(rows, 'lat machine').map((r) => r.exercise.id)).toStrictEqual(['tirage']);
  });

  it('range les machines par famille, dans leur ordre, et filtre par la saisie', () => {
    const { machines } = etat();
    expect(searchMachines(machines, '').map((g) => g.label)).toStrictEqual([
      'Machines guidées',
      'Machines à disques',
      'Câbles et postes',
      'Racks, bancs et poids libres',
      'Cardio',
    ]);
    const poulie = searchMachines(machines, 'poulie');
    expect(poulie.map((g) => g.category)).toStrictEqual(['cable']);
    expect(poulie[0].machines.map((m) => m.id)).toStrictEqual(['cable-crossover', 'cable-tower']);
    expect(searchMachines(machines, 'zzz')).toStrictEqual([]);
  });

  it("derive l'identifiant du nom et de la machine", () => {
    expect(exerciseIdFor('Extension triceps', 'cable-tower')).toBe(
      'extension-triceps--cable-tower',
    );
  });
});

describe('creer un exercice sur sa machine', () => {
  beforeEach(() => localStorage.clear());

  async function charger(depart: AppState) {
    vi.resetModules();
    const state = await import('../../../src/store/state');
    const catalog = await import('../../../src/store/catalog');
    const { queue } = await import('../../../src/store/queue');
    state.setState(depart);
    state.setCurrentUser('u-1');
    return { ...state, ...catalog, queue };
  }

  it("reprend l'exercice de ce nom sur cette machine, sans rien ecrire", async () => {
    const m = await charger(catalogue());
    expect(m.ensureExercise(m.getView(), ' curl BICEPS ', 'dumbbells')).toBe('curl-halteres');
    expect(m.ensureExercise(m.getView(), ' !! ', 'dumbbells')).toBeNull();
    expect(m.queue.size).toBe(0);
  });

  it('cree un homonyme sur une autre machine, qui herite des muscles et de la mesure', async () => {
    const depart = catalogue();
    depart.exercises.push({
      id: 'gainage',
      name: 'Gainage',
      primary: ['abdos'],
      secondary: ['lombaires'],
      tracking: 'duration',
      machineId: 'mat',
    });
    const m = await charger(depart);
    expect(m.ensureExercise(m.getView(), 'Curl biceps', 'preacher-curl-bench')).toBe(
      'curl-biceps--preacher-curl-bench',
    );
    expect(m.ensureExercise(m.getView(), 'gainage', 'ab-bench')).toBe('gainage--ab-bench');
    expect(m.ensureExercise(m.getView(), 'Hip thrust', 'hip-thrust')).toBe(
      'hip-thrust--hip-thrust',
    );
    const { exercises } = m.getView();
    expect(exercises.slice(-3)).toStrictEqual([
      {
        id: 'curl-biceps--preacher-curl-bench',
        name: 'Curl biceps',
        machineId: 'preacher-curl-bench',
        primary: ['biceps'],
      },
      {
        id: 'gainage--ab-bench',
        name: 'gainage',
        machineId: 'ab-bench',
        primary: ['abdos'],
        secondary: ['lombaires'],
        tracking: 'duration',
      },
      // Sans homonyme : ni muscle ni mesure, comme tout exercice neuf.
      { id: 'hip-thrust--hip-thrust', name: 'Hip thrust', machineId: 'hip-thrust' },
    ]);
    expect(m.queue.size).toBe(3);
  });

  it("cree depuis un muscle : l'exercice le travaille en principal, sauf homonyme", async () => {
    const m = await charger(structuredClone(catalogue()));
    expect(m.ensureExercise(m.getView(), 'Mollets debout', 'calf-raise', ['mollets'])).toBe(
      'mollets-debout--calf-raise',
    );
    // Un homonyme sait mieux : un curl reste un curl.
    m.ensureExercise(m.getView(), 'Curl biceps', 'ez-bar', ['mollets']);
    expect(m.getView().exercises.slice(-2)).toStrictEqual([
      {
        id: 'mollets-debout--calf-raise',
        name: 'Mollets debout',
        machineId: 'calf-raise',
        primary: ['mollets'],
      },
      { id: 'curl-biceps--ez-bar', name: 'Curl biceps', machineId: 'ez-bar', primary: ['biceps'] },
    ]);
  });
});

describe(catalogSections, () => {
  const rangees = (rows: CatalogRow[]) => rows.map((row) => row.exercise.id);
  const exercices: Exercise[] = [
    { id: 'squat', name: 'Squat', primary: ['quadriceps', 'fessiers'], secondary: ['lombaires'] },
    { id: 'hip-thrust', name: 'Hip thrust', primary: ['fessiers'], secondary: ['ischios'] },
    { id: 'rdl', name: 'Souleve roumain', primary: ['ischios', 'fessiers'], secondary: [] },
    { id: 'leg-curl', name: 'Leg curl', primary: ['ischios'] },
    { id: 'curl', name: 'Curl' },
  ];
  const lignes: CatalogRow[] = exercices.map((exercise) => ({ exercise, machine: null }));

  it('sans filtre, une seule section : tout le catalogue', () => {
    const [tous, ...reste] = catalogSections(lignes, null);
    expect(tous.title).toBeNull();
    expect(rangees(tous.rows)).toHaveLength(5);
    expect(reste).toStrictEqual([]);
  });

  it('un muscle : ceux qui le travaillent en principal, puis en secondaire', () => {
    const [principal, secondaire] = catalogSections(lignes, {
      label: 'Ischio-jambiers',
      muscles: ['ischios'],
    });
    expect(principal.title).toBe('en principal');
    expect(rangees(principal.rows)).toStrictEqual(['rdl', 'leg-curl']);
    expect(secondaire.title).toBe('en secondaire');
    expect(rangees(secondaire.rows)).toStrictEqual(['hip-thrust']);
  });

  it("une famille : un exercice principal sur l'un de ses muscles n'est pas repete en secondaire", () => {
    const [principal, secondaire] = catalogSections(lignes, {
      label: 'Dos',
      muscles: ['dorsaux', 'trapezes', 'lombaires'],
    });
    expect(rangees(principal.rows)).toStrictEqual([]);
    expect(rangees(secondaire.rows)).toStrictEqual(['squat']);
    const [jambes, aucun] = catalogSections(lignes, {
      label: 'Jambes',
      muscles: ['quadriceps', 'ischios', 'fessiers'],
    });
    expect(rangees(jambes.rows)).toStrictEqual(['squat', 'hip-thrust', 'rdl', 'leg-curl']);
    expect(aucun.rows).toStrictEqual([]);
  });
});

describe(focusOnFamily, () => {
  it('nomme le muscle ou la famille, et en donne les muscles', () => {
    expect(focusOnMuscle('deltoide-posterieur')).toStrictEqual({
      label: 'Deltoïde postérieur',
      muscles: ['deltoide-posterieur'],
    });
    expect(focusOnFamily('epaules')).toStrictEqual({
      label: 'Épaules',
      muscles: ['deltoide-anterieur', 'deltoide-lateral', 'deltoide-posterieur'],
    });
  });
});
