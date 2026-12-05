/**
 * Les muscles que suit le dojo, et ce que chaque exercice du catalogue y engage.
 *
 * Un exercice a un muscle principal, qui compte pour une serie entiere dans le volume de la
 * semaine, et des muscles secondaires, qui comptent pour une demi-serie : le developpe couche
 * travaille les pectoraux, et a moitie les triceps et les epaules. La table ne vise pas
 * l'anatomie fine — huit groupes, ceux qu'un programme d'hypertrophie equilibre.
 *
 * Un exercice absent de cette table n'a pas de muscle : il ne s'affiche pas dans la barre de
 * l'arene et ne compte dans aucune jauge.
 *
 * @import { Muscle } from '../src/types'
 */

/** Les huit muscles, dans l'ordre de la barre : le haut du corps, les jambes, le tronc. */
export const MUSCLES = {
  pecs: { label: 'Pectoraux', short: 'PECS' },
  dos: { label: 'Dos', short: 'DOS' },
  epaules: { label: 'Épaules', short: 'DELTS' },
  biceps: { label: 'Biceps', short: 'BICEPS' },
  triceps: { label: 'Triceps', short: 'TRICEP' },
  quadriceps: { label: 'Quadriceps', short: 'QUADS' },
  'ischios-fessiers': { label: 'Ischios et fessiers', short: 'ISCHIO' },
  abdos: { label: 'Abdominaux', short: 'ABDOS' },
};

/** @typedef {{ muscle: Muscle, secondary?: Muscle[] }} Engagement */

/** @type {Engagement} */
const PRESS = { muscle: 'pecs', secondary: ['triceps', 'epaules'] };
/** @type {Engagement} */
const OVERHEAD = { muscle: 'epaules', secondary: ['triceps'] };
/** @type {Engagement} */
const ROW = { muscle: 'dos', secondary: ['biceps', 'epaules'] };
/** @type {Engagement} */
const PULL_DOWN = { muscle: 'dos', secondary: ['biceps'] };
/** @type {Engagement} */
const SQUAT = { muscle: 'quadriceps', secondary: ['ischios-fessiers'] };
/** @type {Engagement} */
const HINGE = { muscle: 'ischios-fessiers', secondary: ['dos'] };
/** @type {Engagement} */
const HAMSTRINGS = { muscle: 'ischios-fessiers' };
/** @type {Engagement} */
const CURL = { muscle: 'biceps' };
/** @type {Engagement} */
const EXTENSION = { muscle: 'triceps' };
/** @type {Engagement} */
const RAISE = { muscle: 'epaules' };
/** @type {Engagement} */
const CORE = { muscle: 'abdos' };

/** @type {Record<string, Engagement>} */
export const EXERCISE_MUSCLES = {
  'barbell-bench-press': PRESS,
  // Cree a la volee en salle, faute de frappe comprise : l'identifiant est celui du journal.
  'bench-presss': PRESS,
  'developpe-incline-halteres-30': PRESS,
  'developpe-incline-30o': PRESS,
  'dips-lestes': PRESS,

  'developpe-militaire-halteres-assis': OVERHEAD,
  'seated-dumbbell-shoulder-press': OVERHEAD,
  'elevations-laterales-halteres': RAISE,
  'elevations-laterales-a-la-poulie': RAISE,
  'face-pull-a-la-poulie': { muscle: 'epaules', secondary: ['dos'] },

  'rowing-haltere-un-bras': ROW,
  'rowing-machine-appui-buste': ROW,
  'seated-row': ROW,
  'traction-pronation-lestee': PULL_DOWN,
  'tractions-pronation-prise-large': PULL_DOWN,
  'tractions-assistees': PULL_DOWN,
  traction: PULL_DOWN,
  'tirage-vertical': PULL_DOWN,
  'tirage-vertical-prise-neutre': PULL_DOWN,
  'lat-machine': PULL_DOWN,
  'vertical-traction': PULL_DOWN,
  'verrical-traction': PULL_DOWN,
  'pull-over-a-la-poulie-haute': { muscle: 'dos' },

  'curl-inverse-barre-ez': CURL,
  'curl-biceps-a-la-poulie-basse': CURL,
  'curl-incline-halteres': CURL,
  'curl-halteres': CURL,
  'arm-curl-machine': CURL,
  'cable-triceps-pushdown': EXTENSION,
  'extension-triceps-corde-nuque-poulie-haute': EXTENSION,
  'overhead-extension': EXTENSION,

  'squat-barre': SQUAT,
  'smith-machine-squat': SQUAT,
  'squat-free': SQUAT,
  'pendulum-squat': SQUAT,
  'fente-bulgare': SQUAT,
  'fentes-marchees': SQUAT,
  'leg-press': SQUAT,
  'leg-extension': { muscle: 'quadriceps' },

  'souleve-de-terre': { muscle: 'ischios-fessiers', secondary: ['dos', 'quadriceps'] },
  'souleve-de-terre-roumain': HINGE,
  'souleve-de-terre-jambes-tendues': HINGE,
  'hip-thrust-barre': HAMSTRINGS,
  'leg-curl-assis': HAMSTRINGS,
  'prone-leg-curl': HAMSTRINGS,
  'kickback-fessier-poulie': HAMSTRINGS,
  'abduction-hanches-machine': HAMSTRINGS,

  'drapeau-du-dragon': CORE,
  gainage: CORE,
  'crunch-poulie': CORE,
  'releve-genoux-suspendu': CORE,
};

/**
 * Les anciennes familles de mouvements, pour un exercice que la table ne connait pas : la
 * famille disait deja l'essentiel. L'isolation des bras et des epaules melangeait trois
 * muscles, elle ne se traduit pas.
 * @type {Record<string, Muscle>}
 */
const FROM_FAMILY = {
  'horizontal-push': 'pecs',
  'vertical-push': 'epaules',
  'horizontal-pull': 'dos',
  'vertical-pull': 'dos',
  quads: 'quadriceps',
  'posterior-chain': 'ischios-fessiers',
  core: 'abdos',
};

/**
 * L'exercice, complete de ses muscles quand il n'en a pas et que la table les connait, et
 * debarrasse de son ancienne famille de mouvements. Rend l'objet d'origine s'il n'y a rien
 * a changer (le chargement s'en sert pour savoir s'il faut reecrire le fichier).
 * @template {{ id: string, family?: unknown, muscle?: Muscle | null, secondary?: Muscle[] }} T
 * @param {T} exercise
 * @returns {Omit<T, 'family'>}
 */
export function withExerciseMuscles(exercise) {
  const legacy = Object.hasOwn(exercise, 'family');
  const known = exercise.muscle !== null && exercise.muscle !== undefined;
  if (known && !legacy) return exercise;

  const copy = { ...exercise };
  delete copy.family;
  if (known) return copy;

  const engagement = EXERCISE_MUSCLES[exercise.id];
  if (engagement) return { ...copy, ...engagement };
  const fromFamily = typeof exercise.family === 'string' ? FROM_FAMILY[exercise.family] : undefined;
  if (fromFamily) return { ...copy, muscle: fromFamily };
  return legacy ? copy : exercise;
}
