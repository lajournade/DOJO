import type { ReactNode } from 'react';

const SKINS = {
  neutral: 'bg-ink-3 text-ash',
  blood: 'bg-blood text-bone',
  impact: 'bg-impact text-line',
  jade: 'bg-jade text-line',
  // `warn` clignote et prend le rouge vif : a cote du `blood` mat de « serie 1/4 »,
  // c'est le battement qui le distingue, pas la teinte seule.
  warn: 'pulsing bg-blood-hot text-bone',
} as const;

/** Une etiquette de la rangee sous le titre de l'exercice. */
export function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: keyof typeof SKINS;
}) {
  return <span className={`bevel-sm label-text px-2 py-1 text-p2 ${SKINS[tone]}`}>{children}</span>;
}
