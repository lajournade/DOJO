import { describe, expect, it } from 'vitest';
import { EXERCISE_MUSCLES, MUSCLES, withExerciseMuscles } from '../../shared/muscles.mjs';

describe(withExerciseMuscles, () => {
  it('complete un exercice connu de la table, muscles secondaires compris', () => {
    expect(withExerciseMuscles({ id: 'barbell-bench-press', name: 'Bench' })).toStrictEqual({
      id: 'barbell-bench-press',
      name: 'Bench',
      muscle: 'pecs',
      secondary: ['triceps', 'epaules'],
    });
  });

  it("rend l'objet d'origine quand il n'y a rien a changer", () => {
    const inconnu = { id: 'curl-libre', name: 'Curl libre' };
    expect(withExerciseMuscles(inconnu)).toBe(inconnu);
    const classe = { id: 'gainage', name: 'Gainage', muscle: 'abdos' as const };
    expect(withExerciseMuscles(classe)).toBe(classe);
  });

  it("garde le muscle deja pose, meme si la table en dit un autre, et retire l'ancienne famille", () => {
    expect(
      withExerciseMuscles({ id: 'gainage', name: 'Gainage', muscle: 'dos', family: 'core' }),
    ).toStrictEqual({ id: 'gainage', name: 'Gainage', muscle: 'dos' });
  });

  it("remplace l'ancienne famille : par la table, sinon par la famille, sinon par rien", () => {
    expect(
      withExerciseMuscles({ id: 'squat-barre', name: 'Squat', family: 'quads' }),
    ).toStrictEqual({
      id: 'squat-barre',
      name: 'Squat',
      muscle: 'quadriceps',
      secondary: ['ischios-fessiers'],
    });
    expect(
      withExerciseMuscles({ id: 'rowing-barre', name: 'Rowing', family: 'horizontal-pull' }),
    ).toStrictEqual({ id: 'rowing-barre', name: 'Rowing', muscle: 'dos' });
    // L'isolation des bras melangeait trois muscles : elle ne se traduit pas.
    expect(
      withExerciseMuscles({ id: 'curl-libre', name: 'Curl', family: 'arm-shoulder-isolation' }),
    ).toStrictEqual({ id: 'curl-libre', name: 'Curl' });
  });

  it('ne connait que les huit muscles', () => {
    expect(Object.keys(MUSCLES)).toHaveLength(8);
    for (const { muscle, secondary = [] } of Object.values(EXERCISE_MUSCLES)) {
      expect(Object.keys(MUSCLES)).toContain(muscle);
      for (const other of secondary) {
        expect(Object.keys(MUSCLES)).toContain(other);
        expect(other).not.toBe(muscle);
      }
    }
  });
});
