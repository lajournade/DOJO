/**
 * Les jauges de la semaine : les series efficaces de chaque muscle, face aux paliers de
 * `store/volume.ts` — maintien a 6, progression de 12 a 20. Le briefing y ajoute ce que la
 * seance apportera, en hachures au-dessus de l'acquis ; les resultats montrent la semaine,
 * seance comprise.
 *
 * Les muscles se rangent par famille, comme dans la barre de l'arene (`MuscleGrid`).
 * Les couleurs sont celles de la barre de l'arene : sans couleur sous 6, jaune au maintien,
 * vert en progression. Aucune jauge n'est rouge.
 */
import { FAMILY_ORDER, MUSCLE_FAMILIES, MUSCLES, musclesOf } from '../../shared/muscles.mjs';
import { effectiveSets } from '../format';
import { WEEK_SETS, ZONE_SPOKEN, zoneOf } from '../store/volume';
import type { Volume } from '../store/volume';
import type { Muscle } from '../types';
import { MuscleFamilyGroup, MuscleFamilyList, MuscleGrid } from './MuscleGrid';
import { MuscleIcon } from './MuscleIcon';
import './WeekVolume.css';

/** Le haut de la jauge : un peu au-dela de 20, pour que le depassement se voie. */
const SCALE = WEEK_SETS.max * 1.2;

const share = (sets: number) => `${(Math.min(sets, SCALE) / SCALE) * 100}%`;

/** La plage de progression, dessinee en fond de chaque jauge. */
const BAND = {
  bottom: share(WEEK_SETS.growth),
  height: share(WEEK_SETS.max - WEEK_SETS.growth),
};

/** Le seuil du maintien, un trait sur chaque jauge. */
const FLOOR = { bottom: share(WEEK_SETS.maintain) };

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
          progression {WEEK_SETS.growth}–{WEEK_SETS.max}
        </span>
      </div>
      <div className="week-volume-grid">
        <MuscleGrid label="Séries efficaces par muscle">
          {FAMILY_ORDER.map((family) => (
            <MuscleFamilyGroup key={family} family={family}>
              <span aria-hidden="true" className="muscle-family-caption label-text">
                <MuscleIcon family={family} />
                <span className="muscle-family-name">{MUSCLE_FAMILIES[family].short}</span>
              </span>
              <MuscleFamilyList>
                {musclesOf(family).map((muscle) => (
                  <VolumeTile
                    key={muscle}
                    muscle={muscle}
                    done={volume.get(muscle) ?? 0}
                    coming={planned?.get(muscle) ?? 0}
                  />
                ))}
              </MuscleFamilyList>
            </MuscleFamilyGroup>
          ))}
        </MuscleGrid>
      </div>
    </section>
  );
}

/** La jauge d'un muscle : l'acquis de la semaine, et ce que la seance a venir y ajoutera. */
function VolumeTile({ muscle, done, coming }: { muscle: Muscle; done: number; coming: number }) {
  const zone = zoneOf(done + coming);
  const label = [
    MUSCLES[muscle].label,
    `${effectiveSets(done)} séries efficaces cette semaine`,
    coming > 0 && `${effectiveSets(coming)} prévues aujourd'hui`,
    ZONE_SPOKEN[zone],
  ]
    .filter((part) => typeof part === 'string')
    .join(', ');
  return (
    <li data-muscle={muscle} data-zone={zone} aria-label={label} className="week-volume-tile">
      <span aria-hidden="true" className="week-volume-gauge">
        <span className="week-volume-band" style={BAND} />
        <span className="week-volume-floor" style={FLOOR} />
        <span className="week-volume-done" style={{ height: share(done) }} />
        <span
          className="week-volume-coming"
          style={{ bottom: share(done), height: share(coming) }}
        />
      </span>
      <span aria-hidden="true" className="week-volume-name label-text">
        {MUSCLES[muscle].abbr}
      </span>
      <span aria-hidden="true" className="week-volume-figure label-text">
        {effectiveSets(done)}
        {coming > 0 && <span className="week-volume-plus">+{effectiveSets(coming)}</span>}
      </span>
    </li>
  );
}
