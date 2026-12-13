/** La seance libre entre deux exercices : choisir ou ajouter le suivant, ou terminer. */
import { useState } from 'react';
import { KeyButton, PrimaryButton } from '../../components/Buttons';
import { ExercisePicker } from '../../components/ExercisePicker';
import { MuscleProgress } from '../../components/MuscleProgress';
import { RoundClock } from '../../components/HealthBar';
import { QuickSwitch } from '../../components/QuickSwitch';
import { navigate } from '../../router';
import { appendStep, jumpTo, stepStatus, undoLastSet } from '../../store/session';
import type { MuscleFocus } from '../../store/catalog';
import type { Volume } from '../../store/volume';
import type { LiveSession, UserView } from '../../types';

interface Props {
  live: LiveSession;
  catalog: UserView;
  week: Volume;
  frame: number;
  elapsed: number;
  onEnd: () => void;
}

export function FreeIdle({ live, catalog, week, frame, elapsed, onEnd }: Props) {
  // Le catalogue s'ouvre de lui-meme sur une seance vide : c'est le seul geste possible.
  const [picking, setPicking] = useState<{ focus?: MuscleFocus } | null>(
    live.plan.length === 0 ? {} : null,
  );
  return (
    <div className="pad-top min-h-dvh bg-ink">
      <header className="pad-x flex items-center justify-between gap-2 py-3">
        <KeyButton size="sm" onClick={() => navigate('/')}>
          ← accueil
        </KeyButton>
        <QuickSwitch scale={1} frame={frame} />
        <RoundClock seconds={elapsed} />
      </header>
      {/* La barre est bord a bord, comme dans l'arene : dans la marge, ses libelles se touchent. */}
      <MuscleProgress
        live={live}
        exercises={catalog.exercises}
        week={week}
        onFocus={(focus) => setPicking({ focus })}
      />
      <div className="pad-x">
        <h1 className="label-text py-4 text-p3 text-impact">Séance libre</h1>
        <p className="label-text mb-3 text-p2 text-ash">
          {live.plan.length > 0
            ? 'Choisissez ou ajoutez un exercice pour continuer.'
            : 'Ajoutez votre premier exercice, puis vos séries au fur et à mesure.'}
        </p>
        {live.plan.map((item, i) => (
          <p key={item.id} className="text-p2 text-ash">
            {stepStatus(live, i) === 'abandoned' ? (
              `${item.exerciseName} · abandonné`
            ) : (
              <KeyButton size="sm" onClick={() => jumpTo(live, i)}>
                {item.exerciseName}
              </KeyButton>
            )}
          </p>
        ))}
        {live.entries.length > 0 && (
          <KeyButton size="sm" onClick={() => undoLastSet(live)}>
            annuler la dernière
          </KeyButton>
        )}
        <div className="mt-4">
          <PrimaryButton onClick={() => setPicking({})}>+ exercice</PrimaryButton>
        </div>
        <div className="mt-4">
          <KeyButton size="sm" onClick={onEnd}>
            terminer
          </KeyButton>
        </div>
      </div>
      {picking && (
        <ExercisePicker
          catalog={catalog}
          title="AJOUTER"
          focus={picking.focus}
          onClose={() => setPicking(null)}
          onPick={(exerciseId) => {
            setPicking(null);
            appendStep(live, exerciseId);
          }}
        />
      )}
    </div>
  );
}
