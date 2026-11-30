/** Le compteur de series enchainees, au format des jeux de combat. */

/** Les paliers du combo, du plus haut au plus bas : a partir de `from` series enchainees. */
const COMBO_TIERS = [
  { from: 8, label: 'perfect' },
  { from: 5, label: 'great' },
  { from: 2, label: 'good' },
] as const;

export function comboLabel(count: number): string | null {
  return COMBO_TIERS.find((tier) => count >= tier.from)?.label ?? null;
}
