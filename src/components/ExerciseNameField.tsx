/**
 * Le champ ou se tape un nom d'exercice, et sous lui les noms du catalogue qui y
 * repondent. La recherche est floue (`searchNames`) : ni la casse, ni les accents, ni
 * l'ordre des mots, ni une faute de frappe n'empechent de retrouver un exercice — ce
 * que la completion native (`<datalist>`) ne sait pas faire. Un appui sur une
 * proposition remplit le champ ; valider reste le geste de l'ecran qui l'accueille.
 */
import type { KeyboardEvent } from 'react';
import { useState } from 'react';
import { searchNames } from '../store/search';

interface Props {
  value: string;
  /** Les noms du catalogue, proposes en completion. */
  names: string[];
  /** Identifiant de la liste : unique a l'ecran, il relie le champ a ses propositions. */
  listId: string;
  /** `cell` : la cellule de l'arene, en capitales ; `editor` : une ligne de l'editeur. */
  variant: 'cell' | 'editor';
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

const INPUT = {
  cell: 'w-full min-w-0 bg-transparent text-p2 font-bold uppercase text-bone outline-none placeholder:text-ash/50',
  editor: 'w-full min-w-0 bg-transparent font-bold text-bone outline-none placeholder:text-ash/50',
} as const;

export function ExerciseNameField({
  value,
  names,
  listId,
  variant,
  autoFocus = false,
  onChange,
  onKeyDown,
}: Props) {
  // Ouverte a la frappe, refermee par un choix, la sortie du champ ou l'echappement.
  const [open, setOpen] = useState(autoFocus);
  const found = searchNames(names, value);
  // Le nom exact deja dans le champ n'a plus rien a proposer.
  const shown = open && found.length > 0 && !found.includes(value.trim());

  return (
    <div className="relative min-w-0 flex-1">
      <input
        autoFocus={autoFocus}
        value={value}
        aria-label="nom de l'exercice"
        aria-autocomplete="list"
        aria-controls={listId}
        placeholder="nom de l'exercice"
        enterKeyHint="done"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          setOpen(true);
          onChange(e.target.value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Enter') setOpen(false);
          onKeyDown?.(e);
        }}
        className={INPUT[variant]}
      />
      <ul
        id={listId}
        aria-label="exercices proposés"
        hidden={!shown}
        className="bevel-sm absolute inset-x-0 top-full z-30 mt-2 flex flex-col gap-1 bg-ink-3 p-1"
      >
        {shown &&
          found.map((name) => (
            <li key={name}>
              <button
                type="button"
                // Garde le champ actif : sans cela, iOS le quitte et ferme la liste avant le clic.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  onChange(name);
                }}
                className="keycap min-h-11 w-full bg-ink-2 px-2 py-2 text-left text-p2 font-bold text-bone"
              >
                {name}
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}
