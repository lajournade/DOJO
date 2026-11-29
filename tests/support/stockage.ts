/**
 * Ce que l'appareil garde dans son `localStorage` : la file d'envoi et les operations
 * refusees. Les tests les relisent pour verifier ce qui attend, sans dupliquer les cles.
 */
import type { Op } from '../../src/types';

export const CLE_FILE = 'dojo.queue.v1';
export const CLE_REFUSEES = 'dojo.rejected.v1';

/** Les operations rangees sous cette cle ; aucune si elle est absente. */
export function lireOps(cle: string = CLE_FILE): Op[] {
  const brut = localStorage.getItem(cle);
  return brut === null ? [] : (JSON.parse(brut) as Op[]);
}
