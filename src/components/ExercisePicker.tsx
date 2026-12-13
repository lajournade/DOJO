/**
 * Le choix d'un exercice, sur tout l'ecran : une barre de recherche, et le catalogue de la
 * salle du joueur, chaque exercice avec sa machine et ses muscles. La recherche est floue
 * (`searchCatalog`) : ni la casse, ni les accents, ni l'ordre des mots, ni une faute de frappe
 * n'empechent de retrouver un exercice, par son nom ou par sa machine (« curl poulie »).
 *
 * Ouvert depuis la barre des muscles (`focus`), il ne montre que les exercices qui travaillent
 * le muscle ou la famille touches : en principal d'abord, puis en secondaire. Le filtre se
 * retire d'une touche, pour revenir au catalogue entier.
 *
 * Un nom que le catalogue n'a pas sur la bonne machine se cree : `+ creer` demande alors sur
 * quelle machine il se joue — deux extensions triceps ne se chargent pas pareil a la poulie
 * seule et a la double poulie. Cree depuis un muscle, il le travaille en principal. Sert au
 * remplacement et a l'ajout dans l'arene, a la seance libre, a la reprise et a l'editeur de
 * programme.
 */
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  catalogRows,
  catalogSections,
  ensureExercise,
  gymMachines,
  searchCatalog,
  searchMachines,
} from '../store/catalog';
import type { MuscleFocus } from '../store/catalog';
import type { UserView } from '../types';
import { HeaderButton } from './Buttons';
import { MuscleLegend } from './CatalogTags';
import { ExerciseRow, FilterChip } from './ExerciseRow';

type Catalog = Pick<UserView, 'exercises' | 'machines' | 'gyms' | 'user'>;

export interface ExercisePickerProps {
  catalog: Catalog;
  /** Le titre de l'ecran, court et sans accent (Press Start 2P) : remplacer, ajouter… */
  title: string;
  /** L'exercice deja en place, signale dans la liste. */
  currentId?: string;
  /** Les muscles dont on cherche les exercices (la barre des muscles de l'arene). */
  focus?: MuscleFocus;
  onPick: (exerciseId: string) => void;
  onClose: () => void;
}

export function ExercisePicker({
  catalog,
  title,
  currentId,
  focus,
  onPick,
  onClose,
}: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  // Le filtre par muscle se retire d'une touche : le catalogue entier revient.
  const [filter, setFilter] = useState(focus ?? null);
  // Le nom a creer : la liste cede la place au choix de sa machine.
  const [creating, setCreating] = useState<string | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.12 }}
      className="fixed inset-0 z-[60] flex h-dvh flex-col overflow-hidden bg-ink"
    >
      {creating === null ? (
        <ExerciseList
          catalog={catalog}
          title={title}
          currentId={currentId}
          filter={filter}
          onClearFilter={() => setFilter(null)}
          query={query}
          onQuery={setQuery}
          onPick={onPick}
          onCreate={setCreating}
          onClose={onClose}
        />
      ) : (
        <MachineList
          catalog={catalog}
          name={creating}
          onBack={() => setCreating(null)}
          onPick={(machineId) => {
            // Cree depuis un muscle, l'exercice le travaille ; une famille entiere ne dit rien.
            const muscles = filter?.muscles.length === 1 ? filter.muscles : [];
            const id = ensureExercise(catalog, creating, machineId, muscles);
            if (id) onPick(id);
          }}
        />
      )}
    </motion.div>
  );
}

/** L'en-tete, la barre de recherche et la zone qui defile : commun aux deux etapes. */
function Frame({
  back,
  onBack,
  title,
  search,
  children,
}: {
  back: string;
  onBack: () => void;
  title: string;
  search: { label: string; value: string; onChange: (v: string) => void; onEnter: () => void };
  children: ReactNode;
}) {
  return (
    <>
      <header className="pad-top pad-x flex items-center justify-between gap-2 border-b-2 border-line">
        <HeaderButton onClick={onBack}>{back}</HeaderButton>
        <span className="fight-text text-p1 text-impact">{title}</span>
      </header>
      <div className="pad-x py-3">
        <div className="bevel-in flex items-center gap-2 bg-ink-3 px-2">
          <span aria-hidden="true" className="fight-text text-p1 text-ash">
            ?
          </span>
          <input
            autoFocus
            type="text"
            value={search.value}
            aria-label={search.label}
            placeholder={search.label}
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => search.onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') search.onEnter();
              if (e.key === 'Escape') onBack();
            }}
            className="label-text min-h-11 w-full min-w-0 bg-transparent text-p2 text-bone outline-none placeholder:text-ash/50"
          />
          {search.value && (
            <button
              type="button"
              aria-label="effacer la recherche"
              onClick={() => search.onChange('')}
              className="keycap h-8 w-8 shrink-0 bg-ink-2 text-p2 text-ash"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {/* Seule cette zone defile. */}
      <main className="pad-x pad-bottom min-h-0 flex-1 overflow-y-auto overflow-x-clip pb-3">
        {children}
      </main>
    </>
  );
}

function ExerciseList({
  catalog,
  title,
  currentId,
  filter,
  onClearFilter,
  query,
  onQuery,
  onPick,
  onCreate,
  onClose,
}: {
  catalog: Catalog;
  title: string;
  currentId?: string;
  filter: MuscleFocus | null;
  onClearFilter: () => void;
  query: string;
  onQuery: (q: string) => void;
  onPick: (exerciseId: string) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const rows = useMemo(() => catalogRows(catalog), [catalog]);
  const sections = catalogSections(searchCatalog(rows, query), filter);
  const found = sections.flatMap((section) => section.rows);
  const name = query.trim();

  return (
    <Frame
      back="← retour"
      onBack={onClose}
      title={title}
      search={{
        label: 'rechercher un exercice',
        value: query,
        onChange: onQuery,
        // Entree prend le premier resultat ; sans resultat, elle cree le nom tape.
        onEnter: () => {
          if (found.length > 0 && name) onPick(found[0].exercise.id);
          else if (name) onCreate(name);
        },
      }}
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="label-text text-p1 text-ash">
          {found.length} {found.length > 1 ? 'exercices' : 'exercice'}
        </p>
        <MuscleLegend />
      </div>
      {filter && <FilterChip filter={filter} onClear={onClearFilter} />}
      {sections.map(
        (section) =>
          section.rows.length > 0 && (
            <section key={section.title ?? 'tous'} className="mb-3">
              {section.title && (
                <h2 className="label-text mb-1.5 text-p1 uppercase text-impact">{section.title}</h2>
              )}
              <ul aria-label={section.title ?? 'exercices'} className="grid gap-1.5">
                {section.rows.map((row) => (
                  <ExerciseRow
                    key={row.exercise.id}
                    row={row}
                    current={row.exercise.id === currentId}
                    onPick={onPick}
                  />
                ))}
              </ul>
            </section>
          ),
      )}
      {found.length === 0 && (
        <p className="label-text py-3 text-p2 text-ash">
          {name
            ? 'Aucun exercice ne répond.'
            : filter
              ? `Aucun exercice ne travaille : ${filter.label.toLowerCase()}. Tapez un nom pour le créer.`
              : 'Le catalogue est vide.'}
        </p>
      )}
      {name && (
        <button
          type="button"
          onClick={() => onCreate(name)}
          className="bevel-sm keycap mt-3 w-full bg-ink-2 p-2.5 text-left"
        >
          <span className="flex items-start gap-2">
            <span className="fight-text text-p2 text-impact">+</span>
            <span className="min-w-0 flex-1">
              <span className="block text-p2 font-bold leading-6 text-bone">créer « {name} »</span>
              <span className="label-text block text-p1 text-ash">puis choisir sa machine</span>
            </span>
          </span>
        </button>
      )}
    </Frame>
  );
}

function MachineList({
  catalog,
  name,
  onBack,
  onPick,
}: {
  catalog: Catalog;
  name: string;
  onBack: () => void;
  onPick: (machineId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const machines = useMemo(() => gymMachines(catalog), [catalog]);
  const groups = searchMachines(machines, query);
  const first = groups[0]?.machines[0];

  return (
    <Frame
      back="← exercices"
      onBack={onBack}
      title="MACHINE"
      search={{
        label: 'rechercher une machine',
        value: query,
        onChange: setQuery,
        onEnter: () => {
          if (first && query.trim()) onPick(first.id);
        },
      }}
    >
      <p className="mb-3 text-p2 text-bone">
        <span className="font-bold uppercase">{name}</span>
        <span className="text-ash"> — sur quelle machine ?</span>
      </p>
      {groups.map((group) => (
        <section key={group.category} className="mb-4">
          <h2 className="label-text mb-1.5 text-p1 uppercase text-impact">{group.label}</h2>
          <ul aria-label={group.label} className="grid gap-1.5">
            {group.machines.map((machine) => (
              <li key={machine.id}>
                <button
                  type="button"
                  data-machine-id={machine.id}
                  onClick={() => onPick(machine.id)}
                  className="bevel-sm keycap flex w-full items-baseline gap-2 bg-ink-2 p-2.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-p2 font-bold leading-6 text-bone">
                      {machine.name}
                    </span>
                    {machine.aka && (
                      <span className="label-text block text-p1 text-ash">{machine.aka}</span>
                    )}
                  </span>
                  {machine.brand && (
                    <span className="label-text shrink-0 text-p1 uppercase text-cyan">
                      {machine.brand}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 && (
        <p className="label-text py-3 text-p2 text-ash">Aucune machine ne répond.</p>
      )}
    </Frame>
  );
}
