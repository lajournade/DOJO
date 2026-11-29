/** Le compteur de series enchainees, au format des jeux de combat. */

export function comboLabel(count: number): string | null {
  if (count >= 8) return 'perfect';
  if (count >= 5) return 'great';
  if (count >= 2) return 'good';
  return null;
}
