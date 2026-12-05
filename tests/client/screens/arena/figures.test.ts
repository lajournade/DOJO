import { describe, expect, it } from 'vitest';
import { actionLabel, combatFigures, strikeOf } from '../../../../src/screens/arena/figures';
import type { PlanStep } from '../../../../src/types';
import { etape, item, seanceEnCours, serie } from '../../../support/fabrique';

/** Les chiffres de l'arene, sans l'ecran : la valeur d'un coup et le libelle du geste. */
describe(strikeOf, () => {
  it('compte le tonnage, dose la puissance sur le record, et monte le combo', () => {
    expect(strikeOf({ timed: false, reps: 8, weight: 50, record: 100, combo: 1 })).toStrictEqual({
      damage: 400,
      power: 0.5,
      label: 'good',
      combo: 2,
    });
  });

  it('un record frappe a pleine puissance', () => {
    expect(strikeOf({ timed: false, reps: 5, weight: 110, record: 100, combo: 0 })).toMatchObject({
      damage: 550,
      power: 1,
      label: 'record !',
    });
  });

  it('au poids du corps, les repetitions comptent pour dix kilos ; sans record, puissance moyenne', () => {
    expect(strikeOf({ timed: false, reps: 10, weight: 0, record: 0, combo: 0 })).toMatchObject({
      damage: 100,
      power: 0.6,
      label: null,
    });
  });

  it('un exercice chronometre frappe en secondes, plafonne a la minute', () => {
    expect(strikeOf({ timed: true, reps: 90, weight: 0, record: 0, combo: 4 })).toStrictEqual({
      damage: 90,
      power: 1,
      label: 'great',
      combo: 5,
    });
  });
});

describe(actionLabel, () => {
  it('nomme le geste : abandon, seance libre, dernier coup, ou impact', () => {
    expect(actionLabel(0, false, true)).toBe('Abandonner l’exercice');
    expect(actionLabel(8, true, true)).toBe('valider la série');
    expect(actionLabel(8, false, true)).toBe('finish him');
    expect(actionLabel(8, false, false)).toBe('impact');
  });
});

describe(combatFigures, () => {
  const plan = [
    etape(item('traction', { sets: 2, supersetGroup: 'A' })),
    etape(item('dips', { sets: 2, supersetGroup: 'A' })),
  ];

  it('annonce le partenaire du superset et compte les series resolues', () => {
    const live = seanceEnCours({ plan });
    const figures = combatFigures(live, plan[0], { reps: 8, weight: 0 }, null);
    expect(figures).toMatchObject({ total: 4, done: 0, resolved: 0, finishing: false });
    expect(figures.upcoming?.exerciseId).toBe('dips');
  });

  it('donne a la jauge la reserve visee, bornes comprises, sauf sans cible ou en duree', () => {
    const live = seanceEnCours({ plan });
    const cible = (patch: Partial<PlanStep>) =>
      combatFigures(live, { ...plan[0], ...patch }, { reps: 8, weight: 0 }, null).target;
    expect(cible({ targetRirMin: 2, targetRirMax: 2 })).toStrictEqual({ min: 2, max: 2 });
    expect(cible({ targetRirMin: 1, targetRirMax: 3 })).toStrictEqual({ min: 1, max: 3 });
    expect(cible({ targetRirMin: 2, targetRirMax: null })).toStrictEqual({ min: 2, max: 2 });
    expect(cible({ targetRirMin: null })).toBeNull();
    expect(cible({ tracking: 'duration' })).toBeNull();
  });

  it('efface la proposition des que le compteur ne la montre plus, et voit le dernier coup', () => {
    const live = seanceEnCours({
      plan,
      entries: [
        { ...serie('traction', 1, 0, 8), itemId: plan[0].id },
        { ...serie('dips', 1, 0, 8), itemId: plan[1].id },
        { ...serie('traction', 2, 0, 8), itemId: plan[0].id },
      ],
      cursor: { planIndex: 1, setIndex: 2 },
    });
    const advice = { weight: 10, reps: 8, trend: 'up' as const, reason: '', from: 7.5 };
    expect(combatFigures(live, plan[1], { reps: 8, weight: 10 }, advice).bump).toBe(advice);
    const touched = combatFigures(live, plan[1], { reps: 8, weight: 12.5 }, advice);
    expect(touched.bump).toBeNull();
    expect(touched).toMatchObject({ done: 3, resolved: 3, upcoming: null, finishing: true });
  });
});
