/**
 * Mise en forme a la francaise, en un seul endroit : decimales a virgule, dates
 * courtes, durees relatives. Les ecrans n'ecrivent jamais `toLocaleString` eux-memes.
 */
import { secondsOf } from '../shared/entries.mjs';
import type { SetEntry } from './types';

/** `27.5` → `27,5` ; les entiers restent entiers. */
export const decimal = (value: number) => value.toLocaleString('fr-FR');

/**
 * Un nombre de series efficaces, au demi inferieur : `7,5`, `12`. Arrondi au plus proche,
 * 11,75 s'affichait « 12 » sur un muscle encore jaune — le vert s'allume a 12 reels.
 */
export const effectiveSets = (value: number) => decimal(Math.floor(value * 2 + 1e-9) / 2);

/** Les charges s'ecrivent a la francaise : « 27,5 kg », jamais « 27.5 ». */
export const kg = (value: number) => `${decimal(value)} kg`;

/** La date locale au format du journal : `2026-09-18`. */
export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Aujourd'hui, en date locale : c'est elle qui date une seance, pas l'heure UTC. */
export const todayIso = () => isoDate(new Date());

/** `2026-09-18` → ce jour-la a minuit, heure locale : le journal ne connait pas l'UTC. */
const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Une date du journal decalee de `days` jours, d'un mois ou d'une annee a l'autre. */
const shiftIso = (iso: string, days: number) => {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return isoDate(date);
};

/** La date d'il y a `days` jours, au format du journal. */
export const daysAgoIso = (days: number) => shiftIso(todayIso(), -days);

/** Le lundi de la semaine d'une date du journal : `2026-09-18` (vendredi) → `2026-09-14`. */
export const weekStart = (iso: string) =>
  // `getDay` compte depuis le dimanche (0) : la semaine francaise commence le lundi.
  shiftIso(iso, -((parseIso(iso).getDay() + 6) % 7));

/** `2026-09-18` → `ven. 18 sept.` */
export const formatDate = (iso: string) =>
  parseIso(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

/** "il y a 3 jours", pour situer la derniere seance d'un coup d'oeil. */
export function sinceLabel(iso: string): string {
  // De minuit a minuit : une seance jouee le matin reste « aujourd'hui » le soir.
  const days = Math.round((parseIso(todayIso()).getTime() - parseIso(iso).getTime()) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} j`;
  if (days < 30) return `il y a ${Math.floor(days / 7)} sem.`;
  return `il y a ${Math.floor(days / 30)} mois`;
}

/** La valeur d'une serie : « abandonné », sa duree, ou ses repetitions. */
export function setValue(entry: SetEntry, timed: boolean): string {
  if (entry.reps === 0) return 'abandonné';
  if (timed) return `${secondsOf(entry) ?? '—'} s`;
  return String(entry.reps ?? '—');
}
