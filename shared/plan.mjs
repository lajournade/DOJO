/**
 * Le parcours du plan d'une seance : groupes de superset et position du curseur.
 * Partage par l'arene (`src/store/session.ts`) et par l'operation de reprise
 * (`session.resume`), pour qu'un curseur se calcule de la meme facon partout.
 *
 * @import { Cursor, LiveSession, PlanStep } from '../src/types'
 * @typedef {Pick<LiveSession, 'mode' | 'entries' | 'plan'>} PlanWalk
 */
import { entryMatchesStep, isAbandoned } from './entries.mjs';

/**
 * Le curseur qui sort du plan : plus rien a jouer.
 * @param {PlanStep[]} plan
 * @returns {Cursor}
 */
export const endCursor = (plan) => ({ planIndex: plan.length, setIndex: 1 });

/**
 * Les bornes du superset auquel appartient un exercice : les items *consecutifs*
 * qui portent la meme lettre. Un exercice seul est son propre groupe, ce qui
 * laisse tout le reste du code s'ecrire sans distinguer les deux cas.
 * @param {PlanStep[]} plan
 * @param {number} planIndex
 * @returns {[number, number]}
 */
export function supersetRange(plan, planIndex) {
  const group = plan[planIndex]?.supersetGroup ?? null;
  if (!group) return [planIndex, planIndex];

  let first = planIndex;
  while (first > 0 && plan[first - 1].supersetGroup === group) first -= 1;
  let last = planIndex;
  while (last < plan.length - 1 && plan[last + 1].supersetGroup === group) last += 1;
  return [first, last];
}

/**
 * La serie `round` de l'exercice `planIndex` reste a jouer : l'exercice n'est pas
 * abandonne, il compte au moins `round` series, et aucune n'a ete enregistree a ce rang.
 * @param {PlanWalk} live
 * @param {number} planIndex
 * @param {number} round
 */
export function isPending(live, planIndex, round) {
  const step = live.plan[planIndex];
  return (
    !isAbandoned(live.entries, step) &&
    round <= step.sets &&
    !live.entries.some((entry) => entryMatchesStep(entry, step) && entry.setIndex === round)
  );
}

/**
 * Le nombre de rondes d'un groupe : celui de son exercice le plus long.
 * @param {PlanStep[]} plan
 * @param {number} first
 * @param {number} last
 */
export const roundsOf = (plan, first, last) =>
  Math.max(...plan.slice(first, last + 1).map((step) => step.sets));

/**
 * La premiere serie encore a jouer dans le groupe d'un exercice, en y entrant.
 *
 * Dans le cas nominal c'est sa premiere serie : rien n'a ete joue. Mais un exercice
 * quitte a la deuxieme serie — la machine prise entre deux series — garde ses series
 * validees dans le journal, et l'on y revient la ou on l'avait laisse plutot que de
 * rejouer la premiere. Un superset se parcourt en rondes. En seance libre, rien n'est
 * prevu : on reprend apres la derniere serie enregistree. `null` quand le groupe est
 * entierement joue (ou l'exercice abandonne).
 * @param {PlanWalk} live
 * @param {number} planIndex
 * @returns {Cursor | null}
 */
export function groupCursor(live, planIndex) {
  const step = live.plan[planIndex];
  if (live.mode === 'free') {
    if (isAbandoned(live.entries, step)) return null;
    const played = live.entries
      .filter((entry) => entryMatchesStep(entry, step))
      .map((entry) => entry.setIndex);
    return { planIndex, setIndex: Math.max(0, ...played) + 1 };
  }
  const [first, last] = supersetRange(live.plan, planIndex);
  const rounds = roundsOf(live.plan, first, last);
  for (let round = 1; round <= rounds; round += 1) {
    for (let i = first; i <= last; i += 1) {
      if (isPending(live, i, round)) return { planIndex: i, setIndex: round };
    }
  }
  return null;
}

/**
 * Le premier groupe encore a jouer a partir d'un index, et la serie ou l'on y entre.
 * Un groupe entierement joue est traverse ; plus rien a jouer, le curseur sort du plan.
 * @param {PlanWalk} live
 * @param {number} from
 * @returns {Cursor}
 */
export function resumeCursor(live, from) {
  for (let i = from; i < live.plan.length; i = supersetRange(live.plan, i)[1] + 1) {
    const cursor = groupCursor(live, i);
    if (cursor) return cursor;
  }
  return endCursor(live.plan);
}
