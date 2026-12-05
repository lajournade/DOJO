/**
 * La bibliotheque de programmes : creation, copie, et les valeurs d'un exercice neuf.
 *
 * L'hypertrophie est la seule reference du dojo : un exercice neuf part sur la fourchette
 * qui la sert le mieux. Rien n'y est impose, chaque ligne se corrige dans l'editeur, et
 * c'est la fourchette ainsi reglee que `progression.ts` relit — y compris pour transposer
 * une charge quand elle change.
 */
import type { Exercise, Program, ProgramItem } from '../types';

/** Ce que pre-remplit un exercice neuf : 8 a 12 repetitions, deux en reserve. */
export const ITEM_DEFAULTS = { repMin: 8, repMax: 12, rir: 2 } as const;

/** Identifiant lisible et stable derive du nom, aligne sur celui de l'import du classeur. */
export function slug(text: string): string {
  return text
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036F]/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-|-$/gu, '')
    .slice(0, 48);
}

/**
 * L'exercice du catalogue qui porte ce nom, ou `null`. La comparaison passe par le
 * slug : ni la casse ni les accents ne font un exercice nouveau.
 */
export function findExercise(exercises: Exercise[], name: string): Exercise | null {
  const key = slug(name);
  if (!key) return null;
  return exercises.find((e) => e.id === key || slug(e.name) === key) ?? null;
}

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** Un exercice neuf, aux valeurs par defaut. Elles restent modifiables ligne a ligne. */
export function blankItem(): ProgramItem {
  const preset = ITEM_DEFAULTS;
  return {
    id: uid('it'),
    exerciseId: '',
    sets: 3,
    repMin: preset.repMin,
    repMax: preset.repMax,
    targetRirMin: preset.rir,
    targetRirMax: preset.rir,
    notes: '',
    supersetGroup: null,
  };
}

export function blankProgram(code: string): Program {
  return { id: uid('prog'), code, name: 'Nouveau programme', sessions: [] };
}

/**
 * Copie d'un programme.
 *
 * Les identifiants de seance sont regeneres : l'historique s'indexe par
 * `sessionId` (`lastRun`), et deux programmes qui en partageraient un
 * melangeraient leurs journaux.
 */
export function duplicateProgram(program: Program, code: string): Program {
  return {
    ...program,
    id: uid('prog'),
    code,
    name: `${program.name} (copie)`,
    sessions: program.sessions.map((session) => ({
      ...session,
      id: uid('ses'),
      items: session.items.map((item) => ({ ...item, id: uid('it') })),
    })),
  };
}

/** Le prochain code libre de la bibliotheque : P1, P2, P3... */
export function nextCode(programs: Program[]): string {
  for (let n = 1; n < 100; n += 1) {
    const code = `P${n}`;
    if (!programs.some((p) => p.code === code)) return code;
  }
  return `P${programs.length + 1}`;
}
