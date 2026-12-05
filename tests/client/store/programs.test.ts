import { describe, expect, it } from 'vitest';
import {
  ITEM_DEFAULTS,
  blankItem,
  blankProgram,
  duplicateProgram,
  findExercise,
  nextCode,
  slug,
} from '../../../src/store/programs';
import { catalogue, programme } from '../../support/fabrique';

describe(slug, () => {
  it('retire accents, casse et ponctuation, et borne la longueur', () => {
    expect(slug('Développé couché haltères 30°')).toBe('developpe-couche-halteres-30');
    expect(slug('  Squat  ')).toBe('squat');
    expect(slug('x'.repeat(60))).toHaveLength(48);
    expect(slug('!!!')).toBe('');
  });
});

describe(findExercise, () => {
  it('retrouve par identifiant ou par nom, sans egard a la casse ni aux accents', () => {
    const ex = catalogue();
    expect(findExercise(ex, 'squat-barre')?.name).toBe('Squat barre');
    expect(findExercise(ex, 'DEVELOPPE COUCHE')?.id).toBe('developpe-couche');
    expect(findExercise(ex, 'Curl')).toBeNull();
    expect(findExercise(ex, '   ')).toBeNull();
  });
});

describe('les valeurs par defaut', () => {
  it("pre-remplissent un exercice neuf a la fourchette de l'hypertrophie", () => {
    const ligne = blankItem();
    expect(ITEM_DEFAULTS).toStrictEqual({ repMin: 8, repMax: 12, rir: 2 });
    expect(ligne).toMatchObject({
      exerciseId: '',
      sets: 3,
      repMin: 8,
      repMax: 12,
      targetRirMin: 2,
      targetRirMax: 2,
      supersetGroup: null,
    });
    expect(ligne.id).toMatch(/^it-/u);
  });

  it('blankProgram part vide, avec le code donne, et sans famille', () => {
    const program = blankProgram('P3');
    expect(program).toMatchObject({ code: 'P3', sessions: [], name: 'Nouveau programme' });
    expect(program).not.toHaveProperty('goal');
  });
});

describe(duplicateProgram, () => {
  it('regenere tous les identifiants et suffixe le nom', () => {
    const p = programme();
    const copie = duplicateProgram(p, 'P2');
    expect(copie.name).toBe('Programme test (copie)');
    expect(copie.code).toBe('P2');
    expect(copie.id).not.toBe(p.id);
    expect(copie.sessions.map((s) => s.id)).not.toContain('ses-a');
    expect(copie.sessions[0].items[0].id).not.toBe(p.sessions[0].items[0].id);
    expect(copie.sessions[0].items[0].exerciseId).toBe('squat-barre');
  });
});

describe(nextCode, () => {
  it('prend le premier code libre', () => {
    expect(nextCode([])).toBe('P1');
    expect(nextCode([programme({ code: 'P1' }), programme({ code: 'P3' })])).toBe('P2');
  });
});
