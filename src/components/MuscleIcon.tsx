/**
 * Le pictogramme d'un muscle : un dessin monochrome de 14 × 10 pixels, decrit en clair comme
 * les combattants (`#` allume, `.` eteint) et rendu en `box-shadow` a la couleur du texte.
 * La barre de l'arene et les jauges de la semaine le partagent.
 */
import type { Muscle } from '../types';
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
  biceps: [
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
  // L'extension a la poulie : la poignee descend le long du cable.
  triceps: [
    '.........#####',
    '...##.......#.',
    '...##.......#.',
    '..####......#.',
    '.######.....#.',
    '.#.###.##...#.',
    '.#.###...####.',
    '...###....##..',
    '...#.#........',
    '..##.##.......',
  ],
  // Le squat.
  quadriceps: [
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
  // Le souleve de terre.
  'ischios-fessiers': [
    '.........##...',
    '.........##...',
    '.......##.....',
    '.....####.....',
    '...####.##....',
    '..#.##...#....',
    '..#.#....#....',
    '.#..#....#....',
    '.#..##...#....',
    '.##.##..####..',
  ],
  // La sangle abdominale.
  abdos: [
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
} satisfies Record<Muscle, string[]>;

/** Un pixel allume devient une ombre de 2 × 2 px : le dessin entier tient dans un seul element. */
const shadowOf = (rows: string[]) =>
  rows
    .flatMap((row, y) =>
      Array.from({ length: row.length }, (_, x) =>
        row[x] === '#' ? `${x * 2}px ${y * 2}px currentColor` : null,
      ),
    )
    .filter(Boolean)
    .join(', ');

const SHADOWS = new Map(
  Object.entries(GLYPHS).map(([muscle, rows]) => [muscle, shadowOf(rows)] as const),
);

export function MuscleIcon({ muscle }: { muscle: Muscle }) {
  return (
    <span aria-hidden="true" className="muscle-icon">
      <span style={{ boxShadow: SHADOWS.get(muscle) }} />
    </span>
  );
}
