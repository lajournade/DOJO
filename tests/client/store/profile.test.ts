import { describe, expect, it } from 'vitest';
import { ageOn, parseBirthDate, parseMeasure } from '../../../src/store/profile';

/** Les saisies du profil : une valeur, un champ vide (`null`), ou rien de retenu (`undefined`). */
describe(parseMeasure, () => {
  it('lit la virgule comme le point, au dixieme', () => {
    expect(parseMeasure('75,5', 'weightKg')).toBe(75.5);
    expect(parseMeasure(' 75.46 ', 'weightKg')).toBe(75.5);
    expect(parseMeasure('180', 'heightCm')).toBe(180);
  });

  it("efface sur un champ vide, et ne retient rien d'illisible ou d'implausible", () => {
    expect(parseMeasure('', 'heightCm')).toBeNull();
    expect(parseMeasure('   ', 'weightKg')).toBeNull();
    expect(parseMeasure('abc', 'weightKg')).toBeUndefined();
    expect(parseMeasure('17', 'heightCm')).toBeUndefined();
    expect(parseMeasure('251', 'heightCm')).toBeUndefined();
    expect(parseMeasure('19,9', 'weightKg')).toBeUndefined();
    expect(parseMeasure('300', 'weightKg')).toBe(300);
  });
});

describe(parseBirthDate, () => {
  const today = '2026-12-05';

  it("accepte une date passee, jusqu'a aujourd'hui", () => {
    expect(parseBirthDate('1990-04-12', today)).toBe('1990-04-12');
    expect(parseBirthDate(today, today)).toBe(today);
  });

  it('efface sur un champ vide, refuse le futur, le trop ancien et l’illisible', () => {
    expect(parseBirthDate('', today)).toBeNull();
    expect(parseBirthDate('2026-12-06', today)).toBeUndefined();
    expect(parseBirthDate('1899-12-31', today)).toBeUndefined();
    expect(parseBirthDate('12/04/1990', today)).toBeUndefined();
  });
});

describe(ageOn, () => {
  it("prend un an le jour de l'anniversaire, pas la veille", () => {
    expect(ageOn('1990-04-12', '2026-04-11')).toBe(35);
    expect(ageOn('1990-04-12', '2026-04-12')).toBe(36);
    expect(ageOn('1990-12-31', '2026-01-01')).toBe(35);
    expect(ageOn('1990-01-15', '2026-03-01')).toBe(36);
  });
});
