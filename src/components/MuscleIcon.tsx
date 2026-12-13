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

/** Un pixel allume devient une ombre de 1 × 1 px : le dessin entier tient dans un seul element. */
const shadowOf = (rows: string[]) =>
  rows
    .flatMap((row, y) =>
      Array.from({ length: row.length }, (_, x) =>
        row[x] === '#' ? `${x}px ${y}px currentColor` : null,
      ),
    )
    .filter(Boolean)
    .join(', ');

const SHADOWS = new Map(
  Object.entries(GLYPHS).map(([family, rows]) => [family, shadowOf(rows)] as const),
);

export function MuscleIcon({ family }: { family: MuscleFamily }) {
  return (
    <span aria-hidden="true" className="muscle-icon">
      <span style={{ boxShadow: SHADOWS.get(family) }} />
    </span>
  );
}
