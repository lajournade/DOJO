/**
 * Les chiffres de l'arene, calcules hors du rendu : ce que les barres affichent, ce qui
 * s'enchaine, et ce que vaut un coup. Rien ici ne modifie la seance.
 */
import { isAbandoned } from '../../../shared/entries.mjs';
import { comboLabel } from '../../fx/combo';
import type { Advice } from '../../store/progression';
import { doneEntries } from '../../store/selectors';
import { doneSets, nextCursor, totalSets } from '../../store/session';
import type { LiveSession, PlanStep } from '../../types';

export interface CombatFigures {
  /** Series reellement jouees. */
  done: number;
  /** Series prevues que l'on ne jouera plus : jouees, ou abandonnees avec leur exercice. */
  resolved: number;
  total: number;
  /** Le partenaire de superset qui suivra cette serie, s'il y en a un. */
  upcoming: PlanStep | null;
  timed: boolean;
  /** La reserve visee par le programme, bornes comprises, ou `null` (libre, chronometre…). */
  target: { min: number; max: number } | null;
  /** La proposition de montee, tant que le compteur la montre encore. */
  bump: Advice | null;
  /** Cette serie est la derniere du combat. */
  finishing: boolean;
}

/** Les figures du combat pour la serie en cours, avec `reps` et `weight` au compteur. */
export function combatFigures(
  live: LiveSession,
  step: PlanStep,
  counter: { reps: number; weight: number },
  advice: Advice | null,
): CombatFigures {
  const next = nextCursor(live, counter.reps);
  // Dans un superset, on doit savoir avant de valider qu'on enchaine, et sur quoi.
  const following = live.plan.at(next.planIndex);
  const chained =
    following !== undefined &&
    next.planIndex !== live.cursor.planIndex &&
    Boolean(step.supersetGroup) &&
    following.supersetGroup === step.supersetGroup;
  const timed = step.tracking === 'duration';
  return {
    done: doneEntries(live.entries).length,
    resolved: live.plan.reduce(
      (sum, item, i) => sum + (isAbandoned(live.entries, item) ? item.sets : doneSets(live, i)),
      0,
    ),
    total: totalSets(live.plan),
    upcoming: chained ? following : null,
    timed,
    target:
      timed || step.targetRirMin === null
        ? null
        : { min: step.targetRirMin, max: step.targetRirMax ?? step.targetRirMin },
    // La proposition ne tient que tant qu'elle decrit la valeur au compteur : des que le
    // pouce touche la charge, elle s'efface plutot que de mentir.
    bump: advice && advice.trend !== 'hold' && counter.weight === advice.weight ? advice : null,
    finishing: next.planIndex >= live.plan.length && !live.resumedAt,
  };
}

export interface Strike {
  /** Le tonnage de la serie sert de degats ; au poids du corps, les repetitions. */
  damage: number;
  /** De 0 a 1 : la force du son, de la secousse et du chiffre qui s'envole. */
  power: number;
  label: string | null;
  combo: number;
}

/** Ce que vaut un coup : la serie validee, comparee au record de l'exercice. */
export function strikeOf(input: {
  timed: boolean;
  reps: number;
  weight: number;
  record: number;
  combo: number;
}): Strike {
  const { timed, reps, weight, record } = input;
  const combo = input.combo + 1;
  if (timed) {
    return { damage: reps, power: Math.min(1, reps / 60), label: comboLabel(combo), combo };
  }
  const isRecord = weight > record && weight > 0;
  if (isRecord) return { damage: weight * reps, power: 1, label: 'record !', combo };
  const power = record > 0 ? Math.min(1, weight / record) : 0.6;
  return { damage: (weight || 10) * reps, power, label: comboLabel(combo), combo };
}

/** Le libelle du geste principal. */
export function actionLabel(reps: number, free: boolean, finishing: boolean): string {
  if (reps === 0) return 'Abandonner l’exercice';
  if (free) return 'valider la série';
  return finishing ? 'finish him' : 'impact';
}
