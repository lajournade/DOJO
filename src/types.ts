/** Modele partage avec le serveur (shared/ops.mjs applique les memes transformations). */
import type { MACHINE_CATEGORIES } from '../shared/machines.mjs';
import type { MUSCLE_FAMILIES, MUSCLES } from '../shared/muscles.mjs';

/** Les seize muscles que suit le dojo (`shared/muscles.mjs`). */
export type Muscle = keyof typeof MUSCLES;

/** Les six familles qui les rangent : pectoraux, dos, epaules, tronc, bras, jambes. */
export type MuscleFamily = keyof typeof MUSCLE_FAMILIES;

/** Les familles de machines (`shared/machines.mjs`) : guidees, a disques, cables, libres, cardio. */
export type MachineCategory = keyof typeof MACHINE_CATEGORIES;

/** Une machine ou un poste de la salle, sous le nom qu'on lit dessus. */
export interface Machine {
  id: string;
  name: string;
  /** Les autres noms sous lesquels on la cherche (« Lat Machine », « haltères »…). */
  aka?: string;
  /** La marque ; nulle pour le materiel banal (barres, bancs, tapis), present partout. */
  brand: string | null;
  category: MachineCategory;
}

/** Une salle, et les marques qui l'equipent. */
export interface Gym {
  id: string;
  name: string;
  brands: string[];
}

/** Ce que mesure un exercice : des repetitions, ou une duree en secondes (gainage…). */
export type Tracking = 'reps' | 'duration';

export interface Exercise {
  id: string;
  name: string;
  /**
   * Les muscles principaux, un ou plusieurs (un polyarticulaire) : une serie compte pour une
   * sur chacun. Absents : l'exercice ne compte nulle part.
   */
  primary?: Muscle[];
  /** Les muscles secondaires : une serie compte pour une demie sur chacun. */
  secondary?: Muscle[];
  /** Absent dans les anciens catalogues : repetitions. */
  tracking?: Tracking;
  /**
   * La machine : deux exercices du meme nom s'y distinguent (l'extension triceps a la poulie
   * seule ne se charge pas comme a la double poulie). Absente : un exercice d'avant les machines.
   */
  machineId?: string | null;
}

/** Un exercice tel que prescrit dans une seance du programme. */
export interface ProgramItem {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number | null;
  repMax: number | null;
  targetRirMin: number | null;
  targetRirMax: number | null;
  notes: string;
  /**
   * Les items consecutifs qui partagent cette lettre s'enchainent en superset :
   * l'arene alterne leurs series au lieu de les jouer bloc par bloc. Absent ou
   * `null` sur un exercice qui se joue seul.
   */
  supersetGroup?: string | null;
}

export interface ProgramSession {
  id: string;
  code: string;
  name: string;
  items: ProgramItem[];
}

/**
 * Un programme de la bibliotheque. Elle est commune a tous les joueurs : deux
 * personnes suivent le meme programme avec des charges et un journal separes.
 * Le programme en cours n'est donc pas une propriete du programme, mais du joueur.
 */
export interface Program {
  id: string;
  code: string;
  name: string;
  sessions: ProgramSession[];
}

/**
 * Un joueur. Sans compte ni mot de passe : le profil se choisit a l'ouverture et
 * l'appareil s'en souvient — l'application vit sur un reseau prive.
 */
export interface User {
  id: string;
  name: string;
  /** Le programme en cours, propre a chaque joueur. */
  activeProgramId: string | null;
  /** Rang de couleur du costume, passe a `costume`. */
  palette: number;
  /** Theme visuel personnel du joueur. Absent dans les anciens états = bleu. */
  theme?: Theme;
  /** Taille en centimetres, renseignee depuis le profil. Absente ou nulle : inconnue. */
  heightCm?: number | null;
  /** Poids de corps en kilogrammes. Absent ou nul : inconnu. */
  weightKg?: number | null;
  /** Date de naissance au format du journal (`1990-04-12`), d'ou se deduit l'age. */
  birthDate?: string | null;
  /** La salle ou il s'entraine : le choix d'un exercice n'y montre que ses machines. */
  gymId?: string | null;
}

export type Theme = 'blue' | 'pink';

/**
 * Une série enregistrée : reps === 0 marque l’abandon de cette occurrence de l’exercice. Le RIR
 * se dit à chaque série en répétitions (4 vaut « 4 ou plus ») ; les journaux d'avant ne le
 * portent que sur la dernière série d'un exercice, ou pas du tout.
 */
export interface SetEntry {
  itemId?: string;
  exerciseId: string;
  exerciseName: string;
  setIndex: number;
  reps: number | null;
  /** Duree en secondes pour les exercices chronometres. */
  seconds?: number | null;
  weight: number | null;
  rir: number | null;
}

/** Une séance du journal, ouverte tant que endedAt est nul. */
export interface SessionLog {
  /** Absent sur les anciennes séances programmées. */
  mode?: 'program' | 'free';
  id: string;
  userId: string;
  programCode: string;
  sessionId: string | null;
  date: string;
  startedAt: string | null;
  endedAt: string | null;
  entries: SetEntry[];
  resumedAt?: string;
  cursor?: Cursor;
  /** Instantané conservé pour reprendre les nouvelles séances. */
  plan?: PlanStep[];
}

/**
 * Le plan est fige au demarrage de la seance : editer le programme en cours de
 * route ne modifie pas le combat engage.
 */
export interface PlanStep extends ProgramItem {
  exerciseName: string;
  tracking?: Tracking;
  /**
   * Ce que le compteur affichait quand l'exercice a ete remplace par un inconnu :
   * sans historique, c'est de la que repart la suggestion. Absent sinon.
   */
  carry?: { weight: number; reps: number } | null;
}

export interface Cursor {
  planIndex: number;
  setIndex: number;
}

/** Projection typée d’un journal ouvert, sans stockage distinct. */
export interface LiveSession extends SessionLog {
  /** Identifie une réouverture et impose une clôture explicite. */
  resumedAt?: string;
  plan: PlanStep[];
  cursor: Cursor;
}

/** L'etat tel que le serveur le stocke : tous les joueurs, tous les journaux. */
export interface AppState {
  rev: number;
  appliedOps: string[];
  exercises: Exercise[];
  /** Les salles connues et leurs marques. */
  gyms: Gym[];
  /** Les machines de toutes les salles. */
  machines: Machine[];
  programs: Program[];
  users: User[];
  /** Séances terminées et ouvertes ; au plus une ouverte par joueur. */
  logs: SessionLog[];
}

/**
 * Ce que voient les ecrans : l'etat ramene a un seul joueur. Les selecteurs et la
 * montee en charge ne lisent que cela, donc l'historique de l'un n'entre jamais
 * dans les suggestions de l'autre.
 */
export interface UserView {
  rev: number;
  user: User;
  exercises: Exercise[];
  gyms: Gym[];
  machines: Machine[];
  /** La bibliotheque entiere : l'editeur de programmes en a besoin. */
  programs: Program[];
  /** Les seances du joueur courant, uniquement. */
  logs: SessionLog[];
  liveSession: LiveSession | null;
}

/** Les operations de seance ne touchent que le sous-arbre de ce joueur. */
interface UserScoped {
  userId: string;
}

/**
 * Le contrat de chaque operation : son type, et ce que porte son `payload`. Client et
 * serveur appliquent le meme handler (`shared/ops.mjs`) ; ajouter une operation, c'est
 * ajouter une entree ici et son handler la-bas — le compilateur verifie les deux.
 */
export interface OpPayloads {
  'session.start': UserScoped & { session: LiveSession };
  'session.resume': UserScoped & { logId: string; date: string; resumedAt: string };
  'session.cursor': UserScoped & { cursor: Cursor };
  'session.plan': UserScoped & { planIndex: number; patch: Partial<PlanStep> };
  'session.append': UserScoped & { step: PlanStep; cursor?: Cursor };
  /** Plus emise, mais une file d'avant peut encore en porter une. */
  'session.reorder': UserScoped & { order: number[]; cursor?: Cursor };
  'set.log': UserScoped & { entry: SetEntry; cursor?: Cursor };
  'set.edit': UserScoped & { index: number; patch: Partial<SetEntry> };
  'set.remove': UserScoped & { index: number };
  'session.finish': UserScoped & { endedAt: string };
  'session.abort': UserScoped & { endedAt?: string };
  'program.save': { program: Program };
  'program.remove': { programId: string };
  /** Creation (nom requis) ou fusion partielle d'un exercice du catalogue. */
  'exercise.upsert': { exercise: Partial<Exercise> & Pick<Exercise, 'id'> };
  /** Creation (joueur complet) ou fusion partielle d'un joueur. */
  'user.upsert': { user: Partial<User> & Pick<User, 'id'> };
  'user.remove': UserScoped;
  'log.edit': { logId: string; patch: Partial<SessionLog> };
  'log.remove': { logId: string };
}

export type OpType = keyof OpPayloads;

/** Une operation : un identifiant unique (l'idempotence), un type, et son contenu. */
export type Op = {
  [T in OpType]: { opId: string; type: T; payload: OpPayloads[T] };
}[OpType];
