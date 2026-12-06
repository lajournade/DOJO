/**
 * Tenir un texte sur une ligne : la plus grande taille de l'echelle qui y tient, en
 * descendant de palier en palier. Les paliers restent des multiples de 8 px — une police
 * bitmap ne s'affiche nette qu'a ses multiples. Ce qui deborde encore au plus petit
 * palier est coupe par l'element (points de suspension), jamais renvoye a la ligne.
 */

/** Les paliers essayes, du plus grand au plus petit. */
export const FIT_SIZES = ['p4', 'p3', 'p2', 'p1'] as const;

/** Pose sur `el` le premier palier ou son texte tient sans deborder ; rend ce palier. */
export function fitLine(el: HTMLElement): (typeof FIT_SIZES)[number] {
  for (const size of FIT_SIZES) {
    el.style.fontSize = `var(--text-${size})`;
    if (el.scrollWidth <= el.clientWidth) return size;
  }
  return 'p1';
}

/**
 * La reference a poser sur l'element a ajuster, avec une `key` sur son texte pour qu'un
 * nouveau texte soit remesure. Le palier se recalcule aussi quand la largeur change
 * (rotation, barre d'onglets) et une fois les polices chargees : mesure avec la police de
 * repli, le titre serait faux.
 */
export function fitLineRef(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined;
  fitLine(el);
  let alive = true;
  const settle = async () => {
    await document.fonts?.ready;
    if (alive) fitLine(el);
  };
  void settle();
  const observer =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          fitLine(el);
        });
  observer?.observe(el);
  return () => {
    alive = false;
    observer?.disconnect();
  };
}
