/**
 * Le round en cours : une serie est un round, dans la suite du « round 1 » de l'intro.
 * A cote, les voyants de victoire des jeux de combat, un par serie prevue : jaune pour une
 * serie passee, blanc et battant pour celle en cours, creux pour la suite. On compte d'un
 * coup d'oeil sans lire de chiffre, et le rouge reste a l'action et a l'alerte.
 */
import { motion } from 'motion/react';

interface Props {
  /** La serie en cours, a partir de 1. */
  round: number;
  /** Les series prevues ; `null` en seance libre, ou rien n'est prevu. */
  total: number | null;
}

/** Le voyant `index` (a partir de 1) : passe, en cours ou a venir. Le blanc distingue le
 *  voyant en cours meme sans le battement (mouvement reduit). */
function pipSkin(index: number, round: number): string {
  if (index < round) return 'bg-impact';
  if (index === round) return 'pulsing bg-bone';
  return 'bg-ink-3';
}

export function RoundMeter({ round, total }: Props) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {/* Le lecteur d'ecran entend la serie en toutes lettres ; l'ecran montre le round. */}
      <span className="sr-only">
        {total === null ? `série ${round}` : `série ${round} sur ${total}`}
      </span>
      <motion.span
        key={round}
        initial={{ scale: 1.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 18 }}
        aria-hidden="true"
        className="fight-text fight-shadow numeric shrink-0 text-p2 text-impact"
      >
        round {round}
      </motion.span>
      {total !== null && (
        <span aria-hidden="true" className="flex flex-wrap justify-end gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`size-4 border-2 border-line ${pipSkin(i + 1, round)}`} />
          ))}
        </span>
      )}
    </div>
  );
}
