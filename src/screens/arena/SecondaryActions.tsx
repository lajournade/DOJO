/** Les gestes secondaires de la serie : ajouter, remplacer, annuler, terminer. */
import { KeyButton } from '../../components/Buttons';
import { addSet } from '../../store/session';
import type { LiveSession } from '../../types';

interface Props {
  live: LiveSession;
  /** La cellule du remplacant est deja ouverte : le bouton s'efface. */
  replacing: boolean;
  onAddExercise: () => void;
  onReplace: () => void;
  onUndo: () => void;
  onEnd: () => void;
}

export function SecondaryActions({
  live,
  replacing,
  onAddExercise,
  onReplace,
  onUndo,
  onEnd,
}: Props) {
  const free = live.mode === 'free';
  return (
    <section className="pad-x mt-3 flex flex-wrap gap-1.5">
      {free ? (
        <KeyButton size="sm" onClick={onAddExercise}>
          Ajouter un exercice
        </KeyButton>
      ) : (
        <KeyButton size="sm" onClick={() => addSet(live)}>
          + série
        </KeyButton>
      )}
      {/* La machine ne se liberera pas : un autre exercice a la place, pour cette seance. */}
      {!free && !replacing && (
        <KeyButton size="sm" onClick={onReplace}>
          remplacer
        </KeyButton>
      )}
      {live.entries.length > 0 && (
        <KeyButton size="sm" onClick={onUndo}>
          annuler la dernière
        </KeyButton>
      )}
      <KeyButton size="sm" onClick={onEnd}>
        terminer
      </KeyButton>
    </section>
  );
}
