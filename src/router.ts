/**
 * Routeur minimal sur l'History API : une poignee d'ecrans, et le geste de retour iOS
 * qui fonctionne. Une bibliotheque complete serait plus lourde que le besoin.
 */
import { useSyncExternalStore } from 'react';

const ROUTES = [
  '/',
  '/arena',
  '/history',
  '/stats',
  '/program',
  '/players',
  '/profile',
  '/results',
] as const;

export type Route = (typeof ROUTES)[number];

const listeners = new Set<() => void>();

const isRoute = (path: string): path is Route => (ROUTES as readonly string[]).includes(path);

/** Une adresse inconnue (ancien lien, faute de frappe) ramene a l'accueil. */
const normalize = (path: string): Route => (isRoute(path) ? path : '/');

let current: Route = normalize(window.location.pathname);

/** Previent chaque ecran abonne que la route a change. */
function notify() {
  for (const listener of listeners) listener();
}

window.addEventListener('popstate', () => {
  current = normalize(window.location.pathname);
  notify();
});

export function navigate(to: Route, options: { replace?: boolean } = {}) {
  if (to === current && !options.replace) return;
  current = to;
  window.history[options.replace ? 'replaceState' : 'pushState']({}, '', to);
  notify();
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
  );
}
