/** La bibliotheque : les programmes ranges par famille, et de quoi en creer. */
import { KeyButton } from '../../components/Buttons';
import { confirmAction } from '../../fx/confirm';
import { useHold } from '../../fx/hold';
import { GOALS, GOAL_ORDER } from '../../store/programs';
import { dispatch } from '../../store/state';
import type { Program as ProgramType, ProgramGoal } from '../../types';

export function Library({
  programs,
  activeId,
  onOpen,
  onChoose,
  onCreate,
}: {
  programs: ProgramType[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onChoose: (id: string) => void;
  onCreate: (goal: ProgramGoal) => void;
}) {
  return (
    <div className="grid gap-4">
      {GOAL_ORDER.map((goal) => {
        const group = programs.filter((p) => p.goal === goal);
        if (group.length === 0) return null;

        return (
          <section key={goal}>
            <p className="fight-text mb-1.5 text-p1 tracking-[0.2em] text-cyan">
              {GOALS[goal].label}
            </p>
            <div className="grid gap-2">
              {group.map((program) => (
                <ProgramCard
                  key={program.id}
                  program={program}
                  current={program.id === activeId}
                  onOpen={() => onOpen(program.id)}
                  onChoose={() => onChoose(program.id)}
                />
              ))}
            </div>
          </section>
        );
      })}

      {programs.length === 0 && (
        <p className="text-p2 text-ash">
          La bibliothèque est vide. Créez un programme dans la famille qui vous convient.
        </p>
      )}

      <section>
        <p className="label-text mb-1.5 text-p2 text-ash">créer un programme</p>
        <div className="grid grid-cols-3 gap-1.5">
          {GOAL_ORDER.map((goal) => (
            <KeyButton key={goal} onClick={() => onCreate(goal)}>
              + {GOALS[goal].label}
            </KeyButton>
          ))}
        </div>
      </section>

      {programs.length > 0 && (
        <p className="text-center text-p2 text-ash/70">
          appui long sur un programme pour le supprimer
        </p>
      )}
    </div>
  );
}

function ProgramCard({
  program,
  current,
  onOpen,
  onChoose,
}: {
  program: ProgramType;
  current: boolean;
  onOpen: () => void;
  onChoose: () => void;
}) {
  const hold = useHold(() => {
    if (confirmAction(`Supprimer le programme ${program.name} ?`)) {
      dispatch('program.remove', { programId: program.id });
    }
  });
  const sets = program.sessions.reduce((n, s) => n + s.items.length, 0);

  return (
    <div className="bevel-sm relative overflow-hidden bg-ink-2">
      <button
        type="button"
        onClick={() => {
          if (!hold.consumed()) onOpen();
        }}
        {...hold.props}
        className="flex w-full touch-manipulation select-none items-center gap-3 p-3 text-left
                   [-webkit-touch-callout:none]"
      >
        <span className="fight-text fight-shadow text-p3 text-impact">{program.code}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-p2 font-bold uppercase text-bone">
            {program.name}
          </span>
          <span className="block text-p2 text-ash">
            {program.sessions.length} séance{program.sessions.length > 1 ? 's' : ''} · {sets}{' '}
            exercices
          </span>
        </span>
        {current ? (
          <span className="bevel-sm label-text shrink-0 bg-impact px-1.5 text-p2 leading-6 text-line">
            en cours
          </span>
        ) : (
          <span className="text-ash">›</span>
        )}
      </button>

      {!current && (
        <button
          type="button"
          onClick={onChoose}
          className="keycap label-text w-full border-t-2 border-line py-2 text-p2 text-cyan"
        >
          choisir ce programme
        </button>
      )}

      <div aria-hidden {...hold.gauge} />
    </div>
  );
}
