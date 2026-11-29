/**
 * Ce que l'arene garde hors du journal, par joueur : le compteur en cours de reglage,
 * le combo, les annonces deja faites, les decharges consenties. Deux joueurs sur un
 * meme telephone se relaient dans l'arene, et elle se remonte a chaque relais
 * (`key={userId}` dans App) — c'est ici qu'elle retrouve ce qu'elle avait laisse. Un
 * brouillon d'une seance finie ne vaut plus rien : `liveId` le dit.
 */
import { useRef, useState } from 'react';
import type { Advice } from '../../store/progression';
import type { LiveSession, PlanStep } from '../../types';

export interface Scratch {
  liveId: string;
  resumedAt?: string;
  /** La serie que le brouillon decrivait : le curseur a pu bouger depuis un autre appareil. */
  cursorKey: string;
  weight: number;
  reps: number;
  rir: number | null;
  combo: number;
  advice: Advice | null;
  banner: boolean;
  deloaded: boolean;
  announced: Set<string>;
  deloads: Map<string, number>;
}

const scratches = new Map<string, Scratch>();

/** Le brouillon laisse par ce joueur, s'il parle bien de cette seance. */
export function readScratch(userId: string | null, live: LiveSession | null): Scratch | null {
  const saved = userId ? scratches.get(userId) : undefined;
  if (!saved || !live) return null;
  return saved.liveId === live.id && saved.resumedAt === live.resumedAt ? saved : null;
}

export function writeScratch(userId: string, scratch: Scratch) {
  scratches.set(userId, scratch);
}

/** Le point de depart sans brouillon : rien de regle, rien d'annonce. */
const FRESH = {
  weight: 0,
  reps: 0,
  rir: null,
  combo: 0,
  advice: null,
  banner: false,
  deloaded: false,
} satisfies Partial<Scratch>;

/**
 * Ce que l'arene reprend en se montant : les valeurs de depart des compteurs, les
 * annonces deja faites et les decharges consenties, et la serie que le brouillon decrivait
 * — le premier passage ne doit ni ecraser un compteur regle, ni rejouer l'annonce.
 */
export function useScratch(userId: string | null, live: LiveSession | null, cursorKey: string) {
  // Lu une fois au montage : c'est un point de depart, pas une source.
  // oxlint-disable-next-line react/hook-use-state -- voir ci-dessus
  const [saved] = useState(() => readScratch(userId, live));
  const announcedRef = useRef(saved?.announced ?? new Set<string>());
  const deloadsRef = useRef(saved?.deloads ?? new Map<string, number>());
  const restoredKeyRef = useRef(saved?.cursorKey === cursorKey ? cursorKey : null);
  return { initial: saved ?? FRESH, announcedRef, deloadsRef, restoredKeyRef };
}

/**
 * Le pas en cours et ses cles. L'identifiant plutot que la position, et l'exercice avec :
 * remplace sur place, le pas garde son identifiant mais change de nom, et les compteurs
 * doivent suivre.
 */
export function cursorOf(live: LiveSession | null): {
  step: PlanStep | null;
  stepKey: string;
  cursorKey: string;
} {
  const step = live?.plan.at(live.cursor.planIndex);
  if (!live || !step) return { step: null, stepKey: '', cursorKey: '' };
  const stepKey = `${step.id}:${step.exerciseId}`;
  return { step, stepKey, cursorKey: `${stepKey}:${live.cursor.setIndex}` };
}
