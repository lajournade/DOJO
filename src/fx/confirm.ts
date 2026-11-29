/**
 * La confirmation d'un geste destructeur ou definitif (supprimer, abandonner, cloturer).
 * La boite native est voulue : elle est accessible, toujours au premier plan, et ne
 * se declenche jamais par megarde au pouce. C'est le seul appel de l'application.
 */
export function confirmAction(message: string): boolean {
  // oxlint-disable-next-line eslint/no-alert -- voir ci-dessus
  return window.confirm(message);
}
