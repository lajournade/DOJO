/**
 * Le profil du joueur : son nom, son theme, son programme en cours, et ce qu'il dit de
 * lui — taille, date de naissance, poids.
 *
 * C'est le seul endroit ou se choisissent le theme et le programme en cours : le
 * select player ne fait que designer qui joue, la bibliotheque reste commune et
 * s'edite depuis l'ecran Programme. Chaque saisie part des qu'elle est retenue
 * (`user.upsert`, fusion partielle), sans bouton enregistrer, comme l'editeur de
 * programme ; une saisie qu'on ne retient pas reste dans son champ, signalee.
 */
import { useState } from 'react';
import { Sprite } from '../components/Sprite';
import { decimal, todayIso } from '../format';
import { useFrame } from '../fx/frame';
import { costume, fighter } from '../fx/sprites';
import { MEASURES, ageOn, parseBirthDate, parseMeasure } from '../store/profile';
import type { Measure } from '../store/profile';
import { GOALS } from '../store/programs';
import { activeProgram } from '../store/selectors';
import { dispatch, useStore } from '../store/state';
import type { Program, Theme, User } from '../types';
import { Field, Frame } from './program/fields';

const THEMES: Array<{ id: Theme; label: string }> = [
  { id: 'blue', label: 'bleu' },
  { id: 'pink', label: 'rose' },
];

/** La touche d'un choix exclusif : jaune quand elle est prise, comme la famille d'un programme. */
const choiceClass = (chosen: boolean) =>
  `bevel-sm keycap label-text text-p2 ${chosen ? 'bg-impact text-line' : 'bg-ink-2 text-ash'}`;

export function Profile() {
  const { state } = useStore();
  const { user } = state;
  const update = (patch: Partial<User>) => {
    dispatch('user.upsert', { user: { ...patch, id: user.id } });
  };

  return (
    <Frame title="profil">
      {/* `grid-cols-1` borne la colonne a la largeur de l'ecran : une piste implicite
          (`auto`) s'elargirait au nom le plus long d'un programme, et la page deborderait. */}
      <div className="grid grid-cols-1 gap-4">
        <Identity user={user} onRename={(name) => update({ name })} />

        <section>
          <p className="label-text mb-1.5 text-p2 text-ash">thème</p>
          <div className="grid grid-cols-2 gap-1.5">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={(user.theme ?? 'blue') === theme.id}
                onClick={() => update({ theme: theme.id })}
                className={`${choiceClass((user.theme ?? 'blue') === theme.id)} py-3`}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </section>

        <ProgramPicker
          programs={state.programs}
          activeId={activeProgram(state)?.id ?? null}
          onChoose={(activeProgramId) => update({ activeProgramId })}
        />

        <section className="grid grid-cols-1 gap-2">
          <p className="label-text text-p2 text-ash">mensurations</p>
          <div className="grid grid-cols-2 gap-2">
            <MeasureField
              label="taille (cm)"
              measure="heightCm"
              value={user.heightCm ?? null}
              onCommit={(heightCm) => update({ heightCm })}
            />
            <MeasureField
              label="poids (kg)"
              measure="weightKg"
              value={user.weightKg ?? null}
              onCommit={(weightKg) => update({ weightKg })}
            />
          </div>
          <BirthDateField
            value={user.birthDate ?? null}
            onCommit={(birthDate) => update({ birthDate })}
          />
        </section>
      </div>
    </Frame>
  );
}

/** Le portrait et le nom. Un nom vide ne s'enregistre pas : le joueur garde l'ancien. */
function Identity({ user, onRename }: { user: User; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(user.name);
  const frame = useFrame(2, 2.5);
  const { sprite, bust } = fighter(user.palette);

  return (
    <div className="flex items-stretch gap-2">
      <div className="bevel-in halftone flex shrink-0 items-center overflow-hidden bg-ink">
        <Sprite
          sprite={sprite}
          palette={costume(user.palette)}
          frame={frame}
          scale={2}
          cropX={bust.x}
          cropY={bust.y}
          cropW={bust.w}
          cropH={bust.h}
        />
      </div>
      <div className="min-w-0 flex-1">
        <Field label="nom">
          <input
            value={draft}
            maxLength={16}
            autoComplete="off"
            onChange={(e) => {
              setDraft(e.target.value);
              const name = e.target.value.trim();
              if (name && name !== user.name) onRename(name);
            }}
            className="w-full min-w-0 bg-transparent font-bold uppercase text-bone outline-none"
          />
        </Field>
        {draft.trim() === '' && (
          <p role="alert" className="label-text mt-1 text-p2 text-impact">
            un nom est requis
          </p>
        )}
      </div>
    </div>
  );
}

/** Le programme en cours, pris dans la bibliotheque commune. */
function ProgramPicker({
  programs,
  activeId,
  onChoose,
}: {
  programs: Program[];
  activeId: string | null;
  onChoose: (id: string) => void;
}) {
  return (
    <section>
      <p className="label-text mb-1.5 text-p2 text-ash">programme en cours</p>
      {programs.length === 0 ? (
        <p className="text-p2 text-ash">
          La bibliothèque est vide : créez un programme depuis l’écran Programme.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-1.5">
          {programs.map((program) => {
            const chosen = program.id === activeId;
            return (
              <button
                key={program.id}
                type="button"
                aria-pressed={chosen}
                onClick={() => onChoose(program.id)}
                className={`${choiceClass(chosen)} flex items-center gap-3 p-3 text-left`}
              >
                <span className="fight-text shrink-0 text-p2">{program.code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold uppercase">{program.name}</span>
                  <span className="block">{GOALS[program.goal].label}</span>
                </span>
                {chosen && <span className="shrink-0">en cours</span>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Une mesure au dixieme, a la francaise ; hors bornes, elle reste affichee sans s'ecrire. */
function MeasureField({
  label,
  measure,
  value,
  onCommit,
}: {
  label: string;
  measure: Measure;
  value: number | null;
  onCommit: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState(value === null ? '' : decimal(value));
  const { min, max, unit } = MEASURES[measure];
  const invalid = parseMeasure(draft, measure) === undefined;

  return (
    <div className="min-w-0">
      <Field label={label}>
        <input
          inputMode="decimal"
          value={draft}
          aria-invalid={invalid}
          onChange={(e) => {
            setDraft(e.target.value);
            const parsed = parseMeasure(e.target.value, measure);
            if (parsed !== undefined && parsed !== value) onCommit(parsed);
          }}
          className="numeric w-full min-w-0 bg-transparent font-bold text-bone outline-none"
        />
      </Field>
      {invalid && (
        <p role="alert" className="label-text mt-1 text-p2 text-impact">
          entre {min} et {max} {unit}
        </p>
      )}
    </div>
  );
}

/** La date de naissance, et l'age qu'elle donne aujourd'hui. */
function BirthDateField({
  value,
  onCommit,
}: {
  value: string | null;
  onCommit: (value: string | null) => void;
}) {
  const [draft, setDraft] = useState(value ?? '');
  const today = todayIso();
  const parsed = parseBirthDate(draft, today);

  return (
    <div>
      <Field label="date de naissance">
        <span className="flex items-center gap-2">
          <input
            type="date"
            value={draft}
            max={today}
            aria-invalid={parsed === undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              const next = parseBirthDate(e.target.value, today);
              if (next !== undefined && next !== value) onCommit(next);
            }}
            className="numeric min-w-0 flex-1 bg-transparent font-bold text-bone outline-none [color-scheme:dark]"
          />
          {typeof parsed === 'string' && (
            <span className="numeric shrink-0 text-p2 text-cyan">{ageOn(parsed, today)} ans</span>
          )}
        </span>
      </Field>
      {parsed === undefined && (
        <p role="alert" className="label-text mt-1 text-p2 text-impact">
          date de naissance invalide
        </p>
      )}
    </div>
  );
}
