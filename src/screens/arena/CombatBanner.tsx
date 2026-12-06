/**
 * Le bandeau de combat, a la Street Fighter : le portrait du combattant, ses deux barres
 * de vie empilees — l'exercice, puis la seance —, le chrono de la seance au bout, aussi
 * haut que le portrait. Frais jusqu'a la moitie de la seance, fatigue ensuite ; chaque
 * serie validee le fait flasher.
 * La barre « exercice » dit aussi la serie en cours : un segment par serie prevue, celui
 * qui tombera au prochain coup bat ; le lecteur d'ecran l'entend en toutes lettres.
 */
import { HealthBar, RoundClock } from '../../components/HealthBar';
import { QuickSwitch } from '../../components/QuickSwitch';
import { HERO_FRAME } from '../../fx/sprites';
import type { LiveSession, PlanStep } from '../../types';
import type { CombatFigures } from './figures';

interface Props {
  live: LiveSession;
  step: PlanStep;
  figures: CombatFigures;
  breath: number;
  striking: boolean;
  flash: number;
  elapsed: number;
}

export function CombatBanner({ live, step, figures, breath, striking, flash, elapsed }: Props) {
  const free = live.mode === 'free';
  const { done, total, resolved } = figures;
  const tired = !free && total > 0 && done * 2 >= total;
  return (
    <div className="pad-x flex items-center gap-2 border-b-2 border-line pb-2">
      <QuickSwitch
        scale={3}
        frame={(tired ? HERO_FRAME.tired : HERO_FRAME.fresh) + breath}
        flash={striking}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="sr-only">
          {free
            ? `série ${live.cursor.setIndex}`
            : `série ${live.cursor.setIndex} sur ${step.sets}`}
        </span>
        {free ? (
          <p className="label-text text-p2 text-impact">Séance libre · {done} séries réalisées</p>
        ) : (
          <>
            <HealthBar
              name={`exo ${live.cursor.planIndex + 1}/${live.plan.length}`}
              total={step.sets}
              done={live.cursor.setIndex - 1}
              side="left"
              flash={flash}
              marked
            />
            <HealthBar
              name={live.programCode}
              total={total}
              done={resolved}
              side="left"
              flash={flash}
            />
          </>
        )}
      </div>
      <RoundClock seconds={elapsed} fill />
    </div>
  );
}
