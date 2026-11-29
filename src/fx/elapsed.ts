import { useEffect, useState } from 'react';

/**
 * Secondes ecoulees depuis un horodatage ISO, rafraichies chaque seconde. Le temps se
 * recalcule depuis l'horodatage a chaque tic, jamais depuis un compteur qu'un onglet
 * endormi cesserait d'incrementer : un rechargement ou un passage en arriere-plan
 * n'y change rien. Zero sans horodatage.
 */
export function useElapsed(startedAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = startedAt ? setInterval(() => setNow(Date.now()), 1000) : undefined;
    return () => clearInterval(id);
  }, [startedAt]);

  if (!startedAt) return 0;
  return Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
}
