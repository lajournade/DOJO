/**
 * Les touches de l'arene, toutes sous les compteurs et toutes de la meme hauteur : celles
 * de l'exercice (ajouter, remplacer, son historique, son conseil) deux par rangee, puis
 * celles de la seance (annuler la derniere, terminer) sur toute la largeur. Le conseil
 * s'ouvre entre les deux, juste sous sa touche : rien ne bouge au-dessus du pouce qui
 * vient de le toucher, et il ne tombe pas hors de l'ecran sous `terminer`.
 */
import { KeyButton } from '../../components/Buttons';
import { addSet } from '../../store/session';
import type { LiveSession, PlanStep } from '../../types';

interface Props {
  live: LiveSession;
  step: PlanStep;
  /** La cellule du remplacant est deja ouverte : remplacer et l'historique s'effacent. */
  replacing: boolean;
  showNotes: boolean;
  onToggleNotes: () => void;
  onHistory: () => void;
  onAddExercise: () => void;
  onReplace: () => void;
  onUndo: () => void;
  onEnd: () => void;
}

interface Key {
  label: string;
  onClick: () => void;
}

export function SecondaryActions(props: Props) {
  const { live, step, replacing, showNotes } = props;
  const free = live.mode === 'free';
  // L'exercice : deux par rangee. « Ajouter un exercice » ne tiendrait pas dans une
  // demi-rangee, et c'est le geste qui fait avancer la seance libre : il prend la sienne.
  const exercise: Key[] = [
    ...(free ? [] : [{ label: '+ série', onClick: () => addSet(live) }]),
    // La machine ne se liberera pas : un autre exercice a la place, pour cette seance.
    ...(free || replacing ? [] : [{ label: 'remplacer', onClick: props.onReplace }]),
    ...(replacing ? [] : [{ label: 'historique ↗', onClick: props.onHistory }]),
    ...(step.notes
      ? [{ label: showNotes ? 'masquer' : 'conseil', onClick: props.onToggleNotes }]
      : []),
  ];
  // La seance : sur toute la largeur, « annuler la derniere » n'y tiendrait pas a deux.
  const session: Key[] = [
    ...(live.entries.length > 0 ? [{ label: 'annuler la dernière', onClick: props.onUndo }] : []),
    { label: 'terminer', onClick: props.onEnd },
  ];
  // Une touche seule sur sa rangee la prend toute, plutot que d'y laisser un trou.
  const alone = exercise.length % 2 === 1 ? exercise.length - 1 : -1;
  return (
    <section className="pad-x mt-3">
      <div className="grid grid-cols-2 gap-1.5">
        {free && <Cell label="Ajouter un exercice" onClick={props.onAddExercise} wide />}
        {exercise.map((key, i) => (
          <Cell key={key.label} {...key} wide={i === alone} />
        ))}
        {showNotes && step.notes && (
          <p className="bevel-sm col-span-2 bg-ink-2 p-2.5 text-p2 text-ash">{step.notes}</p>
        )}
        {session.map((key) => (
          <Cell key={key.label} {...key} wide />
        ))}
      </div>
    </section>
  );
}

/** Une case de la grille : une colonne, ou les deux. */
function Cell({ label, onClick, wide }: Key & { wide: boolean }) {
  return (
    <div className={wide ? 'col-span-2 grid' : 'grid'}>
      <KeyButton block onClick={onClick}>
        {label}
      </KeyButton>
    </div>
  );
}
