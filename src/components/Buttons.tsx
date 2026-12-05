/**
 * Les deux boutons qui reviennent d'un ecran a l'autre : le lien texte des en-tetes, et
 * le geste principal, au ras du pouce.
 */
import type { ReactNode } from 'react';

/** Retour, quitter, carte : un libelle court en Press Start 2P, sans accent. */
export function HeaderButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap-target fight-text text-p1 tracking-[0.2em] text-ash"
    >
      {children}
    </button>
  );
}

/**
 * La plaque crantee rouge, sur toute la largeur : fight, impact, continue. `plain` passe le
 * libelle en Silkscreen, pour une phrase ou un accent que Press Start 2P dessinerait mal ;
 * `compact` retire la hauteur et les lignes de vitesse de l'arene.
 */
export function MainAction({
  children,
  onClick,
  plain = false,
  compact = false,
}: {
  children: ReactNode;
  onClick: () => void;
  plain?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="notch block w-full bg-line p-[3px] transition-transform duration-75
                 active:translate-x-[3px] active:translate-y-[3px]"
    >
      <span
        className={`notch relative flex w-full items-center justify-center overflow-hidden bg-blood ${
          compact ? 'h-14' : 'h-[70px]'
        }`}
      >
        {!compact && <span className="speedlines absolute inset-0 opacity-40" />}
        <span
          className={`fight-shadow relative text-p3 text-bone ${plain ? 'label-text' : 'fight-text'}`}
        >
          {children}
        </span>
      </span>
    </button>
  );
}

const PADDING = { sm: 'px-2 py-2', md: 'px-2 py-3', lg: 'px-2 py-4' } as const;

/**
 * La touche secondaire, en relief : ajouter, annuler, naviguer. `arcade` prend la police
 * Press Start 2P (libelle court, sans accent) ; `dark` la pose sur le fond le plus sombre ;
 * `smallText` descend le libelle d'un cran (8 px), pour une touche etroite ou Press Start
 * 2P a 16 px deborderait (« statistiques » a deux par rangee). Le placement dans une
 * grille revient au conteneur, pas au bouton.
 */
export function KeyButton({
  children,
  onClick,
  size = 'md',
  arcade = false,
  dark = false,
  block = false,
  smallText = false,
}: {
  children: ReactNode;
  onClick: () => void;
  size?: keyof typeof PADDING;
  arcade?: boolean;
  dark?: boolean;
  /** Toute la largeur du conteneur. */
  block?: boolean;
  smallText?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`bevel-sm keycap text-ash ${smallText ? 'text-p1' : 'text-p2'} ${
        arcade ? 'fight-text' : 'label-text'
      } ${dark ? 'bg-ink-3' : 'bg-ink-2'} ${PADDING[size]} ${block ? 'w-full' : ''}`}
    >
      {children}
    </button>
  );
}

/** La touche qui engage : enregistrer, choisir, entrer. Rouge, en Press Start 2P. */
export function PrimaryButton({
  children,
  onClick,
  compact = false,
}: {
  children: ReactNode;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`bevel keycap fight-text bg-blood text-p2 text-bone ${compact ? 'py-3' : 'py-4'}`}
    >
      {children}
    </button>
  );
}
