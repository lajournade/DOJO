/**
 * Les jauges de la semaine : les series efficaces de chaque muscle, face a la cible de 10 a
 * 20 (`store/volume.ts`). Le briefing y ajoute ce que la seance apportera, en clair au-dessus
 * de l'acquis ; les resultats montrent la semaine, seance comprise.
 *
 * Aucune jauge n'est rouge : en construction (cyan), dans la cible (vert), au-dela (jaune).
 */
import { MUSCLES } from '../../shared/muscles.mjs';
import { decimal } from '../format';
import { WEEK_TARGET, zoneOf } from '../store/volume';
import type { Volume, Zone } from '../store/volume';
import type { Muscle } from '../types';
import { MuscleIcon } from './MuscleIcon';
import './WeekVolume.css';

// `MUSCLES` est la liste des muscles : ses cles en sont l'ordre d'affichage.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
const muscleOrder = Object.keys(MUSCLES) as Muscle[];

/** Le haut de la jauge : un peu au-dela de la cible, pour que le depassement se voie. */
const SCALE = WEEK_TARGET.max * 1.2;

const share = (sets: number) => `${(Math.min(sets, SCALE) / SCALE) * 100}%`;

/** La plage cible, dessinee en fond de chaque jauge. */
const BAND = {
  bottom: share(WEEK_TARGET.min),
  height: share(WEEK_TARGET.max - WEEK_TARGET.min),
};

const SPOKEN: Record<Zone, string> = {
  build: `en construction, cible ${WEEK_TARGET.min} à ${WEEK_TARGET.max}`,
  target: `dans la cible ${WEEK_TARGET.min} à ${WEEK_TARGET.max}`,
  beyond: `au-delà de la cible ${WEEK_TARGET.min} à ${WEEK_TARGET.max}`,
};

/** Une demi-serie s'ecrit, au-dela on arrondit : `7,5`, `12`. */
const sets = (value: number) => decimal(Math.round(value * 2) / 2);

interface Props {
  volume: Volume;
  /** Ce que la seance a venir ajoutera, muscle par muscle. */
  planned?: Volume;
}

export function WeekVolume({ volume, planned }: Props) {
  return (
    <section aria-label="Volume de la semaine" className="week-volume">
      <div className="flex items-baseline justify-between gap-2">
        <span className="label-text text-p2 text-ash">semaine</span>
        <span className="label-text text-p2 text-ash">
          cible {WEEK_TARGET.min}–{WEEK_TARGET.max}
        </span>
      </div>
      {/* `role="list"` : Safari retire la semantique de liste a un `<ul>` sans puces. */}
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- voir ci-dessus */}
      <ul role="list" className="week-volume-tiles">
        {muscleOrder.map((muscle) => {
          const done = volume.get(muscle) ?? 0;
          const coming = planned?.get(muscle) ?? 0;
          const zone = zoneOf(done + coming);
          const label = [
            MUSCLES[muscle].label,
            `${sets(done)} séries efficaces cette semaine`,
            coming > 0 && `${sets(coming)} prévues aujourd'hui`,
            SPOKEN[zone],
          ]
            .filter((part) => typeof part === 'string')
            .join(', ');
          return (
            <li
              key={muscle}
              data-muscle={muscle}
              data-zone={zone}
              aria-label={label}
              className="week-volume-tile"
            >
              <span aria-hidden="true" className="week-volume-icon">
                <MuscleIcon muscle={muscle} />
              </span>
              <span aria-hidden="true" className="week-volume-gauge">
                <span className="week-volume-band" style={BAND} />
                <span className="week-volume-done" style={{ height: share(done) }} />
                <span
                  className="week-volume-coming"
                  style={{ bottom: share(done), height: share(coming) }}
                />
              </span>
              <span aria-hidden="true" className="week-volume-figure label-text">
                {sets(done)}
                {coming > 0 && <span className="week-volume-plus">+{sets(coming)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
