/** Modele partage avec le serveur (shared/ops.mjs applique les memes transformations). */
import type { EXERCISE_FAMILIES } from '../shared/exercise-families.mjs';

export type ExerciseFamily = keyof typeof EXERCISE_FAMILIES;

/** Ce que mesure un exercice : des repetitions, ou une duree en secondes (gainage…). */
export type Tracking = 'reps' | 'duration';

export interface Exercise {
  id: string;
  name: string;
  family?: ExerciseFamily;
  /** Absent dans les anciens catalogues : repetitions. */
  tracking?: Tracking;
}

/**
 * Les trois familles de programme. La categorie ne pilote rien directement : elle
 * pre-remplit les fourchettes de repetitions, et ce sont elles qui commandent la
 * transposition des charges d'un cycle a l'autre (voir store/progression.ts).
 */
export type ProgramGoal = 'force' | 'hypertrophie' | 'endurance';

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
  goal: ProgramGoal;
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
}

export type Theme = 'blue' | 'pink';

/** Une série enregistrée : reps === 0 marque l’abandon de cette occurrence de l’exercice. Le RIR n'est renseigne que sur la derniere serie d'un exercice. */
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
