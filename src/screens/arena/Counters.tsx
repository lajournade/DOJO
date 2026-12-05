/** Les compteurs au pouce : la charge, et les repetitions (ou la duree). Le RIR se dit en validant. */
import { BigStepper } from '../../components/BigStepper';
import { repRange } from '../../store/session';
import type { PlanStep } from '../../types';
import type { CombatFigures } from './figures';

interface Props {
  step: PlanStep;
  figures: CombatFigures;
  free: boolean;
  weight: number;
  reps: number;
  onWeight: (value: number) => void;
  onReps: (value: number) => void;
}

export function Counters(props: Props) {
  const { step, figures, free, weight, reps } = props;
  const { timed, bump } = figures;
  return (
    <section className="pad-x mt-3 grid gap-2">
      {!timed && (
        <BigStepper
          label="charge"
          unit="kg"
          value={weight}
          step={2.5}
          min={-100}
          tone={bump?.trend === 'up' ? 'impact' : 'blood'}
          onChange={props.onWeight}
        />
      )}
      <BigStepper
        label={repsLabel(step, free, timed)}
        unit={timed ? 'sec' : 'reps'}
        value={reps}
        step={timed ? 5 : 1}
        min={0}
        max={timed ? 3600 : 100}
        decimals={0}
        tone="impact"
        onChange={props.onReps}
      />
    </section>
  );
}

/** L'intitule du compteur de repetitions porte la fourchette prescrite : `répétitions (8–12)`. */
function repsLabel(step: PlanStep, free: boolean, timed: boolean): string {
  if (timed) return 'durée';
  if (free || step.repMin === null) return 'répétitions';
  return `répétitions (${repRange(step)})`;
}
