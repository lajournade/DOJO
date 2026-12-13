/**
 * Une reprise dont toutes les series sont jouees : ajouter une ronde ou un exercice,
 * terminer, ou cloturer la reprise en gardant ce qui a ete enregistre.
 */
import { useState } from 'react';
import { KeyButton } from '../../components/Buttons';
import { ExercisePicker } from '../../components/ExercisePicker';
import { MuscleProgress } from '../../components/MuscleProgress';
import { confirmAction } from '../../fx/confirm';
import { navigate } from '../../router';
import { doneEntries } from '../../store/selectors';
import { abortSession, appendStep, extendStep, stepStatus, undoLastSet } from '../../store/session';
import type { MuscleFocus } from '../../store/catalog';
import type { Volume } from '../../store/volume';
import type { LiveSession, UserView } from '../../types';
import { CLOSE_RESUME } from './messages';

interface Props {
  live: LiveSession;
  catalog: UserView;
  week: Volume;
  onEnd: () => void;
}

export function ResumeEnd({ live, catalog, week, onEnd }: Props) {
  // Le catalogue, ouvert pour un exercice de plus.
  const [picking, setPicking] = useState<{ focus?: MuscleFocus } | null>(null);
  return (
    <div className="min-h-dvh bg-ink pad-top pad-bottom">
      <div className="pad-x pb-3">
        <KeyButton size="sm" onClick={() => navigate('/history')}>
          ← historique
        </KeyButton>
      </div>
      {/* La barre est bord a bord, comme dans l'arene : dans la marge, ses libelles se touchent. */}
      <MuscleProgress
        live={live}
        exercises={catalog.exercises}
        week={week}
        onFocus={(focus) => setPicking({ focus })}
      />
      <div className="pad-x">
        <h1 className="label-text mt-4 text-p3 text-bone">Compléter la séance</h1>
        <p className="my-3 text-p2 text-ash">
          {live.programCode} · {doneEntries(live.entries).length} séries réalisées
        </p>
        <div className="grid gap-2">
          {live.entries.length > 0 && (
            <KeyButton size="sm" onClick={() => undoLastSet(live)}>
              annuler la dernière
            </KeyButton>
          )}
          {live.plan.map(
            (item, i) =>
              stepStatus(live, i) !== 'abandoned' && (
                <KeyButton key={item.id} size="sm" onClick={() => extendStep(live, i)}>
                  + série · {item.exerciseName}
                </KeyButton>
              ),
          )}
          <KeyButton size="sm" onClick={() => setPicking({})}>
            + exercice
          </KeyButton>
          <KeyButton size="sm" onClick={onEnd}>
            terminer
          </KeyButton>
          <KeyButton
            size="sm"
            onClick={() => {
              if (confirmAction(CLOSE_RESUME)) {
                abortSession();
                navigate('/history', { replace: true });
              }
            }}
          >
            clôturer la reprise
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
