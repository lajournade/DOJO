/** L'historique de l'exercice en cours, par-dessus l'arene, monte a la demande seulement. */
import { HeaderButton } from '../../components/Buttons';
import { ExerciseHistory } from '../../components/ExerciseHistory';

export function ExerciseHistoryOverlay({
  exerciseId,
  onClose,
}: {
  exerciseId: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-ink">
      <header className="pad-top pad-x flex items-center justify-between gap-2 border-b-2 border-line pb-2">
        <HeaderButton onClick={onClose}>← retour</HeaderButton>
        <span className="fight-text text-p1 text-impact">historique</span>
      </header>
      <main className="pad-x min-h-0 flex-1 overflow-y-auto overflow-x-clip pad-bottom pt-3">
        <ExerciseHistory key={exerciseId} initialExerciseId={exerciseId} />
      </main>
    </div>
  );
}
