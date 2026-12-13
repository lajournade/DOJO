/**
 * Une cellule pour nommer un exercice : le nom se tape, le catalogue le complete, Entree
 * valide. Un nom vide ne fait rien — c'est la meme chose qu'annuler. Sert au remplacement
 * dans l'arene (le titre devient la cellule) et a l'ajout depuis la carte.
 */
import { ExerciseNameField } from './ExerciseNameField';

interface Props {
  value: string;
  /** Les noms du catalogue, proposes en completion. */
  names: string[];
  /** Identifiant des propositions : a distinguer si deux cellules cohabitent a l'ecran. */
  listId?: string;
  onChange: (v: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export function ExerciseInput({
  value,
  names,
  listId = 'exercices',
  onChange,
  onCancel,
  onSubmit,
}: Props) {
  const submit = () => (value.trim() ? onSubmit() : onCancel());
  return (
    <div className="bevel-sm flex min-w-0 flex-1 items-center gap-2 bg-ink-2 p-2">
      <ExerciseNameField
        autoFocus
        value={value}
        names={names}
        listId={listId}
        variant="cell"
        onChange={onChange}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
          if (e.key === 'Escape') onCancel();
        }}
      />
      <button
        type="button"
        onClick={submit}
        aria-label="valider l'exercice"
        className="bevel-sm keycap h-9 w-9 shrink-0 bg-impact text-p2 text-line"
      >
        ✓
      </button>
      <button
        type="button"
        onClick={onCancel}
        aria-label="annuler"
        className="bevel-sm keycap h-9 w-9 shrink-0 bg-ink-3 text-p2 text-ash"
      >
        ✕
      </button>
    </div>
  );
}
