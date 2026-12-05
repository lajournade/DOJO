/**
 * Ce que le joueur dit de lui depuis son profil : taille, poids, date de naissance.
 *
 * Rien n'en depend encore dans la progression : ce sont des renseignements, bornes
 * pour rester plausibles. Une saisie se lit en trois issues — une valeur, `null` pour
 * un champ vide (le renseignement s'efface), `undefined` pour une saisie qu'on ne
 * retient pas (hors bornes, illisible) : l'ecran la garde affichee sans rien ecrire.
 */

/** Les bornes de chaque mesure : assez larges pour tout adulte, assez serrees pour une faute de frappe. */
export const MEASURES = {
  heightCm: { min: 100, max: 250, unit: 'cm' },
  weightKg: { min: 20, max: 300, unit: 'kg' },
} as const;

export type Measure = keyof typeof MEASURES;

/** `75,5` ou `75.5` → `75.5` ; vide → `null` ; hors bornes ou illisible → `undefined`. */
export function parseMeasure(text: string, measure: Measure): number | null | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  const value = Number(trimmed);
  const { min, max } = MEASURES[measure];
  if (!Number.isFinite(value) || value < min || value > max) return undefined;
  // Au dixieme : la balance n'en dit pas plus, et `75.50000001` n'a rien a faire au journal.
  return Math.round(value * 10) / 10;
}

/** La plus ancienne date de naissance acceptee : en deca, c'est une faute de frappe. */
const OLDEST = '1900-01-01';

/** Une date du champ (`1990-04-12`) ; vide → `null` ; future ou illisible → `undefined`. */
export function parseBirthDate(text: string, today: string): string | null | undefined {
  if (text === '') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(text) || text < OLDEST || text > today) return undefined;
  return text;
}

/** L'age revolu a une date du journal : on prend un an le jour de son anniversaire. */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const before = tm < bm || (tm === bm && td < bd);
  return ty - by - (before ? 1 : 0);
}
