/**
 * Le relais d'un joueur a l'autre sur un meme telephone : rien ne bouge dans les donnees,
 * seul le regard change (`setCurrentUser`) ; chaque seance reste dans le sous-arbre de son
 * joueur.
 */
import { currentSession } from '../../shared/journal.mjs';
import { sfx } from '../fx/audio';
import { navigate } from '../router';
import type { User } from '../types';
import { getCurrentUserId, getState, setCurrentUser } from './state';

/** Le joueur d'apres, dans l'ordre de la liste, en boucle ; `null` s'il n'y a personne d'autre. */
export function nextUserId(users: User[], current: string | null): string | null {
  if (users.length < 2) return null;
  const index = users.findIndex((u) => u.id === current);
  return users[(index + 1) % users.length].id;
}

export function switchToNextUser() {
  const state = getState();
  const id = nextUserId(state.users, getCurrentUserId());
  if (!id) return;
  sfx.select();
  setCurrentUser(id);
  navigate(currentSession(state, id) ? '/arena' : '/', { replace: true });
}
