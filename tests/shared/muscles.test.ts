import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EXERCISE_MUSCLES,
  FAMILY_ORDER,
  MUSCLE_FAMILIES,
  MUSCLE_ORDER,
  MUSCLES,
  isMuscle,
  musclesOf,
  withExerciseMuscles,
} from '../../shared/muscles.mjs';

/** Les identifiants d'exercice d'un fichier du depot : du catalogue, des items, des operations. */
function collectIds(value: unknown, ids: Set<string>, key = ''): void {
  if (Array.isArray(value)) {
    for (const item of value) collectIds(item, ids, key);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [name, inner] of Object.entries(value)) {
    if (name === 'exerciseId' && typeof inner === 'string') ids.add(inner);
    else if (name === 'id' && typeof inner === 'string' && key === 'exercise') ids.add(inner);
    else collectIds(inner, ids, name === 'exercises' ? 'exercise' : name);
  }
}

describe(withExerciseMuscles, () => {
  it('complete un exercice connu de la table, principaux et secondaires', () => {
    expect(withExerciseMuscles({ id: 'squat-barre', name: 'Squat' })).toStrictEqual({
      id: 'squat-barre',
      name: 'Squat',
      primary: ['quadriceps', 'fessiers'],
      secondary: ['adducteurs', 'lombaires'],
    });
  });

  it('ne partage pas ses listes avec la table : un exercice modifie ne la touche pas', () => {
    const squat = withExerciseMuscles({ id: 'squat-barre', name: 'Squat' });
    squat.primary?.push('mollets');
    expect(EXERCISE_MUSCLES['squat-barre'].primary).toStrictEqual(['quadriceps', 'fessiers']);
  });

  it("rend l'objet d'origine quand il n'y a rien a changer", () => {
    const inconnu = { id: 'curl-libre', name: 'Curl libre' };
    expect(withExerciseMuscles(inconnu)).toBe(inconnu);
    const classe = { id: 'gainage', name: 'Gainage', primary: ['abdos' as const] };
    expect(withExerciseMuscles(classe)).toBe(classe);
  });

  it('garde les muscles deja poses sous la forme courante, meme si la table en dit d’autres', () => {
    const gainage = {
      id: 'gainage',
      name: 'Gainage',
      primary: ['lombaires' as const],
      secondary: ['abdos' as const],
    };
    expect(withExerciseMuscles(gainage)).toBe(gainage);
  });

  it('reclasse un exercice d’avant par la table revue, quel que soit son ancien muscle', () => {
    // L'ancien classement mettait le squat sur les quadriceps, les ischios en secondaire.
    expect(
      withExerciseMuscles({
        id: 'squat-barre',
        name: 'Squat',
        muscle: 'quadriceps',
        secondary: ['ischios-fessiers'],
      }),
    ).toStrictEqual({
      id: 'squat-barre',
      name: 'Squat',
      primary: ['quadriceps', 'fessiers'],
      secondary: ['adducteurs', 'lombaires'],
    });
  });

  it("traduit les anciens muscles d'un exercice que la table ne connait pas", () => {
    expect(
      withExerciseMuscles({
        id: 'hip-perso',
        name: 'Hip perso',
        muscle: 'ischios-fessiers',
        secondary: ['dos', 'epaules', 'ischios-fessiers', 'inconnu'],
      }),
    ).toStrictEqual({
      id: 'hip-perso',
      name: 'Hip perso',
      primary: ['ischios', 'fessiers'],
      secondary: ['dorsaux', 'deltoide-lateral'],
    });
  });

  it('garde les principaux poses quand un client d’avant y fusionne son ancien muscle', () => {
    expect(
      withExerciseMuscles({
        id: 'curl-perso',
        name: 'Curl perso',
        primary: ['biceps' as const],
        muscle: 'triceps',
      }),
    ).toStrictEqual({ id: 'curl-perso', name: 'Curl perso', primary: ['biceps'], secondary: [] });
  });

  it('traduit des muscles qui n’existent plus, meme sous la forme courante', () => {
    const exercise = { id: 'perso', name: 'Perso', primary: ['dos'], secondary: ['epaules'] };
    // Un fichier d'avant : des muscles qui n'existent plus.
    expect(withExerciseMuscles(exercise as unknown as { id: string })).toStrictEqual({
      id: 'perso',
      name: 'Perso',
      primary: ['dorsaux'],
      secondary: ['deltoide-lateral'],
    });
  });

  it("remplace l'ancienne famille : par la table, sinon par la famille, sinon par rien", () => {
    expect(
      withExerciseMuscles({ id: 'squat-barre', name: 'Squat', family: 'quads' }),
    ).toStrictEqual({
      id: 'squat-barre',
      name: 'Squat',
      primary: ['quadriceps', 'fessiers'],
      secondary: ['adducteurs', 'lombaires'],
    });
    expect(
      withExerciseMuscles({ id: 'rowing-barre', name: 'Rowing', family: 'horizontal-pull' }),
    ).toStrictEqual({
      id: 'rowing-barre',
      name: 'Rowing',
      primary: ['dorsaux', 'trapezes'],
      secondary: [],
    });
    // L'isolation des bras melangeait trois muscles : elle ne se traduit pas.
    expect(
      withExerciseMuscles({ id: 'curl-libre', name: 'Curl', family: 'arm-shoulder-isolation' }),
    ).toStrictEqual({ id: 'curl-libre', name: 'Curl' });
  });

  it('connait tous les exercices du depot, et ceux crees a la volee en salle', () => {
    const scripts = join(import.meta.dirname, '../../scripts');
    const ids = new Set<string>(['bench-presss']); // La faute de frappe est dans le journal.
    for (const file of readdirSync(scripts).filter((name) => name.endsWith('.json'))) {
      collectIds(JSON.parse(readFileSync(join(scripts, file), 'utf8')), ids);
    }
    expect(ids.size).toBeGreaterThan(20);
    expect([...ids].filter((id) => !Object.hasOwn(EXERCISE_MUSCLES, id))).toStrictEqual([]);
  });

  it('classe chaque exercice sur des muscles connus, au moins un principal, sans doublon', () => {
    for (const { primary, secondary } of Object.values(EXERCISE_MUSCLES)) {
      expect(primary.length).toBeGreaterThan(0);
      for (const muscle of [...primary, ...secondary]) expect(isMuscle(muscle)).toBe(true);
      expect(new Set([...primary, ...secondary]).size).toBe(primary.length + secondary.length);
    }
  });

  it('range les seize muscles en six familles, deux rangees de huit', () => {
    expect(MUSCLE_ORDER).toHaveLength(16);
    expect(FAMILY_ORDER.map((family) => musclesOf(family).length)).toStrictEqual([
      1, 3, 3, 1, 3, 5,
    ]);
    // L'ordre des muscles suit celui des familles : la barre les lit dans cet ordre.
    expect(FAMILY_ORDER.flatMap((family) => musclesOf(family))).toStrictEqual(MUSCLE_ORDER);
    for (const muscle of MUSCLE_ORDER) {
      expect(MUSCLE_FAMILIES).toHaveProperty(MUSCLES[muscle].family);
      expect(MUSCLES[muscle].abbr.length).toBeLessThanOrEqual(4);
    }
  });

  it('polyarticulaires : plusieurs principaux ; isolation : un seul', () => {
    expect(EXERCISE_MUSCLES['souleve-de-terre'].primary).toStrictEqual([
      'fessiers',
      'ischios',
      'lombaires',
    ]);
    expect(EXERCISE_MUSCLES['dips-lestes'].primary).toStrictEqual(['pecs', 'triceps']);
    expect(EXERCISE_MUSCLES['seated-row'].primary).toStrictEqual(['dorsaux', 'trapezes']);
    expect(EXERCISE_MUSCLES['leg-extension']).toStrictEqual({
      primary: ['quadriceps'],
      secondary: [],
    });
  });
});
