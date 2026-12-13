import type { ReactNode } from 'react';

const SKINS = {
  neutral: 'bg-ink-3 text-ash',
  impact: 'bg-impact text-line',
  jade: 'bg-jade text-line',
  // La machine, en cyan comme dans le catalogue : elle distingue deux exercices du meme nom.
  machine: 'bg-dim text-cyan',
  // `warn` clignote et prend le rouge vif : seule etiquette rouge de la rangee, elle
  // partage la teinte du bouton d'action, c'est le battement qui la signale.
  warn: 'pulsing bg-blood-hot text-bone',
} as const;

/**
 * Une etiquette de la rangee sous le titre de l'exercice. A plat, sans le relief des
 * touches : elle se lit, elle ne se touche pas.
 */
export function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: keyof typeof SKINS;
}) {
  return <span className={`label-text px-2 py-0.5 text-p2 ${SKINS[tone]}`}>{children}</span>;
}
