import { describe, expect, it } from 'vitest';
import { exerciseProgress } from '../../../src/store/statistics';
import type { SessionLog } from '../../../src/types';
import { etat, journal, serie, vue } from '../../support/fabrique';

/** La lecture de l'ecran Statistiques, sans l'ecran : bornes, valeurs absentes, ordre. */
describe(exerciseProgress, () => {
  const periode = (logs: SessionLog[]) => vue(etat({ logs }));

  it('ne lit rien sur une periode a l’envers', () => {
    const state = periode([journal({ date: '2026-09-10', series: [serie('dips', 1, 10, 8)] })]);
    expect(exerciseProgress(state, '2026-09-11', '2026-09-01')).toStrictEqual([]);
  });

  it('borne la periode inclusivement', () => {
    const state = periode([
      journal({ id: 'a', date: '2026-09-01', series: [serie('dips', 1, 10, 8)] }),
      journal({ id: 'b', date: '2026-09-10', series: [serie('dips', 1, 20, 8)] }),
      journal({ id: 'c', date: '2026-09-11', series: [serie('dips', 1, 99, 8)] }),
    ]);
    expect(exerciseProgress(state, '2026-09-01', '2026-09-10')).toMatchObject([
      { exerciseId: 'dips', first: 10, last: 20, delta: 10, sessions: 2 },
    ]);
  });

  it('garde la meilleure valeur de chaque seance, et une seance sans charge ne dit rien', () => {
    const state = periode([
      journal({
        id: 'a',
        date: '2026-09-01',
        series: [serie('dips', 1, 10, 8), serie('dips', 2, 15, 6), serie('dips', 3, 5, 10)],
      }),
      // Au poids du corps : aucune charge, la progression ne se mesure pas.
      journal({ id: 'b', date: '2026-09-05', series: [serie('dips', 1, null, 12)] }),
    ]);
    expect(exerciseProgress(state, '2026-09-01', '2026-09-30')).toMatchObject([
      { first: 15, last: null, delta: null, sessions: 2 },
    ]);
  });

  it('classe les ex aequo par nom, a la francaise', () => {
    const state = periode([
      journal({
        date: '2026-09-01',
        series: [serie('traction', 1, 0, 5), serie('developpe-couche', 1, 50, 10)],
      }),
    ]);
    expect(exerciseProgress(state, '2026-09-01', '2026-09-30').map((r) => r.name)).toStrictEqual([
      'Développé couché',
      'Traction',
    ]);
  });

  it('nomme un exercice absent du catalogue par le nom fige dans la serie', () => {
    const state = periode([
      journal({
        date: '2026-09-01',
        series: [{ ...serie('inconnu', 1, 10, 8), exerciseName: 'Exercice disparu' }],
      }),
    ]);
    expect(exerciseProgress(state, '2026-09-01', '2026-09-30')[0].name).toBe('Exercice disparu');
  });
});

describe('exerciseProgress, ordre et valeurs absentes', () => {
  it('departage deux seances du meme jour sans heure par leur identifiant', () => {
    const state = vue(
      etat({
        logs: [
          journal({ id: 'b', date: '2026-09-01', series: [serie('dips', 1, 30, 8)] }),
          journal({ id: 'a', date: '2026-09-01', series: [serie('dips', 1, 20, 8)] }),
        ],
      }),
    );
    expect(exerciseProgress(state, '2026-09-01', '2026-09-01')).toMatchObject([
      { first: 20, last: 30, delta: 10 },
    ]);
  });

  it("une premiere seance sans charge ne permet pas de dire l'ecart", () => {
    const state = vue(
      etat({
        logs: [
          journal({ id: 'a', date: '2026-09-01', series: [serie('dips', 1, null, 8)] }),
          journal({ id: 'b', date: '2026-09-02', series: [serie('dips', 1, 20, 8)] }),
        ],
      }),
    );
    expect(exerciseProgress(state, '2026-09-01', '2026-09-30')).toMatchObject([
      { first: null, last: 20, delta: null, sessions: 2 },
    ]);
  });
});
