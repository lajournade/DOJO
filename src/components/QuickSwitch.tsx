/**
 * Le portrait du joueur courant, et le relais d'un joueur a l'autre sur un meme
 * telephone.
 *
 * Deux personnes qui s'entrainent ensemble n'ont qu'un appareil : un appui sur le
 * buste passe au joueur suivant, sans ecran intermediaire, et mene la ou il en est —
 * son arene s'il a une seance en cours, le choix de la seance sinon. Rien ne bouge
 * dans les donnees, seul le regard change (`setCurrentUser`) ; chaque seance reste
 * dans le sous-arbre de son joueur. Seul dans le dojo, le portrait n'est qu'un dessin.
 */
import { costume, fighter } from '../fx/sprites';
import { switchToNextUser } from '../store/players';
import { useStore } from '../store/state';
import { Sprite } from './Sprite';

interface Props {
  scale: number;
  frame: number;
  flash?: boolean;
}

export function QuickSwitch({ scale, frame, flash = false }: Props) {
  const { state, users } = useStore();
  const { sprite, bust } = fighter(state.user.palette);
  const portrait = (
    <Sprite
      sprite={sprite}
      palette={costume(state.user.palette)}
      frame={frame}
      flash={flash}
      scale={scale}
      cropX={bust.x}
      cropY={bust.y}
      cropW={bust.w}
      cropH={bust.h}
    />
  );
  const frameClass = 'bevel-in flex shrink-0 overflow-hidden bg-ink';

  if (users.length < 2) return <div className={frameClass}>{portrait}</div>;
  return (
    <button
      type="button"
      aria-label="changer de joueur"
      onClick={switchToNextUser}
      className={`${frameClass} touch-manipulation`}
    >
      {portrait}
    </button>
  );
}
