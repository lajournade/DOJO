/** Vue partagee de la progression et des seances d'un exercice. */
import { useMemo, useState } from 'react';
import { secondsOf } from '../../shared/entries.mjs';
import { decimal, formatDate, setValue } from '../format';
import { machineOf } from '../store/catalog';
import { historyOf, isTimed, recentLogs } from '../store/selectors';
import { useStore } from '../store/state';
import type { SetEntry, UserView } from '../types';
import { ProgressChart } from './ProgressChart';
import type { Point } from './ProgressChart';

/** Une serie dans la liste d'un exercice : « 8×60kg (rir 2) », ou sa duree. */
function describe(entry: SetEntry, timed: boolean): string {
  if (timed || entry.reps === 0) return setValue(entry, timed);
  const weight = entry.weight === null ? '—' : decimal(entry.weight);
  const rir = entry.rir === null ? '' : ` (rir ${entry.rir})`;
  return `${setValue(entry, false)}×${weight}kg${rir}`;
}

/** Le nom suivi de la machine : deux « Curl biceps » se distinguent dans la liste. */
function withMachine(catalog: Pick<UserView, 'exercises' | 'machines'>, id: string, name: string) {
  const machine = machineOf(catalog, id);
  return machine ? `${name} · ${machine.name}` : name;
}

export function ExerciseHistory({ initialExerciseId = '' }: { initialExerciseId?: string }) {
  const { state } = useStore();
  // Ne construire l'index qu'au montage. Depuis l'arene, le composant n'est monte
  // qu'apres l'appui sur « historique ».
  const seen = useMemo(() => {
    const ids: string[] = [];
    for (const log of recentLogs(state)) {
      for (const entry of log.entries) {
        if (!ids.includes(entry.exerciseId)) ids.push(entry.exerciseId);
      }
    }
    return ids.map((id) => ({
      id,
      name: withMachine(
        state,
        id,
        state.exercises.find((exercise) => exercise.id === id)?.name ??
          state.logs.flatMap((log) => log.entries).find((entry) => entry.exerciseId === id)
            ?.exerciseName ??
          id,
      ),
    }));
  }, [state]);

  const options = useMemo(() => {
    if (!initialExerciseId || seen.some((exercise) => exercise.id === initialExerciseId)) {
      return seen;
    }
    const current = state.exercises.find((exercise) => exercise.id === initialExerciseId);
    const name = withMachine(state, initialExerciseId, current?.name ?? initialExerciseId);
    return [{ id: initialExerciseId, name }, ...seen];
  }, [initialExerciseId, seen, state]);

  const [selection, setSelection] = useState(initialExerciseId || seen[0]?.id || '');
  const selectedIndex = Math.max(
    0,
    options.findIndex((exercise) => exercise.id === selection),
  );
  const selected = options[selectedIndex]?.id ?? '';
  if (selection !== selected) setSelection(selected);

  const timed = isTimed(state.exercises, selected);
  const rows = useMemo(() => (selected ? historyOf(state, selected) : []), [state, selected]);
  const points: Point[] = useMemo(
    () =>
      rows
        .toReversed()
        .map(({ log, entries }) => ({
          date: log.date,
          label: formatDate(log.date).replace(/\.$/u, ''),
          value: Math.max(
            0,
            ...entries
              .filter((entry) => entry.reps !== 0)
              .map((entry) => (timed ? (secondsOf(entry) ?? 0) : (entry.weight ?? 0))),
          ),
        }))
        .filter((point) => point.value > 0),
    [rows, timed],
  );

  if (options.length === 0) {
    return <p className="py-8 text-center text-p2 text-ash">Aucune série enregistrée.</p>;
  }

  return (
    <div>
      <label className="fight-text text-p1 tracking-[0.2em] text-ash" htmlFor="history-exercise">
        exercice
      </label>
      <div className="mt-2 flex items-stretch gap-2">
        <ExerciseArrow
          direction="previous"
          disabled={selectedIndex === 0}
          onClick={() => setSelection(options[selectedIndex - 1].id)}
        />
        <select
          id="history-exercise"
          value={selected}
          onChange={(event) => setSelection(event.target.value)}
          className="bevel-in min-w-0 flex-1 appearance-none bg-ink-3 px-3 py-3 text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-impact"
        >
          {options.map((exercise) => (
            <option key={exercise.id} value={exercise.id}>
              {exercise.name}
            </option>
          ))}
        </select>
        <ExerciseArrow
          direction="next"
          disabled={selectedIndex === options.length - 1}
          onClick={() => setSelection(options[selectedIndex + 1].id)}
        />
      </div>

      <div className="bevel-sm mt-3 bg-ink-2 p-2 pt-3">
        <ProgressChart
          key={selected}
          points={points}
          unit={timed ? 's' : 'kg'}
          metricLabel={timed ? 'durée par séance' : 'charge maximale par séance'}
        />
      </div>

      <div className="mt-3 grid gap-2">
        {rows.map(({ log, entries }) => (
          <div key={log.id} className="bevel-sm bg-ink-2 p-3">
            <div className="flex items-baseline justify-between">
              <p className="numeric text-p2 text-bone">{formatDate(log.date)}</p>
              <p className="fight-text text-p1 text-impact">{log.programCode}</p>
            </div>
            <p className="numeric mt-1 text-p2 text-ash">
              {entries.map((entry) => describe(entry, timed)).join('  ·  ')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExerciseArrow({
  direction,
  disabled,
  onClick,
}: {
  direction: 'previous' | 'next';
  disabled: boolean;
  onClick: () => void;
}) {
  const previous = direction === 'previous';
  return (
    <button
      type="button"
      aria-label={previous ? 'Exercice précédent' : 'Exercice suivant'}
      disabled={disabled}
      onClick={onClick}
      className={`bevel-sm flex min-h-12 w-12 shrink-0 items-center justify-center
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-impact ${
          disabled
            ? 'cursor-not-allowed bg-ink-2 text-ash opacity-40'
            : 'keycap cursor-pointer bg-ink-3 text-impact active:bg-blood'
        }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        width="24"
        height="24"
        shapeRendering="crispEdges"
      >
        <path
          fill="currentColor"
          transform={previous ? undefined : 'translate(16 0) scale(-1 1)'}
          d="M8 2h2v4h4v4h-4v4H8v-2H6v-2H4V6h2V4h2Z"
        />
      </svg>
    </button>
  );
}
