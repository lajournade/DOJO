/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  catalogRows,
  exerciseIdFor,
  gymMachines,
  machineOf,
  searchCatalog,
  searchMachines,
} from '../../../src/store/catalog';
import type { AppState, Exercise } from '../../../src/types';
import { etat, joueur, vue } from '../../support/fabrique';

/**
 * Le catalogue tel qu'on y choisit un exercice : les exercices de la salle, leur machine, la
 * recherche par nom ou par machine, et la creation d'un exercice sur sa machine.
 */
const EXERCICES: Exercise[] = [
  { id: 'curl-halteres', name: 'Curl biceps', muscle: 'biceps', machineId: 'dumbbells' },
  { id: 'curl-poulie', name: 'Curl biceps', muscle: 'biceps', machineId: 'cable-tower' },
  { id: 'tirage', name: 'Tirage vertical', muscle: 'dos', machineId: 'lat-pulldown' },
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
      muscle: 'abdos',
      secondary: ['epaules'],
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
        muscle: 'biceps',
      },
      {
        id: 'gainage--ab-bench',
        name: 'gainage',
        machineId: 'ab-bench',
        muscle: 'abdos',
        secondary: ['epaules'],
        tracking: 'duration',
      },
      // Sans homonyme : ni muscle ni mesure, comme tout exercice neuf.
      { id: 'hip-thrust--hip-thrust', name: 'Hip thrust', machineId: 'hip-thrust' },
    ]);
    expect(m.queue.size).toBe(3);
  });
});
