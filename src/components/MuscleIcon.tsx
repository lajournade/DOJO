/**
 * Le pictogramme d'une famille de muscles : un dessin monochrome de 14 × 10 pixels, decrit en
 * clair comme les combattants (`#` allume, `.` eteint) et rendu en `box-shadow` a la couleur
 * du texte. Il ouvre l'en-tete de chaque famille, dans la barre de l'arene et les jauges de la
 * semaine.
 */
import type { MuscleFamily } from '../types';
import './MuscleIcon.css';

const GLYPHS = {
  // Le developpe couche : la barre au-dessus du banc.
  pecs: [
    '......#.#.....',
    '.....####.....',
    '......#.#.....',
    '....###.#..#..',
    '..##..##...##.',
    '########..###.',
    '###########...',
    '...#......#...',
    '...#......#...',
    '..............',
  ],
  // La traction, dans son cadre.
  dos: [
    '##############',
    '#...#...#....#',
    '#...#...#....#',
    '#...#.#.#....#',
    '#....###.....#',
    '#.....##.....#',
    '#.....###....#',
    '#.....#.#....#',
    '#............#',
    '#............#',
  ],
  // Le developpe militaire : la barre au-dessus de la tete.
  epaules: [
    '.#..........#.',
    '##############',
    '.#..........#.',
    '..#.#....#.#..',
    '...#..###.#...',
    '....######....',
    '......##......',
    '.....####.....',
    '.....#..#.....',
    '....##..#.....',
  ],
  // Les bras flechis.
  bras: [
    '.#..........#.',
    '.#.#.#....#.#.',
    '#...####...#.#',
    '#...####...#.#',
    '##############',
    '.############.',
    '..##########..',
    '....######....',
    '....##.##.....',
    '....#####.....',
  ],
  // Le squat.
  jambes: [
    '......##......',
    '......##......',
    '.....####.....',
    '...###.##.....',
    '..#..##.##....',
    '.....####.....',
    '....####......',
    '...##...#.....',
    '...#...#......',
    '..###.###.....',
  ],
  // La sangle abdominale.
  tronc: [
    '...######.....',
    '...#..#.#.....',
    '...#..#.#.....',
    '...######.....',
    '...#..#.#.....',
    '...#..#.#.....',
    '...######.....',
    '....#..#......',
    '....#..#......',
    '....####......',
  ],
} satisfies Record<MuscleFamily, string[]>;

/** L'echelle du dessin : un pixel allume devient une ombre de 1 × 1 ou 2 × 2 px. */
type Scale = 1 | 2;

/** Le dessin entier tient dans un seul element : une ombre par pixel allume. */
const shadowOf = (rows: string[], scale: Scale) =>
  rows
    .flatMap((row, y) =>
      Array.from({ length: row.length }, (_, x) =>
        row[x] === '#' ? `${x * scale}px ${y * scale}px currentColor` : null,
      ),
    )
    .filter(Boolean)
    .join(', ');

const SHADOWS = new Map(
  Object.entries(GLYPHS).flatMap(([family, rows]) =>
    ([1, 2] as const).map((scale) => [`${family}@${scale}`, shadowOf(rows, scale)] as const),
  ),
);

/** Le pictogramme, a l'echelle 1 (en-tetes) ou 2 (tuiles de la barre). */
export function MuscleIcon({ family, scale = 1 }: { family: MuscleFamily; scale?: Scale }) {
  return (
    <span aria-hidden="true" data-scale={scale} className="muscle-icon">
      <span style={{ boxShadow: SHADOWS.get(`${family}@${scale}`) }} />
    </span>
  );
}
