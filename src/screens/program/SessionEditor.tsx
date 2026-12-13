/**
 * Une seance du programme : ses exercices, leurs valeurs, leur ordre et leurs supersets.
 * L'edition se fait sur un brouillon, enregistre explicitement.
 */
import { KeyButton, PrimaryButton } from '../../components/Buttons';
import { Fragment, useState } from 'react';
import { MachineTag } from '../../components/CatalogTags';
import { ExercisePicker } from '../../components/ExercisePicker';
import { confirmAction } from '../../fx/confirm';
import { machineOf } from '../../store/catalog';
import { blankItem } from '../../store/programs';
import type { ProgramItem, ProgramSession, Tracking, UserView } from '../../types';
import { Field, IconButton, Num } from './fields';

const isTracking = (value: string): value is Tracking => value === 'reps' || value === 'duration';

/* ---------------------------------------------------------- l'editeur de seance */

/** Ou chaque ligne s'enchaine a la precedente : le lien tel qu'il se lit dans les items. */
const linksOf = (items: ProgramItem[]) =>
  items.map(
    (it, i) =>
      i > 0 && Boolean(it.supersetGroup) && it.supersetGroup === items[i - 1].supersetGroup,
  );

/**
 * Renumerote les groupes de haut en bas — A, B, C — a partir des liens poses.
 *
 * La lettre ne se saisit jamais : elle se deduit, ce qui evite les groupes en
 * double et les lettres a trous quand on deplace ou supprime une ligne.
 */
function regroup(items: ProgramItem[], links: boolean[]): ProgramItem[] {
  const groups: Array<string | null> = items.map(() => null);
  let rank = 0;

  for (let i = 1; i < items.length; i += 1) {
    if (!links[i]) continue;
    if (groups[i - 1] === null) {
      groups[i - 1] = String.fromCodePoint(65 + rank);
      rank += 1;
    }
    groups[i] = groups[i - 1];
  }

  return items.map((it, i) => ({ ...it, supersetGroup: groups[i] }));
}

/** La mesure d'un exercice du catalogue : des repetitions, sauf mention contraire. */
const trackingOf = (catalog: UserView, exerciseId: string): Tracking =>
  catalog.exercises.find((e) => e.id === exerciseId)?.tracking ?? 'reps';

export function SessionEditor({
  session,
  catalog,
  onSave,
  onDelete,
}: {
  session: ProgramSession;
  /** Le catalogue : chaque ligne y choisit son exercice, et affiche sa machine. */
  catalog: UserView;
  onSave: (session: ProgramSession, tracking: Record<string, Tracking>) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(session);
  const [types, setTypes] = useState<Record<string, Tracking>>(() =>
    Object.fromEntries(session.items.map((it) => [it.id, trackingOf(catalog, it.exerciseId)])),
  );
  // La ligne dont on choisit l'exercice, dans le catalogue ouvert par-dessus l'editeur.
  const [picking, setPicking] = useState<string | null>(null);
  const nameOf = (exerciseId: string) =>
    catalog.exercises.find((e) => e.id === exerciseId)?.name ?? exerciseId;

  const patch = (id: string, values: Partial<ProgramItem>) =>
    setDraft((d) => ({
      ...d,
      items: d.items.map((it) => (it.id === id ? { ...it, ...values } : it)),
    }));

  const move = (index: number, direction: -1 | 1) =>
    setDraft((d) => {
      const items = [...d.items];
      const target = index + direction;
      if (target < 0 || target >= items.length) return d;
      [items[index], items[target]] = [items[target], items[index]];
      // Un deplacement peut separer une paire : `regroup` la dissout alors plutot
      // que de laisser une lettre orpheline sur un exercice devenu solitaire.
      return { ...d, items: regroup(items, linksOf(items)) };
    });

  /** Enchaine — ou desenchaine — une ligne avec celle du dessus. */
  const toggleLink = (index: number) =>
    setDraft((d) => {
      const links = linksOf(d.items);
      links[index] = !links[index];
      return { ...d, items: regroup(d.items, links) };
    });

  return (
    <div className="flex flex-col gap-3">
      <Field label="nom de la séance">
        <input
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          className="w-full min-w-0 bg-transparent text-bone outline-none"
        />
      </Field>

      {draft.items.map((item, index) => (
        <Fragment key={item.id}>
          {/* Le lien se pose entre deux lignes, la ou il agit. */}
          {index > 0 &&
            (() => {
              const linked =
                Boolean(item.supersetGroup) &&
                item.supersetGroup === draft.items[index - 1].supersetGroup;
              return (
                <button
                  type="button"
                  onClick={() => toggleLink(index)}
                  className={`bevel-sm keycap label-text py-1.5 text-p2 ${
                    linked ? 'bg-impact text-line' : 'bg-ink-2 text-ash/60'
                  }`}
                >
                  {linked ? `⛓ superset ${item.supersetGroup}` : '⛓ enchaîner en superset'}
                </button>
              );
            })()}

          <div className="bevel-sm bg-ink-2 p-3">
            <div className="flex items-center gap-2">
              {/* Le nom et sa machine : un appui ouvre le catalogue pour en choisir un autre. */}
              <button
                type="button"
                aria-label={
                  item.exerciseId
                    ? `changer l'exercice ${nameOf(item.exerciseId)}`
                    : 'choisir l’exercice'
                }
                data-exercise-slot={item.exerciseId}
                onClick={() => setPicking(item.id)}
                className="min-w-0 flex-1 text-left"
              >
                {item.exerciseId ? (
                  <>
                    <span className="block font-bold text-bone">{nameOf(item.exerciseId)}</span>
                    <MachineTag machine={machineOf(catalog, item.exerciseId)} />
                  </>
                ) : (
                  <span className="block font-bold text-ash/60">choisir l’exercice</span>
                )}
              </button>
              <IconButton label="monter l'exercice" onClick={() => move(index, -1)}>
                ↑
              </IconButton>
              <IconButton label="descendre l'exercice" onClick={() => move(index, 1)}>
                ↓
              </IconButton>
              <IconButton
                label="retirer l'exercice"
                onClick={() =>
                  setDraft({ ...draft, items: draft.items.filter((i) => i.id !== item.id) })
                }
              >
                ✕
              </IconButton>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <label className="bevel-in col-span-3 block bg-ink-3 px-2 py-1.5">
                <span className="label-text block text-p1 text-ash">mesure</span>
                <select
                  value={types[item.id] ?? 'reps'}
                  onChange={(e) => {
                    const { value } = e.target;
                    if (isTracking(value)) setTypes({ ...types, [item.id]: value });
                  }}
                  className="w-full bg-ink-3 text-p2 text-bone"
                >
                  <option value="reps">répétitions</option>
                  <option value="duration">durée (secondes)</option>
                </select>
              </label>
              <Num label="séries" value={item.sets} onChange={(v) => patch(item.id, { sets: v })} />
              {types[item.id] !== 'duration' && (
                <>
                  <Num
                    label="rep min"
                    value={item.repMin}
                    onChange={(v) => patch(item.id, { repMin: v })}
                  />
                  <Num
                    label="rep max"
                    value={item.repMax}
                    onChange={(v) => patch(item.id, { repMax: v })}
                  />
                  <Num
                    label="rir min"
                    value={item.targetRirMin}
                    onChange={(v) => patch(item.id, { targetRirMin: v })}
                  />
                  <Num
                    label="rir max"
                    value={item.targetRirMax}
                    onChange={(v) => patch(item.id, { targetRirMax: v })}
                  />
                </>
              )}
            </div>

            <textarea
              value={item.notes}
              aria-label="conseil d'exécution"
              placeholder="conseil d'exécution"
              rows={2}
              onChange={(e) => patch(item.id, { notes: e.target.value })}
              className="bevel-in mt-2 w-full min-w-0 resize-none bg-ink-3 p-2 text-p2 text-ash outline-none placeholder:text-ash/40"
            />
          </div>
        </Fragment>
      ))}

      <KeyButton
        onClick={() => {
          // La ligne neuve s'ajoute, et le catalogue s'ouvre pour lui choisir son exercice.
          const item = blankItem();
          setDraft({ ...draft, items: [...draft.items, item] });
          setPicking(item.id);
        }}
      >
        + ajouter un exercice
      </KeyButton>

      <PrimaryButton
        onClick={() => {
          // Une ligne sans exercice ne s'enregistre pas.
          const kept = draft.items.filter((it) => it.exerciseId);
          // Une ligne supprimee peut laisser un membre de paire tout seul.
          const items = regroup(kept, linksOf(kept));
          const tracking = Object.fromEntries(
            items.map((it) => [it.exerciseId, types[it.id] ?? 'reps']),
          );
          onSave({ ...draft, items }, tracking);
        }}
      >
        enregistrer
      </PrimaryButton>

      <button
        type="button"
        onClick={() => {
          if (confirmAction('Supprimer cette séance ?')) onDelete();
        }}
        className="py-2 text-p2 text-ash underline"
      >
        supprimer la séance
      </button>

      {picking !== null && (
        <ExercisePicker
          catalog={catalog}
          title="EXERCICE"
          currentId={draft.items.find((it) => it.id === picking)?.exerciseId}
          onClose={() => setPicking(null)}
          onPick={(exerciseId) => {
            patch(picking, { exerciseId });
            setTypes({ ...types, [picking]: trackingOf(catalog, exerciseId) });
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}
