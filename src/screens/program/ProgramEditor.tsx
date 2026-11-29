/** Un programme : son nom, son code, sa famille, ses seances. */
import { KeyButton, PrimaryButton } from '../../components/Buttons';
import { GOALS, GOAL_ORDER, blankItem } from '../../store/programs';
import type { Program as ProgramType, ProgramSession } from '../../types';
import { Field } from './fields';

export function ProgramEditor({
  program,
  current,
  onSave,
  onChoose,
  onDuplicate,
  onOpenSession,
}: {
  program: ProgramType;
  current: boolean;
  onSave: (program: ProgramType) => void;
  onChoose: () => void;
  onDuplicate: () => void;
  onOpenSession: (id: string) => void;
}) {
  return (
    <div className="grid gap-3">
      <Field label="nom du programme">
        <input
          value={program.name}
          onChange={(e) => onSave({ ...program, name: e.target.value })}
          className="w-full min-w-0 bg-transparent text-bone outline-none"
        />
      </Field>

      <Field label="code">
        <input
          value={program.code}
          maxLength={4}
          onChange={(e) => onSave({ ...program, code: e.target.value.toUpperCase() })}
          className="numeric w-full min-w-0 bg-transparent font-bold text-bone outline-none"
        />
      </Field>

      {/* La famille pose les fourchettes des exercices a venir — et par elles, la
          transposition des charges depuis les cycles deja joues. */}
      <div>
        <p className="label-text mb-1.5 text-p2 text-ash">famille</p>
        <div className="grid grid-cols-3 gap-1.5">
          {GOAL_ORDER.map((goal) => (
            <button
              key={goal}
              type="button"
              onClick={() => onSave({ ...program, goal })}
              className={`bevel-sm keycap label-text px-1 py-3 text-p2 ${
                program.goal === goal ? 'bg-impact text-line' : 'bg-ink-2 text-ash'
              }`}
            >
              {GOALS[goal].label}
            </button>
          ))}
        </div>
        <p className="label-text mt-1 text-p2 text-ash/70">
          {GOALS[program.goal].repMin}–{GOALS[program.goal].repMax} reps · rir{' '}
          {GOALS[program.goal].rir}
        </p>
      </div>

      <div className="grid gap-2">
        {program.sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            onClick={() => onOpenSession(session.id)}
            className="bevel-sm keycap flex items-center gap-3 bg-ink-2 p-3 text-left"
          >
            <span className="fight-text fight-shadow text-p3 text-impact">{session.code}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-p2 font-bold uppercase text-bone">{session.name}</span>
              <span className="block text-p2 text-ash">{session.items.length} exercices</span>
            </span>
            <span className="text-ash">›</span>
          </button>
        ))}

        <KeyButton
          onClick={() => {
            const code = String.fromCodePoint(65 + program.sessions.length);
            const session: ProgramSession = {
              id: `ses-${Date.now().toString(36)}`,
              code,
              name: `Séance ${code}`,
              items: [blankItem(program.goal)],
            };
            onSave({ ...program, sessions: [...program.sessions, session] });
            onOpenSession(session.id);
          }}
        >
          + ajouter une séance
        </KeyButton>
      </div>

      {!current && <PrimaryButton onClick={onChoose}>choisir ce programme</PrimaryButton>}

      <button type="button" onClick={onDuplicate} className="py-2 text-p2 text-ash underline">
        dupliquer ce programme
      </button>
    </div>
  );
}
