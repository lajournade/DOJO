/** Les compteurs au pouce : la charge, les repetitions (ou la duree), et le RIR. */
import { BigStepper } from '../../components/BigStepper';
import { RirPicker } from '../../components/RirPicker';
import { repRange } from '../../store/session';
import type { PlanStep } from '../../types';
import type { CombatFigures } from './figures';

interface Props {
  step: PlanStep;
  figures: CombatFigures;
  free: boolean;
  /** Le RIR se saisit sur la derniere serie, et a chaque serie en seance libre. */
  askRir: boolean;
  weight: number;
  reps: number;
  rir: number | null;
  onWeight: (value: number) => void;
  onReps: (value: number) => void;
  onRir: (value: number) => void;
}

export function Counters(props: Props) {
  const { step, figures, free, askRir, weight, reps, rir } = props;
  const { timed, bump, target } = figures;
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
        label={timed ? 'durée' : 'répétitions'}
        unit={timed ? 'sec' : 'reps'}
        value={reps}
        step={timed ? 5 : 1}
        min={0}
        max={timed ? 3600 : 100}
        decimals={0}
        tone="impact"
        hint={free || timed ? undefined : `cible ${repRange(step)}`}
        onChange={props.onReps}
      />
      {!timed && askRir && (
        <RirPicker free={free} value={rir} target={target} onChange={props.onRir} />
      )}
    </section>
  );
}
