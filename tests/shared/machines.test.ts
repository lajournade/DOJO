import { describe, expect, it } from 'vitest';
import {
  GYMS,
  LEGACY_EXERCISES,
  MACHINES,
  MACHINE_CATEGORIES,
  machinesOfGym,
  migrateMachines,
} from '../../shared/machines.mjs';
import { etat, journal, serie } from '../support/fabrique';

/** Un etat d'avant les machines : la forme courante, sans `gyms` ni `machines`. */
function avant(patch: Parameters<typeof etat>[0] = {}) {
  const { gyms: _gyms, machines: _machines, ...rest } = etat(patch);
  return rest;
}

describe('le parc de machines', () => {
  it('a des identifiants uniques, chacun dans une famille connue', () => {
    const ids = MACHINES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const machine of MACHINES) expect(MACHINE_CATEGORIES).toHaveProperty(machine.category);
  });

  it('range chaque exercice d’avant sur une machine du parc, et ne fond que dans la table', () => {
    const ids = new Set(MACHINES.map((m) => m.id));
    const legacy = Object.values(LEGACY_EXERCISES);
    expect(legacy.map((row) => row.machineId).filter((id) => !ids.has(id))).toStrictEqual([]);
    const into = legacy.map((row) => row.into).filter((id) => id !== undefined);
    expect(into.filter((id) => !(id in LEGACY_EXERCISES))).toStrictEqual([]);
    expect(into).toHaveLength(5);
  });

  it('borne une salle a ses marques et au materiel sans marque ; une salle inconnue, a tout', () => {
    const basicFit = machinesOfGym(MACHINES, GYMS, 'basic-fit');
    expect(basicFit).toHaveLength(MACHINES.length);
    const autre = [{ id: 'autre', name: 'Autre', brands: ['Hammer'] }];
    expect(machinesOfGym(MACHINES, autre, 'autre').every((m) => m.brand === null)).toBe(true);
    expect(machinesOfGym(MACHINES, autre, 'inconnue')).toBe(MACHINES);
  });
});

describe(migrateMachines, () => {
  it('ne touche pas un etat deja equipe', () => {
    const state = etat();
    const copie = structuredClone(state);
    expect(migrateMachines(state)).toBe(false);
    expect(state).toStrictEqual(copie);
  });

  it('ne fond pas dans un exercice oublie : le joue garde sa place sous le nom simple', () => {
    const state = avant({
      exercises: [
        { id: 'bench-presss', name: 'Bench presss' },
        { id: 'barbell-bench-press', name: 'Barbell Bench Press' },
      ],
      logs: [journal({ date: '2026-11-23', series: [serie('bench-presss', 1, 40, 8)] })],
    });
    expect(migrateMachines(state)).toBe(true);
    expect(state.exercises).toStrictEqual([
      { id: 'bench-presss', name: 'Développé couché', machineId: 'flat-bench-press' },
    ]);
    expect(state.logs[0].entries[0]).toMatchObject({
      exerciseId: 'bench-presss',
      exerciseName: 'Développé couché',
    });
  });

  it('retire les lignes jamais jouees, et garde le nom fige d’un exercice hors catalogue', () => {
    const state = avant({
      logs: [
        journal({
          date: '2026-11-23',
          series: [
            serie('dips', 1, 0, 8),
            { ...serie('hors-catalogue', 1, 0, 8), exerciseName: 'Vieux' },
          ],
        }),
      ],
    });
    migrateMachines(state);
    expect(state.exercises.map((e) => e.id)).toStrictEqual(['dips']);
    expect(state.logs[0].entries.map((e) => e.exerciseName)).toStrictEqual(['Dips', 'Vieux']);
    // Le programme de la fabrique ne prescrivait que des exercices jamais joues.
    expect(state.programs[0].sessions.map((s) => s.items)).toStrictEqual([[], []]);
  });
});
