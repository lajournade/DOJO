/**
 * Les muscles que suit le dojo, rangés par famille, et ce que chaque exercice du catalogue y
 * engage.
 *
 * Un exercice a un ou plusieurs muscles principaux, qui comptent chacun pour une serie entiere
 * dans le volume de la semaine, et des muscles secondaires, qui comptent pour une demi-serie.
 * Un polyarticulaire a souvent plusieurs principaux : le squat travaille autant les quadriceps
 * que les fessiers ; le developpe couche, lui, travaille les pectoraux, et a moitie les triceps
 * et l'avant de l'epaule. Un secondaire est un muscle qui recoit un vrai stimulus, pas un
 * simple stabilisateur : le gainage des lombaires sous un squat barre compte, la poigne d'un
 * rowing non.
 *
 * Seize muscles, en six familles : celles d'un programme d'hypertrophie equilibre, assez fines
 * pour qu'un dos travaille en largeur (dorsaux) ne passe pas pour un dos travaille en epaisseur
 * (trapezes), ni des fessiers pour des ischios.
 *
 * Un exercice absent de cette table, cree sans muscle, ne s'affiche dans aucune barre et ne
 * compte dans aucune jauge.
 *
 * @import { Muscle, MuscleFamily } from '../src/types'
 */

/**
 * Les familles, dans l'ordre de la barre : deux rangees de huit muscles, le haut du corps et le
 * tronc, puis les bras et les jambes.
 */
export const MUSCLE_FAMILIES = {
  pecs: { label: 'Pectoraux', short: 'PECS' },
  dos: { label: 'Dos', short: 'DOS' },
  epaules: { label: 'Épaules', short: 'ÉPAULES' },
  tronc: { label: 'Tronc', short: 'TRONC' },
  bras: { label: 'Bras', short: 'BRAS' },
  jambes: { label: 'Jambes', short: 'JAMBES' },
};

/**
 * Les seize muscles, famille par famille. `short` se lit seul (une pastille du catalogue) ;
 * `abbr` se lit sous le nom de sa famille (une case de la barre de l'arene, 4 lettres au plus).
 * @satisfies {Record<string, { label: string, short: string, abbr: string, family: MuscleFamily }>}
 */
export const MUSCLES = {
  pecs: { label: 'Pectoraux', short: 'PECS', abbr: 'PECS', family: 'pecs' },
  dorsaux: { label: 'Dorsaux', short: 'DORSAUX', abbr: 'DORS', family: 'dos' },
  trapezes: { label: 'Trapèzes et rhomboïdes', short: 'TRAPÈZES', abbr: 'TRAP', family: 'dos' },
  lombaires: { label: 'Lombaires', short: 'LOMBAIRES', abbr: 'LOMB', family: 'dos' },
  'deltoide-anterieur': {
    label: 'Deltoïde antérieur',
    short: 'DELT AV',
    abbr: 'AV',
    family: 'epaules',
  },
  'deltoide-lateral': {
    label: 'Deltoïde latéral',
    short: 'DELT LAT',
    abbr: 'LAT',
    family: 'epaules',
  },
  'deltoide-posterieur': {
    label: 'Deltoïde postérieur',
    short: 'DELT ARR',
    abbr: 'ARR',
    family: 'epaules',
  },
  abdos: { label: 'Abdominaux', short: 'ABDOS', abbr: 'ABDO', family: 'tronc' },
  biceps: { label: 'Biceps', short: 'BICEPS', abbr: 'BI', family: 'bras' },
  triceps: { label: 'Triceps', short: 'TRICEPS', abbr: 'TRI', family: 'bras' },
  'avant-bras': { label: 'Avant-bras', short: 'AV-BRAS', abbr: 'AVB', family: 'bras' },
  quadriceps: { label: 'Quadriceps', short: 'QUADS', abbr: 'QUAD', family: 'jambes' },
  ischios: { label: 'Ischio-jambiers', short: 'ISCHIOS', abbr: 'ISCH', family: 'jambes' },
  fessiers: { label: 'Fessiers', short: 'FESSIERS', abbr: 'FESS', family: 'jambes' },
  adducteurs: { label: 'Adducteurs', short: 'ADDUCT', abbr: 'ADD', family: 'jambes' },
  mollets: { label: 'Mollets', short: 'MOLLETS', abbr: 'MOLL', family: 'jambes' },
};

// `MUSCLES` et `MUSCLE_FAMILIES` sont les listes : leurs cles en sont l'ordre d'affichage.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
export const MUSCLE_ORDER = /** @type {Muscle[]} */ (Object.keys(MUSCLES));
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
export const FAMILY_ORDER = /** @type {MuscleFamily[]} */ (Object.keys(MUSCLE_FAMILIES));

/**
 * Les muscles d'une famille, dans l'ordre de la barre.
 * @param {MuscleFamily} family
 * @returns {Muscle[]}
 */
export const musclesOf = (family) => MUSCLE_ORDER.filter((m) => MUSCLES[m].family === family);

/**
 * Vrai pour un identifiant de muscle que le dojo suit encore.
 * @param {unknown} value
 * @returns {value is Muscle}
 */
export const isMuscle = (value) => typeof value === 'string' && Object.hasOwn(MUSCLES, value);

/** @typedef {{ primary: Muscle[], secondary: Muscle[] }} Engagement */

/**
 * @param {Muscle[]} primary
 * @param {Muscle[]} [secondary]
 * @returns {Engagement}
 */
const engage = (primary, secondary = []) => ({ primary, secondary });

/**
 * Une copie de l'engagement : un exercice ne partage pas ses listes avec la table.
 * @param {Engagement} engagement
 * @returns {Engagement}
 */
const copyOf = ({ primary, secondary }) => ({ primary: [...primary], secondary: [...secondary] });

// Les mouvements, un par geste : les variantes d'un meme geste partagent leur engagement.
const BENCH = engage(['pecs'], ['triceps', 'deltoide-anterieur']);
const DIPS = engage(['pecs', 'triceps'], ['deltoide-anterieur']);
const OVERHEAD = engage(['deltoide-anterieur'], ['deltoide-lateral', 'triceps']);
const LATERAL_RAISE = engage(['deltoide-lateral']);
const FACE_PULL = engage(['deltoide-posterieur'], ['trapezes']);
const ROW = engage(['dorsaux', 'trapezes'], ['biceps', 'deltoide-posterieur']);
const PULL_UP = engage(['dorsaux'], ['biceps', 'trapezes']);
const PULL_OVER = engage(['dorsaux']);
const CURL = engage(['biceps'], ['avant-bras']);
const REVERSE_CURL = engage(['avant-bras', 'biceps']);
const EXTENSION = engage(['triceps']);
const BACK_SQUAT = engage(['quadriceps', 'fessiers'], ['adducteurs', 'lombaires']);
const SQUAT = engage(['quadriceps', 'fessiers'], ['adducteurs']);
const MACHINE_SQUAT = engage(['quadriceps'], ['fessiers', 'adducteurs']);
const LUNGE = engage(['quadriceps', 'fessiers'], ['adducteurs']);
const LEG_EXTENSION = engage(['quadriceps']);
const DEADLIFT = engage(
  ['fessiers', 'ischios', 'lombaires'],
  ['quadriceps', 'trapezes', 'avant-bras'],
);
const HINGE = engage(['ischios', 'fessiers'], ['lombaires']);
const HIP_THRUST = engage(['fessiers'], ['ischios']);
const LEG_CURL = engage(['ischios']);
const GLUTE = engage(['fessiers']);
const CORE = engage(['abdos']);

/**
 * L'engagement de chaque exercice connu, par identifiant : ceux du catalogue, des programmes du
 * depot, et ceux crees a la volee en salle (fautes de frappe comprises : l'identifiant est
 * celui du journal).
 * @type {Record<string, Engagement>}
 */
export const EXERCISE_MUSCLES = {
  'barbell-bench-press': BENCH,
  'bench-presss': BENCH,
  'developpe-incline-halteres-30': BENCH,
  'developpe-incline-30o': BENCH,
  'dips-lestes': DIPS,

  'developpe-militaire-halteres-assis': OVERHEAD,
  'seated-dumbbell-shoulder-press': OVERHEAD,
  'elevations-laterales-halteres': LATERAL_RAISE,
  'elevations-laterales-a-la-poulie': LATERAL_RAISE,
  'face-pull-a-la-poulie': FACE_PULL,

  'rowing-haltere-un-bras': ROW,
  'rowing-machine-appui-buste': ROW,
  'seated-row': ROW,
  'traction-pronation-lestee': PULL_UP,
  'tractions-pronation-prise-large': PULL_UP,
  'tractions-assistees': PULL_UP,
  traction: PULL_UP,
  'tirage-vertical': PULL_UP,
  'tirage-vertical-prise-neutre': PULL_UP,
  'lat-machine': PULL_UP,
  'vertical-traction': PULL_UP,
  'verrical-traction': PULL_UP,
  'pull-over-a-la-poulie-haute': PULL_OVER,

  'curl-inverse-barre-ez': REVERSE_CURL,
  'curl-biceps-a-la-poulie-basse': CURL,
  'curl-incline-halteres': CURL,
  'curl-halteres': CURL,
  'arm-curl-machine': CURL,
  'cable-triceps-pushdown': EXTENSION,
  'extension-triceps-corde-nuque-poulie-haute': EXTENSION,
  'overhead-extension': EXTENSION,

  'squat-barre': BACK_SQUAT,
  'smith-machine-squat': SQUAT,
  'squat-free': SQUAT,
  'pendulum-squat': MACHINE_SQUAT,
  'leg-press': MACHINE_SQUAT,
  'fente-bulgare': LUNGE,
  'fentes-marchees': LUNGE,
  'leg-extension': LEG_EXTENSION,

  'souleve-de-terre': DEADLIFT,
  'souleve-de-terre-roumain': HINGE,
  'souleve-de-terre-jambes-tendues': HINGE,
  'hip-thrust-barre': HIP_THRUST,
  'leg-curl-assis': LEG_CURL,
  'prone-leg-curl': LEG_CURL,
  'kickback-fessier-poulie': HIP_THRUST,
  // Le moyen fessier : l'abduction de hanche est un exercice de fessiers.
  'abduction-hanches-machine': GLUTE,

  'drapeau-du-dragon': CORE,
  gainage: CORE,
  'crunch-poulie': CORE,
  'releve-genoux-suspendu': CORE,
};

/**
 * Les huit muscles d'avant, pour un exercice que la table ne connait pas : chacun devient le
 * muscle fin qui portait l'essentiel de son travail. « Ischios et fessiers » se scinde ; les
 * « epaules » d'un exercice inconnu etaient le plus souvent une elevation laterale.
 * @type {Record<string, Muscle[]>}
 */
const LEGACY_MUSCLES = {
  pecs: ['pecs'],
  dos: ['dorsaux'],
  epaules: ['deltoide-lateral'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quadriceps: ['quadriceps'],
  'ischios-fessiers': ['ischios', 'fessiers'],
  abdos: ['abdos'],
};

/**
 * Les anciennes familles de mouvements, pour un exercice que la table ne connait pas : la
 * famille disait deja l'essentiel. L'isolation des bras et des epaules melangeait trois
 * muscles, elle ne se traduit pas.
 * @type {Record<string, Muscle[]>}
 */
const FROM_FAMILY = {
  'horizontal-push': ['pecs'],
  'vertical-push': ['deltoide-anterieur'],
  'horizontal-pull': ['dorsaux', 'trapezes'],
  'vertical-pull': ['dorsaux'],
  quads: ['quadriceps'],
  'posterior-chain': ['ischios', 'fessiers'],
  core: ['abdos'],
};

/**
 * Des muscles tels qu'un fichier ou une file d'appareil les porte : les muscles d'avant
 * traduits, les inconnus ecartes, sans doublon.
 * @param {unknown} value
 * @returns {Muscle[]}
 */
function musclesFrom(value) {
  if (!Array.isArray(value)) return [];
  const muscles = value.flatMap((item) =>
    isMuscle(item) ? [item] : typeof item === 'string' ? (LEGACY_MUSCLES[item] ?? []) : [],
  );
  return [...new Set(muscles)];
}

/**
 * L'engagement d'un exercice d'avant (un seul muscle principal, `muscle`, ou une famille de
 * mouvements) : celui de la table s'il le connait — c'est elle qui a ete revue muscle par
 * muscle —, sinon ses anciens muscles traduits.
 * @param {{ id: string, family?: unknown, muscle?: unknown, primary?: unknown, secondary?: unknown }} exercise
 * @returns {Engagement | null}
 */
function legacyEngagement(exercise) {
  const known = EXERCISE_MUSCLES[exercise.id];
  if (known) return copyOf(known);
  // Une operation d'un client d'avant fusionnee dans un exercice deja classe : ses principaux
  // restent.
  const primary = musclesFrom(exercise.primary);
  if (primary.length === 0) primary.push(...musclesFrom([exercise.muscle]));
  if (primary.length === 0 && typeof exercise.family === 'string') {
    primary.push(...(FROM_FAMILY[exercise.family] ?? []));
  }
  if (primary.length === 0) return null;
  const secondary = musclesFrom(exercise.secondary).filter((m) => !primary.includes(m));
  return { primary, secondary };
}

/**
 * Vrai si l'exercice porte ses muscles sous la forme courante : `primary` et `secondary`, des
 * muscles que le dojo suit, sans ancien champ.
 * @param {{ family?: unknown, muscle?: unknown, primary?: unknown, secondary?: unknown }} exercise
 * @returns {exercise is { primary?: Muscle[], secondary?: Muscle[] }}
 */
function isCurrent(exercise) {
  if (Object.hasOwn(exercise, 'family') || Object.hasOwn(exercise, 'muscle')) return false;
  const { primary, secondary } = exercise;
  if (primary === undefined) return secondary === undefined;
  return (
    Array.isArray(primary) &&
    primary.every((m) => isMuscle(m)) &&
    (secondary === undefined || (Array.isArray(secondary) && secondary.every((m) => isMuscle(m))))
  );
}

/**
 * L'exercice, ses muscles sous la forme courante (`primary`, `secondary`) :
 * - un exercice d'avant (un seul `muscle`, ou une famille de mouvements) prend ceux de la table,
 *   a defaut ses anciens muscles traduits ;
 * - un exercice sans muscle les prend de la table s'il y figure ;
 * - un exercice deja classe garde les siens, meme si la table en dit d'autres.
 * Rend l'objet d'origine s'il n'y a rien a changer (le chargement s'en sert pour savoir s'il
 * faut reecrire le fichier).
 * @template {{ id: string, family?: unknown, muscle?: unknown, primary?: unknown, secondary?: unknown }} T
 * @returns {Omit<T, 'family' | 'muscle' | 'primary' | 'secondary'> & { primary?: Muscle[], secondary?: Muscle[] }}
 * @param {T} exercise
 */
export function withExerciseMuscles(exercise) {
  if (isCurrent(exercise)) {
    const engagement = exercise.primary ? null : EXERCISE_MUSCLES[exercise.id];
    return engagement ? { ...exercise, ...copyOf(engagement) } : exercise;
  }
  const { family: _family, muscle: _muscle, primary, secondary, ...rest } = exercise;
  const legacy = Object.hasOwn(exercise, 'family') || Object.hasOwn(exercise, 'muscle');
  if (legacy) {
    const engagement = legacyEngagement(exercise);
    return engagement ? { ...rest, ...engagement } : rest;
  }
  // La forme courante, mais des muscles qui n'existent plus : on les traduit.
  const translated = musclesFrom(primary);
  return {
    ...rest,
    primary: translated,
    secondary: musclesFrom(secondary).filter((m) => !translated.includes(m)),
  };
}
