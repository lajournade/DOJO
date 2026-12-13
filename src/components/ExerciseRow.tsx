/**
 * Les morceaux de la liste du catalogue (`ExercisePicker`) : une ligne d'exercice, et le
 * filtre par muscle qui la precede quand on vient de la barre des muscles.
 */
import type { CatalogRow, MuscleFocus } from '../store/catalog';
import { MachineTag, MuscleTags } from './CatalogTags';

/** Le filtre par muscle, et sa touche pour revenir au catalogue entier. */
export function FilterChip({ filter, onClear }: { filter: MuscleFocus; onClear: () => void }) {
  return (
    <p className="mb-3 flex items-center gap-2">
      <span className="label-text min-w-0 flex-1 text-p2 text-bone">
        <span className="text-ash">travaille : </span>
        {filter.label}
      </span>
      <button
        type="button"
        aria-label="retirer le filtre par muscle"
        onClick={onClear}
        className="keycap label-text shrink-0 bg-ink-2 px-2 py-1 text-p1 text-ash"
      >
        tous ✕
      </button>
    </p>
  );
}

/** Un exercice du catalogue : son nom, sa machine et ses muscles ; le toucher le choisit. */
export function ExerciseRow({
  row: { exercise, machine },
  current,
  onPick,
}: {
  row: CatalogRow;
  current: boolean;
  onPick: (exerciseId: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        data-exercise-id={exercise.id}
        aria-current={current || undefined}
        onClick={() => onPick(exercise.id)}
        className={`bevel-sm keycap w-full p-2.5 text-left ${current ? 'bg-ink-3' : 'bg-ink-2'}`}
      >
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1 text-p2 font-bold uppercase leading-6 text-bone">
            {exercise.name}
          </span>
          {current && (
            <span className="label-text shrink-0 bg-impact px-1.5 text-p1 leading-6 text-line">
              actuel
            </span>
          )}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <MachineTag machine={machine} />
          <MuscleTags exercise={exercise} />
        </span>
      </button>
    </li>
  );
}
