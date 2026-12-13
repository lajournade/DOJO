/**
 * Les salles, leurs machines, et la machine de chaque exercice.
 *
 * Un exercice porte un nom aussi simple que possible — « Curl biceps », « Extension triceps » —
 * et c'est sa machine qui le distingue : l'extension a la poulie haute seule ne se charge pas
 * comme celle de la double poulie reglable. Deux exercices peuvent donc partager un nom ; leur
 * machine les separe, et l'historique, la progression et les records de chacun restent a part.
 *
 * Une salle s'equipe chez une ou plusieurs marques ; une machine est d'une marque. Le materiel
 * banal (barres, halteres, bancs, tapis) n'a pas de marque : on le trouve dans toutes les salles.
 * Les noms sont ceux qu'on lit sur les machines Basic-Fit, en anglais : c'est ce qui permet de
 * les reconnaitre en salle.
 *
 * @import { AppState, Exercise, Gym, Machine, MachineCategory, ProgramSession } from '../src/types'
 */

/** Les familles de machines, dans l'ordre ou le choix d'une machine les presente. */
export const MACHINE_CATEGORIES = {
  selectorized: { label: 'Machines guidées' },
  plate: { label: 'Machines à disques' },
  cable: { label: 'Câbles et postes' },
  free: { label: 'Racks, bancs et poids libres' },
  cardio: { label: 'Cardio' },
};

/** La marque des machines Basic-Fit. */
const TECHNOGYM = 'Technogym';

/**
 * @param {MachineCategory} category
 * @param {string | null} brand
 * @param {Array<[id: string, name: string, aka?: string]>} rows
 * @returns {Machine[]}
 */
const family = (category, brand, rows) =>
  rows.map(([id, name, aka]) => ({ id, name, ...(aka ? { aka } : {}), brand, category }));

/** Le parc d'un club Basic-Fit, tel qu'on le trouve couramment. */
export const MACHINES = [
  ...family('selectorized', TECHNOGYM, [
    ['chest-press', 'Chest Press'],
    ['pec-fly-rear-delt', 'Pec Fly / Rear Delt', 'Pec Deck'],
    ['shoulder-press', 'Shoulder Press'],
    ['lateral-raise', 'Lateral Raise'],
    ['lat-pulldown', 'Lat Pulldown', 'Lat Machine'],
    ['seated-row', 'Seated Row', 'Low Row'],
    ['diverging-lat-pulldown', 'Diverging Lat Pulldown'],
    ['diverging-seated-row', 'Diverging Seated Row'],
    ['biceps-curl', 'Biceps Curl'],
    ['triceps-press', 'Triceps Press', 'Triceps Extension'],
    ['assisted-chin-dip', 'Assisted Chin / Dip'],
    ['leg-press', 'Leg Press', 'Seated Leg Press'],
    ['leg-extension', 'Leg Extension'],
    ['seated-leg-curl', 'Seated Leg Curl'],
    ['prone-leg-curl', 'Prone Leg Curl', 'Lying Leg Curl'],
    ['hip-abductor', 'Hip Abductor'],
    ['hip-adductor', 'Hip Adductor'],
    ['glute', 'Glute', 'Rear Kick'],
    ['calf-raise', 'Calf Raise', 'Calf Extension'],
    ['abdominal-crunch', 'Abdominal Crunch'],
    ['back-extension', 'Back Extension', 'Lower Back'],
    ['rotary-torso', 'Rotary Torso'],
  ]),
  ...family('plate', TECHNOGYM, [
    ['hack-squat', 'Hack Squat'],
    ['leg-press-45', 'Leg Press 45°'],
    ['hip-thrust', 'Hip Thrust'],
    ['pendulum-squat', 'Pendulum Squat'],
    ['incline-chest-press', 'Incline Chest Press'],
    ['decline-chest-press', 'Decline Chest Press'],
    ['wide-chest-press', 'Wide Chest Press'],
    ['plate-shoulder-press', 'Shoulder Press (plate-loaded)'],
    ['iso-lateral-row', 'Iso-Lateral Row'],
    ['high-row', 'High Row'],
    ['plate-pulldown', 'Pulldown (plate-loaded)'],
    ['t-bar-row', 'T-Bar Row'],
    ['seated-calf-raise', 'Seated Calf Raise'],
    ['standing-calf-raise', 'Standing Calf Raise'],
    ['seated-dip', 'Seated Dip'],
  ]),
  ...family('cable', TECHNOGYM, [
    [
      'cable-crossover',
      'Cable Crossover',
      'Functional Trainer, Dual Adjustable Pulley, double poulie',
    ],
    ['cable-tower', 'Cable Tower', 'Cable Station, poulie'],
    ['smith-machine', 'Smith Machine', 'Multipower'],
  ]),
  ...family('free', null, [
    ['squat-rack', 'Squat Rack', 'Power Rack, Half Rack'],
    ['flat-bench-press', 'Flat Bench Press'],
    ['incline-bench-press', 'Incline Bench Press'],
    ['decline-bench-press', 'Decline Bench Press'],
    ['adjustable-bench', 'Adjustable Bench', 'banc réglable'],
    ['flat-bench', 'Flat Bench', 'banc plat'],
    ['preacher-curl-bench', 'Preacher Curl Bench', 'Scott Bench'],
    ['roman-chair', 'Back Extension Bench', 'Roman Chair, Hyperextension'],
    ['ab-bench', 'Ab Bench', 'Decline Ab Bench'],
    ['dip-station', 'Dip / Pull-Up Station', 'Chin-Up Bar, barre de traction'],
    ['dumbbells', 'Dumbbells', 'haltères'],
    ['barbell', 'Barbell', 'barre'],
    ['ez-bar', 'EZ Bar', 'barre EZ'],
    ['mat', 'Mat', 'tapis, sol'],
  ]),
  ...family('cardio', TECHNOGYM, [
    ['treadmill', 'Treadmill', 'tapis de course'],
    ['cross-trainer', 'Cross Trainer', 'Elliptical'],
    ['upright-bike', 'Upright Bike'],
    ['recumbent-bike', 'Recumbent Bike'],
    ['indoor-cycling-bike', 'Indoor Cycling Bike'],
    ['stair-climber', 'Stair Climber', 'Climbmill'],
    ['rower', 'Rowing Machine', 'Rower'],
    ['ascent-trainer', 'Ascent Trainer'],
  ]),
];

/** Les salles connues, et les marques qui les equipent. */
/** @type {Gym[]} */
export const GYMS = [{ id: 'basic-fit', name: 'Basic-Fit', brands: [TECHNOGYM] }];

/**
 * Le catalogue d'avant les machines, ramene a des noms simples : chaque exercice joue y trouve
 * son nom et sa machine. `into` fond un exercice dans un autre — le meme mouvement sur la meme
 * machine, saisi sous deux noms (une faute de frappe, une recherche qui ne l'avait pas trouve).
 * Ce qui n'y figure pas garde son nom, sans machine.
 * @type {Record<string, { name: string, machineId: string, into?: string }>}
 */
export const LEGACY_EXERCISES = {
  'squat-barre': { name: 'Squat', machineId: 'squat-rack' },
  'smith-machine-squat': { name: 'Squat', machineId: 'smith-machine' },
  'squat-free': { name: 'Squat', machineId: 'dumbbells' },
  'leg-press': { name: 'Leg press', machineId: 'leg-press' },
  'leg-extension': { name: 'Leg extension', machineId: 'leg-extension' },
  'fente-bulgare': { name: 'Fente bulgare', machineId: 'flat-bench' },
  'leg-curl-assis': { name: 'Leg curl', machineId: 'seated-leg-curl' },
  'prone-leg-curl': { name: 'Leg curl', machineId: 'prone-leg-curl' },
  'souleve-de-terre-roumain': { name: 'Soulevé de terre roumain', machineId: 'barbell' },

  'barbell-bench-press': { name: 'Développé couché', machineId: 'flat-bench-press' },
  'bench-presss': {
    name: 'Développé couché',
    machineId: 'flat-bench-press',
    into: 'barbell-bench-press',
  },
  'developpe-incline-halteres-30': { name: 'Développé incliné', machineId: 'adjustable-bench' },
  'developpe-incline-30o': {
    name: 'Développé incliné',
    machineId: 'adjustable-bench',
    into: 'developpe-incline-halteres-30',
  },
  'dips-lestes': { name: 'Dips', machineId: 'dip-station' },
  'developpe-militaire-halteres-assis': {
    name: 'Développé militaire',
    machineId: 'adjustable-bench',
  },
  'seated-dumbbell-shoulder-press': {
    name: 'Développé militaire',
    machineId: 'adjustable-bench',
    into: 'developpe-militaire-halteres-assis',
  },
  'elevations-laterales-halteres': { name: 'Élévation latérale', machineId: 'dumbbells' },
  'elevations-laterales-a-la-poulie': { name: 'Élévation latérale', machineId: 'cable-crossover' },
  'face-pull-a-la-poulie': { name: 'Face pull', machineId: 'cable-crossover' },

  'traction-pronation-lestee': { name: 'Traction', machineId: 'assisted-chin-dip' },
  'tractions-assistees': {
    name: 'Traction',
    machineId: 'assisted-chin-dip',
    into: 'traction-pronation-lestee',
  },
  'tractions-pronation-prise-large': { name: 'Traction', machineId: 'dip-station' },
  'lat-machine': { name: 'Tirage vertical', machineId: 'lat-pulldown' },
  'vertical-traction': { name: 'Tirage vertical', machineId: 'lat-pulldown', into: 'lat-machine' },
  'seated-row': { name: 'Rowing', machineId: 'seated-row' },
  'rowing-haltere-un-bras': { name: 'Rowing', machineId: 'flat-bench' },
  'pull-over-a-la-poulie-haute': { name: 'Pull-over', machineId: 'cable-tower' },

  'curl-biceps-a-la-poulie-basse': { name: 'Curl biceps', machineId: 'cable-tower' },
  'curl-halteres': { name: 'Curl biceps', machineId: 'dumbbells' },
  'arm-curl-machine': { name: 'Curl biceps', machineId: 'biceps-curl' },
  'curl-inverse-barre-ez': { name: 'Curl inversé', machineId: 'ez-bar' },
  'cable-triceps-pushdown': { name: 'Extension triceps', machineId: 'cable-tower' },
  'overhead-extension': { name: 'Extension triceps nuque', machineId: 'cable-crossover' },

  gainage: { name: 'Gainage', machineId: 'mat' },
  'drapeau-du-dragon': { name: 'Drapeau du dragon', machineId: 'flat-bench' },
  'crunch-poulie': { name: 'Crunch', machineId: 'cable-tower' },
};

/**
 * Les machines qu'on trouve dans la salle du joueur : celles d'une marque qui l'equipe, et le
 * materiel sans marque. Sans salle, toutes.
 * @param {Machine[]} machines
 * @param {Gym[]} gyms
 * @param {string | null | undefined} gymId
 */
export function machinesOfGym(machines, gyms, gymId) {
  const gym = gyms.find((candidate) => candidate.id === gymId);
  if (!gym) return machines;
  return machines.filter((machine) => machine.brand === null || gym.brands.includes(machine.brand));
}

/**
 * Une lettre de superset portee par un seul exercice ne decrit plus rien : elle s'efface.
 * @param {ProgramSession} session
 */
function dropLoneGroups(session) {
  const groups = session.items.map((item) => item.supersetGroup);
  for (const item of session.items) {
    const { supersetGroup } = item;
    if (supersetGroup && groups.filter((group) => group === supersetGroup).length === 1) {
      item.supersetGroup = null;
    }
  }
}

/**
 * Le passage aux machines, une fois pour toutes (un etat qui a deja `machines` n'est pas
 * touche) :
 * - les salles et les machines entrent dans l'etat, et les joueurs deja la vont a la salle
 *   connue ;
 * - un exercice que personne n'a jamais joue quitte le catalogue, et les lignes de programme
 *   qui le prescrivaient avec lui ;
 * - chaque exercice joue prend son nom simple et sa machine (`LEGACY_EXERCISES`) ; ceux qui
 *   etaient le meme se fondent en un seul, journaux, plans et programmes compris.
 * Renvoie vrai si l'etat a change.
 * @param {Omit<AppState, 'gyms' | 'machines'> & Partial<Pick<AppState, 'gyms' | 'machines'>>} s
 * @returns {boolean}
 */
export function migrateMachines(s) {
  if (Array.isArray(s.machines)) return false;
  s.gyms = structuredClone(GYMS);
  s.machines = structuredClone(MACHINES);
  for (const user of s.users) user.gymId ??= GYMS[0].id;

  const played = new Set(s.logs.flatMap((log) => log.entries.map((entry) => entry.exerciseId)));
  const forgotten = new Set(s.exercises.filter((e) => !played.has(e.id)).map((e) => e.id));

  /** L'exercice qui survit a chaque identifiant fondu. */
  /** @type {Map<string, string>} */
  const into = new Map();
  /** @type {Exercise[]} */
  const kept = [];
  for (const exercise of s.exercises) {
    if (forgotten.has(exercise.id)) continue;
    const legacy = LEGACY_EXERCISES[exercise.id];
    // Fondu seulement dans un exercice qui reste : sinon, il garde sa place sous le nom simple.
    const target = legacy?.into;
    if (target && !forgotten.has(target) && s.exercises.some((e) => e.id === target)) {
      into.set(exercise.id, target);
      continue;
    }
    kept.push(legacy ? { ...exercise, name: legacy.name, machineId: legacy.machineId } : exercise);
  }
  s.exercises = kept;

  const canonical = (/** @type {string} */ id) => into.get(id) ?? id;
  const names = new Map(kept.map((e) => [e.id, e.name]));
  /** @param {{ exerciseId: string, exerciseName: string }} row */
  const rename = (row) => {
    row.exerciseId = canonical(row.exerciseId);
    row.exerciseName = names.get(row.exerciseId) ?? row.exerciseName;
  };
  for (const log of s.logs) {
    for (const entry of log.entries) rename(entry);
    for (const step of log.plan ?? []) rename(step);
  }
  for (const program of s.programs) {
    for (const session of program.sessions) {
      session.items = session.items
        .filter((item) => !forgotten.has(item.exerciseId))
        .map((item) => ({ ...item, exerciseId: canonical(item.exerciseId) }));
      dropLoneGroups(session);
    }
  }
  return true;
}
