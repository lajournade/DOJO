import { describe, expect, it } from 'vitest';
import { setValue } from '../../src/format';
import { serie } from '../support/fabrique';

/** La valeur d'une serie dans le journal : abandon, duree, ou repetitions. */
describe(setValue, () => {
  it('dit « abandonné » pour une serie a zero', () => {
    expect(setValue(serie('dips', 1, 20, 0), false)).toBe('abandonné');
  });

  it('lit la duree, ou celle rangee dans `reps` par les anciennes series, sinon un tiret', () => {
    expect(setValue({ ...serie('gainage', 1, null, null), seconds: 45 }, true)).toBe('45 s');
    expect(setValue(serie('gainage', 1, null, 30), true)).toBe('30 s');
    expect(setValue(serie('gainage', 1, null, null), true)).toBe('— s');
  });

  it('donne les repetitions, ou un tiret quand elles manquent', () => {
    expect(setValue(serie('dips', 1, 20, 8), false)).toBe('8');
    expect(setValue(serie('dips', 1, 20, null), false)).toBe('—');
  });
});
