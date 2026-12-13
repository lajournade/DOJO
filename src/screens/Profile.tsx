/**
 * Le profil du joueur : son nom, son theme, sa salle, son programme en cours, et ce qu'il
 * dit de lui — taille, date de naissance, poids. La salle borne le catalogue aux machines
 * de ses marques (et au materiel sans marque, present partout).
 *
 * C'est le seul endroit ou se reglent le theme et le programme en cours : le select
 * player ne fait que designer qui joue ; la bibliotheque, commune, ne s'ouvre que d'ici
 * (`changer`), et y choisir un programme ramene au profil. Chaque saisie part des
 * qu'elle est retenue (`user.upsert`, fusion partielle), sans bouton enregistrer, comme
 * l'editeur de programme ; une saisie qu'on ne retient pas reste dans son champ, signalee.
 */
import { useMemo, useState } from 'react';
import { Sprite } from '../components/Sprite';
import { decimal, todayIso } from '../format';
import { useFrame } from '../fx/frame';
import { navigate } from '../router';
import { costume, fighter } from '../fx/sprites';
import { MEASURES, ageOn, parseBirthDate, parseMeasure } from '../store/profile';
import type { Measure } from '../store/profile';
import { activeProgram } from '../store/selectors';
import { dispatch, useStore } from '../store/state';
import type { Program, Theme, User } from '../types';
import { Field, Frame } from './program/fields';

const THEMES: Array<{ id: Theme; label: string }> = [
  { id: 'blue', label: 'bleu' },
  { id: 'pink', label: 'rose' },
];

/** Sans salle : le catalogue montre toutes les machines. */
const NO_GYM = { id: '', label: 'aucune' };

/**
 * Un reglage a choix unique, une touche par valeur : jaune quand elle est prise, comme le
 * programme en cours dans la bibliotheque. `hint` precise la valeur prise, en dessous.
 */
function Choices<T extends string>({
  label,
  options,
  chosen,
  hint,
  onChoose,
}: {
  label: string;
  options: Array<{ id: T; label: string }>;
  chosen: T;
  hint?: string;
  onChoose: (id: T) => void;
}) {
  return (
    <section>
      <p className="label-text mb-1.5 text-p2 text-ash">{label}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={chosen === option.id}
            onClick={() => onChoose(option.id)}
            className={`bevel-sm keycap label-text py-3 text-p2 ${
              chosen === option.id ? 'bg-impact text-line' : 'bg-ink-2 text-ash'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint && <p className="label-text mt-1.5 text-p1 text-ash">{hint}</p>}
    </section>
  );
}

export function Profile() {
  const { state } = useStore();
  const { user } = state;
  const update = (patch: Partial<User>) => {
    dispatch('user.upsert', { user: { ...patch, id: user.id } });
  };
  const gyms = useMemo(
    () => [...state.gyms.map(({ id, name }) => ({ id, label: name })), NO_GYM],
    [state.gyms],
  );

  return (
    <Frame title="profil">
      {/* `grid-cols-1` borne la colonne a la largeur de l'ecran : une piste implicite
          (`auto`) s'elargirait au nom le plus long d'un programme, et la page deborderait. */}
      <div className="grid grid-cols-1 gap-4">
        <Identity user={user} onRename={(name) => update({ name })} />

        <Choices
          label="thème"
          options={THEMES}
          chosen={user.theme ?? 'blue'}
          onChoose={(theme) => update({ theme })}
        />

        <Choices
          label="salle"
          options={gyms}
          chosen={user.gymId ?? NO_GYM.id}
          hint={state.gyms.find((gym) => gym.id === user.gymId)?.brands.join(' · ')}
          onChoose={(gymId) => update({ gymId: gymId === NO_GYM.id ? null : gymId })}
        />

        <CurrentProgram program={activeProgram(state)} />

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

/**
 * Le programme en cours, seul : la carte elle-meme mene a l'ecran Programmes, ou vit la
 * bibliotheque entiere, pour en choisir un autre (ou en creer un).
 */
function CurrentProgram({ program }: { program: Program | null }) {
  return (
    <section>
      <p className="label-text mb-1.5 text-p2 text-ash">programmes</p>
      <button
        type="button"
        aria-label={`changer de programme (en cours : ${program?.name ?? 'aucun'})`}
        onClick={() => navigate('/program')}
        className="bevel-sm keycap flex w-full items-center gap-3 bg-ink-2 p-3 text-left"
      >
        {program ? (
          <>
            <span className="fight-text fight-shadow shrink-0 text-p3 text-impact">
              {program.code}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-p2 font-bold uppercase text-bone">
                {program.name}
              </span>
              <span className="label-text block text-p2 text-ash">
                {program.sessions.length} séance{program.sessions.length > 1 ? 's' : ''}
              </span>
            </span>
          </>
        ) : (
          <span className="min-w-0 flex-1 text-p2 text-ash">aucun programme</span>
        )}
        <span aria-hidden className="shrink-0 text-ash">
          ›
        </span>
      </button>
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
