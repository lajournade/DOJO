/**
 * La jauge de puissance : le geste qui valide une serie en disant ce qu'il restait.
 *
 * Elle remplace le grand bouton des que la serie se compte en repetitions. Cinq segments,
 * du plus leger (4 et plus en reserve) au plus dur (l'echec) : plus il restait peu de
 * repetitions, plus la jauge est pleine et rouge, comme celle d'un super-coup. Un seul
 * appui porte le coup et note le RIR — c'est lui qui dit si la serie compte pour le volume
 * de la semaine (`store/volume.ts`) et ce que proposera la seance suivante.
 *
 * Un crochet `cible` couvre la reserve visee par le programme ; il n'y en a pas en seance
 * libre, ni sur un exercice sans cible.
 */
import { LIGHT_RIR } from '../store/progression';
import './RirGauge.css';

/** Les cinq niveaux, de gauche a droite : le pouce va vers l'effort. */
const LEVELS = [
  { rir: 4, digit: '4+', caption: 'léger', spoken: '4 ou plus en réserve, trop léger' },
  { rir: 3, digit: '3', caption: 'facile', spoken: '3 en réserve, facile' },
  { rir: 2, digit: '2', caption: 'solide', spoken: '2 en réserve, solide' },
  { rir: 1, digit: '1', caption: 'limite', spoken: '1 en réserve, limite' },
  { rir: 0, digit: '0', caption: 'échec', spoken: '0 en réserve, échec' },
] as const;

/** La colonne d'un RIR dans la jauge, a partir de 1 : 4+ a gauche, l'echec a droite. */
const columnOf = (rir: number) => LIGHT_RIR + 1 - Math.min(rir, LIGHT_RIR);

interface Props {
  /** Le nom du coup : `impact`, `finish him`, `valider la série`. */
  action: string;
  /** Le nom du coup porte un accent : il s'ecrit en Silkscreen, pas dans la police arcade. */
  plain: boolean;
  /** La reserve visee, bornes comprises, ou `null`. */
  target: { min: number; max: number } | null;
  onStrike: (rir: number) => void;
}

export function RirGauge({ action, plain, target, onStrike }: Props) {
  return (
    <section aria-label={`${action} : répétitions en réserve`} className="rir-gauge">
      <div className="rir-gauge-head">
        <span className={`fight-shadow text-p2 text-impact ${plain ? 'label-text' : 'fight-text'}`}>
          {action}
        </span>
        <span className="label-text text-p2 text-ash">en réserve ?</span>
      </div>

      <div aria-hidden="true" className="rir-gauge-rail">
        {target && (
          <span
            data-target-bracket
            className="rir-gauge-bracket"
            style={{ gridColumn: `${columnOf(target.max)} / ${columnOf(target.min) + 1}` }}
          >
            <span className="fight-text text-p1">cible</span>
          </span>
        )}
      </div>

      <div className="notch bg-line p-[3px]">
        <div className="notch rir-gauge-segments">
          {LEVELS.map(({ rir, digit, caption, spoken }) => (
            <button
              key={rir}
              type="button"
              data-rir={rir}
              data-target={
                target !== null && rir >= target.min && rir <= target.max ? true : undefined
              }
              aria-label={`${action}, ${spoken}`}
              onClick={() => onStrike(rir)}
              className="rir-gauge-segment"
            >
              <span aria-hidden="true" className="rir-gauge-fill" />
              <span className="fight-text fight-shadow rir-gauge-digit text-p3">{digit}</span>
              <span className="label-text rir-gauge-caption text-p1">{caption}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
