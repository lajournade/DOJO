/**
 * L'exercice en cours : son titre (ou la cellule du remplacant), le combo, la rangee
 * d'etiquettes, le conseil d'execution, et l'annonce du jour — montee ou palier.
 */
import { motion } from 'motion/react';
import { ComboMeter } from '../../components/ComboMeter';
import { ExerciseInput } from '../../components/ExerciseInput';
import { Plateau } from '../../components/Plateau';
import { PowerUp } from '../../components/PowerUp';
import { kg } from '../../format';
import { STEP_KG, deloadWeight, gainLabel } from '../../store/progression';
import type { Plateau as Stall } from '../../store/progression';
import { repRange } from '../../store/session';
import type { LiveSession, PlanStep } from '../../types';
import type { CombatFigures } from './figures';
import { Tag } from './Tag';

interface Props {
  live: LiveSession;
  step: PlanStep;
  figures: CombatFigures;
  names: string[];
  combo: number;
  record: number;
  stall: Stall | null;
  /** L'annonce du jour est a l'ecran (premiere serie de l'exercice). */
  banner: boolean;
  deloaded: boolean;
  /** La saisie du remplacant : `null` tant que le titre reste un titre. */
  draftName: string | null;
  onDraftName: (name: string | null) => void;
  onReplace: (name: string) => void;
  showNotes: boolean;
  onToggleNotes: () => void;
  onHistory: () => void;
  onDeload: (stall: Stall) => void;
}

export function StepCard(props: Props) {
  const { step, showNotes } = props;
  return (
    <motion.section
      key={step.id}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className="pad-x mt-3"
    >
      {/* Le titre a gauche, le compteur de combo a droite quand il y en a un. */}
      <div className="flex items-start justify-between gap-2">
        <Title {...props} />
        <ComboMeter count={props.combo} />
      </div>

      <StepTags {...props} />

      {showNotes && step.notes && (
        <p className="bevel-sm mt-2 bg-ink-2 p-2.5 text-p2 text-ash">{step.notes}</p>
      )}

      <Announce {...props} />
    </motion.section>
  );
}

/** La rangee d'etiquettes : superset, serie, fourchette, record, montee ou palier. */
function StepTags({ live, step, figures, record, stall, banner, deloaded, ...props }: Props) {
  const free = live.mode === 'free';
  const { bump, timed, target, upcoming } = figures;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {step.supersetGroup && <Tag tone="impact">superset {step.supersetGroup}</Tag>}
      {upcoming && <Tag>puis {upcoming.exerciseName}</Tag>}
      <Tag tone="blood">
        série {live.cursor.setIndex}
        {!free && `/${step.sets}`}
      </Tag>
      {!free && !timed && <Tag>{repRange(step)} reps</Tag>}
      {target && <Tag>rir {target}</Tag>}
      {record > 0 && <Tag>record {record} kg</Tag>}
      {/* Puis une simple trace sur les series suivantes. */}
      {bump && !banner && (
        <Tag tone="impact">
          {bump.trend === 'shift' ? 'cycle' : 'montée'} {gainLabel(bump)}
        </Tag>
      )}
      {deloaded ? (
        <Tag tone="jade">déchargé −{kg(STEP_KG)}</Tag>
      ) : (
        stall && !banner && <Tag tone="warn">bloqué {stall.sessions} séances</Tag>
      )}
      {step.notes && (
        <button
          type="button"
          onClick={props.onToggleNotes}
          className="bevel-sm keycap fight-text bg-ink-3 px-2 py-1 text-p1 text-ash"
        >
          {props.showNotes ? 'masquer' : 'conseil'}
        </button>
      )}
    </div>
  );
}

/** L'annonce du jour, a la premiere serie de l'exercice : la montee, ou le palier. */
function Announce({ figures, stall, banner, deloaded, onDeload }: Props) {
  const { bump } = figures;
  if (!banner) return null;
  // La montee en charge : un moment fort a la premiere serie de l'exercice.
  if (bump) {
    return (
      <div className="mt-2">
        <PowerUp trend={bump.trend} gain={gainLabel(bump)} reason={bump.reason} />
      </div>
    );
  }
  // Le palier, a la meme place : ce qui ne monte plus se dit aussi fort.
  if (!stall || deloaded) return null;
  return (
    <div className="mt-2">
      <Plateau
        sessions={stall.sessions}
        weight={deloadWeight(stall.weight)}
        onDeload={() => onDeload(stall)}
      />
    </div>
  );
}

/** Le nom de l'exercice et son historique, ou la cellule qui le remplace. */
function Title({ step, names, draftName, onDraftName, onReplace, onHistory }: Props) {
  if (draftName === null) {
    return (
      <div className="min-w-0">
        <h1 className="fight-shadow text-p3 font-bold uppercase leading-8 text-bone">
          {step.exerciseName}
        </h1>
        <button
          type="button"
          onClick={onHistory}
          className="bevel-sm keycap mt-2 bg-ink-3 px-2 py-1.5 text-p1 text-impact"
        >
          historique ↗
        </button>
      </div>
    );
  }
  return (
    <ExerciseInput
      value={draftName}
      names={names}
      onChange={onDraftName}
      onCancel={() => onDraftName(null)}
      onSubmit={() => onReplace(draftName)}
    />
  );
}
