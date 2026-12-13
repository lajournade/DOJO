import { describe, expect, it } from 'vitest';
import { currentSession } from '../../shared/journal.mjs';
import { APPLIED_HISTORY, applyBatch, applyOp } from '../../shared/ops.mjs';
import type { AppState, Op, OpPayloads, OpType } from '../../src/types';
import { etat, etape, item, journal, programme, seanceEnCours, serie } from '../support/fabrique';

/** Une operation nommee par son type, avec un opId derive : lisible dans les listes. */
const op = <T extends OpType>(
  type: T,
  payload: OpPayloads[T],
  opId = `${type}#${JSON.stringify(payload).length}`,
) => ({ opId, type, payload }) as Op;

function avecSeance(entries = 0): AppState {
  const plan = [etape(item('squat-barre')), etape(item('developpe-couche'))];
  const live = seanceEnCours({
    plan,
    entries: Array.from({ length: entries }, (_, i) => ({
      ...serie('squat-barre', i + 1, 60, 8),
      itemId: plan[0].id,
    })),
    cursor: { planIndex: 0, setIndex: entries + 1 },
  });
  return etat({ logs: [live] });
}

describe('les operations de seance', () => {
  it('session.start ouvre un journal et préserve la séance déjà en cours', () => {
    const s = etat();
    const live = seanceEnCours({ plan: [etape(item('squat-barre'))] });
    applyOp(s, op('session.start', { userId: 'u-1', session: live }));
    expect(currentSession(s, 'u-1')).toStrictEqual(live);
    const autre = seanceEnCours({ plan: [], sessionId: 'ses-b' });
    applyOp(s, op('session.start', { userId: 'u-1', session: autre }));
    expect(currentSession(s, 'u-1')).toStrictEqual(live);
    expect(s.logs).toHaveLength(1);
  });

  it('session.cursor deplace le curseur, et ne fait rien sans seance', () => {
    const s = avecSeance();
    applyOp(s, op('session.cursor', { userId: 'u-1', cursor: { planIndex: 1, setIndex: 2 } }));
    expect(currentSession(s, 'u-1')!.cursor).toStrictEqual({ planIndex: 1, setIndex: 2 });
    applyOp(s, op('session.cursor', { userId: 'u-2', cursor: { planIndex: 0, setIndex: 1 } }));
    expect(currentSession(s, 'u-2')).toBeUndefined();
  });

  it('session.plan retouche un pas du plan sans toucher les autres', () => {
    const s = avecSeance();
    applyOp(
      s,
      op('session.plan', { userId: 'u-1', planIndex: 1, patch: { sets: 5, notes: 'lent' } }),
    );
    expect(currentSession(s, 'u-1')!.plan[1]).toMatchObject({
      sets: 5,
      notes: 'lent',
      exerciseId: 'developpe-couche',
    });
    expect(currentSession(s, 'u-1')!.plan[0].sets).toBe(3);
    applyOp(s, op('session.plan', { userId: 'u-1', planIndex: 9, patch: { sets: 1 } }));
    expect(currentSession(s, 'u-1')!.plan).toHaveLength(2);
  });

  it('session.append ajoute un pas en fin de plan et y emmene le curseur', () => {
    const s = avecSeance();
    const step = etape(item('dips'));
    applyOp(
      s,
      op('session.append', { userId: 'u-1', step, cursor: { planIndex: 2, setIndex: 1 } }),
    );
    expect(currentSession(s, 'u-1')!.plan[2]).toBe(step);
    expect(currentSession(s, 'u-1')!.cursor).toStrictEqual({ planIndex: 2, setIndex: 1 });
    applyOp(s, op('session.append', { userId: 'u-1', step: etape(item('traction')) }));
    expect(currentSession(s, 'u-1')!.cursor).toStrictEqual({ planIndex: 2, setIndex: 1 });
    applyOp(s, op('session.append', { userId: 'u-x', step }));
    expect(currentSession(s, 'u-x')).toBeUndefined();
  });

  it("session.reorder, que plus rien n'emet, reste applicable pour les vieilles files", () => {
    const s = avecSeance();
    const [a, b] = currentSession(s, 'u-1')!.plan;
    applyOp(
      s,
      op('session.reorder', {
        userId: 'u-1',
        order: [1, 0],
        cursor: { planIndex: 0, setIndex: 1 },
      }),
    );
    expect(currentSession(s, 'u-1')!.plan).toStrictEqual([b, a]);
    applyOp(s, op('session.reorder', { userId: 'u-1', order: [1, 0] }));
    expect(currentSession(s, 'u-1')!.plan).toStrictEqual([a, b]);
    applyOp(s, op('session.reorder', { userId: 'u-x', order: [] }));
  });

  it('set.log enregistre la serie et avance le curseur', () => {
    const s = avecSeance();
    const entry = serie('squat-barre', 1, 60, 8);
    applyOp(s, op('set.log', { userId: 'u-1', entry, cursor: { planIndex: 0, setIndex: 2 } }));
    expect(currentSession(s, 'u-1')!.entries).toStrictEqual([entry]);
    expect(currentSession(s, 'u-1')!.cursor.setIndex).toBe(2);
    applyOp(s, op('set.log', { userId: 'u-1', entry }));
    expect(currentSession(s, 'u-1')!.entries).toHaveLength(2);
    applyOp(s, op('set.log', { userId: 'u-x', entry }));
  });

  it('set.edit corrige une serie, set.remove la retire', () => {
    const s = avecSeance(2);
    applyOp(s, op('set.edit', { userId: 'u-1', index: 1, patch: { reps: 6 } }));
    expect(currentSession(s, 'u-1')!.entries[1].reps).toBe(6);
    applyOp(s, op('set.edit', { userId: 'u-1', index: 5, patch: { reps: 6 } }));
    applyOp(s, op('set.remove', { userId: 'u-1', index: 0 }));
    expect(currentSession(s, 'u-1')!.entries.map((e) => e.reps)).toStrictEqual([6]);
    applyOp(s, op('set.remove', { userId: 'u-x', index: 0 }));
  });

  it('session.finish clôture le journal avec son plan et son curseur, et trie', () => {
    const s = avecSeance(2);
    s.logs.push(journal({ date: '2026-09-20', series: [] }));
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: '2026-09-18T09:00:00.000Z' }));
    expect(currentSession(s, 'u-1')).toBeUndefined();
    expect(s.logs.map((l) => l.date)).toStrictEqual(['2026-09-18', '2026-09-20']);
    const log = s.logs[0] as unknown as Record<string, unknown>;
    expect(log.endedAt).toBe('2026-09-18T09:00:00.000Z');
    expect(log.plan).toHaveLength(2);
    expect(log.cursor).toStrictEqual({ planIndex: 0, setIndex: 3 });
  });

  it('session.finish conserve un seul journal et retire une séance vide', () => {
    const s = avecSeance(1);
    const { id } = currentSession(s, 'u-1')!;
    expect(s.logs[0].id).toBe(id);
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: 'x' }));
    expect(s.logs).toHaveLength(1);
    expect(s.logs[0].entries[0].exerciseId).toBe('squat-barre');

    const vide = avecSeance(0);
    applyOp(vide, op('session.finish', { userId: 'u-1', endedAt: 'x' }));
    expect(vide.logs).toStrictEqual([]);
    expect(vide.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    applyOp(vide, op('session.finish', { userId: 'u-x', endedAt: 'x' }));
  });

  it('session.abort jette la seance en cours', () => {
    const s = avecSeance(2);
    applyOp(s, op('session.abort', { userId: 'u-1' }));
    expect(s.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    expect(s.logs).toStrictEqual([]);
  });
});

describe('la bibliotheque, le catalogue et les joueurs', () => {
  it('program.save ajoute ou remplace un programme entier', () => {
    const s = etat();
    const p2 = programme({ id: 'prog-p2', code: 'P2' });
    applyOp(s, op('program.save', { program: p2 }));
    expect(s.programs.map((p) => p.code)).toStrictEqual(['P1', 'P2']);
    applyOp(s, op('program.save', { program: { ...p2, name: 'Renomme' } }));
    expect(s.programs[1].name).toBe('Renomme');
    expect(s.programs).toHaveLength(2);
  });

  it("program.save efface la famille qu'une file d'avant porte encore", () => {
    const s = etat();
    const p2 = programme({ id: 'prog-p2', code: 'P2' });
    // Une file d'avant : le programme porte encore sa famille, que le type ne connait plus.
    const ancien = { ...p2, goal: 'force' };
    applyOp(s, op('program.save', { program: ancien }));
    expect(s.programs[1]).toStrictEqual(p2);
  });

  it('program.remove retire le programme et le lache de la main des joueurs', () => {
    const s = etat();
    applyOp(s, op('program.remove', { programId: 'prog-p1' }));
    expect(s.programs).toStrictEqual([]);
    expect(s.users[0].activeProgramId).toBeNull();
  });

  it('exercise.upsert cree ou fusionne', () => {
    const s = etat({ exercises: [] });
    applyOp(s, op('exercise.upsert', { exercise: { id: 'dips', name: 'Dips' } }));
    applyOp(s, op('exercise.upsert', { exercise: { id: 'dips', name: 'Dips lestés' } }));
    expect(s.exercises).toStrictEqual([{ id: 'dips', name: 'Dips lestés' }]);
  });

  it('exercise.upsert classe un exercice connu et conserve ses muscles pendant les mises a jour', () => {
    const s = etat({ exercises: [] });
    const exercise = { id: 'gainage', name: 'Gainage' };
    applyOp(s, op('exercise.upsert', { exercise }));
    expect(s.exercises[0]).toStrictEqual({ ...exercise, primary: ['abdos'], secondary: [] });
    expect(exercise).not.toHaveProperty('primary');

    applyOp(s, op('exercise.upsert', { exercise: { id: exercise.id, name: 'Planche' } }));
    applyOp(s, op('exercise.upsert', { exercise: { id: exercise.id, tracking: 'duration' } }));
    expect(s.exercises[0]).toStrictEqual({
      id: exercise.id,
      name: 'Planche',
      tracking: 'duration',
      primary: ['abdos'],
      secondary: [],
    });

    // Un telephone d'avant envoie encore l'ancien muscle : il ne defait pas le classement.
    applyOp(s, op('exercise.upsert', { exercise: { id: exercise.id, muscle: 'dos' } as never }));
    expect(s.exercises[0]).toMatchObject({ primary: ['abdos'], secondary: [] });
    expect(s.exercises[0]).not.toHaveProperty('muscle');
  });

  it('user.upsert cree ou fusionne partiellement, user.remove emporte journal et seance', () => {
    const s = avecSeance(1);
    s.logs.push(
      journal({ date: '2026-09-01', series: [] }),
      journal({ date: '2026-09-02', user: 'u-2', series: [] }),
    );
    applyOp(
      s,
      op('user.upsert', { user: { id: 'u-2', name: 'Lisa', activeProgramId: null, palette: 1 } }),
    );
    applyOp(s, op('user.upsert', { user: { id: 'u-1', activeProgramId: 'prog-p9' } }));
    expect(s.users.map((u) => [u.name, u.activeProgramId])).toStrictEqual([
      ['Ludo', 'prog-p9'],
      ['Lisa', null],
    ]);

    applyOp(s, op('user.remove', { userId: 'u-1' }));
    expect(s.users.map((u) => u.id)).toStrictEqual(['u-2']);
    expect(s.logs.map((l) => l.userId)).toStrictEqual(['u-2']);
    expect(s.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
  });

  it('log.edit et log.remove touchent le journal', () => {
    const s = etat({
      logs: [
        journal({ id: 'l1', date: '2026-09-01', series: [] }),
        journal({ id: 'l2', date: '2026-09-02', series: [] }),
      ],
    });
    applyOp(s, op('log.edit', { logId: 'l1', patch: { programCode: 'P9-Z' } }));
    applyOp(s, op('log.edit', { logId: 'zz', patch: { programCode: 'P9-Z' } }));
    expect(s.logs[0].programCode).toBe('P9-Z');
    applyOp(s, op('log.remove', { logId: 'l1' }));
    expect(s.logs.map((l) => l.id)).toStrictEqual(['l2']);
  });

  it('refuse une operation inconnue', () => {
    expect(() => applyOp(etat(), { opId: 'x', type: 'boum' } as unknown as Op)).toThrow(
      'operation inconnue : boum',
    );
    // Sans payload, le handler recoit un objet vide plutot que de planter.
    const s = etat();
    applyOp(s, { opId: 'x', type: 'session.abort' } as unknown as Op);
    expect(s.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
  });
});

describe(applyBatch, () => {
  it('applique chaque operation une fois, compte les appliquees, avance rev', () => {
    const s = etat();
    const ops = [
      op('exercise.upsert', { exercise: { id: 'dips', name: 'Dips' } }, 'a'),
      op('exercise.upsert', { exercise: { id: 'dips', name: 'Dips' } }, 'a'),
      op('log.remove', { logId: 'rien' }, 'b'),
      { type: 'log.remove', payload: {} } as Op,
    ];
    expect(applyBatch(s, ops)).toBe(2);
    expect(s.rev).toBe(2);
    expect(s.appliedOps).toStrictEqual(['a', 'b']);
    // La meme salve rejouee ne fait rien : c'est ce qui rend la file du client sure.
    expect(applyBatch(s, ops)).toBe(0);
    expect(s.rev).toBe(2);
  });

  it("borne l'historique des identifiants a APPLIED_HISTORY", () => {
    const s = etat();
    const total = APPLIED_HISTORY + 50;
    const ops = Array.from({ length: total }, (_, i) =>
      op('log.remove', { logId: 'x' }, `op-${i}`),
    );
    expect(applyBatch(s, ops)).toBe(total);
    expect(s.appliedOps).toHaveLength(APPLIED_HISTORY);
    expect(s.appliedOps[0]).toBe('op-50');
    expect(s.rev).toBe(total);
  });

  it('retient assez d’identifiants pour des mois de seances hors ligne', () => {
    // Une seance, c'est une quarantaine d'operations : il en faut plus d'une centaine
    // pour qu'une file renvoyee apres une longue coupure ne soit plus reconnue.
    expect(APPLIED_HISTORY).toBeGreaterThanOrEqual(5000);
  });

  it('une operation inconnue interrompt la salve apres celles deja appliquees', () => {
    const s = etat({ exercises: [] });
    const ops = [
      op('exercise.upsert', { exercise: { id: 'dips', name: 'Dips' } }, 'a'),
      { opId: 'b', type: 'boum', payload: {} } as unknown as Op,
      op('exercise.upsert', { exercise: { id: 'tr', name: 'Tr' } }, 'c'),
    ];
    expect(() => applyBatch(s, ops)).toThrow(
      expect.objectContaining({
        name: 'RejectedOpError',
        opId: 'b',
        message: 'operation boum refusee : operation inconnue : boum',
      }),
    );
    // Le serveur applique ses salves sur une copie : c'est elle qui garde ce debut.
    expect(s.exercises.map((e) => e.id)).toStrictEqual(['dips']);
    expect(s.appliedOps).toStrictEqual(['a']);
  });
});

describe('session.resume', () => {
  function finished() {
    const s = avecSeance(2);
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: '2026-09-18T09:00:00Z' }));
    return s;
  }
  const resume = (s: AppState, patch = {}) =>
    op('session.resume', {
      userId: 'u-1',
      logId: s.logs[0].id,
      date: '2026-09-18',
      resumedAt: '2026-09-18T10:00:00Z',
      ...patch,
    });

  it('rouvre le journal en place et conserve les saisies en quittant', () => {
    const s = finished();
    const original = structuredClone(s.logs[0]);
    applyOp(s, resume(s));
    expect(currentSession(s, 'u-1')).toMatchObject({
      id: original.id,
      endedAt: null,
      cursor: { planIndex: 0, setIndex: 3 },
    });
    currentSession(s, 'u-1')!.plan[0].sets += 1;
    currentSession(s, 'u-1')!.entries[0].weight = 999;
    applyOp(s, op('session.abort', { userId: 'u-1' }));
    expect(s.logs[0]).toMatchObject({ id: original.id, endedAt: '2026-09-18T10:00:00Z' });
    expect(s.logs[0].entries[0].weight).toBe(999);
  });

  it('refuse les anciens journaux, les autres jours et joueurs et une séance occupée', () => {
    for (const patch of [{ date: '2026-09-19' }, { userId: 'u-2' }, { logId: 'absent' }]) {
      const s = finished();
      applyOp(s, resume(s, patch));
      expect(s.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    }
    const old = finished();
    delete old.logs[0].plan;
    applyOp(old, resume(old));
    expect(old.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
    const busy = finished();
    const current = seanceEnCours({ plan: [] });
    busy.logs.push(current);
    applyOp(busy, resume(busy));
    expect(currentSession(busy, 'u-1')).toBe(current);
    const newer = finished();
    newer.logs.push({ ...newer.logs[0], id: 'newer', startedAt: '2026-09-18T12:00:00Z' });
    applyOp(newer, resume(newer));
    expect(newer.logs.filter((l) => !l.endedAt)).toStrictEqual([]);
  });

  it('reprend un superset à la première série manquante et clôture sans doublon', () => {
    const s = finished();
    for (const step of s.logs[0].plan!) step.supersetGroup = 'A';
    const action = resume(s);
    applyBatch(s, [action, action]);
    expect(currentSession(s, 'u-1')!.cursor).toStrictEqual({ planIndex: 1, setIndex: 1 });
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: '2026-09-18T11:00:00Z' }));
    expect(s.logs).toHaveLength(1);
    expect(s.logs[0].endedAt).toBe('2026-09-18T11:00:00Z');
    expect(s.logs[0].resumedAt).toBe('2026-09-18T10:00:00Z');
  });
});

describe('reprise, séance ouverte et rejeu', () => {
  it('la reprise conserve les abandons et reprend le partenaire du superset', () => {
    const s = avecSeance();
    const live = currentSession(s, 'u-1')!;
    for (const step of live.plan) step.supersetGroup = 'A';
    live.entries.push({ ...serie('squat-barre', 1, 999, 0), itemId: live.plan[0].id });
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: 'fin' }));
    applyOp(
      s,
      op('session.resume', {
        userId: 'u-1',
        logId: live.id,
        date: live.date,
        resumedAt: 'reprise',
      }),
    );
    expect(currentSession(s, 'u-1')!.cursor).toStrictEqual({ planIndex: 1, setIndex: 1 });
    expect(currentSession(s, 'u-1')!.entries[0].reps).toBe(0);
  });

  it('reprend une séance libre entièrement abandonnée sur le choix d’exercice', () => {
    const s = avecSeance();
    const live = currentSession(s, 'u-1')!;
    live.mode = 'free';
    live.entries = live.plan.map((step) => ({
      ...serie(step.exerciseId, 1, 0, 0),
      itemId: step.id,
    }));
    applyOp(s, op('session.finish', { userId: 'u-1', endedAt: 'fin' }));
    applyOp(
      s,
      op('session.resume', {
        userId: 'u-1',
        logId: live.id,
        date: live.date,
        resumedAt: 'reprise',
      }),
    );
    expect(currentSession(s, 'u-1')!.cursor.planIndex).toBe(live.plan.length);
  });

  it('sélectionne le dernier journal ouvert par joueur sans dépendre de son emplacement', () => {
    const ancien = { ...seanceEnCours({ plan: [] }), date: '2026-09-01' };
    const recent = { ...ancien, id: 'recent', date: '2026-09-02' };
    const autre = { ...recent, id: 'autre', userId: 'u-2' };
    const s = etat({ logs: [recent, autre, ancien, journal({ date: '2026-09-03', series: [] })] });
    expect(currentSession(s, 'u-1')).toBe(recent);
    expect(currentSession(s, 'u-2')).toBe(autre);
  });

  it('rejoue une ancienne file de séance sans créer deux journaux ni toucher un autre joueur', () => {
    const s = etat();
    const a = seanceEnCours({ plan: [] });
    const b = { ...seanceEnCours({ plan: [], user: 'u-2' }), id: 'b' };
    const operations = [
      op('session.start', { userId: 'u-1', session: a }, 'start-a'),
      op('session.start', { userId: 'u-2', session: b }, 'start-b'),
      op('set.log', { userId: 'u-1', entry: serie('squat-barre', 1, 60, 8) }, 'set-a'),
      op('session.finish', { userId: 'u-1', endedAt: '2026-09-18T09:00:00Z' }, 'finish-a'),
    ];
    applyBatch(s, operations);
    expect(applyBatch(s, operations)).toBe(0);
    expect(s.logs).toHaveLength(2);
    expect(s.logs.find((l) => l.id === a.id)?.entries).toHaveLength(1);
    expect(currentSession(s, 'u-1')).toBeUndefined();
    expect(currentSession(s, 'u-2')).toMatchObject({ id: 'b', entries: [] });
  });
});

describe('les operations devant un etat inattendu', () => {
  it('ne redemarre pas une seance deja terminee sous le meme identifiant', () => {
    const s = etat({ logs: [journal({ id: 'deja', date: '2026-09-01', series: [] })] });
    applyOp(
      s,
      op('session.start', {
        userId: 'u-1',
        session: { ...seanceEnCours({ plan: [] }), id: 'deja' },
      }),
    );
    expect(s.logs).toHaveLength(1);
    expect(currentSession(s, 'u-1')).toBeUndefined();
  });

  it("en seance libre, une serie d'un exercice absent du plan ne recompte rien", () => {
    const plan = [etape(item('dips'))];
    const s = etat({ logs: [{ ...seanceEnCours({ plan }), mode: 'free' as const }] });
    applyOp(
      s,
      op('set.log', {
        userId: 'u-1',
        entry: { ...serie('traction', 1, 0, 5), itemId: 'ailleurs' },
      }),
    );
    expect(currentSession(s, 'u-1')!.plan[0].sets).toBe(plan[0].sets);
    // Retirer une serie hors limites ne touche a rien.
    applyOp(s, op('set.remove', { userId: 'u-1', index: 9 }));
    expect(currentSession(s, 'u-1')!.entries).toHaveLength(1);
  });

  it("refuse une salve dont le handler leve autre chose qu'une erreur", () => {
    const s = etat();
    // Un contenu mal forme : le handler leve en lisant `program.id` sur `null`.
    const casse = { opId: 'x', type: 'program.save', payload: { program: null } } as unknown as Op;
    expect(() => applyBatch(s, [casse])).toThrow(
      expect.objectContaining({ opId: 'x', name: 'RejectedOpError' }),
    );
  });
});
